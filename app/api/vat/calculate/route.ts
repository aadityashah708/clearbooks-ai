import { createClient } from '@/lib/supabase/server';
import { calculateVATReturn } from '@/lib/accounting';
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
    .select('company_id')
    .eq('id', user.id)
    .single();

  if (!profile?.company_id) {
    return NextResponse.json({ error: 'No company found' }, { status: 400 });
  }

  const body = await request.json();
  const { period_start, period_end } = body;

  // Fetch transaction lines with VAT data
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

  const vatReturn = calculateVATReturn(
    lines ?? [],
    new Date(period_start),
    new Date(period_end)
  );

  // Save VAT return
  const { data: savedReturn, error: saveError } = await supabase
    .from('vat_returns')
    .insert({
      company_id: profile.company_id,
      period_start,
      period_end,
      ...vatReturn,
      status: 'draft',
    })
    .select()
    .single();

  if (saveError) {
    return NextResponse.json({ error: saveError.message }, { status: 500 });
  }

  return NextResponse.json(savedReturn);
}

export async function GET(request: NextRequest) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const status = searchParams.get('status');

  let query = supabase
    .from('vat_returns')
    .select('*')
    .order('period_end', { ascending: false });

  if (status) {
    query = query.eq('status', status);
  }

  const { data, error } = await query;

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json(data);
}
