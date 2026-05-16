import { createClient } from '@/lib/supabase/server';
import { Invoice, InvoiceItem } from '@/types';

export class InvoiceRepository {
  async findAll(companyId: string) {
    const supabase = await createClient();
    return supabase
      .from('invoices')
      .select('*, customer:customers(*)')
      .eq('company_id', companyId)
      .order('date', { ascending: false });
  }

  async findById(id: string, companyId: string) {
    const supabase = await createClient();
    return supabase
      .from('invoices')
      .select('*, customer:customers(*), items:invoice_items(*, product:products(*))')
      .eq('id', id)
      .eq('company_id', companyId)
      .single();
  }

  async create(invoice: Partial<Invoice>, items: Partial<InvoiceItem>[]) {
    const supabase = await createClient();

    // Using a transaction-like approach with RPC if needed,
    // but for now, let's assume we use the service layer to manage the transaction.
    // In Supabase, you'd typically use a stored procedure for multi-table atomic operations.

    const { data: inv, error: invError } = await supabase
      .from('invoices')
      .insert(invoice)
      .select()
      .single();

    if (invError) throw invError;

    const itemsWithInvoiceId = items.map(item => ({ ...item, invoice_id: inv.id }));
    const { error: itemsError } = await supabase
      .from('invoice_items')
      .insert(itemsWithInvoiceId);

    if (itemsError) throw itemsError;

    return inv;
  }

  async updateStatus(id: string, companyId: string, status: Invoice['status']) {
    const supabase = await createClient();
    return supabase
      .from('invoices')
      .update({ status })
      .eq('id', id)
      .eq('company_id', companyId)
      .select()
      .single();
  }
}
