import { createClient } from '@/lib/supabase/server';
import { Customer } from '@/types';

export class CustomerRepository {
  async findAll(companyId: string) {
    const supabase = await createClient();
    return supabase
      .from('customers')
      .select('*')
      .eq('company_id', companyId)
      .order('name');
  }

  async findById(id: string, companyId: string) {
    const supabase = await createClient();
    return supabase
      .from('customers')
      .select('*')
      .eq('id', id)
      .eq('company_id', companyId)
      .single();
  }

  async create(customer: Partial<Customer>) {
    const supabase = await createClient();
    return supabase.from('customers').insert(customer).select().single();
  }

  async update(id: string, companyId: string, updates: Partial<Customer>) {
    const supabase = await createClient();
    return supabase
      .from('customers')
      .update(updates)
      .eq('id', id)
      .eq('company_id', companyId)
      .select()
      .single();
  }

  async delete(id: string, companyId: string) {
    const supabase = await createClient();
    return supabase
      .from('customers')
      .delete()
      .eq('id', id)
      .eq('company_id', companyId);
  }
}
