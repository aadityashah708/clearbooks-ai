import { CustomerRepository } from '../repositories/customers';
import { Customer } from '@/types';

export class CustomerService {
  private customerRepo = new CustomerRepository();

  async getCustomers(companyId: string) {
    return this.customerRepo.findAll(companyId);
  }

  async createCustomer(companyId: string, data: Partial<Customer>) {
    return this.customerRepo.create({ ...data, company_id: companyId });
  }
}
