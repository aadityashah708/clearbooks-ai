'use client';

import { useEffect, useState } from 'react';
import { createClient } from '@/lib/supabase/client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Loader2, FileText } from 'lucide-react';

interface VATReturnRow {
  id: string;
  period_start: string;
  period_end: string;
  box1_vat_due_sales: number;
  box2_vat_due_acquisitions: number;
  box3_total_vat_due: number;
  box4_vat_reclaimed: number;
  box5_net_vat: number;
  box6_total_sales: number;
  box7_total_purchases: number;
  status: string;
  filed_at: string | null;
  created_at: string;
}

export default function VATPage() {
  const [returns, setReturns] = useState<VATReturnRow[]>([]);
  const [periodStart, setPeriodStart] = useState('');
  const [periodEnd, setPeriodEnd] = useState('');
  const [currentReturn, setCurrentReturn] = useState<VATReturnRow | null>(
    null
  );
  const [loading, setLoading] = useState(false);
  const supabase = createClient();

  useEffect(() => {
    // Default to current quarter
    const now = new Date();
    const quarter = Math.floor(now.getMonth() / 3);
    const qStart = new Date(now.getFullYear(), quarter * 3, 1);
    const qEnd = new Date(now.getFullYear(), (quarter + 1) * 3, 0);
    setPeriodStart(qStart.toISOString().split('T')[0]);
    setPeriodEnd(qEnd.toISOString().split('T')[0]);
    loadReturns();
  }, []);

  async function loadReturns() {
    const { data } = await supabase
      .from('vat_returns')
      .select('*')
      .order('period_end', { ascending: false });
    setReturns(data ?? []);
  }

  async function calculateVAT() {
    setLoading(true);
    try {
      const res = await fetch('/api/vat/calculate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          period_start: periodStart,
          period_end: periodEnd,
        }),
      });
      const data = await res.json();
      setCurrentReturn(data);
      loadReturns();
    } catch (err) {
      console.error('VAT calculation failed:', err);
    }
    setLoading(false);
  }

  async function markAsFiled(id: string) {
    await supabase
      .from('vat_returns')
      .update({ status: 'filed', filed_at: new Date().toISOString() })
      .eq('id', id);
    loadReturns();
    if (currentReturn?.id === id) {
      setCurrentReturn({ ...currentReturn, status: 'filed' });
    }
  }

  function formatCurrency(amount: number) {
    return new Intl.NumberFormat('en-GB', {
      style: 'currency',
      currency: 'GBP',
    }).format(amount);
  }

  const boxes = currentReturn
    ? [
        {
          box: 1,
          label: 'VAT due on sales',
          value: currentReturn.box1_vat_due_sales,
        },
        {
          box: 2,
          label: 'VAT due on acquisitions',
          value: currentReturn.box2_vat_due_acquisitions,
        },
        {
          box: 3,
          label: 'Total VAT due',
          value: currentReturn.box3_total_vat_due,
        },
        {
          box: 4,
          label: 'VAT reclaimed on purchases',
          value: currentReturn.box4_vat_reclaimed,
        },
        {
          box: 5,
          label: 'Net VAT to pay/reclaim',
          value: currentReturn.box5_net_vat,
          highlight: true,
        },
        {
          box: 6,
          label: 'Total sales (ex VAT)',
          value: currentReturn.box6_total_sales,
        },
        {
          box: 7,
          label: 'Total purchases (ex VAT)',
          value: currentReturn.box7_total_purchases,
        },
      ]
    : [];

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold text-white">VAT Returns</h1>

      {/* Calculator */}
      <Card className="border-slate-800 bg-slate-900/50">
        <CardHeader>
          <CardTitle className="text-white">
            Calculate VAT Return
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex flex-wrap items-end gap-4">
            <div>
              <Label className="text-slate-300">Period Start</Label>
              <Input
                type="date"
                value={periodStart}
                onChange={(e) => setPeriodStart(e.target.value)}
                className="border-slate-700 bg-slate-800 text-white"
              />
            </div>
            <div>
              <Label className="text-slate-300">Period End</Label>
              <Input
                type="date"
                value={periodEnd}
                onChange={(e) => setPeriodEnd(e.target.value)}
                className="border-slate-700 bg-slate-800 text-white"
              />
            </div>
            <Button
              onClick={calculateVAT}
              disabled={loading}
              className="bg-emerald-600 hover:bg-emerald-700"
            >
              {loading ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Calculating...
                </>
              ) : (
                'Calculate VAT Return'
              )}
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Current Return */}
      {currentReturn && (
        <Card className="border-slate-800 bg-slate-900/50">
          <CardHeader className="flex flex-row items-center justify-between">
            <div>
              <CardTitle className="text-white">
                VAT Return: {currentReturn.period_start} to{' '}
                {currentReturn.period_end}
              </CardTitle>
            </div>
            <Badge
              variant="outline"
              className={
                currentReturn.status === 'filed'
                  ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30'
                  : 'bg-amber-500/10 text-amber-400 border-amber-500/30'
              }
            >
              {currentReturn.status}
            </Badge>
          </CardHeader>
          <CardContent>
            <div className="space-y-2">
              {boxes.map((b) => (
                <div
                  key={b.box}
                  className={`flex items-center justify-between rounded-lg p-3 ${
                    b.highlight
                      ? 'bg-emerald-500/10 font-semibold'
                      : 'border border-slate-800'
                  }`}
                >
                  <span className="text-sm text-slate-300">
                    <span className="mr-2 text-slate-500">
                      Box {b.box}
                    </span>
                    {b.label}
                  </span>
                  <span
                    className={`text-sm ${
                      b.highlight ? 'text-emerald-400' : 'text-white'
                    }`}
                  >
                    {formatCurrency(b.value)}
                  </span>
                </div>
              ))}
            </div>
            {currentReturn.status === 'draft' && (
              <Button
                onClick={() => markAsFiled(currentReturn.id)}
                className="mt-4 w-full bg-emerald-600 hover:bg-emerald-700"
              >
                Mark as Filed
              </Button>
            )}
          </CardContent>
        </Card>
      )}

      {/* History */}
      <Card className="border-slate-800 bg-slate-900/50">
        <CardHeader>
          <CardTitle className="text-white">Previous Returns</CardTitle>
        </CardHeader>
        <CardContent>
          {returns.length === 0 ? (
            <p className="py-8 text-center text-slate-500">
              No VAT returns yet
            </p>
          ) : (
            <div className="space-y-2">
              {returns.map((r) => (
                <div
                  key={r.id}
                  className="flex cursor-pointer items-center justify-between rounded-lg border border-slate-800 p-3 hover:bg-slate-800/30"
                  onClick={() => setCurrentReturn(r)}
                >
                  <div className="flex items-center gap-3">
                    <FileText className="h-4 w-4 text-slate-500" />
                    <div>
                      <p className="text-sm text-white">
                        {r.period_start} to {r.period_end}
                      </p>
                      <p className="text-xs text-slate-500">
                        Net VAT: {formatCurrency(r.box5_net_vat)}
                      </p>
                    </div>
                  </div>
                  <Badge
                    variant="outline"
                    className={
                      r.status === 'filed'
                        ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30'
                        : 'bg-amber-500/10 text-amber-400 border-amber-500/30'
                    }
                  >
                    {r.status}
                  </Badge>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
