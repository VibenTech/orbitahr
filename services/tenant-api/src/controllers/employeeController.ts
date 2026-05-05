import type { Request, Response } from 'express';
import { EmployeeService } from '../services/employeeService';
import type { CreateEmployeeData, UpdateEmployeeData, EmployeeFilters } from '../services/employeeService';
import { successResponse, errorResponse } from '../utils/response';
import { getDb } from '../utils/getDb';

const employeeService = new EmployeeService();

export class EmployeeController {
  createEmployee = async (req: Request, res: Response): Promise<void> => {
    try {
      const db = getDb(req);
      const { email, password, firstName, lastName, role, departmentId, positionId,
        phone, address, city, country, dateOfBirth, hireDate,
        managerId, jobType, workingHours, basicSalary, salary, allowances } = req.body;

      const result = await employeeService.createEmployee(
        { email, password, firstName, lastName, role, departmentId, positionId,
          phone, address, city, country, dateOfBirth, hireDate,
          managerId, jobType, workingHours, basicSalary, salary, allowances } as CreateEmployeeData,
        db,
      );

      res.status(result.success ? 201 : 400).json(
        result.success ? successResponse(result.data, result.message) : errorResponse(result.message, result.error),
      );
    } catch (err) {
      res.status(500).json(errorResponse('Internal server error'));
    }
  };

  getEmployees = async (req: Request, res: Response): Promise<void> => {
    try {
      const db = getDb(req);
      const page = parseInt(req.query['page'] as string) || 1;
      const limit = parseInt(req.query['limit'] as string) || 10;
      const filters: EmployeeFilters = {
        departmentId: req.query['departmentId'] as string | undefined,
        role: req.query['role'] as string | undefined,
        isActive: req.query['isActive'] !== undefined ? req.query['isActive'] === 'true' : undefined,
        search: req.query['search'] as string | undefined,
        managerId: req.query['managerId'] as string | undefined,
      };
      const result = await employeeService.getEmployees(page, limit, filters, db);
      res.json(successResponse(result.data, result.message, result.pagination));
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
      const result = await employeeService.updateEmployee(req.params['id'] as string, req.body as UpdateEmployeeData, db);
      res.status(result.success ? 200 : 400).json(
        result.success ? successResponse(result.data, result.message) : errorResponse(result.message, result.error),
      );
    } catch (err) {
      res.status(500).json(errorResponse('Internal server error'));
    }
  };

  deleteEmployee = async (req: Request, res: Response): Promise<void> => {
    try {
      const db = getDb(req);
      if (!req.user) {
        res.status(401).json(errorResponse('Authentication required'));
        return;
      }

      const result = await employeeService.deleteEmployee(
        req.params['id'] as string,
        { userId: req.user.userId, role: req.user.role },
        db,
      );
      res.status(result.success ? 200 : 404).json(
        result.success ? successResponse(null, result.message) : errorResponse(result.message),
      );
    } catch (err) {
      res.status(500).json(errorResponse('Internal server error'));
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
}
