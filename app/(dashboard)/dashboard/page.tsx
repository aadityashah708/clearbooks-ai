'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  TrendingUp,
  TrendingDown,
  DollarSign,
  Receipt,
  Wallet,
  Upload,
  Users,
  BarChart3,
  MessageCircle,
  AlertCircle,
} from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { DashboardChart } from '@/components/dashboard/chart';

const statusColors: Record<string, string> = {
  pending: 'bg-amber-500/10 text-amber-400 border-amber-500/30',
  reviewed: 'bg-blue-500/10 text-blue-400 border-blue-500/30',
  reconciled: 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30',
};

export default function DashboardPage() {
  const [kpis, setKpis] = useState({
    revenue: 0,
    expenses: 0,
    netProfit: 0,
    vatDue: 0,
    cashPosition: 0,
  });
  const [recentTransactions, setRecentTransactions] = useState<
    Array<{
      id: string;
      date: string;
      description: string;
      status: string;
      lines?: Array<{ debit: number; credit: number }>;
    }>
  >([]);
  const [pendingActions, setPendingActions] = useState({
    unreconciled: 0,
    unprocessedDocs: 0,
  });

  const supabase = createClient();

  useEffect(() => {
    async function loadDashboard() {
      const now = new Date();
      const monthStart = new Date(now.getFullYear(), now.getMonth(), 1)
        .toISOString()
        .split('T')[0];
      const monthEnd = now.toISOString().split('T')[0];

      // Fetch transactions
      const { data: txns } = await supabase
        .from('transactions')
        .select('*, lines:transaction_lines(*, account:accounts(*))')
        .gte('date', monthStart)
        .lte('date', monthEnd)
        .order('date', { ascending: false })
        .limit(10);

      if (txns) {
        setRecentTransactions(txns);

        let revenue = 0;
        let expenses = 0;
        for (const txn of txns) {
          for (const line of txn.lines ?? []) {
            if (line.account?.type === 'income') {
              revenue += Number(line.credit) - Number(line.debit);
            }
            if (line.account?.type === 'expense') {
              expenses += Number(line.debit) - Number(line.credit);
            }
          }
        }

        setKpis((prev) => ({
          ...prev,
          revenue,
          expenses,
          netProfit: revenue - expenses,
        }));
      }

      // Pending actions
      const { count: unreconciled } = await supabase
        .from('bank_transactions')
        .select('id', { count: 'exact', head: true })
        .eq('status', 'unreconciled');

      const { count: unprocessedDocs } = await supabase
        .from('documents')
        .select('id', { count: 'exact', head: true })
        .eq('status', 'pending');

      setPendingActions({
        unreconciled: unreconciled ?? 0,
        unprocessedDocs: unprocessedDocs ?? 0,
      });

      // Bank balance
      const { data: bankAccounts } = await supabase
        .from('bank_accounts')
        .select('current_balance');

      const totalCash =
        bankAccounts?.reduce(
          (sum, b) => sum + (Number(b.current_balance) || 0),
          0
        ) ?? 0;
      setKpis((prev) => ({ ...prev, cashPosition: totalCash }));
    }

    loadDashboard();
  }, []);

  const kpiCards = [
    {
      title: 'Revenue',
      value: kpis.revenue,
      icon: TrendingUp,
      color: 'text-emerald-400',
    },
    {
      title: 'Expenses',
      value: kpis.expenses,
      icon: TrendingDown,
      color: 'text-red-400',
    },
    {
      title: 'Net Profit',
      value: kpis.netProfit,
      icon: DollarSign,
      color: kpis.netProfit >= 0 ? 'text-emerald-400' : 'text-red-400',
    },
    {
      title: 'VAT Due',
      value: kpis.vatDue,
      icon: Receipt,
      color: 'text-amber-400',
    },
    {
      title: 'Cash Position',
      value: kpis.cashPosition,
      icon: Wallet,
      color: 'text-blue-400',
    },
  ];

  function formatCurrency(amount: number) {
    return new Intl.NumberFormat('en-GB', {
      style: 'currency',
      currency: 'GBP',
    }).format(amount);
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-white">Dashboard</h1>
        <p className="text-slate-400">
          {new Date().toLocaleDateString('en-GB', {
            weekday: 'long',
            year: 'numeric',
            month: 'long',
            day: 'numeric',
          })}
        </p>
      </div>

      {/* KPI Cards */}
      <div className="grid gap-4 md:grid-cols-5">
        {kpiCards.map((kpi) => (
          <Card
            key={kpi.title}
            className="border-slate-800 bg-slate-900/50"
          >
            <CardContent className="p-4">
              <div className="flex items-center justify-between">
                <p className="text-sm text-slate-400">{kpi.title}</p>
                <kpi.icon className={`h-4 w-4 ${kpi.color}`} />
              </div>
              <p className={`mt-1 text-2xl font-bold ${kpi.color}`}>
                {formatCurrency(kpi.value)}
              </p>
            </CardContent>
          </Card>
        ))}
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        {/* Chart */}
        <Card className="border-slate-800 bg-slate-900/50 lg:col-span-2">
          <CardHeader>
            <CardTitle className="text-white">Revenue vs Expenses</CardTitle>
          </CardHeader>
          <CardContent>
            <DashboardChart />
          </CardContent>
        </Card>

        {/* Pending Actions */}
        <Card className="border-slate-800 bg-slate-900/50">
          <CardHeader>
            <CardTitle className="text-white">Pending Actions</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {pendingActions.unreconciled > 0 && (
              <div className="flex items-center gap-3 rounded-lg border border-amber-500/30 bg-amber-500/10 p-3">
                <AlertCircle className="h-5 w-5 text-amber-400" />
                <div>
                  <p className="text-sm font-medium text-amber-400">
                    {pendingActions.unreconciled} unreconciled transactions
                  </p>
                </div>
              </div>
            )}
            {pendingActions.unprocessedDocs > 0 && (
              <div className="flex items-center gap-3 rounded-lg border border-blue-500/30 bg-blue-500/10 p-3">
                <AlertCircle className="h-5 w-5 text-blue-400" />
                <div>
                  <p className="text-sm font-medium text-blue-400">
                    {pendingActions.unprocessedDocs} documents to process
                  </p>
                </div>
              </div>
            )}
            <div className="pt-2">
              <p className="mb-3 text-sm font-medium text-slate-300">
                Quick Actions
              </p>
              <div className="grid grid-cols-2 gap-2">
                <Link href="/documents">
                  <Button
                    variant="outline"
                    size="sm"
                    className="w-full border-slate-700 text-slate-300"
                  >
                    <Upload className="mr-2 h-4 w-4" />
                    Upload
                  </Button>
                </Link>
                <Link href="/payroll">
                  <Button
                    variant="outline"
                    size="sm"
                    className="w-full border-slate-700 text-slate-300"
                  >
                    <Users className="mr-2 h-4 w-4" />
                    Payroll
                  </Button>
                </Link>
                <Link href="/reports">
                  <Button
                    variant="outline"
                    size="sm"
                    className="w-full border-slate-700 text-slate-300"
                  >
                    <BarChart3 className="mr-2 h-4 w-4" />
                    Reports
                  </Button>
                </Link>
                <Link href="/ask">
                  <Button
                    variant="outline"
                    size="sm"
                    className="w-full border-slate-700 text-slate-300"
                  >
                    <MessageCircle className="mr-2 h-4 w-4" />
                    Ask AI
                  </Button>
                </Link>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Recent Transactions */}
      <Card className="border-slate-800 bg-slate-900/50">
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle className="text-white">Recent Transactions</CardTitle>
          <Link href="/transactions">
            <Button
              variant="ghost"
              size="sm"
              className="text-emerald-400"
            >
              View all
            </Button>
          </Link>
        </CardHeader>
        <CardContent>
          <div className="space-y-2">
            {recentTransactions.length === 0 ? (
              <p className="py-8 text-center text-slate-500">
                No transactions yet. Upload a document or connect a bank
                account to get started.
              </p>
            ) : (
              recentTransactions.map((txn) => (
                <div
                  key={txn.id}
                  className="flex items-center justify-between rounded-lg border border-slate-800 p-3"
                >
                  <div>
                    <p className="text-sm font-medium text-white">
                      {txn.description ?? 'Transaction'}
                    </p>
                    <p className="text-xs text-slate-500">{txn.date}</p>
                  </div>
                  <div className="flex items-center gap-3">
                    <p className="text-sm font-medium text-white">
                      {formatCurrency(
                        txn.lines?.reduce(
                          (sum, l) => sum + Number(l.debit),
                          0
                        ) ?? 0
                      )}
                    </p>
                    <Badge
                      variant="outline"
                      className={statusColors[txn.status] ?? ''}
                    >
                      {txn.status}
                    </Badge>
                  </div>
                </div>
              ))
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
