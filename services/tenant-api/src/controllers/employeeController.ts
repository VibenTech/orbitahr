import type { Request, Response } from 'express';
import { EmployeeService } from '../services/employeeService';
import type { CreateEmployeeData, UpdateEmployeeData, EmployeeFilters } from '../services/employeeService';
import { auditService } from '../services/auditService';
import { successResponse, errorResponse } from '../utils/response';
import { getDb } from '../utils/getDb';
import { UserRole } from '../types';
import { jsonToCsv } from '../utils/csv';
import { publicServerErrorMessage } from '../utils/publicError';
import { hasPermission } from '../utils/hasPermission';

const employeeService = new EmployeeService();

export class EmployeeController {
  createEmployee = async (req: Request, res: Response): Promise<void> => {
    try {
      const db = getDb(req);
      const data = req.body as CreateEmployeeData;

      const result = await employeeService.createEmployee(data, db, req.tenant?.slug);

      if (result.success) {
        auditService.log(db, auditService.fromReq(req), 'CREATE', 'Employee', (result.data as any)?.id, null, req.body).catch((err) => console.warn('[audit] log failed:', err));
      }
      res.status(result.success ? 201 : 400).json(
        result.success ? successResponse(result.data, result.message) : errorResponse(result.message),
      );
    } catch (err) {
      console.error('[EmployeeController] Error in createEmployee:', err);
      res.status(500).json(errorResponse(err instanceof Error ? err.message : 'Internal server error'));
    }
  };

  getEmployees = async (req: Request, res: Response): Promise<void> => {
    try {
      const db = getDb(req);
      if (!req.user) {
        res.status(401).json(errorResponse('Authentication required'));
        return;
      }

      const page = parseInt(req.query['page'] as string) || 1;
      const limit = parseInt(req.query['limit'] as string) || 10;
      const filters: EmployeeFilters = {
        departmentId: req.query['departmentId'] as string | undefined,
        role: req.query['role'] as string | undefined,
        isActive: req.query['isActive'] !== undefined ? req.query['isActive'] === 'true' : undefined,
        search: req.query['search'] as string | undefined,
        managerId: req.query['managerId'] as string | undefined,
        status: req.query['status'] as string | undefined,
      };

      const canViewAll = hasPermission(req.user, 'employees:view');
      const canViewTeam = hasPermission(req.user, 'team:view');

      if (!canViewAll && canViewTeam) {
        filters.managerId = req.user.userId;
      } else if (!canViewAll && !canViewTeam) {
        const me = await db.user.findUnique({
          where: { id: req.user.userId },
          select: { departmentId: true },
        });
        if (!me?.departmentId) {
          res.json(
            successResponse([], 'Employees retrieved successfully', {
              page,
              limit,
              total: 0,
              totalPages: 0,
            }),
          );
          return;
        }
        filters.departmentId = me.departmentId;
        filters.managerId = undefined;
      }

      const result = await employeeService.getEmployees(page, limit, filters, db);
      let rows = result.data;
      if (!canViewAll && !canViewTeam && Array.isArray(rows)) {
        const selfId = req.user.userId;
        rows = rows.map((row: unknown) => {
          const r = row as Record<string, unknown>;
          return r['id'] === selfId
            ? r
            : { ...r, basicSalary: undefined, salary: undefined, salaryAllowances: [] };
        });
      }

      res.json(successResponse(rows, result.message, result.pagination));
    } catch (err) {
      res.status(500).json(errorResponse('Internal server error'));
    }
  };

  getEmployeeById = async (req: Request, res: Response): Promise<void> => {
    try {
      const db = getDb(req);
      const result = await employeeService.getEmployeeById(req.params['id'] as string, db);
      res.status(result.success ? 200 : 404).json(
        result.success ? successResponse(result.data, result.message) : errorResponse(result.message),
      );
    } catch (err) {
      res.status(500).json(errorResponse('Internal server error'));
    }
  };

  updateEmployee = async (req: Request, res: Response): Promise<void> => {
    try {
      const db = getDb(req);
      const employeeId = req.params['id'] as string;
      const result = await employeeService.updateEmployee(employeeId, req.body as UpdateEmployeeData, db);
      res.status(result.success ? 200 : 400).json(
        result.success ? successResponse(result.data, result.message) : errorResponse(result.message),
      );
    } catch (err) {
      res.status(500).json(errorResponse('Internal server error'));
    }
  };

  updateMyProfile = async (req: Request, res: Response): Promise<void> => {
    try {
      const db = getDb(req);
      const userId = req.user!.userId;
      
      const { phone, address, city, country, emergencyContactName, emergencyContactPhone, emergencyContactRelation } = req.body;
      const data: UpdateEmployeeData = { 
        phone, address, city, country, 
        ...(emergencyContactName && { emergencyContactName } as any),
        ...(emergencyContactPhone && { emergencyContactPhone } as any),
        ...(emergencyContactRelation && { emergencyContactRelation } as any)
      };

      const result = await employeeService.updateEmployee(userId, data, db);
      res.status(result.success ? 200 : 400).json(
        result.success ? successResponse(result.data, 'Profile updated') : errorResponse(result.message),
      );
    } catch (err) {
      res.status(500).json(errorResponse('Internal server error'));
    }
  };

  exportEmployees = async (req: Request, res: Response): Promise<void> => {
    try {
      const db = getDb(req);
      const result = await employeeService.getEmployees(1, 10000, { isActive: true }, db);
      if (!result.success) {
         res.status(400).json(errorResponse(result.message));
         return;
      }

      const csv = jsonToCsv(result.data as any[], [
        { key: 'id', label: 'Employee ID' },
        { key: 'firstName', label: 'First Name' },
        { key: 'lastName', label: 'Last Name' },
        { key: 'email', label: 'Email' },
        { key: 'role', label: 'Role' },
        { key: 'department.name', label: 'Department' },
        { key: 'hireDate', label: 'Hire Date' },
        { key: 'employmentType', label: 'Employment Type' },
        { key: 'jobType', label: 'Job Type' },
        { key: 'phone', label: 'Phone' },
        { key: 'isActive', label: 'Active' },
      ]);

      res.header('Content-Type', 'text/csv');
      res.attachment(`employees_export_${new Date().toISOString().split('T')[0]}.csv`);
      res.send(csv);
    } catch (err) {
      res.status(500).json(errorResponse('Export failed'));
    }
  };

  deleteEmployee = async (req: Request, res: Response): Promise<void> => {
    try {
      const db = getDb(req);
      if (!req.user) {
        res.status(401).json(errorResponse('Authentication required'));
        return;
      }

      const employeeId = req.params['id'] as string;
      const result = await employeeService.deleteEmployee(
        employeeId,
        { userId: req.user.userId, role: req.user.role as any, isSuperAdmin: req.user.isSuperAdmin },
        db,
      );
      if (result.success) {
        auditService.log(db, auditService.fromReq(req), 'DELETE', 'Employee', employeeId).catch((err) => console.warn('[audit] log failed:', err));
      }
      res.status(result.success ? 200 : 404).json(
        result.success ? successResponse(null, result.message) : errorResponse(result.message),
      );
    } catch (err) {
      res.status(500).json(errorResponse('Internal server error'));
    }
  };

  importEmployees = async (req: Request, res: Response): Promise<void> => {
    try {
      const db = getDb(req);
      if (!req.file) {
        res.status(400).json(errorResponse('No CSV file uploaded'));
        return;
      }
      const csvData = req.file.buffer.toString('utf-8');
      const result = await employeeService.importEmployees(csvData, db);
      res.status(result.success ? 200 : 400).json(result);
    } catch (err) {
      res.status(500).json(errorResponse(publicServerErrorMessage(err, 'Import failed')));
    }
  };

  getDepartments = async (req: Request, res: Response): Promise<void> => {
    try {
      const result = await employeeService.getDepartments(getDb(req));
      res.json(successResponse(result.data, result.message));
    } catch (err) {
      res.status(500).json(errorResponse('Internal server error'));
    }
  };

  getManagers = async (req: Request, res: Response): Promise<void> => {
    try {
      const result = await employeeService.getManagers(getDb(req));
      res.json(successResponse(result.data, result.message));
    } catch (err) {
      res.status(500).json(errorResponse('Internal server error'));
    }
  };

  getAllowances = async (req: Request, res: Response): Promise<void> => {
    try {
      const result = await employeeService.getEmployeeAllowances(req.params['id'] as string, getDb(req));
      res.status(result.success ? 200 : 404).json(
        result.success ? successResponse(result.data, result.message) : errorResponse(result.message),
      );
    } catch (err) {
      res.status(500).json(errorResponse('Internal server error'));
    }
  };

  addAllowance = async (req: Request, res: Response): Promise<void> => {
    try {
      const result = await employeeService.addAllowance(
        req.params['id'] as string,
        req.body as { name: string; amount: number },
        getDb(req),
      );
      res.status(result.success ? 201 : 400).json(
        result.success ? successResponse(result.data, result.message) : errorResponse(result.message),
      );
    } catch (err) {
      res.status(500).json(errorResponse('Internal server error'));
    }
  };

  updateAllowance = async (req: Request, res: Response): Promise<void> => {
    try {
      const result = await employeeService.updateAllowance(
        req.params['id'] as string,
        req.params['allowanceId'] as string,
        req.body as { name?: string; amount?: number; isActive?: boolean },
        getDb(req),
      );
      res.status(result.success ? 200 : 404).json(
        result.success ? successResponse(result.data, result.message) : errorResponse(result.message),
      );
    } catch (err) {
      res.status(500).json(errorResponse('Internal server error'));
    }
  };

  deleteAllowance = async (req: Request, res: Response): Promise<void> => {
    try {
      const result = await employeeService.deleteAllowance(
        req.params['id'] as string,
        req.params['allowanceId'] as string,
        getDb(req),
      );
      res.status(result.success ? 200 : 404).json(
        result.success ? successResponse(null, result.message) : errorResponse(result.message),
      );
    } catch (err) {
      res.status(500).json(errorResponse('Internal server error'));
    }
  };

  getOrgChart = async (req: Request, res: Response): Promise<void> => {
    try {
      const result = await employeeService.getOrgChart(getDb(req));
      res.status(200).json(successResponse(result.data, result.message));
    } catch (err) {
      res.status(500).json(errorResponse('Internal server error'));
    }
  };

  bulkDeactivate = async (req: Request, res: Response): Promise<void> => {
    try {
      const { ids } = req.body as { ids: string[] };
      if (!Array.isArray(ids) || ids.length === 0) {
        res.status(400).json(errorResponse('ids must be a non-empty array'));
        return;
      }
      const actorId = req.user!.userId;
      const filteredIds = ids.filter((id) => id !== actorId);
      await getDb(req).user.updateMany({ where: { id: { in: filteredIds } }, data: { isActive: false } });
      res.json(successResponse({ deactivated: filteredIds.length }, `${filteredIds.length} employee(s) deactivated`));
    } catch (err) {
      res.status(500).json(errorResponse('Internal server error'));
    }
  };
}
