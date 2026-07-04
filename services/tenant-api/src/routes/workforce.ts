import { Router } from 'express';
import type { Request, Response } from 'express';
import { authenticateToken, requirePermission } from '../middleware/auth';
import { body, param, query } from 'express-validator';
import { validateRequest } from '../middleware/validation';
import { publicServerErrorMessage } from '../utils/publicError';
import { hasPermission } from '../utils/hasPermission';
import { workforceService } from '../services/workforceService';

const router = Router();
router.use(authenticateToken);

function db(req: Request) {
  return req.db as any;
}

function uid(req: Request) {
  return req.user!.userId;
}

function isHrOrSelf(req: Request, targetUserId: string): boolean {
  return req.user!.isSuperAdmin || hasPermission(req.user!, 'employees:view_details') || uid(req) === targetUserId;
}

// ── 1. Org Analytics & ONA ──────────────────────────────────────────────────

router.get('/analytics', requirePermission('employees:view_details') as any, async (req: Request, res: Response): Promise<void> => {
  try {
    const result = await workforceService.getOrgAnalytics(db(req));
    res.json(result);
  } catch (e) {
    res.status(500).json({
      success: false,
      message: publicServerErrorMessage(e, 'Failed to resolve organizational metrics')
    });
  }
});

router.get('/ona', requirePermission('employees:view_details') as any, async (req: Request, res: Response): Promise<void> => {
  try {
    const result = await workforceService.getCollaborationONA(db(req));
    res.json(result);
  } catch (e) {
    res.status(500).json({
      success: false,
      message: publicServerErrorMessage(e, 'Failed to retrieve ONA metrics')
    });
  }
});

// ── 2. Scenario Sandbox Planner ──────────────────────────────────────────────

router.get('/scenarios', requirePermission('employees:view_details') as any, async (req: Request, res: Response): Promise<void> => {
  try {
    const result = await workforceService.listScenarios(db(req));
    res.json(result);
  } catch (e) {
    res.status(500).json({
      success: false,
      message: publicServerErrorMessage(e, 'Failed to list scenarios')
    });
  }
});

router.get('/scenarios/:id', requirePermission('employees:view_details') as any, async (req: Request, res: Response): Promise<void> => {
  try {
    const id = req.params.id as string;
    const result = await workforceService.getScenario(id, db(req));
    if (!result.success) {
      res.status(404).json(result);
      return;
    }
    res.json(result);
  } catch (e) {
    res.status(500).json({
      success: false,
      message: publicServerErrorMessage(e, 'Failed to fetch scenario details')
    });
  }
});

router.post(
  '/scenarios',
  requirePermission('employees:view_details') as any,
  [
    body('name').isString().trim().notEmpty(),
    body('description').optional().isString().trim(),
    body('budget').optional().isNumeric(),
    validateRequest
  ],
  async (req: Request, res: Response): Promise<void> => {
    try {
      const data = {
        name: req.body.name as string,
        description: req.body.description as string,
        budget: req.body.budget ? Number(req.body.budget) : undefined
      };
      const result = await workforceService.createScenario(data, db(req));
      res.status(201).json(result);
    } catch (e) {
      res.status(500).json({
        success: false,
        message: publicServerErrorMessage(e, 'Failed to create scenario')
      });
    }
  }
);

router.put(
  '/scenarios/:id',
  requirePermission('employees:view_details') as any,
  [
    body('name').optional().isString().trim().notEmpty(),
    body('description').optional().isString().trim(),
    body('budget').optional().isNumeric(),
    body('status').optional().isIn(['DRAFT', 'APPROVED', 'APPLIED']),
    validateRequest
  ],
  async (req: Request, res: Response): Promise<void> => {
    try {
      const id = req.params.id as string;
      const data = {
        name: req.body.name,
        description: req.body.description,
        budget: req.body.budget !== undefined ? Number(req.body.budget) : undefined,
        status: req.body.status
      };
      const result = await workforceService.updateScenario(id, data, db(req));
      res.json(result);
    } catch (e) {
      res.status(500).json({
        success: false,
        message: publicServerErrorMessage(e, 'Failed to update scenario')
      });
    }
  }
);

router.delete('/scenarios/:id', requirePermission('employees:view_details') as any, async (req: Request, res: Response): Promise<void> => {
  try {
    const id = req.params.id as string;
    const result = await workforceService.deleteScenario(id, db(req));
    res.json(result);
  } catch (e) {
    res.status(500).json({
      success: false,
      message: publicServerErrorMessage(e, 'Failed to delete scenario')
    });
  }
});

router.post('/scenarios/:id/apply', requirePermission('employees:view_details') as any, async (req: Request, res: Response): Promise<void> => {
  try {
    const id = req.params.id as string;
    const result = await workforceService.applyScenario(id, db(req));
    if (!result.success) {
      res.status(400).json(result);
      return;
    }
    res.json(result);
  } catch (e) {
    res.status(500).json({
      success: false,
      message: publicServerErrorMessage(e, 'Failed to apply scenario')
    });
  }
});

// Scenario Departments
router.post(
  '/scenarios/:id/departments',
  requirePermission('employees:view_details') as any,
  [
    body('name').isString().trim().notEmpty(),
    body('description').optional().isString().trim(),
    body('managerId').optional().isUUID(),
    body('parentId').optional().isUUID(),
    validateRequest
  ],
  async (req: Request, res: Response): Promise<void> => {
    try {
      const id = req.params.id as string;
      const data = {
        scenarioId: id,
        name: req.body.name as string,
        description: req.body.description as string,
        managerId: req.body.managerId as string,
        parentId: req.body.parentId as string
      };
      const result = await workforceService.createScenarioDepartment(data, db(req));
      res.status(201).json(result);
    } catch (e) {
      res.status(500).json({
        success: false,
        message: publicServerErrorMessage(e, 'Failed to create sandbox department')
      });
    }
  }
);

router.put(
  '/scenarios/:id/departments/:deptId',
  requirePermission('employees:view_details') as any,
  [
    body('name').optional().isString().trim().notEmpty(),
    body('description').optional().isString().trim(),
    body('managerId').optional().isUUID(),
    body('parentId').optional().isUUID(),
    validateRequest
  ],
  async (req: Request, res: Response): Promise<void> => {
    try {
      const deptId = req.params.deptId as string;
      const data = {
        name: req.body.name,
        description: req.body.description,
        managerId: req.body.managerId,
        parentId: req.body.parentId
      };
      const result = await workforceService.updateScenarioDepartment(deptId, data, db(req));
      res.json(result);
    } catch (e) {
      res.status(500).json({
        success: false,
        message: publicServerErrorMessage(e, 'Failed to update sandbox department')
      });
    }
  }
);

router.delete('/scenarios/:id/departments/:deptId', requirePermission('employees:view_details') as any, async (req: Request, res: Response): Promise<void> => {
  try {
    const deptId = req.params.deptId as string;
    const result = await workforceService.deleteScenarioDepartment(deptId, db(req));
    res.json(result);
  } catch (e) {
    res.status(500).json({
      success: false,
      message: publicServerErrorMessage(e, 'Failed to delete sandbox department')
    });
  }
});

// Scenario Positions
router.post(
  '/scenarios/:id/positions',
  requirePermission('employees:view_details') as any,
  [
    body('title').isString().trim().notEmpty(),
    body('description').optional().isString().trim(),
    body('departmentId').optional().isUUID(),
    body('roleId').optional().isUUID(),
    body('basicSalary').optional().isNumeric(),
    body('count').optional().isInt({ min: 1 }),
    validateRequest
  ],
  async (req: Request, res: Response): Promise<void> => {
    try {
      const id = req.params.id as string;
      const data = {
        scenarioId: id,
        departmentId: req.body.departmentId as string,
        title: req.body.title as string,
        description: req.body.description as string,
        roleId: req.body.roleId as string,
        basicSalary: req.body.basicSalary ? Number(req.body.basicSalary) : undefined,
        count: req.body.count ? Number(req.body.count) : undefined
      };
      const result = await workforceService.createScenarioPosition(data, db(req));
      res.status(201).json(result);
    } catch (e) {
      res.status(500).json({
        success: false,
        message: publicServerErrorMessage(e, 'Failed to create sandbox position')
      });
    }
  }
);

router.put(
  '/scenarios/:id/positions/:posId',
  requirePermission('employees:view_details') as any,
  [
    body('title').optional().isString().trim().notEmpty(),
    body('description').optional().isString().trim(),
    body('roleId').optional().isUUID(),
    body('basicSalary').optional().isNumeric(),
    body('count').optional().isInt({ min: 1 }),
    validateRequest
  ],
  async (req: Request, res: Response): Promise<void> => {
    try {
      const posId = req.params.posId as string;
      const data = {
        title: req.body.title,
        description: req.body.description,
        roleId: req.body.roleId,
        basicSalary: req.body.basicSalary !== undefined ? Number(req.body.basicSalary) : undefined,
        count: req.body.count !== undefined ? Number(req.body.count) : undefined
      };
      const result = await workforceService.updateScenarioPosition(posId, data, db(req));
      res.json(result);
    } catch (e) {
      res.status(500).json({
        success: false,
        message: publicServerErrorMessage(e, 'Failed to update sandbox position')
      });
    }
  }
);

router.delete('/scenarios/:id/positions/:posId', requirePermission('employees:view_details') as any, async (req: Request, res: Response): Promise<void> => {
  try {
    const posId = req.params.posId as string;
    const result = await workforceService.deleteScenarioPosition(posId, db(req));
    res.json(result);
  } catch (e) {
    res.status(500).json({
      success: false,
      message: publicServerErrorMessage(e, 'Failed to delete sandbox position')
    });
  }
});

// ── 3. Budgets ──────────────────────────────────────────────────────────────

router.get('/budgets', requirePermission('employees:view_details') as any, async (req: Request, res: Response): Promise<void> => {
  try {
    const result = await workforceService.listBudgets(db(req));
    res.json(result);
  } catch (e) {
    res.status(500).json({
      success: false,
      message: publicServerErrorMessage(e, 'Failed to list budgets')
    });
  }
});

router.post(
  '/budgets',
  requirePermission('employees:view_details') as any,
  [
    body('departmentId').isUUID(),
    body('fiscalYear').isString().trim().notEmpty(),
    body('quarter').optional().isString().trim(),
    body('amount').isNumeric(),
    validateRequest
  ],
  async (req: Request, res: Response): Promise<void> => {
    try {
      const data = {
        departmentId: req.body.departmentId as string,
        fiscalYear: req.body.fiscalYear as string,
        quarter: req.body.quarter,
        amount: Number(req.body.amount)
      };
      const result = await workforceService.upsertDepartmentBudget(data, db(req));
      if (!result.success) {
        res.status(400).json(result);
        return;
      }
      res.json(result);
    } catch (e) {
      res.status(500).json({
        success: false,
        message: publicServerErrorMessage(e, 'Failed to save budget')
      });
    }
  }
);

router.delete('/budgets/:id', requirePermission('employees:view_details') as any, async (req: Request, res: Response): Promise<void> => {
  try {
    const id = req.params.id as string;
    const result = await workforceService.deleteDepartmentBudget(id, db(req));
    res.json(result);
  } catch (e) {
    res.status(500).json({
      success: false,
      message: publicServerErrorMessage(e, 'Failed to delete budget')
    });
  }
});

router.get('/forecast', async (req: Request, res: Response): Promise<void> => {
  try {
    const result = await workforceService.getHeadcountForecastAndBudget(db(req));
    res.json(result);
  } catch (e) {
    res.status(500).json({
      success: false,
      message: publicServerErrorMessage(e, 'Failed to fetch headcount forecast analysis')
    });
  }
});

// ── 4. Headcount Requests ────────────────────────────────────────────────────

router.get('/headcounts', async (req: Request, res: Response): Promise<void> => {
  try {
    const filters = {
      departmentId: req.query.departmentId as string | undefined,
      status: req.query.status as string | undefined
    };
    const result = await workforceService.listHeadcountRequests(filters, db(req));
    res.json(result);
  } catch (e) {
    res.status(500).json({
      success: false,
      message: publicServerErrorMessage(e, 'Failed to retrieve headcount requests')
    });
  }
});

router.post(
  '/headcounts',
  requirePermission('employees:view_details') as any,
  [
    body('departmentId').isUUID(),
    body('title').isString().trim().notEmpty(),
    body('salary').isNumeric(),
    body('currency').optional().isString().trim(),
    body('targetHireDate').isISO8601(),
    body('status').optional().isIn(['DRAFT', 'APPROVED', 'RECRUITING', 'HIRED', 'CANCELLED']),
    validateRequest
  ],
  async (req: Request, res: Response): Promise<void> => {
    try {
      const data = {
        departmentId: req.body.departmentId as string,
        title: req.body.title as string,
        salary: Number(req.body.salary),
        currency: req.body.currency,
        targetHireDate: req.body.targetHireDate as string,
        status: req.body.status
      };
      const result = await workforceService.createHeadcountRequest(data, db(req));
      res.status(201).json(result);
    } catch (e) {
      res.status(500).json({
        success: false,
        message: publicServerErrorMessage(e, 'Failed to create headcount request')
      });
    }
  }
);

router.put(
  '/headcounts/:id',
  requirePermission('employees:view_details') as any,
  [
    body('title').optional().isString().trim().notEmpty(),
    body('salary').optional().isNumeric(),
    body('currency').optional().isString().trim(),
    body('targetHireDate').optional().isISO8601(),
    body('status').optional().isIn(['DRAFT', 'APPROVED', 'RECRUITING', 'HIRED', 'CANCELLED']),
    body('hiredUserId').optional().isUUID(),
    validateRequest
  ],
  async (req: Request, res: Response): Promise<void> => {
    try {
      const id = req.params.id as string;
      const data = {
        title: req.body.title,
        salary: req.body.salary !== undefined ? Number(req.body.salary) : undefined,
        currency: req.body.currency,
        targetHireDate: req.body.targetHireDate,
        status: req.body.status,
        hiredUserId: req.body.hiredUserId
      };
      const result = await workforceService.updateHeadcountRequest(id, data, db(req));
      res.json(result);
    } catch (e) {
      res.status(500).json({
        success: false,
        message: publicServerErrorMessage(e, 'Failed to update headcount request')
      });
    }
  }
);

router.delete('/headcounts/:id', requirePermission('employees:view_details') as any, async (req: Request, res: Response): Promise<void> => {
  try {
    const id = req.params.id as string;
    const result = await workforceService.deleteHeadcountRequest(id, db(req));
    res.json(result);
  } catch (e) {
    res.status(500).json({
      success: false,
      message: publicServerErrorMessage(e, 'Failed to delete headcount request')
    });
  }
});

// ── 5. Skills & Competencies ─────────────────────────────────────────────────

router.get('/skills', async (req: Request, res: Response): Promise<void> => {
  try {
    const result = await workforceService.listSkills(db(req));
    res.json(result);
  } catch (e) {
    res.status(500).json({
      success: false,
      message: publicServerErrorMessage(e, 'Failed to list skills')
    });
  }
});

router.post(
  '/skills',
  requirePermission('employees:view_details') as any,
  [
    body('name').isString().trim().notEmpty(),
    body('category').isString().trim().notEmpty(),
    body('description').optional().isString().trim(),
    validateRequest
  ],
  async (req: Request, res: Response): Promise<void> => {
    try {
      const data = {
        name: req.body.name as string,
        category: req.body.category as string,
        description: req.body.description as string
      };
      const result = await workforceService.createSkill(data, db(req));
      if (!result.success) {
        res.status(400).json(result);
        return;
      }
      res.status(201).json(result);
    } catch (e) {
      res.status(500).json({
        success: false,
        message: publicServerErrorMessage(e, 'Failed to create skill')
      });
    }
  }
);

router.put(
  '/skills/:id',
  requirePermission('employees:view_details') as any,
  [
    body('name').optional().isString().trim().notEmpty(),
    body('category').optional().isString().trim().notEmpty(),
    body('description').optional().isString().trim(),
    validateRequest
  ],
  async (req: Request, res: Response): Promise<void> => {
    try {
      const id = req.params.id as string;
      const data = {
        name: req.body.name,
        category: req.body.category,
        description: req.body.description
      };
      const result = await workforceService.updateSkill(id, data, db(req));
      res.json(result);
    } catch (e) {
      res.status(500).json({
        success: false,
        message: publicServerErrorMessage(e, 'Failed to update skill')
      });
    }
  }
);

router.delete('/skills/:id', requirePermission('employees:view_details') as any, async (req: Request, res: Response): Promise<void> => {
  try {
    const id = req.params.id as string;
    const result = await workforceService.deleteSkill(id, db(req));
    res.json(result);
  } catch (e) {
    res.status(500).json({
      success: false,
      message: publicServerErrorMessage(e, 'Failed to delete skill')
    });
  }
});

router.get('/skills/gap-analysis', async (req: Request, res: Response): Promise<void> => {
  try {
    const result = await workforceService.getSkillsGapAnalysis(db(req));
    res.json(result);
  } catch (e) {
    res.status(500).json({
      success: false,
      message: publicServerErrorMessage(e, 'Failed to fetch gap analysis metrics')
    });
  }
});

// Employee Skills
router.get('/skills/employee/:userId', async (req: Request, res: Response): Promise<void> => {
  try {
    const userId = req.params.userId as string;
    if (!isHrOrSelf(req, userId)) {
      res.status(403).json({ success: false, message: 'Forbidden' });
      return;
    }
    const result = await workforceService.getEmployeeSkills(userId, db(req));
    res.json(result);
  } catch (e) {
    res.status(500).json({
      success: false,
      message: publicServerErrorMessage(e, 'Failed to load employee skills')
    });
  }
});

router.post(
  '/skills/employee/:userId',
  async (req: Request, res: Response): Promise<void> => {
    try {
      const userId = req.params.userId as string;
      if (!isHrOrSelf(req, userId)) {
        res.status(403).json({ success: false, message: 'Forbidden' });
        return;
      }
      const data = {
        skillId: req.body.skillId as string,
        level: Number(req.body.level)
      };
      const result = await workforceService.upsertEmployeeSkill(userId, data, db(req));
      res.json(result);
    } catch (e) {
      res.status(500).json({
        success: false,
        message: publicServerErrorMessage(e, 'Failed to update employee skill')
      });
    }
  }
);

router.delete('/skills/employee/:userId/:skillId', async (req: Request, res: Response): Promise<void> => {
  try {
    const userId = req.params.userId as string;
    const skillId = req.params.skillId as string;
    if (!isHrOrSelf(req, userId)) {
      res.status(403).json({ success: false, message: 'Forbidden' });
      return;
    }
    const result = await workforceService.deleteEmployeeSkill(userId, skillId, db(req));
    res.json(result);
  } catch (e) {
    res.status(500).json({
      success: false,
      message: publicServerErrorMessage(e, 'Failed to remove employee skill')
    });
  }
});

// Position Skills
router.get('/skills/position/:positionId', async (req: Request, res: Response): Promise<void> => {
  try {
    const positionId = req.params.positionId as string;
    const result = await workforceService.getPositionSkills(positionId, db(req));
    res.json(result);
  } catch (e) {
    res.status(500).json({
      success: false,
      message: publicServerErrorMessage(e, 'Failed to load position skills')
    });
  }
});

router.post(
  '/skills/position/:positionId',
  requirePermission('employees:view_details') as any,
  [
    body('skillId').isUUID(),
    body('minLevel').isInt({ min: 1, max: 5 }),
    validateRequest
  ],
  async (req: Request, res: Response): Promise<void> => {
    try {
      const positionId = req.params.positionId as string;
      const data = {
        skillId: req.body.skillId as string,
        minLevel: Number(req.body.minLevel)
      };
      const result = await workforceService.upsertPositionSkill(positionId, data, db(req));
      res.json(result);
    } catch (e) {
      res.status(500).json({
        success: false,
        message: publicServerErrorMessage(e, 'Failed to update position skill requirement')
      });
    }
  }
);

router.delete('/skills/position/:positionId/:skillId', requirePermission('employees:view_details') as any, async (req: Request, res: Response): Promise<void> => {
  try {
    const positionId = req.params.positionId as string;
    const skillId = req.params.skillId as string;
    const result = await workforceService.deletePositionSkill(positionId, skillId, db(req));
    res.json(result);
  } catch (e) {
    res.status(500).json({
      success: false,
      message: publicServerErrorMessage(e, 'Failed to remove position skill requirement')
    });
  }
});

export default router;
