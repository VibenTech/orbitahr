import { Router } from 'express';
import { CountryController } from '../controllers/countryController';
import { authenticateToken } from '../middleware/auth';

const router = Router();
const controller = new CountryController();

router.use(authenticateToken);

// Read-only, seeded reference data — any authenticated workspace member can
// list it (populates dropdowns, e.g. Employee home address).
router.get('/', controller.list);

export default router;
