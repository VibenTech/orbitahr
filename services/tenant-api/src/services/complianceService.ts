import { PrismaClient } from '@prisma/tenant-client';
import type { ApiResponse } from '../types';

export class ComplianceService {
  // ── 1. Legal Entities & Multi-Entity Management ────────────────────────────

  async listLegalEntities(db: PrismaClient): Promise<ApiResponse<any[]>> {
    const count = await db.legalEntity.count();
    if (count === 0) {
      await db.legalEntity.createMany({
        data: [
          { name: 'OrbitaHR US Inc', country: 'United States', currency: 'USD', taxId: '12-3456789', registrationNumber: 'US-987654', address: '100 Pine St, San Francisco, CA, USA' },
          { name: 'OrbitaHR UK Ltd', country: 'United Kingdom', currency: 'GBP', taxId: 'GB987654321', registrationNumber: '01234567', address: '15 Bishopgate, London, UK' },
          { name: 'OrbitaHR Germany GmbH', country: 'Germany', currency: 'EUR', taxId: 'DE811111111', registrationNumber: 'HRB 12345', address: 'Müllerstraße 45, Berlin, Germany' }
        ]
      });
    }
    const entities = await db.legalEntity.findMany({
      orderBy: { name: 'asc' },
      include: { users: { select: { id: true, firstName: true, lastName: true, roleRef: { select: { name: true } } } } }
    });
    const formatted = entities.map((entity: any) => ({
      ...entity,
      users: entity.users.map((u: any) => ({
        ...u,
        role: u.roleRef?.name || '',
      })),
    }));
    return { success: true, message: 'Legal entities retrieved', data: formatted };
  }

  async createLegalEntity(
    db: PrismaClient,
    data: { name: string; country: string; currency: string; taxId: string; registrationNumber: string; address?: string }
  ): Promise<ApiResponse<any>> {
    const entity = await db.legalEntity.create({
      data: {
        name: data.name,
        country: data.country,
        currency: data.currency,
        taxId: data.taxId,
        registrationNumber: data.registrationNumber,
        address: data.address ?? null
      }
    });
    return { success: true, message: 'Legal entity created successfully', data: entity };
  }

  async assignEmployeeToEntity(db: PrismaClient, userId: string, legalEntityId: string | null): Promise<ApiResponse<any>> {
    // If legalEntityId is provided, let's fetch the entity to get its local currency
    let localCurrency = 'USD';
    if (legalEntityId) {
      const entity = await db.legalEntity.findUnique({ where: { id: legalEntityId } });
      if (entity) {
        localCurrency = entity.currency;
      }
    }

    const user = await db.user.update({
      where: { id: userId },
      data: {
        legalEntityId,
        // Sync user currency with Legal Entity currency
        currency: localCurrency
      }
    });
    return { success: true, message: 'Employee assigned to legal entity successfully', data: user };
  }

  // ── 2. Work Visas & Immigration ────────────────────────────────────────────

  async listWorkVisas(
    db: PrismaClient,
    params: { userId?: string; expiringSoon?: boolean }
  ): Promise<ApiResponse<any[]>> {
    const where: Record<string, any> = {};
    if (params.userId) {
      where.userId = params.userId;
    }

    if (params.expiringSoon) {
      const ninetyDaysFromNow = new Date();
      ninetyDaysFromNow.setDate(ninetyDaysFromNow.getDate() + 90);
      where.expiryDate = {
        gte: new Date(),
        lte: ninetyDaysFromNow
      };
    }

    const visas = await db.workVisa.findMany({
      where,
      orderBy: { expiryDate: 'asc' },
      include: { user: { select: { id: true, firstName: true, lastName: true } } }
    });
    return { success: true, message: 'Work visas retrieved', data: visas };
  }

  async createWorkVisa(
    db: PrismaClient,
    data: { userId: string; visaType: string; visaNumber: string; issueDate: Date; expiryDate: Date; status: string; documentUrl?: string | null; issuingCountry: string }
  ): Promise<ApiResponse<any>> {
    const visa = await db.workVisa.create({
      data: {
        userId: data.userId,
        visaType: data.visaType,
        visaNumber: data.visaNumber,
        issueDate: data.issueDate,
        expiryDate: data.expiryDate,
        status: data.status,
        documentUrl: data.documentUrl ?? null,
        issuingCountry: data.issuingCountry
      }
    });
    return { success: true, message: 'Work visa created successfully', data: visa };
  }

  async updateWorkVisa(
    db: PrismaClient,
    id: string,
    data: { visaType?: string; visaNumber?: string; issueDate?: Date; expiryDate?: Date; status?: string; documentUrl?: string | null; issuingCountry?: string }
  ): Promise<ApiResponse<any>> {
    const visa = await db.workVisa.update({
      where: { id },
      data: {
        ...(data.visaType && { visaType: data.visaType }),
        ...(data.visaNumber && { visaNumber: data.visaNumber }),
        ...(data.issueDate && { issueDate: data.issueDate }),
        ...(data.expiryDate && { expiryDate: data.expiryDate }),
        ...(data.status && { status: data.status }),
        ...(data.documentUrl !== undefined && { documentUrl: data.documentUrl }),
        ...(data.issuingCountry && { issuingCountry: data.issuingCountry })
      }
    });
    return { success: true, message: 'Work visa updated successfully', data: visa };
  }

  // ── 3. GDPR Compliance Requests ────────────────────────────────────────────

  async listGdprRequests(db: PrismaClient): Promise<ApiResponse<any[]>> {
    const requests = await db.gdprRequest.findMany({
      orderBy: { createdAt: 'desc' },
      include: { user: { select: { id: true, firstName: true, lastName: true } } }
    });
    return { success: true, message: 'GDPR requests retrieved', data: requests };
  }

  async createGdprRequest(
    db: PrismaClient,
    userId: string | null,
    userEmail: string,
    requestType: string,
    notes?: string | null
  ): Promise<ApiResponse<any>> {
    const request = await db.gdprRequest.create({
      data: {
        userId,
        userEmail,
        requestType,
        status: 'PENDING',
        notes: notes ?? null
      }
    });
    return { success: true, message: 'GDPR request logged', data: request };
  }

  async processGdprRequest(db: PrismaClient, id: string): Promise<ApiResponse<any>> {
    const request = await db.gdprRequest.findUnique({ where: { id } });
    if (!request) {
      return { success: false, message: 'GDPR request not found' };
    }

    if (request.status === 'COMPLETED') {
      return { success: false, message: 'Request already processed' };
    }

    if (request.requestType === 'DELETE' && request.userId) {
      // Execute the Anonymize/Right to be Forgotten Deletion Flow
      // Scrub profile data while maintaining relations
      await db.user.update({
        where: { id: request.userId },
        data: {
          firstName: 'Anonymized',
          lastName: 'GDPR Deletion',
          email: `deleted-${id.slice(0, 8)}@orbitahr.app`,
          password: 'GDPR_ANONYMIZED',
          phone: null,
          address: null,
          city: null,
          emergencyContactName: null,
          emergencyContactPhone: null,
          emergencyContactRelation: null,
          bankAccountNumber: null,
          bankName: null,
          isActive: false
        }
      });
    }

    const updated = await db.gdprRequest.update({
      where: { id },
      data: {
        status: 'COMPLETED',
        completedAt: new Date()
      }
    });

    return { success: true, message: 'GDPR compliance request processed successfully', data: updated };
  }

  // ── 4. Local Compliance Checklists ─────────────────────────────────────────

  async listComplianceRules(db: PrismaClient, country: string): Promise<ApiResponse<any[]>> {
    const rules = await db.complianceRule.findMany({
      where: { country },
      orderBy: { createdAt: 'asc' }
    });

    if (rules.length === 0) {
      // Preseed standard regional labor guidelines
      let defaultRules: { title: string; description: string }[] = [];
      const c = country.toLowerCase();

      if (c.includes('united states') || c.includes('us')) {
        defaultRules = [
          { title: 'Form I-9 Verification', description: 'Complete identity and work authorization verification within 3 days of employee start date.' },
          { title: 'W-4 Tax withholding form', description: 'Collect signed Form W-4 for federal income tax deductions.' },
          { title: 'State New Hire Reporting', description: 'Report newly hired staff to the State Directory of New Hires.' }
        ];
      } else if (c.includes('united kingdom') || c.includes('uk')) {
        defaultRules = [
          { title: 'P45/P46 Tax Submissions', description: 'Log previous tax code details with HMRC on onboarding.' },
          { title: 'Workplace Pension Auto-Enrollment', description: 'Assess and enroll eligible employees in a workplace pension scheme within 3 months.' },
          { title: 'GDPR Data Processing Rep', description: 'Establish clear records of UK data processing activities.' }
        ];
      } else if (c.includes('germany') || c.includes('de')) {
        defaultRules = [
          { title: 'Social Security Notification', description: 'Submit employee registration details to social security carriers.' },
          { title: 'Health Insurance Choice', description: 'Ensure registration confirmation from chosen Krankenkasse.' },
          { title: 'Works Council (Betriebsrat)', description: 'Ensure the employee council is notified of hiring and contract details.' }
        ];
      } else if (c.includes('france') || c.includes('fr')) {
        defaultRules = [
          { title: 'DPAE Declaration', description: 'Submit DPAE hiring declaration to URSSAF prior to employee start date.' },
          { title: 'Mutuelle Subsidy Scheme', description: 'Enroll employee in the mandatory complementary company health mutual insurance.' },
          { title: 'Pre-hiring Medical Check', description: 'Schedule the mandatory medical check (Visite d\'Information et de Prévention).' }
        ];
      } else {
        // Fallback generic guidelines
        defaultRules = [
          { title: 'Employment Contract Signing', description: 'Ensure written employment terms are agreed and signed.' },
          { title: 'Local Tax ID Verification', description: 'Record employee local tax numbers and withholdings codes.' },
          { title: 'GDPR/Data Consent Record', description: 'Establish formal employee consent for global database hosting.' }
        ];
      }

      await db.complianceRule.createMany({
        data: defaultRules.map(r => ({
          country,
          title: r.title,
          description: r.description,
          isCompleted: false
        }))
      });

      const seeded = await db.complianceRule.findMany({
        where: { country },
        orderBy: { createdAt: 'asc' }
      });
      return { success: true, message: 'Preseeded regional compliance rules', data: seeded };
    }

    return { success: true, message: 'Compliance rules retrieved', data: rules };
  }

  async toggleComplianceRule(db: PrismaClient, ruleId: string): Promise<ApiResponse<any>> {
    const rule = await db.complianceRule.findUnique({ where: { id: ruleId } });
    if (!rule) {
      return { success: false, message: 'Compliance rule not found' };
    }
    const updated = await db.complianceRule.update({
      where: { id: ruleId },
      data: { isCompleted: !rule.isCompleted }
    });
    return { success: true, message: 'Rule state updated successfully', data: updated };
  }

  // ── 5. International Tax Forms ─────────────────────────────────────────────

  async listTaxForms(db: PrismaClient, userId: string): Promise<ApiResponse<any[]>> {
    const forms = await db.internationalTaxForm.findMany({
      where: { userId },
      orderBy: { taxYear: 'desc' }
    });
    return { success: true, message: 'Tax forms retrieved', data: forms };
  }

  async submitTaxForm(
    db: PrismaClient,
    data: { userId: string; formName: string; taxYear: number; fileUrl?: string | null }
  ): Promise<ApiResponse<any>> {
    const form = await db.internationalTaxForm.create({
      data: {
        userId: data.userId,
        formName: data.formName,
        taxYear: data.taxYear,
        fileUrl: data.fileUrl ?? null,
        status: 'SUBMITTED'
      }
    });
    return { success: true, message: 'Tax form submitted successfully', data: form };
  }
}

export const complianceService = new ComplianceService();
