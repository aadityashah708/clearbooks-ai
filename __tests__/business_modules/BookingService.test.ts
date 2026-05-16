import { BookingService } from '../../lib/services/BookingService';

jest.mock('../../lib/repositories/bookings', () => ({
  BookingRepository: jest.fn().mockImplementation(() => ({
    create: jest.fn().mockImplementation((booking) => Promise.resolve({ id: 'book-123', ...booking })),
    findByResourceAndTime: jest.fn()
  }))
}));

describe('BookingService', () => {
  let bookingService: BookingService;
  let mockBookingRepo: any;

  beforeEach(() => {
    bookingService = new BookingService();
    mockBookingRepo = (bookingService as any).bookingRepo;
  });

  it('should create booking if no conflicts', async () => {
    mockBookingRepo.findByResourceAndTime.mockResolvedValue({ data: [] });

    const companyId = 'comp-123';
    const bookingData = {
      resource_id: 'res-1',
      customer_id: 'cust-1',
      start_time: '2024-01-01T10:00:00Z',
      end_time: '2024-01-01T11:00:00Z'
    };

    const booking = await bookingService.createBooking(companyId, bookingData);
    expect(booking.id).toBe('book-123');
    expect(booking.status).toBe('confirmed');
  });

  it('should throw error if conflict exists', async () => {
    mockBookingRepo.findByResourceAndTime.mockResolvedValue({ data: [{ id: 'conflict-1' }] });

    const companyId = 'comp-123';
    const bookingData = {
      resource_id: 'res-1',
      customer_id: 'cust-1',
      start_time: '2024-01-01T10:00:00Z',
      end_time: '2024-01-01T11:00:00Z'
    };

    await expect(bookingService.createBooking(companyId, bookingData)).rejects.toThrow('Booking conflict');
  });
});
