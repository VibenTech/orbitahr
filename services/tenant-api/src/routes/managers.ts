// Backward-compat alias — /api/managers delegates to the same handler as /api/employees/managers.
// Managers are User records with role MANAGER/HR/ADMIN; there is no dedicated Manager model.
import { Router } from 'express';
import { EmployeeController } from '../controllers/employeeController';
import { authenticateToken } from '../middleware/auth';

const router = Router();
const employeeController = new EmployeeController();




router.get('/', authenticateToken, employeeController.getManagers);

export default router;
