import { Router, type NextFunction, type Request, type Response } from 'express';
import bcrypt from 'bcryptjs';
import { masterPrisma } from '../index';
import { cmsActor, CmsError, governedHandler } from '../services/cmsGovernance';
import { requirePlatformAuth } from '../middleware/requirePlatformAuth';
import { platformFail, platformOk } from '../utils/platformJson';


function ownerMutation(handler: (req: Request, res: Response, next: NextFunction) => unknown) {
  return governedHandler(async (req, res, next) => {
    const actor = await cmsActor(req);
    if (actor.cmsRole !== 'OWNER') throw new CmsError(403, 'Owner permission required');
    // Share the role-change lock so concurrent requests cannot remove every Owner.
    await masterPrisma.$executeRaw`SELECT pg_advisory_xact_lock(821301)`;
    await handler(req, res, next);
  });
}

const router = Router();
router.use(requirePlatformAuth);
// Account/password administration must not bypass CMS publishing roles.
router.use(async(req,res,next)=>{try{const actor=await cmsActor(req);if(actor.cmsRole!=='OWNER')return platformFail(res,403,'Owner permission required for account administration');next()}catch(e){if(e instanceof CmsError)return platformFail(res,e.status,e.message);next(e)}});

// GET /api/platform/admins
router.get('/', async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const admins = await masterPrisma.platformAdmin.findMany({
      select: { id: true, email: true, name: true, isActive: true, lastLoginAt: true, createdAt: true },
      orderBy: { createdAt: 'asc' },
    });
    platformOk(res, admins);
  } catch (err) {
    next(err);
  }
});

// POST /api/platform/admins
router.post('/', ownerMutation(async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { email, password, name } = req.body as { email: string; password: string; name: string };
    if (!email || !password || !name) {
      platformFail(res, 400, 'email, password, and name are required');
      return;
    }

    const existing = await masterPrisma.platformAdmin.findUnique({ where: { email } });
    if (existing) {
      platformFail(res, 409, 'Admin with this email already exists');
      return;
    }

    const passwordHash = await bcrypt.hash(password, 12);
    const admin = await masterPrisma.platformAdmin.create({
      data: { email, passwordHash, name, isActive: true },
      select: { id: true, email: true, name: true, isActive: true, createdAt: true },
    });

    platformOk(res, admin, 201);
  } catch (err) {
    next(err);
  }
}));

// PUT /api/platform/admins/:id
router.put('/:id', ownerMutation(async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { name, isActive, password } = req.body as {
      name?: string; isActive?: boolean; password?: string;
    };

    if (isActive === false) { const target = await masterPrisma.platformAdmin.findUnique({where:{id:req.params['id']}}); if(target?.cmsRole === 'OWNER' && await masterPrisma.platformAdmin.count({where:{cmsRole:'OWNER',isActive:true}}) <= 1) return platformFail(res,409,'Keep at least one active CMS Owner'); }
    const data: Record<string, unknown> = {};
    if (name !== undefined) data['name'] = name;
    if (isActive !== undefined) data['isActive'] = isActive;
    if (password) data['passwordHash'] = await bcrypt.hash(password, 12);

    const admin = await masterPrisma.platformAdmin.update({
      where: { id: req.params['id'] },
      data,
      select: { id: true, email: true, name: true, isActive: true, updatedAt: true },
    });

    platformOk(res, admin);
  } catch (err) {
    next(err);
  }
}));

// DELETE /api/platform/admins/:id
router.delete('/:id', ownerMutation(async (req: Request, res: Response, next: NextFunction) => {
  try {
    const count = await masterPrisma.platformAdmin.count({ where: { isActive: true } });
    if (count <= 1) {
      platformFail(res, 400, 'Cannot delete the last active platform admin');
      return;
    }
    const target = await masterPrisma.platformAdmin.findUnique({where:{id:req.params['id']}});
    if(target?.cmsRole === 'OWNER' && await masterPrisma.platformAdmin.count({where:{cmsRole:'OWNER',isActive:true}}) <= 1) return platformFail(res,409,'Keep at least one active CMS Owner');
    await masterPrisma.platformAdmin.delete({ where: { id: req.params['id'] } });
    platformOk(res, { success: true });
  } catch (err) {
    next(err);
  }
}));

export default router;
