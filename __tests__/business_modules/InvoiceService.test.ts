import { InvoiceService } from '../../lib/services/InvoiceService';

// Mocking the repositories
jest.mock('../../lib/repositories/invoices', () => ({
  InvoiceRepository: jest.fn().mockImplementation(() => ({
    create: jest.fn().mockImplementation((invoice, items) => Promise.resolve({ id: 'inv-123', ...invoice })),
    findById: jest.fn(),
    updateStatus: jest.fn()
  }))
}));

jest.mock('../../lib/repositories/products', () => ({
  ProductRepository: jest.fn().mockImplementation(() => ({
    findById: jest.fn(),
    update: jest.fn()
  }))
}));

jest.mock('../../lib/supabase/server', () => ({
  createClient: jest.fn().mockResolvedValue({})
}));

describe('InvoiceService', () => {
  let invoiceService: InvoiceService;
  let mockInvoiceRepo: any;
  let mockProductRepo: any;

  beforeEach(() => {
    invoiceService = new InvoiceService();
    mockInvoiceRepo = (invoiceService as any).invoiceRepo;
    mockProductRepo = (invoiceService as any).productRepo;
  });

  it('should calculate totals and tax correctly', async () => {
    mockProductRepo.findById.mockResolvedValue({ data: { name: 'Test Product', qty_on_hand: 100 } });

    const companyId = 'comp-123';
    const invoiceData = { customer_id: 'cust-123', invoice_number: 'INV-001', date: '2024-01-01' };
    const items = [{ product_id: 'prod-1', quantity: 2, unit_price: 100 }];

    const invoice = await invoiceService.createInvoice(companyId, invoiceData, items);

    // net 200 + 20% tax 40 = 240
    expect(invoice.total_amount).toBe(240);
    expect(invoice.tax_amount).toBe(40);
  });

  it('should throw error if insufficient stock', async () => {
    mockProductRepo.findById.mockResolvedValue({ data: { name: 'Test Product', qty_on_hand: 1 } });

    const companyId = 'comp-123';
    const items = [{ product_id: 'prod-1', quantity: 2, unit_price: 100 }];

    await expect(invoiceService.createInvoice(companyId, {}, items)).rejects.toThrow('Insufficient stock');
  });
});
