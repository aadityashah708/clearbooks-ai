import { createClient } from '@/lib/supabase/server';
import { Booking } from '@/types';

export class BookingRepository {
  async findAll(companyId: string) {
    const supabase = await createClient();
    return supabase
      .from('bookings')
      .select('*, customer:customers(*), resource:resources(*)')
      .eq('company_id', companyId)
      .order('start_time', { ascending: true });
  }

  async findByResourceAndTime(resourceId: string, startTime: string, endTime: string) {
    const supabase = await createClient();
    // Check for overlaps: (start1 < end2) AND (end1 > start2)
    return supabase
      .from('bookings')
      .select('*')
      .eq('resource_id', resourceId)
      .eq('status', 'confirmed')
      .lt('start_time', endTime)
      .gt('end_time', startTime);
  }

  async create(booking: Partial<Booking>) {
    const supabase = await createClient();
    return supabase.from('bookings').insert(booking).select().single();
  }

  async updateStatus(id: string, companyId: string, status: Booking['status']) {
    const supabase = await createClient();
    return supabase
      .from('bookings')
      .update({ status })
      .eq('id', id)
      .eq('company_id', companyId)
      .select()
      .single();
  }
}
