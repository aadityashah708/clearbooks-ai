import { createClient } from '@/lib/supabase/server';
import { Resource } from '@/types';

export class ResourceRepository {
  async findAll(companyId: string) {
    const supabase = await createClient();
    return supabase
      .from('resources')
      .select('*')
      .eq('company_id', companyId);
  }

  async findById(id: string, companyId: string) {
    const supabase = await createClient();
    return supabase
      .from('resources')
      .select('*')
      .eq('id', id)
      .eq('company_id', companyId)
      .single();
  }

  async create(resource: Partial<Resource>) {
    const supabase = await createClient();
    return supabase.from('resources').insert(resource).select().single();
  }
}
