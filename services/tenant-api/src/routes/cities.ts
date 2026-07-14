import { Router } from 'express';
import { CityController } from '../controllers/cityController';
import { authenticateToken } from '../middleware/auth';

const router = Router();
const controller = new CityController();

router.use(authenticateToken);

// Read-only, seeded reference data — any authenticated workspace member can
// list it (populates dropdowns, e.g. Employee home address). ?countryId=
// filters to a single country's cities.
router.get('/', controller.list);

export default router;
