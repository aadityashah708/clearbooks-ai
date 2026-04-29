'use client';

import { useEffect, useState } from 'react';
import { createClient } from '@/lib/supabase/client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Search, Filter, CheckCircle } from 'lucide-react';

const statusColors: Record<string, string> = {
  pending: 'bg-amber-500/10 text-amber-400 border-amber-500/30',
  reviewed: 'bg-blue-500/10 text-blue-400 border-blue-500/30',
  reconciled: 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30',
};

interface TransactionRow {
  id: string;
  date: string;
  description: string | null;
  status: string;
  lines?: Array<{
    id: string;
    debit: number;
    credit: number;
    description: string | null;
    account?: { name: string; code: string };
  }>;
}

interface BankTransactionRow {
  id: string;
  date: string;
  description: string | null;
  amount: number;
  type: string;
  status: string;
}

export default function TransactionsPage() {
  const [transactions, setTransactions] = useState<TransactionRow[]>([]);
  const [bankTransactions, setBankTransactions] = useState<BankTransactionRow[]>([]);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const supabase = createClient();

  useEffect(() => {
    loadTransactions();
    loadBankTransactions();
  }, [statusFilter]);

  async function loadTransactions() {
    let query = supabase
      .from('transactions')
      .select('*, lines:transaction_lines(*, account:accounts(*))')
      .order('date', { ascending: false })
      .limit(50);

    if (statusFilter) query = query.eq('status', statusFilter);

    const { data } = await query;
    setTransactions(data ?? []);
  }

  async function loadBankTransactions() {
    const { data } = await supabase
      .from('bank_transactions')
      .select('*')
      .eq('status', 'unreconciled')
      .order('date', { ascending: false });

    setBankTransactions(data ?? []);
  }

  async function updateStatus(id: string, status: string) {
    await supabase.from('transactions').update({ status }).eq('id', id);
    loadTransactions();
  }

  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  async function reconcile(bankTxnId: string, txnId: string) {
    await fetch('/api/transactions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'reconcile',
        bank_transaction_id: bankTxnId,
        transaction_id: txnId,
      }),
    });
    loadTransactions();
    loadBankTransactions();
  }

  function formatCurrency(amount: number) {
    return new Intl.NumberFormat('en-GB', {
      style: 'currency',
      currency: 'GBP',
    }).format(amount);
  }

  const filtered = transactions.filter(
    (t) =>
      !search ||
      t.description?.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold text-white">Transactions</h1>

      <Tabs defaultValue="transactions">
        <TabsList className="border-slate-700 bg-slate-900">
          <TabsTrigger value="transactions">All Transactions</TabsTrigger>
          <TabsTrigger value="reconcile">
            Reconcile ({bankTransactions.length})
          </TabsTrigger>
        </TabsList>

        <TabsContent value="transactions" className="space-y-4">
          {/* Filters */}
          <div className="flex gap-3">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
              <Input
                placeholder="Search transactions..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="border-slate-700 bg-slate-900 pl-10 text-white"
              />
            </div>
            <div className="flex gap-2">
              {['', 'pending', 'reviewed', 'reconciled'].map((s) => (
                <Button
                  key={s}
                  variant={statusFilter === s ? 'default' : 'outline'}
                  size="sm"
                  onClick={() => setStatusFilter(s)}
                  className={
                    statusFilter === s
                      ? 'bg-emerald-600'
                      : 'border-slate-700 text-slate-300'
                  }
                >
                  {s || 'All'}
                </Button>
              ))}
            </div>
          </div>

          {/* Transaction Table */}
          <Card className="border-slate-800 bg-slate-900/50">
            <CardContent className="p-0">
              <table className="w-full">
                <thead>
                  <tr className="border-b border-slate-800">
                    <th className="px-4 py-3 text-left text-xs font-medium text-slate-400">
                      Date
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-slate-400">
                      Description
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-slate-400">
                      Account
                    </th>
                    <th className="px-4 py-3 text-right text-xs font-medium text-slate-400">
                      Debit
                    </th>
                    <th className="px-4 py-3 text-right text-xs font-medium text-slate-400">
                      Credit
                    </th>
                    <th className="px-4 py-3 text-center text-xs font-medium text-slate-400">
                      Status
                    </th>
                    <th className="px-4 py-3 text-right text-xs font-medium text-slate-400">
                      Actions
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.length === 0 ? (
                    <tr>
                      <td
                        colSpan={7}
                        className="py-8 text-center text-slate-500"
                      >
                        No transactions found
                      </td>
                    </tr>
                  ) : (
                    filtered.map((txn) => (
                      <>
                        <tr
                          key={txn.id}
                          className="cursor-pointer border-b border-slate-800/50 transition-colors hover:bg-slate-800/30"
                          onClick={() =>
                            setExpandedId(
                              expandedId === txn.id ? null : txn.id
                            )
                          }
                        >
                          <td className="px-4 py-3 text-sm text-slate-300">
                            {txn.date}
                          </td>
                          <td className="px-4 py-3 text-sm text-white">
                            {txn.description ?? '—'}
                          </td>
                          <td className="px-4 py-3 text-sm text-slate-300">
                            {txn.lines?.[0]?.account?.name ?? '—'}
                          </td>
                          <td className="px-4 py-3 text-right text-sm text-white">
                            {formatCurrency(
                              txn.lines?.reduce(
                                (s, l) => s + Number(l.debit),
                                0
                              ) ?? 0
                            )}
                          </td>
                          <td className="px-4 py-3 text-right text-sm text-white">
                            {formatCurrency(
                              txn.lines?.reduce(
                                (s, l) => s + Number(l.credit),
                                0
                              ) ?? 0
                            )}
                          </td>
                          <td className="px-4 py-3 text-center">
                            <Badge
                              variant="outline"
                              className={statusColors[txn.status] ?? ''}
                            >
                              {txn.status}
                            </Badge>
                          </td>
                          <td className="px-4 py-3 text-right">
                            {txn.status === 'pending' && (
                              <Button
                                variant="ghost"
                                size="sm"
                                className="text-emerald-400"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  updateStatus(txn.id, 'reviewed');
                                }}
                              >
                                <CheckCircle className="h-4 w-4" />
                              </Button>
                            )}
                          </td>
                        </tr>
                        {expandedId === txn.id && txn.lines && (
                          <tr key={`${txn.id}-lines`}>
                            <td
                              colSpan={7}
                              className="bg-slate-800/20 px-8 py-3"
                            >
                              <table className="w-full">
                                <tbody>
                                  {txn.lines.map((line) => (
                                    <tr key={line.id}>
                                      <td className="py-1 text-sm text-slate-400">
                                        {line.account?.code}{' '}
                                        {line.account?.name}
                                      </td>
                                      <td className="py-1 text-right text-sm text-slate-300">
                                        {Number(line.debit) > 0
                                          ? formatCurrency(
                                              Number(line.debit)
                                            )
                                          : ''}
                                      </td>
                                      <td className="py-1 text-right text-sm text-slate-300">
                                        {Number(line.credit) > 0
                                          ? formatCurrency(
                                              Number(line.credit)
                                            )
                                          : ''}
                                      </td>
                                    </tr>
                                  ))}
                                </tbody>
                              </table>
                            </td>
                          </tr>
                        )}
                      </>
                    ))
                  )}
                </tbody>
              </table>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="reconcile">
          <Card className="border-slate-800 bg-slate-900/50">
            <CardHeader>
              <CardTitle className="text-white">
                Unreconciled Bank Transactions
              </CardTitle>
            </CardHeader>
            <CardContent>
              {bankTransactions.length === 0 ? (
                <p className="py-8 text-center text-slate-500">
                  No unreconciled transactions
                </p>
              ) : (
                <div className="space-y-3">
                  {bankTransactions.map((bt) => (
                    <div
                      key={bt.id}
                      className="flex items-center justify-between rounded-lg border border-slate-800 p-4"
                    >
                      <div>
                        <p className="text-sm font-medium text-white">
                          {bt.description}
                        </p>
                        <p className="text-xs text-slate-500">
                          {bt.date} &middot; {bt.type}
                        </p>
                      </div>
                      <div className="flex items-center gap-4">
                        <p className="text-sm font-medium text-white">
                          {formatCurrency(Number(bt.amount))}
                        </p>
                        <Button
                          variant="outline"
                          size="sm"
                          className="border-emerald-500/30 text-emerald-400"
                        >
                          <Filter className="mr-2 h-3 w-3" />
                          Match
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
