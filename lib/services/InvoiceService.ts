import { createClient } from '@/lib/supabase/server';
import { InvoiceRepository } from '../repositories/invoices';
import { ProductRepository } from '../repositories/products';
import { Invoice, InvoiceItem, Product } from '@/types';

export class InvoiceService {
  private invoiceRepo = new InvoiceRepository();
  private productRepo = new ProductRepository();

  async createInvoice(companyId: string, invoiceData: Partial<Invoice>, items: Partial<InvoiceItem>[]) {
    // 1. Fetch all products involved once
    const productIds = Array.from(new Set(items.map(item => item.product_id).filter(Boolean) as string[]));
    const productMap = new Map<string, Product>();

    for (const id of productIds) {
      const { data: product } = await this.productRepo.findById(id, companyId);
      if (product) productMap.set(id, product);
    }

    // 2. Calculate totals and tax server-side, and check stock
    let totalAmount = 0;
    let totalTax = 0;

    const enrichedItems = items.map(item => {
      const product = item.product_id ? productMap.get(item.product_id) : null;
      if (!product) throw new Error(`Product not found: ${item.product_id}`);

      const unitPrice = item.unit_price || product.unit_price || 0;
      const quantity = item.quantity || 0;

      if (product.qty_on_hand < quantity) {
        throw new Error(`Insufficient stock for product: ${product.name}`);
      }

      const taxRate = 20; // Default 20%
      const netAmount = unitPrice * quantity;
      const taxAmount = (netAmount * taxRate) / 100;
      const itemTotal = netAmount + taxAmount;

      totalAmount += itemTotal;
      totalTax += taxAmount;

      return {
        ...item,
        unit_price: unitPrice,
        tax_rate: taxRate,
        tax_amount: taxAmount,
        total_amount: itemTotal
      };
    });

    // 3. Save invoice and items
    const finalInvoiceData = {
      ...invoiceData,
      company_id: companyId,
      total_amount: totalAmount,
      tax_amount: totalTax,
      status: 'sent' as const
    };

    const invoice = await this.invoiceRepo.create(finalInvoiceData, enrichedItems);

    // 4. Update stock
    for (const item of enrichedItems) {
      const product = productMap.get(item.product_id!);
      if (product) {
        await this.productRepo.update(item.product_id!, companyId, {
          qty_on_hand: product.qty_on_hand - (item.quantity || 0)
        });
      }
    }

    return invoice;
  }

  async voidInvoice(id: string, companyId: string) {
    const { data: invoice } = await this.invoiceRepo.findById(id, companyId);
    if (!invoice || invoice.status === 'void') return invoice;

    // Restore stock
    if (invoice.items) {
      for (const item of invoice.items) {
        if (!item.product_id) continue;
        const { data: product } = await this.productRepo.findById(item.product_id, companyId);
        if (product) {
          await this.productRepo.update(item.product_id, companyId, {
            qty_on_hand: product.qty_on_hand + item.quantity
          });
        }
      }
    }

    return this.invoiceRepo.updateStatus(id, companyId, 'void');
  }
}
