import { PrismaClient, Prisma } from '@prisma/tenant-client';
import type { ApiResponse } from '../types';

function db(prisma: PrismaClient): any {
  return prisma;
}

export class WorkforceService {
  // ── 1. Skills Directory & Gap Analysis ─────────────────────────────────────

  async listSkills(prisma: PrismaClient): Promise<ApiResponse<any[]>> {
    let count = await db(prisma).skill.count();
    if (count === 0) {
      await this.preSeedSkills(prisma);
    }
    const skills = await db(prisma).skill.findMany({
      orderBy: { name: 'asc' }
    });
    return { success: true, message: 'Skills retrieved', data: skills };
  }

  async createSkill(data: { name: string; category: string; description?: string }, prisma: PrismaClient): Promise<ApiResponse<any>> {
    const existing = await db(prisma).skill.findUnique({ where: { name: data.name } });
    if (existing) {
      return { success: false, message: 'Skill with this name already exists' };
    }
    const skill = await db(prisma).skill.create({
      data: {
        name: data.name,
        category: data.category,
        description: data.description ?? null
      }
    });
    return { success: true, message: 'Skill created successfully', data: skill };
  }

  async updateSkill(id: string, data: { name?: string; category?: string; description?: string }, prisma: PrismaClient): Promise<ApiResponse<any>> {
    const skill = await db(prisma).skill.update({
      where: { id },
      data: {
        ...(data.name && { name: data.name }),
        ...(data.category && { category: data.category }),
        ...(data.description !== undefined && { description: data.description })
      }
    });
    return { success: true, message: 'Skill updated successfully', data: skill };
  }

  async deleteSkill(id: string, prisma: PrismaClient): Promise<ApiResponse<null>> {
    await db(prisma).skill.delete({ where: { id } });
    return { success: true, message: 'Skill deleted successfully', data: null };
  }

  async getEmployeeSkills(userId: string, prisma: PrismaClient): Promise<ApiResponse<any[]>> {
    const skills = await db(prisma).employeeSkill.findMany({
      where: { userId },
      include: { skill: true },
      orderBy: { skill: { name: 'asc' } }
    });
    return { success: true, message: 'Employee skills retrieved', data: skills };
  }

  async upsertEmployeeSkill(userId: string, data: { skillId: string; level: number }, prisma: PrismaClient): Promise<ApiResponse<any>> {
    const row = await db(prisma).employeeSkill.upsert({
      where: { userId_skillId: { userId, skillId: data.skillId } },
      update: { level: data.level },
      create: { userId, skillId: data.skillId, level: data.level }
    });
    return { success: true, message: 'Employee skill updated', data: row };
  }

  async deleteEmployeeSkill(userId: string, skillId: string, prisma: PrismaClient): Promise<ApiResponse<null>> {
    await db(prisma).employeeSkill.delete({
      where: { userId_skillId: { userId, skillId } }
    });
    return { success: true, message: 'Employee skill removed', data: null };
  }

  async getPositionSkills(positionId: string, prisma: PrismaClient): Promise<ApiResponse<any[]>> {
    const skills = await db(prisma).positionSkillRequirement.findMany({
      where: { positionId },
      include: { skill: true },
      orderBy: { skill: { name: 'asc' } }
    });
    return { success: true, message: 'Position skills retrieved', data: skills };
  }

  async upsertPositionSkill(positionId: string, data: { skillId: string; minLevel: number }, prisma: PrismaClient): Promise<ApiResponse<any>> {
    const row = await db(prisma).positionSkillRequirement.upsert({
      where: { positionId_skillId: { positionId, skillId: data.skillId } },
      update: { minLevel: data.minLevel },
      create: { positionId, skillId: data.skillId, minLevel: data.minLevel }
    });
    return { success: true, message: 'Position skill requirement updated', data: row };
  }

  async deletePositionSkill(positionId: string, skillId: string, prisma: PrismaClient): Promise<ApiResponse<null>> {
    await db(prisma).positionSkillRequirement.delete({
      where: { positionId_skillId: { positionId, skillId } }
    });
    return { success: true, message: 'Position skill requirement removed', data: null };
  }

  async getSkillsGapAnalysis(prisma: PrismaClient): Promise<ApiResponse<any[]>> {
    const users = await db(prisma).user.findMany({
      where: { isActive: true, positionId: { not: null } },
      select: {
        id: true,
        firstName: true,
        lastName: true,
        department: { select: { name: true } },
        position: {
          select: {
            id: true,
            title: true,
            skillRequirements: {
              include: { skill: true }
            }
          }
        },
        employeeSkills: {
          include: { skill: true }
        }
      }
    });

    const analysisResult: any[] = [];

    for (const u of users) {
      if (!u.position || u.position.skillRequirements.length === 0) continue;

      const userSkillMap = new Map<string, number>();
      for (const es of u.employeeSkills) {
        userSkillMap.set(es.skillId, es.level);
      }

      const gaps: any[] = [];
      let totalGap = 0;

      for (const req of u.position.skillRequirements) {
        const userLevel = userSkillMap.get(req.skillId) ?? 0;
        const gap = userLevel - req.minLevel;

        gaps.push({
          skillId: req.skillId,
          skillName: req.skill.name,
          category: req.skill.category,
          requiredLevel: req.minLevel,
          actualLevel: userLevel,
          gap
        });

        if (gap < 0) {
          totalGap += Math.abs(gap);
        }
      }

      analysisResult.push({
        userId: u.id,
        userName: `${u.firstName} ${u.lastName}`.trim(),
        departmentName: u.department?.name ?? 'N/A',
        positionTitle: u.position.title,
        gaps,
        totalGapScore: totalGap
      });
    }

    return { success: true, message: 'Skills gap analysis retrieved', data: analysisResult };
  }

  private async preSeedSkills(prisma: PrismaClient): Promise<void> {
    const defaultSkills = [
      { name: 'Project Management', category: 'Leadership', description: 'Planning, scheduling, executing, and closing projects.' },
      { name: 'Public Speaking', category: 'Soft Skills', description: 'Effectively presenting concepts and pitches to groups.' },
      { name: 'Conflict Resolution', category: 'Soft Skills', description: 'Mediating and resolving professional disputes.' },
      { name: 'Team Leadership', category: 'Leadership', description: 'Leading teams to successful task completions.' },
      { name: 'Strategic Planning', category: 'Leadership', description: 'Setting corporate milestones and forecasting growth.' },
      { name: 'React Frontend Development', category: 'Technical', description: 'Building modern interfaces using React and Next.js.' },
      { name: 'Node.js Backend Development', category: 'Technical', description: 'Creating scalable APIs using Express and Node.' },
      { name: 'PostgreSQL Database Design', category: 'Technical', description: 'Relational schema design, optimization, and querying.' },
      { name: 'TypeScript Programming', category: 'Technical', description: 'Type-safe JavaScript development.' },
      { name: 'Financial Budgeting', category: 'Technical', description: 'Managing operational and departmental budgets.' },
      { name: 'Customer Relationship Management', category: 'Soft Skills', description: 'Managing interactions with active and potential leads.' },
      { name: 'Data Analysis & SQL', category: 'Technical', description: 'Querying and extracting insights from database sheets.' },
      { name: 'DevOps & CI/CD', category: 'Technical', description: 'Automating build pipelines and server maintenance.' },
      { name: 'Technical Writing', category: 'Soft Skills', description: 'Drafting developer documents and product specs.' },
      { name: 'Agile Scrum Methodology', category: 'Leadership', description: 'Managing sprints and agile meetings.' }
    ];

    for (const skill of defaultSkills) {
      await db(prisma).skill.upsert({
        where: { name: skill.name },
        update: {},
        create: skill
      });
    }
  }

  // ── 2. Scenario Sandbox Org Planner ────────────────────────────────────────

  async listScenarios(prisma: PrismaClient): Promise<ApiResponse<any[]>> {
    const scenarios = await db(prisma).workforceScenario.findMany({
      orderBy: { updatedAt: 'desc' }
    });
    return { success: true, message: 'Workforce scenarios', data: scenarios };
  }

  async getScenario(id: string, prisma: PrismaClient): Promise<ApiResponse<any>> {
    const scenario = await db(prisma).workforceScenario.findUnique({
      where: { id },
      include: {
        departments: {
          include: {
            positions: true
          }
        },
        positions: {
          where: { departmentId: null }
        }
      }
    });

    if (!scenario) return { success: false, message: 'Scenario not found' };
    return { success: true, message: 'Scenario details', data: scenario };
  }

  async createScenario(data: { name: string; description?: string; budget?: number }, prisma: PrismaClient): Promise<ApiResponse<any>> {
    const scenario = await db(prisma).workforceScenario.create({
      data: {
        name: data.name,
        description: data.description ?? null,
        budget: data.budget ?? null,
        status: 'DRAFT'
      }
    });
    return { success: true, message: 'Scenario created successfully', data: scenario };
  }

  async updateScenario(id: string, data: { name?: string; description?: string; status?: string; budget?: number }, prisma: PrismaClient): Promise<ApiResponse<any>> {
    const scenario = await db(prisma).workforceScenario.update({
      where: { id },
      data: {
        ...(data.name && { name: data.name }),
        ...(data.description !== undefined && { description: data.description }),
        ...(data.status && { status: data.status }),
        ...(data.budget !== undefined && { budget: data.budget })
      }
    });
    return { success: true, message: 'Scenario updated successfully', data: scenario };
  }

  async deleteScenario(id: string, prisma: PrismaClient): Promise<ApiResponse<null>> {
    await db(prisma).workforceScenario.delete({ where: { id } });
    return { success: true, message: 'Scenario deleted', data: null };
  }

  async createScenarioDepartment(data: { scenarioId: string; name: string; description?: string; managerId?: string; parentId?: string }, prisma: PrismaClient): Promise<ApiResponse<any>> {
    const dept = await db(prisma).scenarioDepartment.create({
      data: {
        scenarioId: data.scenarioId,
        name: data.name,
        description: data.description ?? null,
        managerId: data.managerId ?? null,
        parentId: data.parentId ?? null
      }
    });
    return { success: true, message: 'Sandbox department created', data: dept };
  }

  async updateScenarioDepartment(id: string, data: { name?: string; description?: string; managerId?: string; parentId?: string }, prisma: PrismaClient): Promise<ApiResponse<any>> {
    const dept = await db(prisma).scenarioDepartment.update({
      where: { id },
      data: {
        ...(data.name && { name: data.name }),
        ...(data.description !== undefined && { description: data.description }),
        ...(data.managerId !== undefined && { managerId: data.managerId }),
        ...(data.parentId !== undefined && { parentId: data.parentId })
      }
    });
    return { success: true, message: 'Sandbox department updated', data: dept };
  }

  async deleteScenarioDepartment(id: string, prisma: PrismaClient): Promise<ApiResponse<null>> {
    await db(prisma).scenarioDepartment.delete({ where: { id } });
    return { success: true, message: 'Sandbox department deleted', data: null };
  }

  async createScenarioPosition(data: { scenarioId: string; departmentId?: string; title: string; description?: string; roleId?: string; basicSalary?: number; count?: number }, prisma: PrismaClient): Promise<ApiResponse<any>> {
    const pos = await db(prisma).scenarioPosition.create({
      data: {
        scenarioId: data.scenarioId,
        departmentId: data.departmentId ?? null,
        title: data.title,
        description: data.description ?? null,
        roleId: data.roleId ?? null,
        basicSalary: data.basicSalary ?? null,
        count: data.count ?? 1
      }
    });
    return { success: true, message: 'Sandbox position created', data: pos };
  }

  async updateScenarioPosition(id: string, data: { title?: string; description?: string; roleId?: string; basicSalary?: number; count?: number }, prisma: PrismaClient): Promise<ApiResponse<any>> {
    const pos = await db(prisma).scenarioPosition.update({
      where: { id },
      data: {
        ...(data.title && { title: data.title }),
        ...(data.description !== undefined && { description: data.description }),
        ...(data.roleId !== undefined && { roleId: data.roleId }),
        ...(data.basicSalary !== undefined && { basicSalary: data.basicSalary }),
        ...(data.count !== undefined && { count: data.count })
      }
    });
    return { success: true, message: 'Sandbox position updated', data: pos };
  }

  async deleteScenarioPosition(id: string, prisma: PrismaClient): Promise<ApiResponse<null>> {
    await db(prisma).scenarioPosition.delete({ where: { id } });
    return { success: true, message: 'Sandbox position deleted', data: null };
  }

  async applyScenario(id: string, prisma: PrismaClient): Promise<ApiResponse<any>> {
    const scenario = await db(prisma).workforceScenario.findUnique({
      where: { id },
      include: {
        departments: {
          include: {
            positions: true
          }
        },
        positions: {
          where: { departmentId: null }
        }
      }
    });

    if (!scenario) return { success: false, message: 'Scenario not found' };
    if (scenario.status === 'APPLIED') {
      return { success: false, message: 'Scenario has already been applied.' };
    }

    const appliedResults = await prisma.$transaction(async (tx) => {
      // 1. Build a map of ScenarioDepartment ID -> Live Department ID
      const scenarioToLiveDeptMap = new Map<string, string>();

      // Order Scenario Departments by parent hierarchy: root level (parentId null) first.
      const depts = [...scenario.departments];
      const rootDepts = depts.filter((d: any) => !d.parentId);
      const nestedDepts = depts.filter((d: any) => d.parentId);

      const createDept = async (sd: any) => {
        // Check if name conflict exists in live database
        let liveDept = await tx.department.findFirst({
          where: { name: sd.name }
        });

        if (!liveDept) {
          liveDept = await tx.department.create({
            data: {
              name: sd.name,
              description: sd.description,
              managerId: sd.managerId,
              isActive: true
            }
          });
        }
        scenarioToLiveDeptMap.set(sd.id, liveDept.id);

        // Process children
        const children = nestedDepts.filter((c: any) => c.parentId === sd.id);
        for (const child of children) {
          await createDept(child);
        }
      };

      for (const root of rootDepts) {
        await createDept(root);
      }

      // Handle nested depts that might have been skipped if parent wasn't found (fallback)
      for (const sd of nestedDepts) {
        if (!scenarioToLiveDeptMap.has(sd.id)) {
          await createDept(sd);
        }
      }

      // 2. Map & Create Positions
      const positionsToCreate = [
        ...scenario.positions,
        ...scenario.departments.flatMap((d: any) => d.positions)
      ];

      const livePositions: any[] = [];

      for (const sp of positionsToCreate) {
        const liveDeptId = sp.departmentId ? scenarioToLiveDeptMap.get(sp.departmentId) : null;

        // Check if position already exists in this department
        let livePos = await tx.position.findFirst({
          where: {
            title: sp.title,
            departmentId: liveDeptId
          }
        });

        if (!livePos) {
          livePos = await tx.position.create({
            data: {
              title: sp.title,
              description: sp.description,
              departmentId: liveDeptId,
              roleId: sp.roleId,
              isActive: true
            }
          });
        }
        livePositions.push(livePos);
      }

      // 3. Mark Scenario as APPLIED
      await tx.workforceScenario.update({
        where: { id },
        data: { status: 'APPLIED' }
      });

      return {
        departmentsCreated: scenarioToLiveDeptMap.size,
        positionsCreated: livePositions.length
      };
    });

    return { success: true, message: 'Scenario applied to live organization successfully', data: appliedResults };
  }

  // ── 3. Headcount Planning & Budgeting ──────────────────────────────────────

  async listBudgets(prisma: PrismaClient): Promise<ApiResponse<any[]>> {
    const budgets = await db(prisma).departmentBudget.findMany({
      include: { department: { select: { id: true, name: true } } },
      orderBy: [{ fiscalYear: 'desc' }, { department: { name: 'asc' } }]
    });
    return { success: true, message: 'Department budgets', data: budgets };
  }

  async upsertDepartmentBudget(data: { departmentId: string; fiscalYear: string; quarter?: string; amount: number }, prisma: PrismaClient): Promise<ApiResponse<any>> {
    // Check if department exists
    const dept = await db(prisma).department.findUnique({ where: { id: data.departmentId } });
    if (!dept) return { success: false, message: 'Department not found' };

    // Unique combination: departmentId + fiscalYear + quarter
    const existing = await db(prisma).departmentBudget.findFirst({
      where: {
        departmentId: data.departmentId,
        fiscalYear: data.fiscalYear,
        quarter: data.quarter ?? null
      }
    });

    let row;
    if (existing) {
      row = await db(prisma).departmentBudget.update({
        where: { id: existing.id },
        data: { amount: data.amount }
      });
    } else {
      row = await db(prisma).departmentBudget.create({
        data: {
          departmentId: data.departmentId,
          fiscalYear: data.fiscalYear,
          quarter: data.quarter ?? null,
          amount: data.amount
        }
      });
    }

    return { success: true, message: 'Department budget saved successfully', data: row };
  }

  async deleteDepartmentBudget(id: string, prisma: PrismaClient): Promise<ApiResponse<null>> {
    await db(prisma).departmentBudget.delete({ where: { id } });
    return { success: true, message: 'Department budget deleted', data: null };
  }

  async listHeadcountRequests(filters: { departmentId?: string; status?: string }, prisma: PrismaClient): Promise<ApiResponse<any[]>> {
    const where: any = {
      ...(filters.departmentId && { departmentId: filters.departmentId }),
      ...(filters.status && { status: filters.status })
    };

    const requests = await db(prisma).headcountRequest.findMany({
      where,
      include: {
        department: { select: { id: true, name: true } },
        hiredUser: { select: { id: true, firstName: true, lastName: true, email: true } }
      },
      orderBy: { targetHireDate: 'asc' }
    });
    return { success: true, message: 'Headcount requests retrieved', data: requests };
  }

  async createHeadcountRequest(
    data: { departmentId: string; title: string; salary: number; currency?: string; targetHireDate: string; status?: string },
    prisma: PrismaClient
  ): Promise<ApiResponse<any>> {
    const row = await db(prisma).headcountRequest.create({
      data: {
        departmentId: data.departmentId,
        title: data.title,
        salary: data.salary,
        currency: data.currency ?? 'USD',
        targetHireDate: new Date(data.targetHireDate),
        status: data.status ?? 'DRAFT'
      },
      include: { department: { select: { name: true } } }
    });
    return { success: true, message: 'Headcount request created successfully', data: row };
  }

  async updateHeadcountRequest(
    id: string,
    data: { title?: string; salary?: number; currency?: string; targetHireDate?: string; status?: string; hiredUserId?: string },
    prisma: PrismaClient
  ): Promise<ApiResponse<any>> {
    const row = await db(prisma).headcountRequest.update({
      where: { id },
      data: {
        ...(data.title && { title: data.title }),
        ...(data.salary !== undefined && { salary: data.salary }),
        ...(data.currency && { currency: data.currency }),
        ...(data.targetHireDate && { targetHireDate: new Date(data.targetHireDate) }),
        ...(data.status && { status: data.status }),
        ...(data.hiredUserId !== undefined && { hiredUserId: data.hiredUserId })
      },
      include: {
        department: { select: { name: true } },
        hiredUser: { select: { id: true, firstName: true, lastName: true } }
      }
    });
    return { success: true, message: 'Headcount request updated successfully', data: row };
  }

  async deleteHeadcountRequest(id: string, prisma: PrismaClient): Promise<ApiResponse<null>> {
    await db(prisma).headcountRequest.delete({ where: { id } });
    return { success: true, message: 'Headcount request deleted successfully', data: null };
  }

  async getHeadcountForecastAndBudget(prisma: PrismaClient): Promise<ApiResponse<any>> {
    const departments = await db(prisma).department.findMany({
      where: { isActive: true },
      include: {
        users: { where: { isActive: true } },
        budgets: { where: { fiscalYear: '2026' } }, // default comparison year
        headcountRequests: {
          where: {
            fiscalYear: undefined, // check target date
            status: { in: ['APPROVED', 'RECRUITING'] }
          }
        }
      }
    });

    const breakdown = departments.map((dept: any) => {
      // 1. Calculate actual payroll: Sum of basicSalary (or salary) of active employees
      const actualPayroll = dept.users.reduce((acc: number, u: any) => {
        const val = u.salary ?? u.basicSalary ?? 0;
        return acc + Number(val);
      }, 0);

      // 2. Budget
      const budgetAmount = dept.budgets.reduce((acc: number, b: any) => acc + Number(b.amount), 0);

      // 3. Headcount Forecast (approved requests that haven't been completed/hired yet)
      const forecastedCost = dept.headcountRequests.reduce((acc: number, hr: any) => {
        return acc + Number(hr.salary);
      }, 0);

      const totalProjectedSpend = actualPayroll + forecastedCost;
      const remainingBudget = budgetAmount - totalProjectedSpend;

      return {
        departmentId: dept.id,
        departmentName: dept.name,
        budget: budgetAmount,
        actualPayroll,
        forecastedCost,
        totalProjectedSpend,
        remainingBudget,
        vacanciesCount: dept.headcountRequests.length,
        headcountCount: dept.users.length
      };
    });

    // Company wide summary
    const totals = breakdown.reduce(
      (acc: any, curr: any) => {
        acc.budget += curr.budget;
        acc.actualPayroll += curr.actualPayroll;
        acc.forecastedCost += curr.forecastedCost;
        acc.totalProjectedSpend += curr.totalProjectedSpend;
        acc.remainingBudget += curr.remainingBudget;
        acc.vacanciesCount += curr.vacanciesCount;
        acc.headcountCount += curr.headcountCount;
        return acc;
      },
      { budget: 0, actualPayroll: 0, forecastedCost: 0, totalProjectedSpend: 0, remainingBudget: 0, vacanciesCount: 0, headcountCount: 0 }
    );

    return {
      success: true,
      message: 'Headcount vs budget analysis',
      data: {
        breakdown,
        totals
      }
    };
  }

  // ── 4. Organizational Structure Analytics ──────────────────────────────────

  async getOrgAnalytics(prisma: PrismaClient): Promise<ApiResponse<any>> {
    const users = await db(prisma).user.findMany({
      where: { isActive: true },
      select: {
        id: true,
        managerId: true
      }
    });

    if (users.length === 0) {
      return {
        success: true,
        message: 'No active workforce',
        data: { managerCount: 0, icCount: 0, avgSpanOfControl: 0, maxSpanOfControl: 0, depth: 0 }
      };
    }

    // Map: managerId -> array of reports
    const reportMap = new Map<string, string[]>();
    const allUserIds = new Set<string>();

    for (const u of users) {
      allUserIds.add(u.id);
      if (u.managerId) {
        if (!reportMap.has(u.managerId)) {
          reportMap.set(u.managerId, []);
        }
        reportMap.get(u.managerId)!.push(u.id);
      }
    }

    // Managers are users whose ID is a key in reportMap and are active users
    const managers = Array.from(reportMap.keys()).filter((mId) => allUserIds.has(mId));
    const managerCount = managers.length;
    const icCount = users.length - managerCount;

    // Span of Control statistics
    let maxSpanOfControl = 0;
    let totalSpanOfControl = 0;

    for (const mId of managers) {
      const reports = reportMap.get(mId)!.length;
      totalSpanOfControl += reports;
      if (reports > maxSpanOfControl) {
        maxSpanOfControl = reports;
      }
    }

    const avgSpanOfControl = managerCount > 0 ? Number((totalSpanOfControl / managerCount).toFixed(1)) : 0;

    // Calculate maximum tree depth (levels of reporting lines)
    const userMap = new Map<string, string | null>();
    for (const u of users) {
      userMap.set(u.id, u.managerId);
    }

    const memoDepth = new Map<string, number>();
    const getDepth = (userId: string): number => {
      if (memoDepth.has(userId)) return memoDepth.get(userId)!;
      const mId = userMap.get(userId);
      if (!mId || !userMap.has(mId)) {
        memoDepth.set(userId, 1);
        return 1;
      }
      const d = 1 + getDepth(mId);
      memoDepth.set(userId, d);
      return d;
    };

    let maxDepth = 0;
    for (const uId of allUserIds) {
      const depth = getDepth(uId);
      if (depth > maxDepth) {
        maxDepth = depth;
      }
    }

    return {
      success: true,
      message: 'Organizational structural metrics resolved',
      data: {
        totalEmployees: users.length,
        managerCount,
        icCount,
        avgSpanOfControl,
        maxSpanOfControl,
        maxDepth
      }
    };
  }

  // ── 5. Organizational Network Analysis (ONA) Heatmap ────────────────────────

  async getCollaborationONA(prisma: PrismaClient): Promise<ApiResponse<any>> {
    const departments = await db(prisma).department.findMany({
      where: { isActive: true },
      select: { id: true, name: true }
    });

    if (departments.length === 0) {
      return { success: true, message: 'No active departments', data: [] };
    }

    const deptMap = new Map<string, string>();
    for (const d of departments) {
      deptMap.set(d.id, d.name);
    }

    // Initialize the collaboration matrix
    const matrix: Record<string, Record<string, number>> = {};
    for (const d1 of departments) {
      const row: Record<string, number> = {};
      for (const d2 of departments) {
        row[d2.name] = 0;
      }
      matrix[d1.name] = row;
    }

    // 1. Process Shared Projects
    // Get all projects with users and their department IDs
    const projects = await db(prisma).project.findMany({
      include: {
        users: {
          include: {
            user: { select: { departmentId: true } }
          }
        }
      }
    });

    for (const p of projects) {
      const deptList = p.users
        .map((pu: any) => pu.user?.departmentId)
        .filter((id: string | null) => id && deptMap.has(id))
        .map((id: string) => deptMap.get(id)!);

      // Add weights (5 points for sharing a project)
      for (let i = 0; i < deptList.length; i++) {
        for (let j = i + 1; j < deptList.length; j++) {
          const dA = deptList[i];
          const dB = deptList[j];
          if (dA !== dB && matrix[dA] && matrix[dB]) {
            matrix[dA][dB] = (matrix[dA][dB] ?? 0) + 5;
            matrix[dB][dA] = (matrix[dB][dA] ?? 0) + 5;
          }
        }
      }
    }

    // 2. Process Shared Tasks
    const tasks = await db(prisma).task.findMany({
      include: {
        users: {
          include: {
            user: { select: { departmentId: true } }
          }
        }
      }
    });

    for (const t of tasks) {
      const deptList = t.users
        .map((tu: any) => tu.user?.departmentId)
        .filter((id: string | null) => id && deptMap.has(id))
        .map((id: string) => deptMap.get(id)!);

      // Add weights (1 point for sharing a task)
      for (let i = 0; i < deptList.length; i++) {
        for (let j = i + 1; j < deptList.length; j++) {
          const dA = deptList[i];
          const dB = deptList[j];
          if (dA !== dB && matrix[dA] && matrix[dB]) {
            matrix[dA][dB] = (matrix[dA][dB] ?? 0) + 1;
            matrix[dB][dA] = (matrix[dB][dA] ?? 0) + 1;
          }
        }
      }
    }

    // 3. Process Shared Chat Group Channels
    const chatGroups = await db(prisma).group.findMany({
      include: {
        members: {
          include: {
            user: { select: { departmentId: true } }
          }
        }
      }
    });

    for (const cg of chatGroups) {
      const deptList = cg.members
        .map((m: any) => m.user?.departmentId)
        .filter((id: string | null) => id && deptMap.has(id))
        .map((id: string) => deptMap.get(id)!);

      // Add weights (2 points for sharing a chat channel)
      for (let i = 0; i < deptList.length; i++) {
        for (let j = i + 1; j < deptList.length; j++) {
          const dA = deptList[i];
          const dB = deptList[j];
          if (dA !== dB && matrix[dA] && matrix[dB]) {
            matrix[dA][dB] = (matrix[dA][dB] ?? 0) + 2;
            matrix[dB][dA] = (matrix[dB][dA] ?? 0) + 2;
          }
        }
      }
    }

    // Normalize scores to a scale of 0 to 100
    let maxVal = 0;
    for (const d1 of departments) {
      for (const d2 of departments) {
        const row = matrix[d1.name];
        if (row) {
          const val = row[d2.name];
          if (val !== undefined && val > maxVal) {
            maxVal = val;
          }
        }
      }
    }

    const flatMatrix: any[] = [];
    for (const d1 of departments) {
      for (const d2 of departments) {
        const row = matrix[d1.name];
        let rawScore = row ? (row[d2.name] ?? 0) : 0;
        let normalizedScore = maxVal > 0 ? Math.round((rawScore / maxVal) * 100) : 0;

        // If self-node, collaboration is 100%
        if (d1.id === d2.id) {
          normalizedScore = 100;
        }

        flatMatrix.push({
          sourceDept: d1.name,
          targetDept: d2.name,
          score: normalizedScore,
          rawScore
        });
      }
    }

    return { success: true, message: 'Organizational Network Analysis collaboration matrix resolved', data: flatMatrix };
  }
}

export const workforceService = new WorkforceService();
