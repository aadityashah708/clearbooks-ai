import Link from 'next/link';
import { Button } from '@/components/ui/button';

export default function HomePage() {
  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-950 via-slate-900 to-slate-950">
      {/* Header */}
      <header className="border-b border-slate-800">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-6 py-4">
          <div className="flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-500 font-bold text-white">
              C
            </div>
            <span className="text-xl font-semibold text-white">
              ClearBooks AI
            </span>
          </div>
          <div className="flex items-center gap-4">
            <Link href="/login">
              <Button variant="ghost" className="text-slate-300">
                Log in
              </Button>
            </Link>
            <Link href="/signup">
              <Button className="bg-emerald-600 hover:bg-emerald-700">
                Start Free Trial
              </Button>
            </Link>
          </div>
        </div>
      </header>

      {/* Hero */}
      <main className="mx-auto max-w-7xl px-6">
        <div className="flex min-h-[80vh] flex-col items-center justify-center text-center">
          <div className="mb-4 inline-flex rounded-full border border-emerald-500/30 bg-emerald-500/10 px-4 py-1.5 text-sm text-emerald-400">
            AI-Powered Accounting Platform
          </div>
          <h1 className="mb-6 max-w-4xl text-5xl font-bold leading-tight text-white md:text-7xl">
            Your ACCA Accountant,{' '}
            <span className="text-emerald-400">powered by AI</span>
          </h1>
          <p className="mb-10 max-w-2xl text-lg text-slate-400">
            Automate bookkeeping, reconciliation, VAT returns, payroll, and
            financial statements. Get expert financial insights in plain
            English — at 1/10th the cost of an in-house accountant.
          </p>
          <div className="flex gap-4">
            <Link href="/signup">
              <Button
                size="lg"
                className="bg-emerald-600 px-8 text-lg hover:bg-emerald-700"
              >
                Get Started — $199/mo
              </Button>
            </Link>
            <Link href="/login">
              <Button
                size="lg"
                variant="outline"
                className="border-slate-700 px-8 text-lg text-slate-300 hover:bg-slate-800"
              >
                View Demo
              </Button>
            </Link>
          </div>

          {/* Feature cards */}
          <div className="mt-20 grid w-full gap-6 md:grid-cols-3">
            {[
              {
                title: 'Document OCR',
                desc: 'Upload invoices & receipts — AI extracts and categorizes automatically',
                icon: '📄',
              },
              {
                title: 'Bank Reconciliation',
                desc: 'Connect bank feeds and auto-match transactions with AI suggestions',
                icon: '🏦',
              },
              {
                title: 'Financial Reports',
                desc: 'P&L, Balance Sheet, Cash Flow with AI-written management commentary',
                icon: '📊',
              },
              {
                title: 'VAT Returns',
                desc: 'Auto-calculate HMRC-compliant VAT returns with one click',
                icon: '🧾',
              },
              {
                title: 'Payroll',
                desc: 'Run UK PAYE payroll with automatic tax and NI calculations',
                icon: '💰',
              },
              {
                title: 'Ask AI',
                desc: 'Ask plain-English questions about your finances and get instant answers',
                icon: '🤖',
              },
            ].map((feature) => (
              <div
                key={feature.title}
                className="rounded-xl border border-slate-800 bg-slate-900/50 p-6 text-left transition-colors hover:border-emerald-500/30"
              >
                <div className="mb-3 text-3xl">{feature.icon}</div>
                <h3 className="mb-2 text-lg font-semibold text-white">
                  {feature.title}
                </h3>
                <p className="text-sm text-slate-400">{feature.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </main>
    </div>
  );
}
