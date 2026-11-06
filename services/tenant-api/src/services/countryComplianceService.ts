import { PrismaClient, ComplianceDocStatus } from '@prisma/tenant-client';

export interface RequiredDocumentField {
  key: 'documentNumber' | 'issueDate' | 'expiryDate' | 'hijriExpiryDate' | 'fileUrl' | 'fileUrlBack';
  label: string;
  required: boolean;
}

export interface DefaultRequirementPreset {
  countryCode: string;
  name: string;
  category: string;
  description: string;
  isMandatory: boolean;
  isExpatOnly: boolean;
  requiresExpiry: boolean;
  expiryNoticeDays: number;
}

export const PRESET_REQUIREMENTS: DefaultRequirementPreset[] = [
  // 🇬🇧 United Kingdom
  {
    countryCode: 'UK',
    name: 'Passport (Valid Copy)',
    category: 'IDENTITY',
    description: 'Color scan of photo page of primary passport',
    isMandatory: true,
    isExpatOnly: false,
    requiresExpiry: true,
    expiryNoticeDays: 90,
  },
  {
    countryCode: 'UK',
    name: 'Right to Work (Share Code / Verification)',
    category: 'WORK_PERMIT',
    description: 'UK Home Office Share Code or manual Right to Work check evidence',
    isMandatory: true,
    isExpatOnly: false,
    requiresExpiry: true,
    expiryNoticeDays: 60,
  },
  {
    countryCode: 'UK',
    name: 'National Insurance (NI) Proof',
    category: 'TAX',
    description: 'Proof of NI number (P45, HMRC letter, or NI card)',
    isMandatory: true,
    isExpatOnly: false,
    requiresExpiry: false,
    expiryNoticeDays: 0,
  },
  {
    countryCode: 'UK',
    name: 'P45 / P46 Starter Checklist',
    category: 'TAX',
    description: 'Tax document from previous employer or new starter declaration',
    isMandatory: true,
    isExpatOnly: false,
    requiresExpiry: false,
    expiryNoticeDays: 0,
  },

  // 🇦🇪 United Arab Emirates (Dubai)
  {
    countryCode: 'AE',
    name: 'Passport & Entry Permit',
    category: 'IDENTITY',
    description: 'Passport copy valid for at least 6 months and entry permit scan',
    isMandatory: true,
    isExpatOnly: false,
    requiresExpiry: true,
    expiryNoticeDays: 90,
  },
  {
    countryCode: 'AE',
    name: 'Emirates ID (Front & Back)',
    category: 'IDENTITY',
    description: 'Official UAE identity card issued by ICP',
    isMandatory: true,
    isExpatOnly: false,
    requiresExpiry: true,
    expiryNoticeDays: 60,
  },
  {
    countryCode: 'AE',
    name: 'Residence Visa / Work Stamping',
    category: 'VISA',
    description: 'Official residency visa stamped in passport',
    isMandatory: true,
    isExpatOnly: true,
    requiresExpiry: true,
    expiryNoticeDays: 60,
  },
  {
    countryCode: 'AE',
    name: 'Ministry of Labour Card / Contract',
    category: 'WORK_PERMIT',
    description: 'MOHRE official electronic work permit card',
    isMandatory: true,
    isExpatOnly: false,
    requiresExpiry: true,
    expiryNoticeDays: 60,
  },
  {
    countryCode: 'AE',
    name: 'Medical Fitness Certificate',
    category: 'MEDICAL',
    description: 'Approved DHA/EHS medical screening test report',
    isMandatory: true,
    isExpatOnly: true,
    requiresExpiry: false,
    expiryNoticeDays: 0,
  },

  // 🇸🇦 Saudi Arabia (KSA)
  {
    countryCode: 'SA',
    name: 'Passport (Color Copy)',
    category: 'IDENTITY',
    description: 'Valid passport copy with at least 6 months validity remaining',
    isMandatory: true,
    isExpatOnly: false,
    requiresExpiry: true,
    expiryNoticeDays: 90,
  },
  {
    countryCode: 'SA',
    name: 'Iqama (Residency Permit)',
    category: 'VISA',
    description: 'Muqeem / Iqama digital card copy for residents',
    isMandatory: true,
    isExpatOnly: true,
    requiresExpiry: true,
    expiryNoticeDays: 60,
  },
  {
    countryCode: 'SA',
    name: 'Border Number / Entry Visa',
    category: 'WORK_PERMIT',
    description: 'Initial entry visa and border registration number',
    isMandatory: true,
    isExpatOnly: true,
    requiresExpiry: true,
    expiryNoticeDays: 30,
  },
  {
    countryCode: 'SA',
    name: 'GOSI Registration Evidence',
    category: 'TAX',
    description: 'General Organization for Social Insurance enrollment proof',
    isMandatory: true,
    isExpatOnly: false,
    requiresExpiry: false,
    expiryNoticeDays: 0,
  },
  {
    countryCode: 'SA',
    name: 'Medical Insurance Approval',
    category: 'MEDICAL',
    description: 'CCHI compliant medical insurance policy certificate',
    isMandatory: true,
    isExpatOnly: false,
    requiresExpiry: true,
    expiryNoticeDays: 30,
  },

  // 🇵🇰 Pakistan
  {
    countryCode: 'PK',
    name: 'CNIC / NICOP (Front & Back)',
    category: 'IDENTITY',
    description: 'NADRA Computerized National Identity Card scan',
    isMandatory: true,
    isExpatOnly: false,
    requiresExpiry: true,
    expiryNoticeDays: 60,
  },
  {
    countryCode: 'PK',
    name: 'FBR NTN Tax Registration Certificate',
    category: 'TAX',
    description: 'Federal Board of Revenue National Tax Number certificate',
    isMandatory: true,
    isExpatOnly: false,
    requiresExpiry: false,
    expiryNoticeDays: 0,
  },
  {
    countryCode: 'PK',
    name: 'Bank Account & Cheque Copy',
    category: 'TAX',
    description: 'Proof of IBAN and active salary account',
    isMandatory: true,
    isExpatOnly: false,
    requiresExpiry: false,
    expiryNoticeDays: 0,
  },
  {
    countryCode: 'PK',
    name: 'Educational Verification / Degrees',
    category: 'QUALIFICATION',
    description: 'Copies of highest degree certificates and transcript',
    isMandatory: true,
    isExpatOnly: false,
    requiresExpiry: false,
    expiryNoticeDays: 0,
  },
];

export const countryComplianceService = {
  /**
   * Seed default requirements for a specific country or all countries in a workspace if none exist.
   */
  async ensureDefaultRequirements(workspaceId: string, countryCode?: string, db?: PrismaClient) {
    if (!db) throw new Error('DB connection required');

    const filter: any = { workspaceId, deletedAt: null };
    if (countryCode) {
      filter.countryCode = countryCode.toUpperCase();
    }

    const existingCount = await db.documentRequirement.count({ where: filter });
    if (existingCount === 0) {
      const presetsToInsert = PRESET_REQUIREMENTS.filter(
        (p) => !countryCode || p.countryCode === countryCode.toUpperCase(),
      );

      if (presetsToInsert.length > 0) {
        await db.documentRequirement.createMany({
          data: presetsToInsert.map((preset) => ({
            workspaceId,
            countryCode: preset.countryCode,
            name: preset.name,
            category: preset.category,
            description: preset.description,
            isMandatory: preset.isMandatory,
            isExpatOnly: preset.isExpatOnly,
            requiresExpiry: preset.requiresExpiry,
            expiryNoticeDays: preset.expiryNoticeDays,
            isCustomByAdmin: false,
          })),
        });
      }
    }
  },

  /**
   * Get all active document requirements for a workspace, optionally filtered by country or office.
   */
  async getRequirements(workspaceId: string, countryCode?: string, officeId?: string, db?: PrismaClient) {
    if (!db) throw new Error('DB connection required');

    await this.ensureDefaultRequirements(workspaceId, countryCode, db);

    const where: any = { workspaceId, deletedAt: null };
    if (countryCode) {
      where.countryCode = countryCode.toUpperCase();
    }
    if (officeId) {
      where.OR = [{ officeId }, { officeId: null }];
    }

    return db.documentRequirement.findMany({
      where,
      orderBy: [{ countryCode: 'asc' }, { isMandatory: 'desc' }, { name: 'asc' }],
    });
  },

  /**
   * Admin: Add a new custom document requirement for a country/office.
   */
  async createRequirement(
    workspaceId: string,
    data: {
      countryCode: string;
      officeId?: string | null;
      name: string;
      category?: string;
      description?: string | null;
      isMandatory?: boolean;
      isExpatOnly?: boolean;
      requiresExpiry?: boolean;
      expiryNoticeDays?: number;
    },
    db?: PrismaClient,
  ) {
    if (!db) throw new Error('DB connection required');

    return db.documentRequirement.create({
      data: {
        workspaceId,
        countryCode: data.countryCode.toUpperCase(),
        officeId: data.officeId || null,
        name: data.name,
        category: data.category || 'IDENTITY',
        description: data.description || null,
        isMandatory: data.isMandatory ?? true,
        isExpatOnly: data.isExpatOnly ?? false,
        requiresExpiry: data.requiresExpiry ?? true,
        expiryNoticeDays: data.expiryNoticeDays ?? 60,
        isCustomByAdmin: true,
      },
    });
  },

  /**
   * Admin: Update an existing requirement rule.
   */
  async updateRequirement(workspaceId: string, id: string, data: any, db?: PrismaClient) {
    if (!db) throw new Error('DB connection required');

    return db.documentRequirement.updateMany({
      where: { id, workspaceId, deletedAt: null },
      data: {
        ...(data.name && { name: data.name }),
        ...(data.category && { category: data.category }),
        ...(data.description !== undefined && { description: data.description }),
        ...(data.isMandatory !== undefined && { isMandatory: Boolean(data.isMandatory) }),
        ...(data.isExpatOnly !== undefined && { isExpatOnly: Boolean(data.isExpatOnly) }),
        ...(data.requiresExpiry !== undefined && { requiresExpiry: Boolean(data.requiresExpiry) }),
        ...(data.expiryNoticeDays !== undefined && { expiryNoticeDays: Number(data.expiryNoticeDays) }),
        ...(data.officeId !== undefined && { officeId: data.officeId }),
        ...(data.countryCode && { countryCode: data.countryCode.toUpperCase() }),
      },
    });
  },

  /**
   * Admin: Soft-delete a requirement rule.
   */
  async deleteRequirement(workspaceId: string, id: string, db?: PrismaClient) {
    if (!db) throw new Error('DB connection required');

    return db.documentRequirement.updateMany({
      where: { id, workspaceId },
      data: { deletedAt: new Date() },
    });
  },

  /**
   * Auto-generate or sync compliance document checklist for a specific employee
   * based on their office location, country, and expat status.
   */
  async generateEmployeeChecklist(workspaceId: string, employeeId: string, db?: PrismaClient) {
    if (!db) throw new Error('DB connection required');

    const employee = await db.employee.findFirst({
      where: { id: employeeId, workspaceId, deletedAt: null },
      include: { office: true },
    });

    if (!employee) throw new Error('Employee not found');

    // Resolve target country code from assigned office or location
    let targetCountryCode = employee.office?.country || 'UK';
    if (!targetCountryCode && employee.location) {
      if (employee.location.toLowerCase().includes('dubai') || employee.location.toLowerCase().includes('uae')) {
        targetCountryCode = 'AE';
      } else if (employee.location.toLowerCase().includes('saudi') || employee.location.toLowerCase().includes('riyadh')) {
        targetCountryCode = 'SA';
      } else if (employee.location.toLowerCase().includes('pakistan') || employee.location.toLowerCase().includes('lahore') || employee.location.toLowerCase().includes('karachi')) {
        targetCountryCode = 'PK';
      } else {
        targetCountryCode = 'UK';
      }
    }

    targetCountryCode = targetCountryCode.toUpperCase();

    // Get requirements for country & office
    const requirements = await this.getRequirements(
      workspaceId,
      targetCountryCode,
      employee.officeId || undefined,
      db,
    );

    // Filter expat vs national requirements
    const applicableReqs = requirements.filter((req: { isExpatOnly: boolean; id: string }) => {
      if (req.isExpatOnly && !employee.isExpat) return false;
      return true;
    });

    // Existing docs for employee
    const existingDocs = await db.employeeComplianceDoc.findMany({
      where: { workspaceId, employeeId, deletedAt: null },
    });

    const existingReqIds = new Set(existingDocs.map((d: { requirementId: string | null }) => d.requirementId).filter(Boolean));

    const newDocsToCreate = applicableReqs.filter((req: { id: string }) => !existingReqIds.has(req.id));

    if (newDocsToCreate.length > 0) {
      await db.employeeComplianceDoc.createMany({
        data: newDocsToCreate.map((req: { id: string; name: string; category: string; description?: string | null }) => ({
          workspaceId,
          employeeId,
          requirementId: req.id,
          name: req.name,
          category: req.category,
          verificationStatus: 'PENDING' as const,
          notes: req.description,
        })),
      });
    }

    return db.employeeComplianceDoc.findMany({
      where: { workspaceId, employeeId, deletedAt: null },
      include: { requirement: true },
      orderBy: { createdAt: 'asc' },
    });
  },

  /**
   * List employee compliance docs with status and requirement details.
   */
  async listEmployeeDocs(workspaceId: string, employeeId: string, db?: PrismaClient) {
    if (!db) throw new Error('DB connection required');

    // First ensure checklist is generated
    await this.generateEmployeeChecklist(workspaceId, employeeId, db);

    return db.employeeComplianceDoc.findMany({
      where: { workspaceId, employeeId, deletedAt: null },
      include: { requirement: true },
      orderBy: { createdAt: 'asc' },
    });
  },

  /**
   * Onboarding: resolve which documents/metadata fields an employee must submit,
   * based on their office's country and expat status, alongside anything already on file.
   */
  async getRequiredDocumentsForEmployee(workspaceId: string, employeeId: string, db?: PrismaClient) {
    if (!db) throw new Error('DB connection required');

    // Scoped to the caller's workspace — the lookup used to match an employee in
    // ANY workspace and then generate a checklist inside that other workspace.
    const employee = await db.employee.findFirst({
      where: { id: employeeId, workspaceId, deletedAt: null },
      include: { office: true },
    });
    if (!employee) throw new Error('Employee not found');

    const docs = await this.generateEmployeeChecklist(employee.workspaceId, employeeId, db);
    const countryCode = (employee.office?.country || 'UK').toUpperCase();

    const requirements = docs.map((doc: any) => {
      const requirement = doc.requirement;
      const needsBackScan = /front\s*&\s*back|front\/back/i.test(doc.name);
      const needsHijriExpiry = countryCode === 'SA' && doc.category === 'VISA';
      const requiresExpiry = requirement?.requiresExpiry ?? false;

      const fields: RequiredDocumentField[] = [
        { key: 'documentNumber', label: 'Document / reference number', required: true },
        ...(requiresExpiry ? [{ key: 'expiryDate' as const, label: 'Expiry date', required: true }] : []),
        ...(needsHijriExpiry
          ? [{ key: 'hijriExpiryDate' as const, label: 'Hijri expiry date', required: false }]
          : []),
        { key: 'fileUrl' as const, label: needsBackScan ? 'Front scan' : 'Document scan', required: true },
        ...(needsBackScan ? [{ key: 'fileUrlBack' as const, label: 'Back scan', required: true }] : []),
      ];

      return {
        requirementId: doc.requirementId,
        name: doc.name,
        category: doc.category,
        description: requirement?.description ?? null,
        isMandatory: requirement?.isMandatory ?? true,
        requiresExpiry,
        expiryNoticeDays: requirement?.expiryNoticeDays ?? 60,
        fields,
        submittedDocument: {
          id: doc.id,
          verificationStatus: doc.verificationStatus,
          documentNumber: doc.documentNumber,
          issueDate: doc.issueDate,
          expiryDate: doc.expiryDate,
          hijriExpiryDate: doc.hijriExpiryDate,
          fileUrl: doc.fileUrl,
          fileUrlBack: doc.fileUrlBack,
          notes: doc.notes,
        },
      };
    });

    return {
      employeeId,
      countryCode,
      officeId: employee.officeId,
      isExpat: employee.isExpat,
      requirements,
    };
  },

  /**
   * Upsert an employee compliance document upload/detail.
   */
  async upsertEmployeeDoc(
    workspaceId: string,
    employeeId: string,
    data: {
      id?: string;
      requirementId?: string;
      name: string;
      category?: string;
      documentNumber?: string;
      issueDate?: string | null;
      expiryDate?: string | null;
      hijriExpiryDate?: string | null;
      fileUrl?: string;
      fileUrlBack?: string;
      notes?: string;
    },
    db?: PrismaClient,
  ) {
    if (!db) throw new Error('DB connection required');

    const issueDate = data.issueDate ? new Date(data.issueDate) : null;
    const expiryDate = data.expiryDate ? new Date(data.expiryDate) : null;

    if (data.id) {
      return db.employeeComplianceDoc.update({
        where: { id: data.id },
        data: {
          documentNumber: data.documentNumber,
          issueDate,
          expiryDate,
          hijriExpiryDate: data.hijriExpiryDate,
          fileUrl: data.fileUrl,
          fileUrlBack: data.fileUrlBack,
          notes: data.notes,
          verificationStatus: ComplianceDocStatus.PENDING, // Reset to pending for HR review upon update
        },
      });
    }

    return db.employeeComplianceDoc.create({
      data: {
        workspaceId,
        employeeId,
        requirementId: data.requirementId || null,
        name: data.name,
        category: data.category || 'IDENTITY',
        documentNumber: data.documentNumber,
        issueDate,
        expiryDate,
        hijriExpiryDate: data.hijriExpiryDate,
        fileUrl: data.fileUrl,
        fileUrlBack: data.fileUrlBack,
        notes: data.notes,
        verificationStatus: ComplianceDocStatus.PENDING,
      },
    });
  },

  /**
   * HR: Verify or reject an employee compliance document.
   */
  async verifyEmployeeDoc(
    workspaceId: string,
    docId: string,
    status: ComplianceDocStatus,
    notes?: string,
    db?: PrismaClient,
  ) {
    if (!db) throw new Error('DB connection required');

    return db.employeeComplianceDoc.updateMany({
      where: { id: docId, workspaceId },
      data: {
        verificationStatus: status,
        ...(notes && { notes }),
      },
    });
  },

  /**
   * Visa Records CRUD
   */
  async listVisaRecords(workspaceId: string, employeeId?: string, db?: PrismaClient) {
    if (!db) throw new Error('DB connection required');

    const where: any = { workspaceId, deletedAt: null };
    if (employeeId) where.employeeId = employeeId;

    return db.employeeVisaRecord.findMany({
      where,
      include: { employee: { select: { id: true, firstName: true, lastName: true, location: true, officeId: true } } },
      orderBy: { expiryDate: 'asc' },
    });
  },

  async upsertVisaRecord(
    workspaceId: string,
    data: {
      id?: string;
      employeeId: string;
      visaType: string;
      visaNumber?: string;
      sponsorName?: string;
      issueDate?: string | null;
      expiryDate?: string | null;
      status?: string;
      notes?: string;
    },
    db?: PrismaClient,
  ) {
    if (!db) throw new Error('DB connection required');

    const issueDate = data.issueDate ? new Date(data.issueDate) : null;
    const expiryDate = data.expiryDate ? new Date(data.expiryDate) : null;

    if (data.id) {
      return db.employeeVisaRecord.update({
        where: { id: data.id },
        data: {
          visaType: data.visaType,
          visaNumber: data.visaNumber,
          sponsorName: data.sponsorName,
          issueDate,
          expiryDate,
          status: data.status || 'ACTIVE',
          notes: data.notes,
        },
      });
    }

    return db.employeeVisaRecord.create({
      data: {
        workspaceId,
        employeeId: data.employeeId,
        visaType: data.visaType,
        visaNumber: data.visaNumber,
        sponsorName: data.sponsorName,
        issueDate,
        expiryDate,
        status: data.status || 'ACTIVE',
        notes: data.notes,
      },
    });
  },

  /**
   * Global HR regional compliance statistics dashboard metrics.
   */
  async getComplianceOverview(workspaceId: string, countryCode?: string, officeId?: string, db?: PrismaClient) {
    if (!db) throw new Error('DB connection required');

    const employeeWhere: any = { workspaceId, deletedAt: null };
    if (officeId) {
      employeeWhere.officeId = officeId;
    }

    const employees = await db.employee.findMany({
      where: employeeWhere,
      include: { office: true, complianceDocs: { where: { deletedAt: null } }, visaRecords: { where: { deletedAt: null } } },
    });

    const filteredEmployees = employees.filter((emp: { office?: { country?: string | null } | null; location: string }) => {
      if (!countryCode) return true;
      const empCountry = emp.office?.country || emp.location;
      return empCountry.toLowerCase().includes(countryCode.toLowerCase());
    });

    const totalEmployees = filteredEmployees.length;

    let totalDocsCount = 0;
    let verifiedDocsCount = 0;
    let pendingVerificationCount = 0;
    let expiredDocsCount = 0;
    const expiriesIn30Days: any[] = [];
    const expiriesIn60Days: any[] = [];

    const now = new Date();
    const date30Days = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);
    const date60Days = new Date(now.getTime() + 60 * 24 * 60 * 60 * 1000);

    for (const emp of filteredEmployees) {
      for (const doc of emp.complianceDocs) {
        totalDocsCount++;
        if (doc.verificationStatus === 'VERIFIED') verifiedDocsCount++;
        if (doc.verificationStatus === 'PENDING') pendingVerificationCount++;

        if (doc.expiryDate) {
          const exp = new Date(doc.expiryDate);
          if (exp < now) {
            expiredDocsCount++;
          } else if (exp <= date30Days) {
            expiriesIn30Days.push({
              employeeId: emp.id,
              employeeName: `${emp.firstName} ${emp.lastName}`,
              docName: doc.name,
              expiryDate: doc.expiryDate,
              office: emp.office?.name || emp.location,
            });
          } else if (exp <= date60Days) {
            expiriesIn60Days.push({
              employeeId: emp.id,
              employeeName: `${emp.firstName} ${emp.lastName}`,
              docName: doc.name,
              expiryDate: doc.expiryDate,
              office: emp.office?.name || emp.location,
            });
          }
        }
      }

      for (const visa of emp.visaRecords) {
        if (visa.expiryDate) {
          const exp = new Date(visa.expiryDate);
          if (exp < now) {
            expiredDocsCount++;
          } else if (exp <= date30Days) {
            expiriesIn30Days.push({
              employeeId: emp.id,
              employeeName: `${emp.firstName} ${emp.lastName}`,
              docName: `Visa: ${visa.visaType}`,
              expiryDate: visa.expiryDate,
              office: emp.office?.name || emp.location,
            });
          }
        }
      }
    }

    const complianceRate = totalDocsCount > 0 ? Math.round((verifiedDocsCount / totalDocsCount) * 100) : 100;

    return {
      totalEmployees,
      totalDocsCount,
      verifiedDocsCount,
      pendingVerificationCount,
      expiredDocsCount,
      complianceRate,
      expiriesIn30Days,
      expiriesIn60Days,
    };
  },
};
