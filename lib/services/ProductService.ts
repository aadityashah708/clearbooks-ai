import { ProductRepository } from '../repositories/products';
import { Product } from '@/types';

export class ProductService {
  private productRepo = new ProductRepository();

  async getProducts(companyId: string) {
    return this.productRepo.findAll(companyId);
  }

  async createProduct(companyId: string, data: Partial<Product>) {
    return this.productRepo.create({ ...data, company_id: companyId });
  }

  async updateStock(id: string, companyId: string, quantity: number) {
    return this.productRepo.update(id, companyId, { qty_on_hand: quantity });
  }
}
