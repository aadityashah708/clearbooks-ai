// ============================================================
// ClearBooks AI — Core Types
// ============================================================

export interface Company {
  id: string;
  name: string;
  registration_number: string | null;
  vat_number: string | null;
  financial_year_start: string | null;
  currency: string;
  country: string;
  plan: 'starter' | 'growth' | 'enterprise';
  stripe_customer_id: string | null;
  created_at: string;
}

export interface User {
  id: string;
  company_id: string;
  full_name: string | null;
  email: string;
  role: 'owner' | 'accountant' | 'viewer';
  created_at: string;
}

export interface Account {
  id: string;
  company_id: string;
  code: string;
  name: string;
  type: 'asset' | 'liability' | 'equity' | 'income' | 'expense';
  subtype: string | null;
  is_system: boolean;
  created_at: string;
}

export interface Transaction {
  id: string;
  company_id: string;
  date: string;
  description: string | null;
  reference: string | null;
  source: 'bank_feed' | 'manual' | 'document';
  document_id: string | null;
  status: 'pending' | 'reviewed' | 'reconciled';
  created_at: string;
  lines?: TransactionLine[];
}

export interface TransactionLine {
  id: string;
  transaction_id: string;
  account_id: string;
  debit: number;
  credit: number;
  description: string | null;
  vat_rate: number | null;
  vat_amount: number | null;
  account?: Account;
}

export interface Document {
  id: string;
  company_id: string;
  type: 'invoice' | 'receipt' | 'bank_statement' | 'payslip';
  file_path: string;
  original_name: string | null;
  status: 'pending' | 'processing' | 'processed' | 'failed';
  extracted_data: ExtractedDocumentData | null;
  transaction_id: string | null;
  created_at: string;
}

export interface ExtractedDocumentData {
  document_type: string;
  date: string;
  vendor_name: string | null;
  vendor_vat_number: string | null;
  total_amount: number;
  vat_amount: number | null;
  net_amount: number;
  currency: string;
  line_items: LineItem[];
  suggested_account_code: string;
  suggested_account_name: string;
  vat_rate: number | null;
  reference_number: string | null;
  notes: string | null;
}

export interface LineItem {
  description: string;
  quantity: number;
  unit_price: number;
  total: number;
}

export interface BankAccount {
  id: string;
  company_id: string;
  plaid_account_id: string | null;
  plaid_access_token: string | null;
  institution_name: string | null;
  account_name: string | null;
  account_number_last4: string | null;
  currency: string;
  current_balance: number | null;
  last_synced_at: string | null;
}

export interface BankTransaction {
  id: string;
  bank_account_id: string;
  company_id: string;
  date: string;
  description: string | null;
  amount: number;
  type: 'debit' | 'credit';
  plaid_transaction_id: string;
  transaction_id: string | null;
  status: 'unreconciled' | 'reconciled';
}

export interface VATReturn {
  id: string;
  company_id: string;
  period_start: string;
  period_end: string;
  box1_vat_due_sales: number;
  box2_vat_due_acquisitions: number;
  box3_total_vat_due: number;
  box4_vat_reclaimed: number;
  box5_net_vat: number;
  box6_total_sales: number;
  box7_total_purchases: number;
  status: 'draft' | 'filed';
  filed_at: string | null;
  created_at: string;
}

export interface Employee {
  id: string;
  company_id: string;
  full_name: string;
  email: string | null;
  national_insurance_number: string | null;
  tax_code: string;
  salary: number;
  payment_frequency: 'monthly' | 'weekly';
  start_date: string | null;
  end_date: string | null;
  is_active: boolean;
}

export interface PayrollRun {
  id: string;
  company_id: string;
  period_start: string;
  period_end: string;
  pay_date: string;
  status: 'draft' | 'approved' | 'paid';
  total_gross: number;
  total_tax: number;
  total_ni: number;
  total_net: number;
  created_at: string;
  payslips?: Payslip[];
}

export interface Payslip {
  id: string;
  payroll_run_id: string;
  employee_id: string;
  gross_pay: number;
  income_tax: number;
  employee_ni: number;
  employer_ni: number;
  net_pay: number;
  ytd_gross: number;
  ytd_tax: number;
  employee?: Employee;
}

export interface PayslipCalculation {
  gross_pay: number;
  income_tax: number;
  employee_ni: number;
  employer_ni: number;
  net_pay: number;
  ytd_gross: number;
  ytd_tax: number;
}

export interface AIConversation {
  id: string;
  company_id: string;
  user_id: string;
  messages: ChatMessage[];
  created_at: string;
  updated_at: string;
}

export interface ChatMessage {
  role: 'user' | 'assistant';
  content: string;
  timestamp: string;
}

// Report types
export interface ProfitAndLossReport {
  period: { start: string; end: string };
  revenue: { total: number; breakdown: AccountBreakdown[] };
  cost_of_sales: { total: number; breakdown: AccountBreakdown[] };
  gross_profit: number;
  gross_margin: number;
  operating_expenses: { total: number; breakdown: AccountBreakdown[] };
  operating_profit: number;
  net_profit: number;
  net_margin: number;
}

export interface BalanceSheetReport {
  as_of: string;
  assets: {
    current: { total: number; breakdown: AccountBreakdown[] };
    non_current: { total: number; breakdown: AccountBreakdown[] };
    total: number;
  };
  liabilities: {
    current: { total: number; breakdown: AccountBreakdown[] };
    non_current: { total: number; breakdown: AccountBreakdown[] };
    total: number;
  };
  equity: { total: number; breakdown: AccountBreakdown[] };
}

export interface CashFlowReport {
  period: { start: string; end: string };
  operating: { total: number; breakdown: AccountBreakdown[] };
  investing: { total: number; breakdown: AccountBreakdown[] };
  financing: { total: number; breakdown: AccountBreakdown[] };
  net_change: number;
  opening_balance: number;
  closing_balance: number;
}

export interface VATReturnCalculation {
  box1_vat_due_sales: number;
  box2_vat_due_acquisitions: number;
  box3_total_vat_due: number;
  box4_vat_reclaimed: number;
  box5_net_vat: number;
  box6_total_sales: number;
  box7_total_purchases: number;
}

export interface AccountBreakdown {
  account_id: string;
  account_code: string;
  account_name: string;
  amount: number;
}

export interface Customer {
  id: string;
  company_id: string;
  name: string;
  email: string | null;
  phone: string | null;
  address: string | null;
  created_at: string;
}

export interface Product {
  id: string;
  company_id: string;
  name: string;
  description: string | null;
  sku: string | null;
  unit_price: number;
  qty_on_hand: number;
  created_at: string;
}

export interface Invoice {
  id: string;
  company_id: string;
  customer_id: string;
  invoice_number: string;
  date: string;
  due_date: string | null;
  status: 'draft' | 'sent' | 'paid' | 'void';
  total_amount: number;
  tax_amount: number;
  created_at: string;
  customer?: Customer;
  items?: InvoiceItem[];
}

export interface InvoiceItem {
  id: string;
  invoice_id: string;
  product_id: string;
  quantity: number;
  unit_price: number;
  tax_rate: number;
  tax_amount: number;
  total_amount: number;
  product?: Product;
}

export interface Resource {
  id: string;
  company_id: string;
  name: string;
  description: string | null;
  created_at: string;
}

export interface Booking {
  id: string;
  company_id: string;
  customer_id: string;
  resource_id: string;
  start_time: string;
  end_time: string;
  status: 'confirmed' | 'cancelled';
  created_at: string;
  customer?: Customer;
  resource?: Resource;
}

// API response types
export interface PaginatedResponse<T> {
  data: T[];
  total: number;
  page: number;
  pages: number;
}

export interface ApiError {
  error: string;
  message: string;
  status: number;
}
