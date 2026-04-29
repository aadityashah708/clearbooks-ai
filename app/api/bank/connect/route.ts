import { createClient } from '@/lib/supabase/server';
import { getPlaidClient } from '@/lib/plaid/client';
import { Products, CountryCode } from 'plaid';
import { NextRequest, NextResponse } from 'next/server';

export async function POST(request: NextRequest) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const body = await request.json();
  const { action } = body;

  const plaid = getPlaidClient();

  if (action === 'create_link_token') {
    const response = await plaid.linkTokenCreate({
      user: { client_user_id: user.id },
      client_name: 'ClearBooks AI',
      products: [Products.Transactions],
      country_codes: [CountryCode.Gb],
      language: 'en',
    });

    return NextResponse.json({ link_token: response.data.link_token });
  }

  if (action === 'exchange_token') {
    const { public_token } = body;

    const { data: profile } = await supabase
      .from('users')
      .select('company_id')
      .eq('id', user.id)
      .single();

    if (!profile?.company_id) {
      return NextResponse.json(
        { error: 'No company found' },
        { status: 400 }
      );
    }

    const exchangeResponse = await plaid.itemPublicTokenExchange({
      public_token,
    });

    const accessToken = exchangeResponse.data.access_token;

    // Get account info
    const accountsResponse = await plaid.accountsGet({
      access_token: accessToken,
    });

    const plaidAccounts = accountsResponse.data.accounts;

    for (const account of plaidAccounts) {
      await supabase.from('bank_accounts').insert({
        company_id: profile.company_id,
        plaid_account_id: account.account_id,
        plaid_access_token: accessToken,
        institution_name:
          accountsResponse.data.item.institution_id ?? 'Unknown',
        account_name: account.name,
        account_number_last4: account.mask,
        currency: 'GBP',
        current_balance: account.balances.current,
      });
    }

    return NextResponse.json({
      success: true,
      accounts_connected: plaidAccounts.length,
    });
  }

  return NextResponse.json({ error: 'Invalid action' }, { status: 400 });
}
