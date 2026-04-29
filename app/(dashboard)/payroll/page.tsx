'use client';

import { useEffect, useState } from 'react';
import { createClient } from '@/lib/supabase/client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { Loader2, Plus, Download, Users } from 'lucide-react';

interface EmployeeRow {
  id: string;
  full_name: string;
  email: string | null;
  tax_code: string;
  salary: number;
  payment_frequency: string;
  is_active: boolean;
}

interface PayrollRunRow {
  id: string;
  period_start: string;
  period_end: string;
  pay_date: string;
  status: string;
  total_gross: number;
  total_tax: number;
  total_ni: number;
  total_net: number;
  payslips?: Array<{
    id: string;
    gross_pay: number;
    income_tax: number;
    employee_ni: number;
    net_pay: number;
    employee?: { full_name: string };
  }>;
}

export default function PayrollPage() {
  const [employees, setEmployees] = useState<EmployeeRow[]>([]);
  const [payrollRuns, setPayrollRuns] = useState<PayrollRunRow[]>([]);
  const [periodStart, setPeriodStart] = useState('');
  const [periodEnd, setPeriodEnd] = useState('');
  const [payDate, setPayDate] = useState('');
  const [loading, setLoading] = useState(false);
  const [showAddEmployee, setShowAddEmployee] = useState(false);
  const [newEmployee, setNewEmployee] = useState({
    full_name: '',
    email: '',
    tax_code: '1257L',
    salary: 0,
    payment_frequency: 'monthly',
  });
  const supabase = createClient();

  useEffect(() => {
    const now = new Date();
    const start = new Date(now.getFullYear(), now.getMonth(), 1);
    const end = new Date(now.getFullYear(), now.getMonth() + 1, 0);
    setPeriodStart(start.toISOString().split('T')[0]);
    setPeriodEnd(end.toISOString().split('T')[0]);
    setPayDate(end.toISOString().split('T')[0]);
    loadData();
  }, []);

  async function loadData() {
    const [empRes, runRes] = await Promise.all([
      supabase
        .from('employees')
        .select('*')
        .order('full_name'),
      supabase
        .from('payroll_runs')
        .select('*, payslips(*, employee:employees(full_name))')
        .order('pay_date', { ascending: false }),
    ]);
    setEmployees(empRes.data ?? []);
    setPayrollRuns(runRes.data ?? []);
  }

  async function addEmployee() {
    const { data: profile } = await supabase
      .from('users')
      .select('company_id')
      .single();

    if (!profile?.company_id) return;

    await supabase.from('employees').insert({
      company_id: profile.company_id,
      ...newEmployee,
      is_active: true,
    });

    setShowAddEmployee(false);
    setNewEmployee({
      full_name: '',
      email: '',
      tax_code: '1257L',
      salary: 0,
      payment_frequency: 'monthly',
    });
    loadData();
  }

  async function runPayroll() {
    setLoading(true);
    try {
      await fetch('/api/payroll/run', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          period_start: periodStart,
          period_end: periodEnd,
          pay_date: payDate,
        }),
      });
      loadData();
    } catch (err) {
      console.error('Payroll run failed:', err);
    }
    setLoading(false);
  }

  function formatCurrency(amount: number) {
    return new Intl.NumberFormat('en-GB', {
      style: 'currency',
      currency: 'GBP',
    }).format(amount);
  }

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold text-white">Payroll</h1>

      <Tabs defaultValue="employees">
        <TabsList className="border-slate-700 bg-slate-900">
          <TabsTrigger value="employees">Employees</TabsTrigger>
          <TabsTrigger value="run">Run Payroll</TabsTrigger>
          <TabsTrigger value="history">Payslip History</TabsTrigger>
        </TabsList>

        {/* Employees Tab */}
        <TabsContent value="employees" className="space-y-4">
          <div className="flex justify-end">
            <Dialog
              open={showAddEmployee}
              onOpenChange={setShowAddEmployee}
            >
              <DialogTrigger asChild>
                <Button className="bg-emerald-600 hover:bg-emerald-700">
                  <Plus className="mr-2 h-4 w-4" />
                  Add Employee
                </Button>
              </DialogTrigger>
              <DialogContent className="border-slate-800 bg-slate-950 text-white">
                <DialogHeader>
                  <DialogTitle>Add New Employee</DialogTitle>
                </DialogHeader>
                <div className="space-y-4">
                  <div>
                    <Label className="text-slate-300">Full Name</Label>
                    <Input
                      value={newEmployee.full_name}
                      onChange={(e) =>
                        setNewEmployee({
                          ...newEmployee,
                          full_name: e.target.value,
                        })
                      }
                      className="border-slate-700 bg-slate-800 text-white"
                    />
                  </div>
                  <div>
                    <Label className="text-slate-300">Email</Label>
                    <Input
                      type="email"
                      value={newEmployee.email}
                      onChange={(e) =>
                        setNewEmployee({
                          ...newEmployee,
                          email: e.target.value,
                        })
                      }
                      className="border-slate-700 bg-slate-800 text-white"
                    />
                  </div>
                  <div>
                    <Label className="text-slate-300">Annual Salary (£)</Label>
                    <Input
                      type="number"
                      value={newEmployee.salary || ''}
                      onChange={(e) =>
                        setNewEmployee({
                          ...newEmployee,
                          salary: parseFloat(e.target.value) || 0,
                        })
                      }
                      className="border-slate-700 bg-slate-800 text-white"
                    />
                  </div>
                  <div>
                    <Label className="text-slate-300">Tax Code</Label>
                    <Input
                      value={newEmployee.tax_code}
                      onChange={(e) =>
                        setNewEmployee({
                          ...newEmployee,
                          tax_code: e.target.value,
                        })
                      }
                      className="border-slate-700 bg-slate-800 text-white"
                    />
                  </div>
                  <Button
                    onClick={addEmployee}
                    className="w-full bg-emerald-600 hover:bg-emerald-700"
                  >
                    Add Employee
                  </Button>
                </div>
              </DialogContent>
            </Dialog>
          </div>

          <Card className="border-slate-800 bg-slate-900/50">
            <CardContent className="p-0">
              <table className="w-full">
                <thead>
                  <tr className="border-b border-slate-800">
                    <th className="px-4 py-3 text-left text-xs font-medium text-slate-400">
                      Name
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-slate-400">
                      Email
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-slate-400">
                      Tax Code
                    </th>
                    <th className="px-4 py-3 text-right text-xs font-medium text-slate-400">
                      Annual Salary
                    </th>
                    <th className="px-4 py-3 text-center text-xs font-medium text-slate-400">
                      Status
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {employees.length === 0 ? (
                    <tr>
                      <td
                        colSpan={5}
                        className="py-8 text-center text-slate-500"
                      >
                        No employees added yet
                      </td>
                    </tr>
                  ) : (
                    employees.map((emp) => (
                      <tr
                        key={emp.id}
                        className="border-b border-slate-800/50"
                      >
                        <td className="px-4 py-3 text-sm text-white">
                          {emp.full_name}
                        </td>
                        <td className="px-4 py-3 text-sm text-slate-300">
                          {emp.email ?? '—'}
                        </td>
                        <td className="px-4 py-3 text-sm text-slate-300">
                          {emp.tax_code}
                        </td>
                        <td className="px-4 py-3 text-right text-sm text-white">
                          {formatCurrency(Number(emp.salary))}
                        </td>
                        <td className="px-4 py-3 text-center">
                          <Badge
                            variant="outline"
                            className={
                              emp.is_active
                                ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30'
                                : 'bg-red-500/10 text-red-400 border-red-500/30'
                            }
                          >
                            {emp.is_active ? 'Active' : 'Inactive'}
                          </Badge>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Run Payroll Tab */}
        <TabsContent value="run" className="space-y-4">
          <Card className="border-slate-800 bg-slate-900/50">
            <CardHeader>
              <CardTitle className="text-white">Run Payroll</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="mb-6 flex flex-wrap gap-4">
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
                <div>
                  <Label className="text-slate-300">Pay Date</Label>
                  <Input
                    type="date"
                    value={payDate}
                    onChange={(e) => setPayDate(e.target.value)}
                    className="border-slate-700 bg-slate-800 text-white"
                  />
                </div>
              </div>

              <div className="mb-4 rounded-lg border border-slate-800 p-4">
                <p className="mb-2 text-sm text-slate-400">
                  {employees.filter((e) => e.is_active).length} active
                  employees will be included
                </p>
                <div className="space-y-1">
                  {employees
                    .filter((e) => e.is_active)
                    .map((emp) => (
                      <div
                        key={emp.id}
                        className="flex items-center justify-between text-sm"
                      >
                        <span className="text-white">{emp.full_name}</span>
                        <span className="text-slate-400">
                          {formatCurrency(
                            Number(emp.salary) / 12
                          )}{' '}
                          / month
                        </span>
                      </div>
                    ))}
                </div>
              </div>

              <Button
                onClick={runPayroll}
                disabled={loading || employees.filter((e) => e.is_active).length === 0}
                className="w-full bg-emerald-600 hover:bg-emerald-700"
              >
                {loading ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Processing Payroll...
                  </>
                ) : (
                  <>
                    <Users className="mr-2 h-4 w-4" />
                    Confirm & Run Payroll
                  </>
                )}
              </Button>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Payslip History Tab */}
        <TabsContent value="history" className="space-y-4">
          {payrollRuns.length === 0 ? (
            <Card className="border-slate-800 bg-slate-900/50">
              <CardContent className="py-12 text-center text-slate-500">
                No payroll runs yet
              </CardContent>
            </Card>
          ) : (
            payrollRuns.map((run) => (
              <Card
                key={run.id}
                className="border-slate-800 bg-slate-900/50"
              >
                <CardHeader className="flex flex-row items-center justify-between">
                  <div>
                    <CardTitle className="text-white">
                      Pay date: {run.pay_date}
                    </CardTitle>
                    <p className="text-sm text-slate-400">
                      {run.period_start} to {run.period_end}
                    </p>
                  </div>
                  <div className="flex items-center gap-3">
                    <Badge
                      variant="outline"
                      className="bg-emerald-500/10 text-emerald-400 border-emerald-500/30"
                    >
                      {run.status}
                    </Badge>
                    <Button
                      variant="outline"
                      size="sm"
                      className="border-slate-700 text-slate-300"
                    >
                      <Download className="mr-2 h-3 w-3" />
                      PDF
                    </Button>
                  </div>
                </CardHeader>
                <CardContent>
                  <div className="mb-4 grid grid-cols-4 gap-4">
                    <div>
                      <p className="text-xs text-slate-500">Total Gross</p>
                      <p className="text-sm font-medium text-white">
                        {formatCurrency(Number(run.total_gross))}
                      </p>
                    </div>
                    <div>
                      <p className="text-xs text-slate-500">Total Tax</p>
                      <p className="text-sm font-medium text-white">
                        {formatCurrency(Number(run.total_tax))}
                      </p>
                    </div>
                    <div>
                      <p className="text-xs text-slate-500">Total NI</p>
                      <p className="text-sm font-medium text-white">
                        {formatCurrency(Number(run.total_ni))}
                      </p>
                    </div>
                    <div>
                      <p className="text-xs text-slate-500">Total Net</p>
                      <p className="text-sm font-semibold text-emerald-400">
                        {formatCurrency(Number(run.total_net))}
                      </p>
                    </div>
                  </div>
                  {run.payslips && run.payslips.length > 0 && (
                    <table className="w-full">
                      <thead>
                        <tr className="border-b border-slate-800">
                          <th className="py-2 text-left text-xs text-slate-400">
                            Employee
                          </th>
                          <th className="py-2 text-right text-xs text-slate-400">
                            Gross
                          </th>
                          <th className="py-2 text-right text-xs text-slate-400">
                            Tax
                          </th>
                          <th className="py-2 text-right text-xs text-slate-400">
                            NI
                          </th>
                          <th className="py-2 text-right text-xs text-slate-400">
                            Net
                          </th>
                        </tr>
                      </thead>
                      <tbody>
                        {run.payslips.map((ps) => (
                          <tr
                            key={ps.id}
                            className="border-b border-slate-800/50"
                          >
                            <td className="py-2 text-sm text-white">
                              {ps.employee?.full_name ?? '—'}
                            </td>
                            <td className="py-2 text-right text-sm text-slate-300">
                              {formatCurrency(Number(ps.gross_pay))}
                            </td>
                            <td className="py-2 text-right text-sm text-slate-300">
                              {formatCurrency(Number(ps.income_tax))}
                            </td>
                            <td className="py-2 text-right text-sm text-slate-300">
                              {formatCurrency(Number(ps.employee_ni))}
                            </td>
                            <td className="py-2 text-right text-sm font-medium text-white">
                              {formatCurrency(Number(ps.net_pay))}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  )}
                </CardContent>
              </Card>
            ))
          )}
        </TabsContent>
      </Tabs>
    </div>
  );
}
