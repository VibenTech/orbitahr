import type { Request, Response } from 'express';
import { EmployeeService } from '../services/employeeService';
import type { CreateEmployeeData, UpdateEmployeeData, EmployeeFilters } from '../services/employeeService';
import { successResponse, errorResponse } from '../utils/response';

export class EmployeeController {
  private employeeService: EmployeeService;

  constructor() {
    this.employeeService = new EmployeeService();
  }

  createEmployee = async (req: Request, res: Response): Promise<void> => {
    try {
      const {
        email,
        firstName,
        lastName,
        role,
        departmentId,
        positionId,
        phone,
        address,
        city,
        country,
        dateOfBirth,
        hireDate,
        managerId,
        jobType,
        workingHours,
        basicSalary,
        salary,
        allowances,
        notes
      } = req.body;

      const companyId = (req as any).user.companyId;
      const createdBy = (req as any).user.id;

      const employeeData: CreateEmployeeData = {
        email,
        firstName,
        lastName,
        role,
        companyId,
        departmentId,
        positionId,
        phone,
        address,
        city,
        country,
        dateOfBirth,
        hireDate,
        managerId,
        jobType,
        workingHours,
        basicSalary,
        salary,
        allowances,
        notes
      };

      const result = await this.employeeService.createEmployee(employeeData, createdBy);

      if (result.success) {
        res.status(201).json(successResponse(result.data, result.message));
      } else {
        res.status(400).json(errorResponse(result.message, result.error));
      }
    } catch (error) {
      console.error('Create employee controller error:', error);
      res.status(500).json(errorResponse('Internal server error'));
    }
  }

  getEmployees = async (req: Request, res: Response): Promise<void> => {
    try {
      const companyId = (req as any).user.companyId;
      const page = parseInt(req.query.page as string) || 1;
      const limit = parseInt(req.query.limit as string) || 10;
      
      const filters: EmployeeFilters = {
        departmentId: req.query.departmentId as string,
        role: req.query.role as string,
        isActive: req.query.isActive ? req.query.isActive === 'true' : undefined,
        search: req.query.search as string
      };

      const result = await this.employeeService.getEmployees(companyId, page, limit, filters);

      if (result.success) {
        res.status(200).json(successResponse(result.data, result.message, result.pagination));
      } else {
        res.status(400).json(errorResponse(result.message, result.error));
      }
    } catch (error) {
      console.error('Get employees controller error:', error);
      res.status(500).json(errorResponse('Internal server error'));
    }
  }

  getEmployeeById = async (req: Request, res: Response): Promise<void> => {
    try {
      const { id } = req.params;
      const companyId = (req as any).user.companyId;

      if (!id) {
        res.status(400).json(errorResponse('Employee ID is required'));
        return;
      }

      const result = await this.employeeService.getEmployeeById(id, companyId!);

      if (result.success) {
        res.status(200).json(successResponse(result.data, result.message));
      } else {
        res.status(404).json(errorResponse(result.message));
      }
    } catch (error) {
      console.error('Get employee by ID controller error:', error);
      res.status(500).json(errorResponse('Internal server error'));
    }
  }

  updateEmployee = async (req: Request, res: Response): Promise<void> => {
    try {
      const { id } = req.params;
      const companyId = (req as any).user.companyId;

      if (!id) {
        res.status(400).json(errorResponse('Employee ID is required'));
        return;
      }

      const updateData: UpdateEmployeeData = {
        firstName: req.body.firstName,
        lastName: req.body.lastName,
        email: req.body.email,
        role: req.body.role,
        departmentId: req.body.departmentId,
        positionId: req.body.positionId,
        phone: req.body.phone,
        address: req.body.address,
        city: req.body.city,
        country: req.body.country,
        dateOfBirth: req.body.dateOfBirth,
        managerId: req.body.managerId,
        isActive: req.body.isActive,
        jobType: req.body.jobType,
        workingHours: req.body.workingHours,
        basicSalary: req.body.basicSalary,
        salary: req.body.salary,
        allowances: req.body.allowances
      };

      const result = await this.employeeService.updateEmployee(id, updateData, companyId!);

      if (result.success) {
        res.status(200).json(successResponse(result.data, result.message));
      } else {
        res.status(400).json(errorResponse(result.message, result.error));
      }
    } catch (error) {
      console.error('Update employee controller error:', error);
      res.status(500).json(errorResponse('Internal server error'));
    }
  }

  deleteEmployee = async (req: Request, res: Response): Promise<void> => {
    try {
      const { id } = req.params;
      const companyId = (req as any).user.companyId;

      if (!id) {
        res.status(400).json(errorResponse('Employee ID is required'));
        return;
      }

      const result = await this.employeeService.deleteEmployee(id, companyId!);

      if (result.success) {
        res.status(200).json(successResponse(null, result.message));
      } else {
        res.status(404).json(errorResponse(result.message));
      }
    } catch (error) {
      console.error('Delete employee controller error:', error);
      res.status(500).json(errorResponse('Internal server error'));
    }
  }

  getDepartments = async (req: Request, res: Response): Promise<void> => {
    try {
      const companyId = (req as any).user.companyId;

      const result = await this.employeeService.getDepartments(companyId);

      if (result.success) {
        res.status(200).json(successResponse(result.data, result.message));
      } else {
        res.status(400).json(errorResponse(result.message, result.error));
      }
    } catch (error) {
      console.error('Get departments controller error:', error);
      res.status(500).json(errorResponse('Internal server error'));
    }
  }

  getManagers = async (req: Request, res: Response): Promise<void> => {
    try {
      const companyId = (req as any).user.companyId;

      const result = await this.employeeService.getManagers(companyId);

      if (result.success) {
        res.status(200).json(successResponse(result.data, result.message));
      } else {
        res.status(400).json(errorResponse(result.message, result.error));
      }
    } catch (error) {
      console.error('Get managers controller error:', error);
      res.status(500).json(errorResponse('Internal server error'));
    }
  }
}
