import type {
  TransactionLine,
  Employee,
  ProfitAndLossReport,
  BalanceSheetReport,
  CashFlowReport,
  VATReturnCalculation,
  PayslipCalculation,
  AccountBreakdown,
} from '@/types';

// UK Tax bands (2024/25)
export const TAX_BANDS = {
  personal_allowance: 12570,
  basic_rate_limit: 50270,
  higher_rate_limit: 125140,
  basic_rate: 0.20,
  higher_rate: 0.40,
  additional_rate: 0.45,
} as const;

// NI thresholds (2024/25)
export const NI_THRESHOLDS = {
  primary_threshold: 12570,
  upper_earnings_limit: 50270,
  employee_rate_1: 0.08,
  employee_rate_2: 0.02,
  employer_secondary_threshold: 9100,
  employer_rate: 0.138,
} as const;

// Standard UK VAT rates
export const VAT_RATES = {
  standard: 20,
  reduced: 5,
  zero: 0,
} as const;

function groupByAccount(lines: TransactionLine[]): AccountBreakdown[] {
  const map = new Map<string, AccountBreakdown>();
  for (const line of lines) {
    const key = line.account_id;
    const existing = map.get(key);
    const netAmount = line.debit - line.credit;
    if (existing) {
      existing.amount += netAmount;
    } else {
      map.set(key, {
        account_id: line.account_id,
        account_code: line.account?.code ?? '',
        account_name: line.account?.name ?? '',
        amount: netAmount,
      });
    }
  }
  return Array.from(map.values());
}

export function calculateProfitAndLoss(
  lines: TransactionLine[],
  periodStart: Date,
  periodEnd: Date
): ProfitAndLossReport {
  const periodLines = lines.filter((line) => {
    if (!line.account) return false;
    return true;
  });

  const incomeLines = periodLines.filter(
    (l) => l.account?.type === 'income'
  );
  const expenseLines = periodLines.filter(
    (l) => l.account?.type === 'expense'
  );

  const cosLines = expenseLines.filter(
    (l) => l.account?.subtype === 'cost_of_sales'
  );
  const opexLines = expenseLines.filter(
    (l) => l.account?.subtype !== 'cost_of_sales'
  );

  // Income: credits increase income, debits decrease
  const revenueTotal = incomeLines.reduce(
    (sum, l) => sum + (l.credit - l.debit),
    0
  );
  const cosTotal = cosLines.reduce(
    (sum, l) => sum + (l.debit - l.credit),
    0
  );
  const opexTotal = opexLines.reduce(
    (sum, l) => sum + (l.debit - l.credit),
    0
  );

  const grossProfit = revenueTotal - cosTotal;
  const operatingProfit = grossProfit - opexTotal;
  const netProfit = operatingProfit;

  return {
    period: {
      start: periodStart.toISOString().split('T')[0],
      end: periodEnd.toISOString().split('T')[0],
    },
    revenue: {
      total: revenueTotal,
      breakdown: groupByAccount(incomeLines).map((b) => ({
        ...b,
        amount: Math.abs(b.amount),
      })),
    },
    cost_of_sales: {
      total: cosTotal,
      breakdown: groupByAccount(cosLines),
    },
    gross_profit: grossProfit,
    gross_margin: revenueTotal > 0 ? (grossProfit / revenueTotal) * 100 : 0,
    operating_expenses: {
      total: opexTotal,
      breakdown: groupByAccount(opexLines),
    },
    operating_profit: operatingProfit,
    net_profit: netProfit,
    net_margin: revenueTotal > 0 ? (netProfit / revenueTotal) * 100 : 0,
  };
}

export function calculateBalanceSheet(
  lines: TransactionLine[],
  _asOf: Date
): BalanceSheetReport {
  const assetLines = lines.filter((l) => l.account?.type === 'asset');
  const liabilityLines = lines.filter(
    (l) => l.account?.type === 'liability'
  );
  const equityLines = lines.filter((l) => l.account?.type === 'equity');

  const currentAssets = assetLines.filter(
    (l) => l.account?.subtype === 'current' || !l.account?.subtype
  );
  const nonCurrentAssets = assetLines.filter(
    (l) => l.account?.subtype === 'non_current'
  );

  const currentLiabilities = liabilityLines.filter(
    (l) => l.account?.subtype === 'current' || !l.account?.subtype
  );
  const nonCurrentLiabilities = liabilityLines.filter(
    (l) => l.account?.subtype === 'non_current'
  );

  // Assets: debits increase, credits decrease
  const currentAssetsTotal = currentAssets.reduce(
    (sum, l) => sum + (l.debit - l.credit),
    0
  );
  const nonCurrentAssetsTotal = nonCurrentAssets.reduce(
    (sum, l) => sum + (l.debit - l.credit),
    0
  );

  // Liabilities: credits increase, debits decrease
  const currentLiabTotal = currentLiabilities.reduce(
    (sum, l) => sum + (l.credit - l.debit),
    0
  );
  const nonCurrentLiabTotal = nonCurrentLiabilities.reduce(
    (sum, l) => sum + (l.credit - l.debit),
    0
  );

  // Equity: credits increase, debits decrease
  const equityTotal = equityLines.reduce(
    (sum, l) => sum + (l.credit - l.debit),
    0
  );

  return {
    as_of: _asOf.toISOString().split('T')[0],
    assets: {
      current: {
        total: currentAssetsTotal,
        breakdown: groupByAccount(currentAssets),
      },
      non_current: {
        total: nonCurrentAssetsTotal,
        breakdown: groupByAccount(nonCurrentAssets),
      },
      total: currentAssetsTotal + nonCurrentAssetsTotal,
    },
    liabilities: {
      current: {
        total: currentLiabTotal,
        breakdown: groupByAccount(currentLiabilities),
      },
      non_current: {
        total: nonCurrentLiabTotal,
        breakdown: groupByAccount(nonCurrentLiabilities),
      },
      total: currentLiabTotal + nonCurrentLiabTotal,
    },
    equity: {
      total: equityTotal,
      breakdown: groupByAccount(equityLines),
    },
  };
}

export function calculateCashFlow(
  lines: TransactionLine[],
  periodStart: Date,
  periodEnd: Date
): CashFlowReport {
  // Cash flow from operations — income and expense account movements
  const operatingLines = lines.filter(
    (l) =>
      l.account?.type === 'income' ||
      l.account?.type === 'expense'
  );
  // Cash flow from investing — non-current asset movements
  const investingLines = lines.filter(
    (l) =>
      l.account?.type === 'asset' && l.account?.subtype === 'non_current'
  );
  // Cash flow from financing — equity and non-current liability movements
  const financingLines = lines.filter(
    (l) =>
      l.account?.type === 'equity' ||
      (l.account?.type === 'liability' &&
        l.account?.subtype === 'non_current')
  );

  const operatingTotal = operatingLines.reduce(
    (sum, l) => sum + (l.credit - l.debit),
    0
  );
  const investingTotal = investingLines.reduce(
    (sum, l) => sum + (l.credit - l.debit),
    0
  );
  const financingTotal = financingLines.reduce(
    (sum, l) => sum + (l.credit - l.debit),
    0
  );

  const netChange = operatingTotal + investingTotal + financingTotal;

  return {
    period: {
      start: periodStart.toISOString().split('T')[0],
      end: periodEnd.toISOString().split('T')[0],
    },
    operating: {
      total: operatingTotal,
      breakdown: groupByAccount(operatingLines),
    },
    investing: {
      total: investingTotal,
      breakdown: groupByAccount(investingLines),
    },
    financing: {
      total: financingTotal,
      breakdown: groupByAccount(financingLines),
    },
    net_change: netChange,
    opening_balance: 0,
    closing_balance: netChange,
  };
}

export function calculateVATReturn(
  lines: TransactionLine[],
  _periodStart?: Date,
  _periodEnd?: Date
): VATReturnCalculation {
  const salesLines = lines.filter((l) => l.account?.type === 'income');
  const purchaseLines = lines.filter((l) => l.account?.type === 'expense');

  // Box 1: VAT due on sales
  const box1 = salesLines.reduce(
    (sum, l) => sum + (l.vat_amount ?? 0),
    0
  );

  // Box 2: VAT due on acquisitions from EU (simplified — 0 for now)
  const box2 = 0;

  // Box 3: Total VAT due (Box 1 + Box 2)
  const box3 = box1 + box2;

  // Box 4: VAT reclaimed on purchases
  const box4 = purchaseLines.reduce(
    (sum, l) => sum + (l.vat_amount ?? 0),
    0
  );

  // Box 5: Net VAT to pay or reclaim (Box 3 - Box 4)
  const box5 = box3 - box4;

  // Box 6: Total sales excluding VAT
  const box6 = salesLines.reduce(
    (sum, l) => sum + (l.credit - l.debit),
    0
  );

  // Box 7: Total purchases excluding VAT
  const box7 = purchaseLines.reduce(
    (sum, l) => sum + (l.debit - l.credit),
    0
  );

  return {
    box1_vat_due_sales: Math.round(box1 * 100) / 100,
    box2_vat_due_acquisitions: box2,
    box3_total_vat_due: Math.round(box3 * 100) / 100,
    box4_vat_reclaimed: Math.round(box4 * 100) / 100,
    box5_net_vat: Math.round(box5 * 100) / 100,
    box6_total_sales: Math.round(box6 * 100) / 100,
    box7_total_purchases: Math.round(box7 * 100) / 100,
  };
}

export function calculateAnnualTax(annualGross: number): number {
  if (annualGross <= TAX_BANDS.personal_allowance) return 0;

  let tax = 0;

  // Personal allowance tapers for income over £100,000
  let personalAllowance = TAX_BANDS.personal_allowance;
  if (annualGross > 100000) {
    personalAllowance = Math.max(
      0,
      TAX_BANDS.personal_allowance - (annualGross - 100000) / 2
    );
  }

  const taxable = annualGross - personalAllowance;

  if (taxable <= 0) return 0;

  // Basic rate band
  const basicBand = Math.min(
    taxable,
    TAX_BANDS.basic_rate_limit - TAX_BANDS.personal_allowance
  );
  tax += basicBand * TAX_BANDS.basic_rate;

  // Higher rate band
  if (taxable > TAX_BANDS.basic_rate_limit - TAX_BANDS.personal_allowance) {
    const higherBand = Math.min(
      taxable - (TAX_BANDS.basic_rate_limit - TAX_BANDS.personal_allowance),
      TAX_BANDS.higher_rate_limit - TAX_BANDS.basic_rate_limit
    );
    tax += higherBand * TAX_BANDS.higher_rate;
  }

  // Additional rate
  if (taxable > TAX_BANDS.higher_rate_limit - personalAllowance) {
    const additionalBand =
      taxable - (TAX_BANDS.higher_rate_limit - personalAllowance);
    tax += additionalBand * TAX_BANDS.additional_rate;
  }

  return Math.round(tax * 100) / 100;
}

export function calculateAnnualNI(annualGross: number): number {
  if (annualGross <= NI_THRESHOLDS.primary_threshold) return 0;

  let ni = 0;

  // Rate 1: 8% between primary threshold and upper earnings limit
  const band1 = Math.min(
    Math.max(annualGross - NI_THRESHOLDS.primary_threshold, 0),
    NI_THRESHOLDS.upper_earnings_limit - NI_THRESHOLDS.primary_threshold
  );
  ni += band1 * NI_THRESHOLDS.employee_rate_1;

  // Rate 2: 2% above upper earnings limit
  if (annualGross > NI_THRESHOLDS.upper_earnings_limit) {
    ni +=
      (annualGross - NI_THRESHOLDS.upper_earnings_limit) *
      NI_THRESHOLDS.employee_rate_2;
  }

  return Math.round(ni * 100) / 100;
}

export function calculateEmployerNI(annualGross: number): number {
  if (annualGross <= NI_THRESHOLDS.employer_secondary_threshold) return 0;

  return (
    Math.round(
      (annualGross - NI_THRESHOLDS.employer_secondary_threshold) *
        NI_THRESHOLDS.employer_rate *
        100
    ) / 100
  );
}

export function calculatePayroll(
  employee: Employee,
  grossPay: number,
  ytdGross: number,
  ytdTax: number
): PayslipCalculation {
  const annualSalary = employee.salary;
  const periodsPerYear = employee.payment_frequency === 'monthly' ? 12 : 52;

  // Cumulative basis tax calculation
  const newYtdGross = ytdGross + grossPay;
  const periodNumber = Math.ceil(newYtdGross / (annualSalary / periodsPerYear));
  const cumulativeAllowance =
    (TAX_BANDS.personal_allowance / periodsPerYear) * periodNumber;

  // Calculate cumulative tax due
  const cumulativeTaxableIncome = Math.max(0, newYtdGross - cumulativeAllowance);
  let cumulativeTax = 0;

  const annualBasicBand =
    TAX_BANDS.basic_rate_limit - TAX_BANDS.personal_allowance;
  const periodBasicBand = (annualBasicBand / periodsPerYear) * periodNumber;

  if (cumulativeTaxableIncome <= periodBasicBand) {
    cumulativeTax = cumulativeTaxableIncome * TAX_BANDS.basic_rate;
  } else {
    cumulativeTax = periodBasicBand * TAX_BANDS.basic_rate;
    const higherIncome = cumulativeTaxableIncome - periodBasicBand;
    cumulativeTax += higherIncome * TAX_BANDS.higher_rate;
  }

  const incomeTax = Math.max(
    0,
    Math.round((cumulativeTax - ytdTax) * 100) / 100
  );

  // NI on this period's gross
  const annualEquivalent = grossPay * periodsPerYear;
  const annualNI = calculateAnnualNI(annualEquivalent);
  const employeeNI = Math.round((annualNI / periodsPerYear) * 100) / 100;

  const annualEmployerNI = calculateEmployerNI(annualEquivalent);
  const employerNI =
    Math.round((annualEmployerNI / periodsPerYear) * 100) / 100;

  const netPay = Math.round((grossPay - incomeTax - employeeNI) * 100) / 100;

  return {
    gross_pay: grossPay,
    income_tax: incomeTax,
    employee_ni: employeeNI,
    employer_ni: employerNI,
    net_pay: netPay,
    ytd_gross: Math.round(newYtdGross * 100) / 100,
    ytd_tax: Math.round((ytdTax + incomeTax) * 100) / 100,
  };
}

// Default chart of accounts for new companies
export const DEFAULT_CHART_OF_ACCOUNTS = [
  // Assets
  { code: '1000', name: 'Cash at Bank', type: 'asset', subtype: 'current' },
  { code: '1010', name: 'Petty Cash', type: 'asset', subtype: 'current' },
  { code: '1100', name: 'Accounts Receivable', type: 'asset', subtype: 'current' },
  { code: '1200', name: 'Prepayments', type: 'asset', subtype: 'current' },
  { code: '1500', name: 'Office Equipment', type: 'asset', subtype: 'non_current' },
  { code: '1510', name: 'Computer Equipment', type: 'asset', subtype: 'non_current' },
  // Liabilities
  { code: '2000', name: 'Accounts Payable', type: 'liability', subtype: 'current' },
  { code: '2100', name: 'VAT Payable', type: 'liability', subtype: 'current' },
  { code: '2200', name: 'PAYE Payable', type: 'liability', subtype: 'current' },
  { code: '2300', name: 'NI Payable', type: 'liability', subtype: 'current' },
  { code: '2500', name: 'Bank Loan', type: 'liability', subtype: 'non_current' },
  // Equity
  { code: '3000', name: 'Share Capital', type: 'equity', subtype: null },
  { code: '3100', name: 'Retained Earnings', type: 'equity', subtype: null },
  // Income
  { code: '4000', name: 'Sales Revenue', type: 'income', subtype: null },
  { code: '4100', name: 'Service Revenue', type: 'income', subtype: null },
  { code: '4200', name: 'Other Income', type: 'income', subtype: null },
  // Expenses
  { code: '5000', name: 'Cost of Goods Sold', type: 'expense', subtype: 'cost_of_sales' },
  { code: '6000', name: 'Salaries & Wages', type: 'expense', subtype: null },
  { code: '6010', name: 'Employer NI', type: 'expense', subtype: null },
  { code: '6100', name: 'Rent', type: 'expense', subtype: null },
  { code: '6200', name: 'Utilities', type: 'expense', subtype: null },
  { code: '6300', name: 'Office Supplies', type: 'expense', subtype: null },
  { code: '6400', name: 'Marketing', type: 'expense', subtype: null },
  { code: '6500', name: 'Professional Fees', type: 'expense', subtype: null },
  { code: '6600', name: 'Insurance', type: 'expense', subtype: null },
  { code: '6700', name: 'Travel & Subsistence', type: 'expense', subtype: null },
  { code: '6800', name: 'Telephone & Internet', type: 'expense', subtype: null },
  { code: '6900', name: 'Bank Charges', type: 'expense', subtype: null },
  { code: '7000', name: 'Depreciation', type: 'expense', subtype: null },
  { code: '7100', name: 'Miscellaneous Expenses', type: 'expense', subtype: null },
] as const;
