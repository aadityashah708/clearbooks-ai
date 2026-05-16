import { createClient } from '@/lib/supabase/server';
import { Product } from '@/types';

export class ProductRepository {
  async findAll(companyId: string) {
    const supabase = await createClient();
    return supabase
      .from('products')
      .select('*')
      .eq('company_id', companyId)
      .order('name');
  }

  async findById(id: string, companyId: string) {
    const supabase = await createClient();
    return supabase
      .from('products')
      .select('*')
      .eq('id', id)
      .eq('company_id', companyId)
      .single();
  }

  async create(product: Partial<Product>) {
    const supabase = await createClient();
    return supabase.from('products').insert(product).select().single();
  }

  async update(id: string, companyId: string, updates: Partial<Product>) {
    const supabase = await createClient();
    return supabase
      .from('products')
      .update(updates)
      .eq('id', id)
      .eq('company_id', companyId)
      .select()
      .single();
  }

  async delete(id: string, companyId: string) {
    const supabase = await createClient();
    return supabase
      .from('products')
      .delete()
      .eq('id', id)
      .eq('company_id', companyId);
  }
}
