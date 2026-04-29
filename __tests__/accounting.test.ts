import {
  calculateProfitAndLoss,
  calculateBalanceSheet,
  calculateCashFlow,
  calculateVATReturn,
  calculatePayroll,
  calculateAnnualTax,
  calculateAnnualNI,
  calculateEmployerNI,
  TAX_BANDS,
  NI_THRESHOLDS,
} from '@/lib/accounting';
import type { TransactionLine, Employee, Account } from '@/types';

function makeAccount(overrides: Partial<Account> = {}): Account {
  return {
    id: 'acc-1',
    company_id: 'comp-1',
    code: '4000',
    name: 'Sales Revenue',
    type: 'income',
    subtype: null,
    is_system: false,
    created_at: '2024-01-01',
    ...overrides,
  };
}

function makeLine(overrides: Partial<TransactionLine> & { account?: Partial<Account> } = {}): TransactionLine {
  const { account: accountOverrides, ...rest } = overrides;
  return {
    id: 'line-1',
    transaction_id: 'txn-1',
    account_id: 'acc-1',
    debit: 0,
    credit: 0,
    description: null,
    vat_rate: null,
    vat_amount: null,
    account: makeAccount(accountOverrides),
    ...rest,
  };
}

function makeEmployee(overrides: Partial<Employee> = {}): Employee {
  return {
    id: 'emp-1',
    company_id: 'comp-1',
    full_name: 'John Smith',
    email: 'john@example.com',
    national_insurance_number: null,
    tax_code: '1257L',
    salary: 36000,
    payment_frequency: 'monthly',
    start_date: '2024-01-01',
    end_date: null,
    is_active: true,
    ...overrides,
  };
}

// ---------- Tax Calculations ----------

describe('calculateAnnualTax', () => {
  it('returns 0 for income below personal allowance', () => {
    expect(calculateAnnualTax(10000)).toBe(0);
    expect(calculateAnnualTax(12570)).toBe(0);
  });

  it('calculates basic rate tax correctly', () => {
    // £20,000 -> taxable = 20000 - 12570 = 7430 -> tax = 7430 * 0.20 = 1486
    expect(calculateAnnualTax(20000)).toBe(1486);
  });

  it('calculates tax for £30,000 salary', () => {
    // taxable = 30000 - 12570 = 17430 -> tax = 17430 * 0.20 = 3486
    expect(calculateAnnualTax(30000)).toBe(3486);
  });

  it('calculates tax at basic rate limit', () => {
    // £50,270 -> taxable = 50270 - 12570 = 37700 -> tax = 37700 * 0.20 = 7540
    expect(calculateAnnualTax(50270)).toBe(7540);
  });

  it('calculates higher rate tax', () => {
    // £60,000 -> basic = 37700 * 0.20 = 7540, higher = 9730 * 0.40 = 3892
    expect(calculateAnnualTax(60000)).toBe(7540 + 3892);
  });

  it('handles personal allowance taper above £100,000', () => {
    // £120,000 -> PA reduces by (120000-100000)/2 = 10000 -> PA = 2570
    // taxable = 120000 - 2570 = 117430
    const tax = calculateAnnualTax(120000);
    expect(tax).toBeGreaterThan(calculateAnnualTax(100000));
  });

  it('returns 0 for zero income', () => {
    expect(calculateAnnualTax(0)).toBe(0);
  });
});

// ---------- NI Calculations ----------

describe('calculateAnnualNI', () => {
  it('returns 0 for income below primary threshold', () => {
    expect(calculateAnnualNI(10000)).toBe(0);
    expect(calculateAnnualNI(12570)).toBe(0);
  });

  it('calculates NI for £30,000 salary', () => {
    // Band 1: (30000 - 12570) * 0.08 = 17430 * 0.08 = 1394.40
    expect(calculateAnnualNI(30000)).toBe(1394.4);
  });

  it('calculates NI at upper earnings limit', () => {
    // Band 1: (50270 - 12570) * 0.08 = 37700 * 0.08 = 3016
    expect(calculateAnnualNI(50270)).toBe(3016);
  });

  it('calculates NI above upper earnings limit', () => {
    // Band 1: 37700 * 0.08 = 3016, Band 2: (60000-50270) * 0.02 = 194.6
    expect(calculateAnnualNI(60000)).toBe(3016 + 194.6);
  });

  it('returns 0 for zero income', () => {
    expect(calculateAnnualNI(0)).toBe(0);
  });
});

describe('calculateEmployerNI', () => {
  it('returns 0 below secondary threshold', () => {
    expect(calculateEmployerNI(9000)).toBe(0);
    expect(calculateEmployerNI(9100)).toBe(0);
  });

  it('calculates employer NI correctly', () => {
    // (36000 - 9100) * 0.138 = 26900 * 0.138 = 3712.20
    expect(calculateEmployerNI(36000)).toBe(3712.2);
  });
});

// ---------- Payroll ----------

describe('calculatePayroll', () => {
  it('calculates monthly payroll for basic rate employee', () => {
    const employee = makeEmployee({ salary: 36000 });
    const result = calculatePayroll(employee, 3000, 0, 0);

    expect(result.gross_pay).toBe(3000);
    expect(result.net_pay).toBeLessThan(result.gross_pay);
    expect(result.income_tax).toBeGreaterThan(0);
    expect(result.employee_ni).toBeGreaterThan(0);
    expect(result.employer_ni).toBeGreaterThan(0);
    expect(result.ytd_gross).toBe(3000);
  });

  it('calculates payroll with YTD context', () => {
    const employee = makeEmployee({ salary: 36000 });
    const result = calculatePayroll(employee, 3000, 3000, 390);

    expect(result.ytd_gross).toBe(6000);
    expect(result.ytd_tax).toBeGreaterThan(390);
  });

  it('handles employee below personal allowance', () => {
    const employee = makeEmployee({ salary: 12000 });
    const result = calculatePayroll(employee, 1000, 0, 0);

    expect(result.gross_pay).toBe(1000);
    expect(result.income_tax).toBe(0);
    expect(result.employee_ni).toBe(0);
    expect(result.net_pay).toBe(1000);
  });

  it('handles weekly paid employee', () => {
    const employee = makeEmployee({
      salary: 26000,
      payment_frequency: 'weekly',
    });
    const weeklyPay = 26000 / 52;
    const result = calculatePayroll(employee, weeklyPay, 0, 0);

    expect(result.gross_pay).toBe(weeklyPay);
    expect(result.net_pay).toBeLessThanOrEqual(result.gross_pay);
  });

  it('net pay equals gross minus tax minus NI', () => {
    const employee = makeEmployee({ salary: 48000 });
    const result = calculatePayroll(employee, 4000, 0, 0);

    const expected = Math.round((result.gross_pay - result.income_tax - result.employee_ni) * 100) / 100;
    expect(result.net_pay).toBe(expected);
  });
});

// ---------- P&L ----------

describe('calculateProfitAndLoss', () => {
  it('calculates basic P&L correctly', () => {
    const lines: TransactionLine[] = [
      makeLine({
        id: 'l1',
        credit: 10000,
        debit: 0,
        account: { type: 'income', name: 'Sales Revenue' },
      }),
      makeLine({
        id: 'l2',
        credit: 0,
        debit: 3000,
        account: {
          type: 'expense',
          subtype: 'cost_of_sales',
          name: 'COGS',
        },
      }),
      makeLine({
        id: 'l3',
        credit: 0,
        debit: 2000,
        account: { type: 'expense', name: 'Rent' },
      }),
    ];

    const result = calculateProfitAndLoss(
      lines,
      new Date('2024-01-01'),
      new Date('2024-12-31')
    );

    expect(result.revenue.total).toBe(10000);
    expect(result.cost_of_sales.total).toBe(3000);
    expect(result.gross_profit).toBe(7000);
    expect(result.operating_expenses.total).toBe(2000);
    expect(result.net_profit).toBe(5000);
    expect(result.net_margin).toBe(50);
  });

  it('returns zeros for empty transactions', () => {
    const result = calculateProfitAndLoss(
      [],
      new Date('2024-01-01'),
      new Date('2024-12-31')
    );

    expect(result.revenue.total).toBe(0);
    expect(result.gross_profit).toBe(0);
    expect(result.net_profit).toBe(0);
    expect(result.net_margin).toBe(0);
  });

  it('calculates gross margin correctly', () => {
    const lines: TransactionLine[] = [
      makeLine({
        id: 'l1',
        credit: 20000,
        debit: 0,
        account: { type: 'income' },
      }),
      makeLine({
        id: 'l2',
        credit: 0,
        debit: 8000,
        account: { type: 'expense', subtype: 'cost_of_sales' },
      }),
    ];

    const result = calculateProfitAndLoss(
      lines,
      new Date('2024-01-01'),
      new Date('2024-12-31')
    );

    expect(result.gross_margin).toBe(60);
  });

  it('handles multiple income accounts', () => {
    const lines: TransactionLine[] = [
      makeLine({
        id: 'l1',
        account_id: 'a1',
        credit: 5000,
        debit: 0,
        account: { id: 'a1', type: 'income', name: 'Sales', code: '4000' },
      }),
      makeLine({
        id: 'l2',
        account_id: 'a2',
        credit: 3000,
        debit: 0,
        account: { id: 'a2', type: 'income', name: 'Services', code: '4100' },
      }),
    ];

    const result = calculateProfitAndLoss(
      lines,
      new Date('2024-01-01'),
      new Date('2024-12-31')
    );

    expect(result.revenue.total).toBe(8000);
    expect(result.revenue.breakdown.length).toBe(2);
  });
});

// ---------- Balance Sheet ----------

describe('calculateBalanceSheet', () => {
  it('calculates basic balance sheet', () => {
    const lines: TransactionLine[] = [
      makeLine({
        id: 'l1',
        debit: 50000,
        credit: 0,
        account: { type: 'asset', subtype: 'current', name: 'Cash' },
      }),
      makeLine({
        id: 'l2',
        debit: 0,
        credit: 20000,
        account: { type: 'liability', subtype: 'current', name: 'AP' },
      }),
      makeLine({
        id: 'l3',
        debit: 0,
        credit: 30000,
        account: { type: 'equity', name: 'Share Capital' },
      }),
    ];

    const result = calculateBalanceSheet(lines, new Date('2024-12-31'));

    expect(result.assets.total).toBe(50000);
    expect(result.liabilities.total).toBe(20000);
    expect(result.equity.total).toBe(30000);
    // Assets = Liabilities + Equity
    expect(result.assets.total).toBe(
      result.liabilities.total + result.equity.total
    );
  });

  it('separates current and non-current assets', () => {
    const lines: TransactionLine[] = [
      makeLine({
        id: 'l1',
        debit: 10000,
        credit: 0,
        account: { type: 'asset', subtype: 'current', name: 'Cash' },
      }),
      makeLine({
        id: 'l2',
        debit: 25000,
        credit: 0,
        account: { type: 'asset', subtype: 'non_current', name: 'Equipment' },
      }),
    ];

    const result = calculateBalanceSheet(lines, new Date('2024-12-31'));

    expect(result.assets.current.total).toBe(10000);
    expect(result.assets.non_current.total).toBe(25000);
    expect(result.assets.total).toBe(35000);
  });

  it('returns zeros for empty data', () => {
    const result = calculateBalanceSheet([], new Date('2024-12-31'));

    expect(result.assets.total).toBe(0);
    expect(result.liabilities.total).toBe(0);
    expect(result.equity.total).toBe(0);
  });
});

// ---------- Cash Flow ----------

describe('calculateCashFlow', () => {
  it('calculates operating cash flow from income/expenses', () => {
    const lines: TransactionLine[] = [
      makeLine({
        id: 'l1',
        credit: 15000,
        debit: 0,
        account: { type: 'income', name: 'Revenue' },
      }),
      makeLine({
        id: 'l2',
        debit: 5000,
        credit: 0,
        account: { type: 'expense', name: 'Rent' },
      }),
    ];

    const result = calculateCashFlow(
      lines,
      new Date('2024-01-01'),
      new Date('2024-12-31')
    );

    expect(result.operating.total).toBe(10000);
    expect(result.net_change).toBe(10000);
  });

  it('calculates investing cash flow from non-current assets', () => {
    const lines: TransactionLine[] = [
      makeLine({
        id: 'l1',
        debit: 8000,
        credit: 0,
        account: { type: 'asset', subtype: 'non_current', name: 'Equipment' },
      }),
    ];

    const result = calculateCashFlow(
      lines,
      new Date('2024-01-01'),
      new Date('2024-12-31')
    );

    expect(result.investing.total).toBe(-8000);
  });

  it('returns zeros for empty data', () => {
    const result = calculateCashFlow(
      [],
      new Date('2024-01-01'),
      new Date('2024-12-31')
    );

    expect(result.operating.total).toBe(0);
    expect(result.investing.total).toBe(0);
    expect(result.financing.total).toBe(0);
    expect(result.net_change).toBe(0);
  });
});

// ---------- VAT Return ----------

describe('calculateVATReturn', () => {
  it('calculates VAT return correctly', () => {
    const lines: TransactionLine[] = [
      makeLine({
        id: 'l1',
        credit: 1000,
        debit: 0,
        vat_amount: 200,
        vat_rate: 20,
        account: { type: 'income', name: 'Sales' },
      }),
      makeLine({
        id: 'l2',
        debit: 500,
        credit: 0,
        vat_amount: 100,
        vat_rate: 20,
        account: { type: 'expense', name: 'Supplies' },
      }),
    ];

    const result = calculateVATReturn(
      lines,
      new Date('2024-01-01'),
      new Date('2024-03-31')
    );

    expect(result.box1_vat_due_sales).toBe(200);
    expect(result.box4_vat_reclaimed).toBe(100);
    expect(result.box5_net_vat).toBe(100);
    expect(result.box6_total_sales).toBe(1000);
    expect(result.box7_total_purchases).toBe(500);
    expect(result.box3_total_vat_due).toBe(200);
  });

  it('handles zero VAT amounts', () => {
    const lines: TransactionLine[] = [
      makeLine({
        id: 'l1',
        credit: 1000,
        debit: 0,
        vat_amount: null,
        account: { type: 'income', name: 'Sales' },
      }),
    ];

    const result = calculateVATReturn(
      lines,
      new Date('2024-01-01'),
      new Date('2024-03-31')
    );

    expect(result.box1_vat_due_sales).toBe(0);
    expect(result.box5_net_vat).toBe(0);
    expect(result.box6_total_sales).toBe(1000);
  });

  it('returns all zeros for empty data', () => {
    const result = calculateVATReturn(
      [],
      new Date('2024-01-01'),
      new Date('2024-03-31')
    );

    expect(result.box1_vat_due_sales).toBe(0);
    expect(result.box3_total_vat_due).toBe(0);
    expect(result.box5_net_vat).toBe(0);
    expect(result.box6_total_sales).toBe(0);
    expect(result.box7_total_purchases).toBe(0);
  });

  it('box3 equals box1 + box2', () => {
    const lines: TransactionLine[] = [
      makeLine({
        id: 'l1',
        credit: 5000,
        debit: 0,
        vat_amount: 1000,
        account: { type: 'income' },
      }),
    ];

    const result = calculateVATReturn(
      lines,
      new Date('2024-01-01'),
      new Date('2024-03-31')
    );

    expect(result.box3_total_vat_due).toBe(
      result.box1_vat_due_sales + result.box2_vat_due_acquisitions
    );
  });

  it('box5 equals box3 - box4', () => {
    const lines: TransactionLine[] = [
      makeLine({
        id: 'l1',
        credit: 5000,
        debit: 0,
        vat_amount: 1000,
        account: { type: 'income' },
      }),
      makeLine({
        id: 'l2',
        debit: 2000,
        credit: 0,
        vat_amount: 400,
        account: { type: 'expense' },
      }),
    ];

    const result = calculateVATReturn(
      lines,
      new Date('2024-01-01'),
      new Date('2024-03-31')
    );

    expect(result.box5_net_vat).toBe(
      result.box3_total_vat_due - result.box4_vat_reclaimed
    );
  });
});

// ---------- Constants ----------

describe('Tax constants', () => {
  it('has correct 2024/25 tax bands', () => {
    expect(TAX_BANDS.personal_allowance).toBe(12570);
    expect(TAX_BANDS.basic_rate_limit).toBe(50270);
    expect(TAX_BANDS.higher_rate_limit).toBe(125140);
    expect(TAX_BANDS.basic_rate).toBe(0.20);
    expect(TAX_BANDS.higher_rate).toBe(0.40);
    expect(TAX_BANDS.additional_rate).toBe(0.45);
  });

  it('has correct 2024/25 NI thresholds', () => {
    expect(NI_THRESHOLDS.primary_threshold).toBe(12570);
    expect(NI_THRESHOLDS.upper_earnings_limit).toBe(50270);
    expect(NI_THRESHOLDS.employee_rate_1).toBe(0.08);
    expect(NI_THRESHOLDS.employee_rate_2).toBe(0.02);
  });
});
