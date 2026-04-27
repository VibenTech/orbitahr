import { Router, type NextFunction, type Request, type Response } from 'express';
import bcrypt from 'bcryptjs';
import { masterPrisma } from '../index';
import { requirePlatformAuth } from '../middleware/requirePlatformAuth';

const router = Router();
router.use(requirePlatformAuth);

// GET /api/platform/admins
router.get('/', async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const admins = await masterPrisma.platformAdmin.findMany({
      select: { id: true, email: true, name: true, isActive: true, lastLoginAt: true, createdAt: true },
      orderBy: { createdAt: 'asc' },
    });
    res.json(admins);
  } catch (err) {
    next(err);
  }
});

// POST /api/platform/admins
router.post('/', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { email, password, name } = req.body as { email: string; password: string; name: string };
    if (!email || !password || !name) {
      res.status(400).json({ error: 'email, password, and name are required' });
      return;
    }

    const existing = await masterPrisma.platformAdmin.findUnique({ where: { email } });
    if (existing) {
      res.status(409).json({ error: 'Admin with this email already exists' });
      return;
    }

    const passwordHash = await bcrypt.hash(password, 12);
    const admin = await masterPrisma.platformAdmin.create({
      data: { email, passwordHash, name, isActive: true },
      select: { id: true, email: true, name: true, isActive: true, createdAt: true },
    });

    res.status(201).json(admin);
  } catch (err) {
    next(err);
  }
});

// PUT /api/platform/admins/:id
router.put('/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { name, isActive, password } = req.body as {
      name?: string; isActive?: boolean; password?: string;
    };

    const data: Record<string, unknown> = {};
    if (name !== undefined) data['name'] = name;
    if (isActive !== undefined) data['isActive'] = isActive;
    if (password) data['passwordHash'] = await bcrypt.hash(password, 12);

    const admin = await masterPrisma.platformAdmin.update({
      where: { id: req.params['id'] },
      data,
      select: { id: true, email: true, name: true, isActive: true, updatedAt: true },
    });

    res.json(admin);
  } catch (err) {
    next(err);
  }
});

// DELETE /api/platform/admins/:id
router.delete('/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const count = await masterPrisma.platformAdmin.count({ where: { isActive: true } });
    if (count <= 1) {
      res.status(400).json({ error: 'Cannot delete the last active platform admin' });
      return;
    }
    await masterPrisma.platformAdmin.delete({ where: { id: req.params['id'] } });
    res.json({ success: true });
  } catch (err) {
    next(err);
  }
});

export default router;
