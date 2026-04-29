-- ClearBooks AI — Initial Database Schema
-- All money values stored as DECIMAL(15,2) — converted to pence in application layer

-- Users & Companies
CREATE TABLE companies (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  registration_number TEXT,
  vat_number TEXT,
  financial_year_start DATE,
  currency TEXT DEFAULT 'GBP',
  country TEXT DEFAULT 'GB',
  plan TEXT DEFAULT 'starter',
  stripe_customer_id TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE users (
  id UUID PRIMARY KEY REFERENCES auth.users(id),
  company_id UUID REFERENCES companies(id),
  full_name TEXT,
  email TEXT NOT NULL,
  role TEXT DEFAULT 'owner',
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Chart of Accounts
CREATE TABLE accounts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID REFERENCES companies(id),
  code TEXT NOT NULL,
  name TEXT NOT NULL,
  type TEXT NOT NULL,
  subtype TEXT,
  is_system BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Transactions (double-entry)
CREATE TABLE transactions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID REFERENCES companies(id),
  date DATE NOT NULL,
  description TEXT,
  reference TEXT,
  source TEXT,
  document_id UUID,
  status TEXT DEFAULT 'pending',
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE transaction_lines (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  transaction_id UUID REFERENCES transactions(id) ON DELETE CASCADE,
  account_id UUID REFERENCES accounts(id),
  debit DECIMAL(15,2) DEFAULT 0,
  credit DECIMAL(15,2) DEFAULT 0,
  description TEXT,
  vat_rate DECIMAL(5,2),
  vat_amount DECIMAL(15,2)
);

-- Documents
CREATE TABLE documents (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID REFERENCES companies(id),
  type TEXT NOT NULL,
  file_path TEXT NOT NULL,
  original_name TEXT,
  status TEXT DEFAULT 'pending',
  extracted_data JSONB,
  transaction_id UUID REFERENCES transactions(id),
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Bank Accounts
CREATE TABLE bank_accounts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID REFERENCES companies(id),
  plaid_account_id TEXT,
  plaid_access_token TEXT,
  institution_name TEXT,
  account_name TEXT,
  account_number_last4 TEXT,
  currency TEXT DEFAULT 'GBP',
  current_balance DECIMAL(15,2),
  last_synced_at TIMESTAMPTZ
);

-- Bank Transactions (raw from bank feed)
CREATE TABLE bank_transactions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  bank_account_id UUID REFERENCES bank_accounts(id),
  company_id UUID REFERENCES companies(id),
  date DATE NOT NULL,
  description TEXT,
  amount DECIMAL(15,2),
  type TEXT,
  plaid_transaction_id TEXT UNIQUE,
  transaction_id UUID REFERENCES transactions(id),
  status TEXT DEFAULT 'unreconciled'
);

-- VAT Returns
CREATE TABLE vat_returns (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID REFERENCES companies(id),
  period_start DATE NOT NULL,
  period_end DATE NOT NULL,
  box1_vat_due_sales DECIMAL(15,2),
  box2_vat_due_acquisitions DECIMAL(15,2),
  box3_total_vat_due DECIMAL(15,2),
  box4_vat_reclaimed DECIMAL(15,2),
  box5_net_vat DECIMAL(15,2),
  box6_total_sales DECIMAL(15,2),
  box7_total_purchases DECIMAL(15,2),
  status TEXT DEFAULT 'draft',
  filed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Payroll
CREATE TABLE employees (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID REFERENCES companies(id),
  full_name TEXT NOT NULL,
  email TEXT,
  national_insurance_number TEXT,
  tax_code TEXT DEFAULT '1257L',
  salary DECIMAL(10,2),
  payment_frequency TEXT DEFAULT 'monthly',
  start_date DATE,
  end_date DATE,
  is_active BOOLEAN DEFAULT TRUE
);

CREATE TABLE payroll_runs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID REFERENCES companies(id),
  period_start DATE,
  period_end DATE,
  pay_date DATE,
  status TEXT DEFAULT 'draft',
  total_gross DECIMAL(12,2),
  total_tax DECIMAL(12,2),
  total_ni DECIMAL(12,2),
  total_net DECIMAL(12,2),
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE payslips (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  payroll_run_id UUID REFERENCES payroll_runs(id) ON DELETE CASCADE,
  employee_id UUID REFERENCES employees(id),
  gross_pay DECIMAL(10,2),
  income_tax DECIMAL(10,2),
  employee_ni DECIMAL(10,2),
  employer_ni DECIMAL(10,2),
  net_pay DECIMAL(10,2),
  ytd_gross DECIMAL(10,2),
  ytd_tax DECIMAL(10,2)
);

-- AI Chat History
CREATE TABLE ai_conversations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID REFERENCES companies(id),
  user_id UUID REFERENCES users(id),
  messages JSONB DEFAULT '[]',
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Row Level Security
ALTER TABLE companies ENABLE ROW LEVEL SECURITY;
ALTER TABLE users ENABLE ROW LEVEL SECURITY;
ALTER TABLE accounts ENABLE ROW LEVEL SECURITY;
ALTER TABLE transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE transaction_lines ENABLE ROW LEVEL SECURITY;
ALTER TABLE documents ENABLE ROW LEVEL SECURITY;
ALTER TABLE bank_accounts ENABLE ROW LEVEL SECURITY;
ALTER TABLE bank_transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE vat_returns ENABLE ROW LEVEL SECURITY;
ALTER TABLE employees ENABLE ROW LEVEL SECURITY;
ALTER TABLE payroll_runs ENABLE ROW LEVEL SECURITY;
ALTER TABLE payslips ENABLE ROW LEVEL SECURITY;
ALTER TABLE ai_conversations ENABLE ROW LEVEL SECURITY;

-- RLS Policies
CREATE POLICY "Users can access their company" ON companies
  FOR ALL USING (id = (SELECT company_id FROM users WHERE id = auth.uid()));

CREATE POLICY "Users can access their own profile" ON users
  FOR ALL USING (id = auth.uid());

CREATE POLICY "Users can access their company accounts" ON accounts
  FOR ALL USING (company_id = (SELECT company_id FROM users WHERE id = auth.uid()));

CREATE POLICY "Users can access their company transactions" ON transactions
  FOR ALL USING (company_id = (SELECT company_id FROM users WHERE id = auth.uid()));

CREATE POLICY "Users can access their company transaction lines" ON transaction_lines
  FOR ALL USING (
    transaction_id IN (
      SELECT id FROM transactions
      WHERE company_id = (SELECT company_id FROM users WHERE id = auth.uid())
    )
  );

CREATE POLICY "Users can access their company documents" ON documents
  FOR ALL USING (company_id = (SELECT company_id FROM users WHERE id = auth.uid()));

CREATE POLICY "Users can access their company bank accounts" ON bank_accounts
  FOR ALL USING (company_id = (SELECT company_id FROM users WHERE id = auth.uid()));

CREATE POLICY "Users can access their company bank transactions" ON bank_transactions
  FOR ALL USING (company_id = (SELECT company_id FROM users WHERE id = auth.uid()));

CREATE POLICY "Users can access their company VAT returns" ON vat_returns
  FOR ALL USING (company_id = (SELECT company_id FROM users WHERE id = auth.uid()));

CREATE POLICY "Users can access their company employees" ON employees
  FOR ALL USING (company_id = (SELECT company_id FROM users WHERE id = auth.uid()));

CREATE POLICY "Users can access their company payroll runs" ON payroll_runs
  FOR ALL USING (company_id = (SELECT company_id FROM users WHERE id = auth.uid()));

CREATE POLICY "Users can access their company payslips" ON payslips
  FOR ALL USING (
    payroll_run_id IN (
      SELECT id FROM payroll_runs
      WHERE company_id = (SELECT company_id FROM users WHERE id = auth.uid())
    )
  );

CREATE POLICY "Users can access their company conversations" ON ai_conversations
  FOR ALL USING (company_id = (SELECT company_id FROM users WHERE id = auth.uid()));

-- Indexes
CREATE INDEX idx_transactions_company ON transactions(company_id);
CREATE INDEX idx_transactions_date ON transactions(date);
CREATE INDEX idx_transaction_lines_transaction ON transaction_lines(transaction_id);
CREATE INDEX idx_documents_company ON documents(company_id);
CREATE INDEX idx_bank_transactions_company ON bank_transactions(company_id);
CREATE INDEX idx_employees_company ON employees(company_id);
CREATE INDEX idx_vat_returns_company ON vat_returns(company_id);
