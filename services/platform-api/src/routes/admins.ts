import { Router, type NextFunction, type Request, type Response } from 'express';
import bcrypt from 'bcryptjs';
import { masterPrisma } from '../index';
import { cmsActor, CmsError, governedHandler } from '../services/cmsGovernance';
import { requirePlatformAuth } from '../middleware/requirePlatformAuth';
import { requirePlatformPermission } from '../middleware/requirePlatformPermission';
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
router.use(requirePlatformPermission('platform_access.manage'));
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
    const { email, password, name, roleIds: requestedRoleIds } = req.body as { email: string; password: string; name: string; roleIds?: unknown };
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
    if (requestedRoleIds !== undefined && (!Array.isArray(requestedRoleIds) || requestedRoleIds.some((id) => typeof id !== 'string'))) {
      platformFail(res, 400, 'roleIds must be an array of platform role ids');
      return;
    }
    const roleIds = requestedRoleIds === undefined ? ['platform-administrator'] : [...new Set(requestedRoleIds as string[])];
    const roles = await masterPrisma.platformRole.findMany({ where: { id: { in: roleIds } }, select: { id: true, permissionKeys: true } });
    if (roles.length !== roleIds.length) { platformFail(res, 400, 'One or more platform roles do not exist'); return; }
    if (roles.some((role) => role.permissionKeys.includes('platform_access.manage'))) {
      platformFail(res, 400, 'New admins default to CMS Editor; assign platform access management after granting CMS Owner');
      return;
    }
    const admin = await masterPrisma.platformAdmin.create({
      data: { email, passwordHash, name, isActive: true },
      select: { id: true, email: true, name: true, isActive: true, createdAt: true },
    });
    if (roleIds.length) await masterPrisma.platformRoleAssignment.createMany({
      data: roleIds.map((roleId) => ({ adminId: admin.id, roleId, assignedById: req.platformAdmin?.adminId })),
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
