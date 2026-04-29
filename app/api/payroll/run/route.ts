import { createClient } from '@/lib/supabase/server';
import { calculatePayroll } from '@/lib/accounting';
import type { Employee } from '@/types';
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
  const { period_start, period_end, pay_date } = body;

  // Fetch active employees
  const { data: employees, error: empError } = await supabase
    .from('employees')
    .select('*')
    .eq('company_id', profile.company_id)
    .eq('is_active', true);

  if (empError) {
    return NextResponse.json({ error: empError.message }, { status: 500 });
  }

  if (!employees || employees.length === 0) {
    return NextResponse.json(
      { error: 'No active employees found' },
      { status: 400 }
    );
  }

  // Calculate payroll for each employee
  const payslips = [];
  let totalGross = 0;
  let totalTax = 0;
  let totalNI = 0;
  let totalNet = 0;

  for (const emp of employees as Employee[]) {
    const periodsPerYear = emp.payment_frequency === 'monthly' ? 12 : 52;
    const grossPay = Math.round((emp.salary / periodsPerYear) * 100) / 100;

    // Get YTD figures from previous payslips this tax year
    const taxYearStart = new Date(
      new Date(period_start).getFullYear(),
      3,
      6
    ).toISOString().split('T')[0]; // UK tax year starts April 6

    const { data: previousPayslips } = await supabase
      .from('payslips')
      .select('*, payroll_run:payroll_runs!inner(*)')
      .eq('employee_id', emp.id)
      .gte('payroll_run.period_start', taxYearStart)
      .lt('payroll_run.period_start', period_start);

    const ytdGross =
      previousPayslips?.reduce((sum, p) => sum + Number(p.gross_pay), 0) ?? 0;
    const ytdTax =
      previousPayslips?.reduce((sum, p) => sum + Number(p.income_tax), 0) ?? 0;

    const calc = calculatePayroll(emp, grossPay, ytdGross, ytdTax);

    payslips.push({
      employee_id: emp.id,
      ...calc,
    });

    totalGross += calc.gross_pay;
    totalTax += calc.income_tax;
    totalNI += calc.employee_ni;
    totalNet += calc.net_pay;
  }

  // Create payroll run
  const { data: run, error: runError } = await supabase
    .from('payroll_runs')
    .insert({
      company_id: profile.company_id,
      period_start,
      period_end,
      pay_date,
      status: 'draft',
      total_gross: Math.round(totalGross * 100) / 100,
      total_tax: Math.round(totalTax * 100) / 100,
      total_ni: Math.round(totalNI * 100) / 100,
      total_net: Math.round(totalNet * 100) / 100,
    })
    .select()
    .single();

  if (runError) {
    return NextResponse.json({ error: runError.message }, { status: 500 });
  }

  // Create payslips
  const payslipRecords = payslips.map((p) => ({
    payroll_run_id: run.id,
    ...p,
  }));

  const { error: payslipError } = await supabase
    .from('payslips')
    .insert(payslipRecords);

  if (payslipError) {
    return NextResponse.json(
      { error: payslipError.message },
      { status: 500 }
    );
  }

  // Auto-create journal entries for payroll
  const { data: accounts } = await supabase
    .from('accounts')
    .select('id, code')
    .eq('company_id', profile.company_id);

  const salaryAccount = accounts?.find((a) => a.code === '6000');
  const payeAccount = accounts?.find((a) => a.code === '2200');
  const niAccount = accounts?.find((a) => a.code === '2300');
  const bankAccount = accounts?.find((a) => a.code === '1000');

  if (salaryAccount && payeAccount && niAccount && bankAccount) {
    const { data: txn } = await supabase
      .from('transactions')
      .insert({
        company_id: profile.company_id,
        date: pay_date,
        description: `Payroll - ${period_start} to ${period_end}`,
        source: 'manual',
        status: 'pending',
      })
      .select()
      .single();

    if (txn) {
      await supabase.from('transaction_lines').insert([
        {
          transaction_id: txn.id,
          account_id: salaryAccount.id,
          debit: Math.round(totalGross * 100) / 100,
          credit: 0,
          description: 'Gross salaries',
        },
        {
          transaction_id: txn.id,
          account_id: payeAccount.id,
          debit: 0,
          credit: Math.round(totalTax * 100) / 100,
          description: 'PAYE income tax',
        },
        {
          transaction_id: txn.id,
          account_id: niAccount.id,
          debit: 0,
          credit: Math.round(totalNI * 100) / 100,
          description: 'Employee NI',
        },
        {
          transaction_id: txn.id,
          account_id: bankAccount.id,
          debit: 0,
          credit: Math.round(totalNet * 100) / 100,
          description: 'Net pay',
        },
      ]);
    }
  }

  return NextResponse.json({
    ...run,
    payslips: payslipRecords,
  });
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
  const includePayslips = searchParams.get('include_payslips') === 'true';

  const query = supabase
    .from('payroll_runs')
    .select(
      includePayslips
        ? '*, payslips(*, employee:employees(*))'
        : '*'
    )
    .order('pay_date', { ascending: false });

  const { data, error } = await query;

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json(data);
}
