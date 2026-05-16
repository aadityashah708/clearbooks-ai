import { ResourceRepository } from '../repositories/resources';
import { Resource } from '@/types';

export class ResourceService {
  private resourceRepo = new ResourceRepository();

  async getResources(companyId: string) {
    return this.resourceRepo.findAll(companyId);
  }

  async createResource(companyId: string, data: Partial<Resource>) {
    return this.resourceRepo.create({ ...data, company_id: companyId });
  }
}
