import { BookingRepository } from '../repositories/bookings';
import { Booking } from '@/types';

export class BookingService {
  private bookingRepo = new BookingRepository();

  async createBooking(companyId: string, bookingData: Partial<Booking>) {
    // 1. Conflict check
    if (!bookingData.resource_id || !bookingData.start_time || !bookingData.end_time) {
      throw new Error('Missing booking details');
    }

    const { data: conflicts } = await this.bookingRepo.findByResourceAndTime(
      bookingData.resource_id,
      bookingData.start_time,
      bookingData.end_time
    );

    if (conflicts && conflicts.length > 0) {
      throw new Error('Booking conflict: Resource already booked for this time range.');
    }

    // 2. Create booking
    return this.bookingRepo.create({
      ...bookingData,
      company_id: companyId,
      status: 'confirmed'
    });
  }
}
