'use client';

import { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Loader2, Download, BarChart3 } from 'lucide-react';

type ReportType = 'profit_loss' | 'balance_sheet' | 'cash_flow';

interface ReportData {
  report_type: string;
  period: { start: string; end: string };
  data: Record<string, unknown>;
  narrative: string | null;
  generated_at: string;
}

const reportTypes: { value: ReportType; label: string; desc: string }[] = [
  {
    value: 'profit_loss',
    label: 'Profit & Loss',
    desc: 'Income, expenses, and profitability for a period',
  },
  {
    value: 'balance_sheet',
    label: 'Balance Sheet',
    desc: 'Assets, liabilities, and equity at a point in time',
  },
  {
    value: 'cash_flow',
    label: 'Cash Flow',
    desc: 'Operating, investing, and financing cash movements',
  },
];

export default function ReportsPage() {
  const [selectedType, setSelectedType] = useState<ReportType>('profit_loss');
  const [periodStart, setPeriodStart] = useState(
    new Date(new Date().getFullYear(), 0, 1).toISOString().split('T')[0]
  );
  const [periodEnd, setPeriodEnd] = useState(
    new Date().toISOString().split('T')[0]
  );
  const [includeNarrative, setIncludeNarrative] = useState(true);
  const [report, setReport] = useState<ReportData | null>(null);
  const [loading, setLoading] = useState(false);

  async function generateReport() {
    setLoading(true);
    try {
      const res = await fetch('/api/reports/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          type: selectedType,
          period_start: periodStart,
          period_end: periodEnd,
          include_narrative: includeNarrative,
        }),
      });
      const data = await res.json();
      setReport(data);
    } catch (err) {
      console.error('Report generation failed:', err);
    }
    setLoading(false);
  }

  function formatCurrency(amount: number) {
    return new Intl.NumberFormat('en-GB', {
      style: 'currency',
      currency: 'GBP',
    }).format(amount);
  }

  function renderReportData() {
    if (!report) return null;
    const d = report.data as Record<string, unknown>;

    if (report.report_type === 'profit_loss') {
      const revenue = d.revenue as { total: number; breakdown: Array<{ account_name: string; amount: number }> };
      const cost_of_sales = d.cost_of_sales as { total: number };
      const operating_expenses = d.operating_expenses as { total: number; breakdown: Array<{ account_name: string; amount: number }> };

      return (
        <div className="space-y-6">
          <div>
            <h3 className="mb-2 text-lg font-semibold text-emerald-400">
              Revenue
            </h3>
            {revenue?.breakdown?.map(
              (item: { account_name: string; amount: number }, i: number) => (
                <div
                  key={i}
                  className="flex justify-between border-b border-slate-800/50 py-1"
                >
                  <span className="text-sm text-slate-300">
                    {item.account_name}
                  </span>
                  <span className="text-sm text-white">
                    {formatCurrency(item.amount)}
                  </span>
                </div>
              )
            )}
            <div className="flex justify-between border-t border-slate-700 py-2">
              <span className="font-semibold text-white">Total Revenue</span>
              <span className="font-semibold text-emerald-400">
                {formatCurrency(revenue?.total ?? 0)}
              </span>
            </div>
          </div>

          <div>
            <h3 className="mb-2 text-lg font-semibold text-red-400">
              Cost of Sales
            </h3>
            <div className="flex justify-between py-1">
              <span className="text-sm text-slate-300">Total</span>
              <span className="text-sm text-white">
                {formatCurrency(cost_of_sales?.total ?? 0)}
              </span>
            </div>
          </div>

          <div className="flex justify-between rounded-lg bg-slate-800/50 p-3">
            <span className="font-semibold text-white">Gross Profit</span>
            <span className="font-semibold text-white">
              {formatCurrency(d.gross_profit as number ?? 0)}
            </span>
          </div>

          <div>
            <h3 className="mb-2 text-lg font-semibold text-red-400">
              Operating Expenses
            </h3>
            {operating_expenses?.breakdown?.map(
              (item: { account_name: string; amount: number }, i: number) => (
                <div
                  key={i}
                  className="flex justify-between border-b border-slate-800/50 py-1"
                >
                  <span className="text-sm text-slate-300">
                    {item.account_name}
                  </span>
                  <span className="text-sm text-white">
                    {formatCurrency(item.amount)}
                  </span>
                </div>
              )
            )}
          </div>

          <div className="flex justify-between rounded-lg bg-emerald-500/10 p-3">
            <span className="font-bold text-white">Net Profit</span>
            <span className="font-bold text-emerald-400">
              {formatCurrency(d.net_profit as number ?? 0)}
            </span>
          </div>
        </div>
      );
    }

    return (
      <pre className="overflow-auto rounded-lg bg-slate-800/50 p-4 text-sm text-slate-300">
        {JSON.stringify(report.data, null, 2)}
      </pre>
    );
  }

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold text-white">Financial Reports</h1>

      {/* Report Selector */}
      <div className="grid gap-4 md:grid-cols-3">
        {reportTypes.map((rt) => (
          <Card
            key={rt.value}
            className={`cursor-pointer border transition-colors ${
              selectedType === rt.value
                ? 'border-emerald-500 bg-emerald-500/5'
                : 'border-slate-800 bg-slate-900/50 hover:border-slate-700'
            }`}
            onClick={() => setSelectedType(rt.value)}
          >
            <CardContent className="p-4">
              <BarChart3
                className={`mb-2 h-6 w-6 ${
                  selectedType === rt.value
                    ? 'text-emerald-400'
                    : 'text-slate-500'
                }`}
              />
              <p className="font-medium text-white">{rt.label}</p>
              <p className="text-xs text-slate-400">{rt.desc}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Controls */}
      <Card className="border-slate-800 bg-slate-900/50">
        <CardContent className="flex flex-wrap items-end gap-4 p-4">
          <div>
            <Label className="text-slate-300">From</Label>
            <Input
              type="date"
              value={periodStart}
              onChange={(e) => setPeriodStart(e.target.value)}
              className="border-slate-700 bg-slate-800 text-white"
            />
          </div>
          <div>
            <Label className="text-slate-300">To</Label>
            <Input
              type="date"
              value={periodEnd}
              onChange={(e) => setPeriodEnd(e.target.value)}
              className="border-slate-700 bg-slate-800 text-white"
            />
          </div>
          <label className="flex items-center gap-2 text-sm text-slate-300">
            <input
              type="checkbox"
              checked={includeNarrative}
              onChange={(e) => setIncludeNarrative(e.target.checked)}
              className="rounded border-slate-600"
            />
            Include AI narrative
          </label>
          <Button
            onClick={generateReport}
            disabled={loading}
            className="bg-emerald-600 hover:bg-emerald-700"
          >
            {loading ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Generating...
              </>
            ) : (
              'Generate Report'
            )}
          </Button>
        </CardContent>
      </Card>

      {/* Report Display */}
      {report && (
        <Card className="border-slate-800 bg-slate-900/50">
          <CardHeader className="flex flex-row items-center justify-between">
            <div>
              <CardTitle className="text-white">
                {reportTypes.find((r) => r.value === report.report_type)
                  ?.label ?? report.report_type}
              </CardTitle>
              <p className="text-sm text-slate-400">
                {report.period.start} to {report.period.end}
              </p>
            </div>
            <Button
              variant="outline"
              size="sm"
              className="border-slate-700 text-slate-300"
            >
              <Download className="mr-2 h-4 w-4" />
              Export
            </Button>
          </CardHeader>
          <CardContent>
            {renderReportData()}

            {report.narrative && (
              <div className="mt-6 rounded-lg border border-emerald-500/20 bg-emerald-500/5 p-4">
                <h3 className="mb-2 text-sm font-semibold text-emerald-400">
                  AI Management Commentary
                </h3>
                <div className="prose prose-sm prose-invert text-slate-300">
                  {report.narrative.split('\n').map((p, i) => (
                    <p key={i}>{p}</p>
                  ))}
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
