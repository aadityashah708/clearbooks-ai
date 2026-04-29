import { createClient } from '@/lib/supabase/server';
import { getClaudeClient, buildReportNarrativePrompt } from '@/lib/claude/client';
import {
  calculateProfitAndLoss,
  calculateBalanceSheet,
  calculateCashFlow,
} from '@/lib/accounting';
import { NextRequest, NextResponse } from 'next/server';

export async function POST(request: NextRequest) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { data: profile } = await supabase
    .from('users')
    .select('company_id, companies(name)')
    .eq('id', user.id)
    .single();

  if (!profile?.company_id) {
    return NextResponse.json({ error: 'No company found' }, { status: 400 });
  }

  const body = await request.json();
  const { type, period_start, period_end, include_narrative } = body;

  // Fetch all transaction lines with account info for the period
  const { data: lines, error } = await supabase
    .from('transaction_lines')
    .select(
      '*, account:accounts(*), transaction:transactions!inner(*)'
    )
    .gte('transaction.date', period_start)
    .lte('transaction.date', period_end);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  const periodStartDate = new Date(period_start);
  const periodEndDate = new Date(period_end);

  let reportData;
  switch (type) {
    case 'profit_loss':
      reportData = calculateProfitAndLoss(
        lines ?? [],
        periodStartDate,
        periodEndDate
      );
      break;
    case 'balance_sheet':
      reportData = calculateBalanceSheet(lines ?? [], periodEndDate);
      break;
    case 'cash_flow':
      reportData = calculateCashFlow(
        lines ?? [],
        periodStartDate,
        periodEndDate
      );
      break;
    default:
      return NextResponse.json(
        { error: 'Invalid report type' },
        { status: 400 }
      );
  }

  let narrative = null;
  if (include_narrative) {
    try {
      const claude = getClaudeClient();
      const companyRecord = profile.companies as unknown as { name: string };
      const companyName = companyRecord?.name ?? 'Company';
      const period = `${period_start} to ${period_end}`;

      const startTime = Date.now();
      const response = await claude.messages.create({
        model: 'claude-sonnet-4-20250514',
        max_tokens: 1500,
        messages: [
          {
            role: 'user',
            content: buildReportNarrativePrompt(
              companyName,
              period,
              JSON.stringify(reportData, null, 2)
            ),
          },
        ],
      });

      console.log(`Claude narrative: ${Date.now() - startTime}ms`);

      const textContent = response.content.find((c) => c.type === 'text');
      if (textContent && textContent.type === 'text') {
        narrative = textContent.text;
      }
    } catch (err) {
      console.error('Narrative generation failed:', err);
    }
  }

  return NextResponse.json({
    report_type: type,
    period: { start: period_start, end: period_end },
    data: reportData,
    narrative,
    generated_at: new Date().toISOString(),
  });
}
