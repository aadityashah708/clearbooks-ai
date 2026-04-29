import { createClient } from '@/lib/supabase/server';
import { getPlaidClient } from '@/lib/plaid/client';
import { getClaudeClient } from '@/lib/claude/client';
import { NextResponse } from 'next/server';

export async function POST() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { data: profile } = await supabase
    .from('users')
    .select('company_id')
    .eq('id', user.id)
    .single();

  if (!profile?.company_id) {
    return NextResponse.json({ error: 'No company found' }, { status: 400 });
  }

  // Fetch all connected bank accounts
  const { data: bankAccounts } = await supabase
    .from('bank_accounts')
    .select('*')
    .eq('company_id', profile.company_id);

  if (!bankAccounts || bankAccounts.length === 0) {
    return NextResponse.json(
      { error: 'No bank accounts connected' },
      { status: 400 }
    );
  }

  const plaid = getPlaidClient();
  let totalSynced = 0;

  for (const bankAccount of bankAccounts) {
    if (!bankAccount.plaid_access_token) continue;

    const startDate = bankAccount.last_synced_at
      ? new Date(bankAccount.last_synced_at).toISOString().split('T')[0]
      : new Date(Date.now() - 30 * 24 * 60 * 60 * 1000)
          .toISOString()
          .split('T')[0];

    const endDate = new Date().toISOString().split('T')[0];

    try {
      const response = await plaid.transactionsGet({
        access_token: bankAccount.plaid_access_token,
        start_date: startDate,
        end_date: endDate,
      });

      for (const txn of response.data.transactions) {
        // Check if already imported
        const { data: existing } = await supabase
          .from('bank_transactions')
          .select('id')
          .eq('plaid_transaction_id', txn.transaction_id)
          .single();

        if (existing) continue;

        await supabase.from('bank_transactions').insert({
          bank_account_id: bankAccount.id,
          company_id: profile.company_id,
          date: txn.date,
          description: txn.name,
          amount: Math.abs(txn.amount),
          type: txn.amount < 0 ? 'debit' : 'credit',
          plaid_transaction_id: txn.transaction_id,
          status: 'unreconciled',
        });

        totalSynced++;
      }

      // Update last synced
      await supabase
        .from('bank_accounts')
        .update({
          last_synced_at: new Date().toISOString(),
          current_balance: response.data.accounts[0]?.balances?.current,
        })
        .eq('id', bankAccount.id);
    } catch (error) {
      console.error(
        `Sync failed for bank account ${bankAccount.id}:`,
        error
      );
    }
  }

  // Auto-reconciliation: try to match bank transactions with existing transactions
  const { data: unmatchedBankTxns } = await supabase
    .from('bank_transactions')
    .select('*')
    .eq('company_id', profile.company_id)
    .eq('status', 'unreconciled');

  if (unmatchedBankTxns && unmatchedBankTxns.length > 0) {
    const { data: existingTxns } = await supabase
      .from('transactions')
      .select('*, lines:transaction_lines(*)')
      .eq('company_id', profile.company_id)
      .eq('status', 'pending');

    for (const bankTxn of unmatchedBankTxns) {
      // Try exact match by amount and date
      const match = existingTxns?.find((t) => {
        const totalAmount = t.lines?.reduce(
          (sum: number, l: { debit: number }) => sum + Number(l.debit),
          0
        );
        return (
          t.date === bankTxn.date &&
          Math.abs(totalAmount - bankTxn.amount) < 0.01
        );
      });

      if (match) {
        await supabase
          .from('bank_transactions')
          .update({
            transaction_id: match.id,
            status: 'reconciled',
          })
          .eq('id', bankTxn.id);

        await supabase
          .from('transactions')
          .update({ status: 'reconciled' })
          .eq('id', match.id);
      }
    }

    // For remaining unmatched, use Claude to suggest categorization
    const stillUnmatched = unmatchedBankTxns.filter(
      (bt) => bt.status === 'unreconciled'
    );

    if (stillUnmatched.length > 0) {
      try {
        const claude = getClaudeClient();
        const { data: accounts } = await supabase
          .from('accounts')
          .select('code, name, type')
          .eq('company_id', profile.company_id);

        for (const bankTxn of stillUnmatched.slice(0, 10)) {
          const response = await claude.messages.create({
            model: 'claude-sonnet-4-20250514',
            max_tokens: 200,
            messages: [
              {
                role: 'user',
                content: `Given this bank transaction: "${bankTxn.description}" for £${bankTxn.amount} (${bankTxn.type}), suggest the best account code from this chart of accounts: ${JSON.stringify(accounts)}. Return ONLY the account code as a string.`,
              },
            ],
          });

          const textContent = response.content.find(
            (c) => c.type === 'text'
          );
          if (textContent && textContent.type === 'text') {
            const suggestedCode = textContent.text.trim().replace(/"/g, '');
            const matchedAccount = accounts?.find(
              (a) => a.code === suggestedCode
            );

            if (matchedAccount) {
              // Auto-create transaction
              const bankAcct = accounts?.find((a) => a.code === '1000');
              if (bankAcct) {
                const { data: newTxn } = await supabase
                  .from('transactions')
                  .insert({
                    company_id: profile.company_id,
                    date: bankTxn.date,
                    description: bankTxn.description,
                    source: 'bank_feed',
                    status: 'pending',
                  })
                  .select()
                  .single();

                if (newTxn) {
                  const isExpense =
                    bankTxn.type === 'debit';
                  await supabase.from('transaction_lines').insert([
                    {
                      transaction_id: newTxn.id,
                      account_id: matchedAccount.code,
                      debit: isExpense ? bankTxn.amount : 0,
                      credit: isExpense ? 0 : bankTxn.amount,
                      description: bankTxn.description,
                    },
                    {
                      transaction_id: newTxn.id,
                      account_id: bankAcct.code,
                      debit: isExpense ? 0 : bankTxn.amount,
                      credit: isExpense ? bankTxn.amount : 0,
                      description: bankTxn.description,
                    },
                  ]);
                }
              }
            }
          }
        }
      } catch (error) {
        console.error('AI categorization failed:', error);
      }
    }
  }

  return NextResponse.json({
    success: true,
    transactions_synced: totalSynced,
  });
}
