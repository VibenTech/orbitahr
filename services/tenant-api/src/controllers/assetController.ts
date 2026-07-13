import type { Request, Response } from 'express';
import * as assetService from '../services/assetService';
import { auditService } from '../services/auditService';
import { getDb } from '../utils/getDb';
import { publicHttpErrorMessage, publicServerErrorMessage } from '../utils/publicError';
import { errorResponse } from '../utils/response';
import { hasPermission } from '../utils/hasPermission';
import { disallowedWriteFields, expandFieldRule, filterFields, getFieldRule } from '../utils/fieldAccess';

/* ────────────────────────────────────────────────────────────────────
   Field-level enforcement for the asset module (Phase 7). Catalog ids
   (MODULES["asset"].fields in tenant-web's rbac.ts) map to the response
   DTO keys on the read side and the accepted request-body keys on the
   write side. The asset service spells some columns two ways (the raw
   Prisma column vs. the DTO alias) so each id maps to both spellings —
   filterFields keeps whichever is present.
──────────────────────────────────────────────────────────────────── */
const ASSET_READ_FIELD_MAP: Record<string, readonly string[]> = {
  name: ['name'],
  serial_no: ['serial', 'serialNumber'],
  assigned_date: ['assignedAt'],
  condition: ['condition'],
  value: ['value', 'currentValue'],
  purchase_cost: ['purchaseCost', 'purchasePrice'],
  vendor: ['vendor'],
  depreciation: ['depreciation'],
  location: ['location'],
  category: ['category', 'categoryId'],
};

const ASSET_WRITE_FIELD_MAP: Record<string, readonly string[]> = {
  name: ['name'],
  serial_no: ['serialNumber', 'serial'],
  assigned_date: ['assignedAt'],
  condition: ['condition'],
  value: ['currentValue', 'value'],
  purchase_cost: ['purchasePrice', 'purchaseCost'],
  vendor: ['vendor'],
  depreciation: ['depreciation'],
  location: ['location'],
  category: ['category', 'categoryId'],
};

/** Structural/relational keys and non-catalog descriptive fields the field
 *  picker doesn't govern — always visible/writable so restricting a catalog
 *  field can't break the asset table's chrome or the assign/status flows. */
const ASSET_READ_ALWAYS_KEEP = [
  'id', 'workspaceId', 'tag', 'assetTag', 'status', 'officeId', 'description', 'notes',
  'assignedToId', 'assignedToEmployeeId', 'assignedByEmployeeId', 'assignedTo', 'assignedBy',
  'office', 'history', 'maintenance', 'purchaseDate', 'expectedReturnDate',
  'createdAt', 'updatedAt', 'deletedAt',
];
const ASSET_WRITE_ALWAYS_ALLOW = ['status', 'description', 'notes', 'purchaseDate'];

export const listAssets = async (req: Request, res: Response): Promise<void> => {
  try {
    const db = getDb(req);
    const filters: assetService.AssetFilters = {
      search: typeof req.query['search'] === 'string' ? req.query['search'] : undefined,
      status: typeof req.query['status'] === 'string' ? req.query['status'] : undefined,
      category: typeof req.query['category'] === 'string' ? req.query['category'] : undefined,
      assignedToId: typeof req.query['assignedToId'] === 'string' ? req.query['assignedToId'] : undefined,
      page: req.query['page'] ? parseInt(req.query['page'] as string) : 1,
      limit: req.query['limit'] ? parseInt(req.query['limit'] as string) : 20,
    };

    // Users without assets:view permission (e.g. plain employees) can only see their own assigned assets
    if (!hasPermission(req.user!, 'assets:view')) {
      filters.assignedToId = req.user!.userId;
    }

    const result = await assetService.listAssets(filters, db);
    const rule = expandFieldRule(getFieldRule(req, 'asset', 'view'), ASSET_READ_FIELD_MAP);
    res.json({ success: true, data: filterFields(result.data, rule, ASSET_READ_ALWAYS_KEEP), pagination: result.pagination });
  } catch (err) {
    res.status(500).json({ success: false, message: publicServerErrorMessage(err, 'Internal server error') });
  }
};

export const getAsset = async (req: Request, res: Response): Promise<void> => {
  try {
    const db = getDb(req);
    const asset = await assetService.getAsset(req.params['id'] as string, db);

    // Users without assets:view permission can only view assets assigned to them
    if (!hasPermission(req.user!, 'assets:view') && asset.assignedToId !== req.user!.userId) {
      res.status(403).json({ success: false, message: 'Access denied' });
      return;
    }

    const rule = expandFieldRule(getFieldRule(req, 'asset', 'view'), ASSET_READ_FIELD_MAP);
    res.json({ success: true, data: filterFields(asset, rule, ASSET_READ_ALWAYS_KEEP) });
  } catch (err) {
    const status = err instanceof Error && err.message === 'Asset not found' ? 404 : 500;
    res.status(status).json({
      success: false,
      message: publicHttpErrorMessage(err, status, 'Internal server error'),
    });
  }
};

export const createAsset = async (req: Request, res: Response): Promise<void> => {
  try {
    const db = getDb(req);
    const createRule = expandFieldRule(getFieldRule(req, 'asset', 'create'), ASSET_WRITE_FIELD_MAP);
    const violations = disallowedWriteFields(req.body ?? {}, createRule, ASSET_WRITE_ALWAYS_ALLOW);
    if (violations.length > 0) {
      res.status(403).json(errorResponse(`Not permitted to edit: ${violations.join(', ')}`));
      return;
    }
    const asset = await assetService.createAsset(req.body, req.user!.userId, db);
    const rule = expandFieldRule(getFieldRule(req, 'asset', 'view'), ASSET_READ_FIELD_MAP);
    res.status(201).json({ success: true, data: filterFields(asset, rule, ASSET_READ_ALWAYS_KEEP), message: 'Asset created successfully' });
  } catch (err) {
    res.status(500).json({ success: false, message: publicServerErrorMessage(err, 'Internal server error') });
  }
};

export const updateAsset = async (req: Request, res: Response): Promise<void> => {
  try {
    const db = getDb(req);
    const editRule = expandFieldRule(getFieldRule(req, 'asset', 'edit'), ASSET_WRITE_FIELD_MAP);
    const violations = disallowedWriteFields(req.body ?? {}, editRule, ASSET_WRITE_ALWAYS_ALLOW);
    if (violations.length > 0) {
      res.status(403).json(errorResponse(`Not permitted to edit: ${violations.join(', ')}`));
      return;
    }
    const asset = await assetService.updateAsset(req.params['id'] as string, req.body, req.user!.userId, db);
    const rule = expandFieldRule(getFieldRule(req, 'asset', 'view'), ASSET_READ_FIELD_MAP);
    res.json({ success: true, data: filterFields(asset, rule, ASSET_READ_ALWAYS_KEEP), message: 'Asset updated successfully' });
  } catch (err) {
    const status = err instanceof Error && err.message === 'Asset not found' ? 404 : 500;
    res.status(status).json({
      success: false,
      message: publicHttpErrorMessage(err, status, 'Internal server error'),
    });
  }
};

export const assignAsset = async (req: Request, res: Response): Promise<void> => {
  try {
    const db = getDb(req);
    const assetId = req.params['id'] as string;
    const asset = await assetService.assignAsset(assetId, req.body, req.user!.userId, db);
    auditService.log(db, auditService.fromReq(req), 'ASSET_ASSIGN', 'Asset', assetId, null, { assignedToId: req.body.assignedToId }).catch((err) => console.warn('[audit] log failed:', err));
    res.json({ success: true, data: asset, message: 'Asset assigned successfully' });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Internal server error';
    const status = msg === 'Asset not found' ? 404 : msg.startsWith('Cannot assign') ? 400 : 500;
    res
      .status(status)
      .json({ success: false, message: publicHttpErrorMessage(err, status, 'Internal server error') });
  }
};

export const unassignAsset = async (req: Request, res: Response): Promise<void> => {
  try {
    const db = getDb(req);
    const assetId = req.params['id'] as string;
    const asset = await assetService.unassignAsset(assetId, req.user!.userId, req.body?.notes, db);
    auditService.log(db, auditService.fromReq(req), 'ASSET_UNASSIGN', 'Asset', assetId).catch((err) => console.warn('[audit] log failed:', err));
    res.json({ success: true, data: asset, message: 'Asset unassigned successfully' });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Internal server error';
    const status = msg === 'Asset not found' ? 404 : msg === 'Asset is not currently assigned' ? 400 : 500;
    res
      .status(status)
      .json({ success: false, message: publicHttpErrorMessage(err, status, 'Internal server error') });
  }
};

export const deleteAsset = async (req: Request, res: Response): Promise<void> => {
  try {
    const db = getDb(req);
    await assetService.deleteAsset(req.params['id'] as string, db);
    res.json({ success: true, message: 'Asset deleted successfully' });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Internal server error';
    const status = msg === 'Asset not found' ? 404 : msg.startsWith('Cannot delete') ? 400 : 500;
    res
      .status(status)
      .json({ success: false, message: publicHttpErrorMessage(err, status, 'Internal server error') });
  }
};

export const getCategories = async (req: Request, res: Response): Promise<void> => {
  try {
    const db = getDb(req);
    const categories = await assetService.getAssetCategories(db);
    res.json({ success: true, data: categories });
  } catch (err) {
    res.status(500).json({ success: false, message: publicServerErrorMessage(err, 'Internal server error') });
  }
};

export const getStats = async (req: Request, res: Response): Promise<void> => {
  try {
    const db = getDb(req);
    const user = req.user!;
    const departmentId = !hasPermission(req.user!, 'assets:view') && hasPermission(req.user!, 'team:view') ? (req.user!.departmentId ?? undefined) : undefined;
    const stats = await assetService.getAssetStats(db, departmentId);
    res.json({ success: true, data: stats });
  } catch (err) {
    res.status(500).json({ success: false, message: publicServerErrorMessage(err, 'Internal server error') });
  }
};

export const getAssetHistory = async (req: Request, res: Response): Promise<void> => {
  try {
    const db = getDb(req);
    const id = req.params['id'] as string;
    const page = req.query['page'] ? parseInt(req.query['page'] as string) : 1;
    const limit = req.query['limit'] ? parseInt(req.query['limit'] as string) : 20;
    const result = await assetService.getAssetHistory(id, page, limit, db);
    res.json({ success: true, ...result });
  } catch (err) {
    res.status(500).json({ success: false, message: publicServerErrorMessage(err, 'Internal server error') });
  }
};

export const getAssetPublic = async (req: Request, res: Response): Promise<void> => {
  try {
    const db = getDb(req);
    const assetTag = req.params['assetTag'] as string;
    const asset = await assetService.getAssetByTag(assetTag, db);
    res.json({ success: true, data: asset });
  } catch (err) {
    const status = err instanceof Error && err.message === 'Asset not found' ? 404 : 500;
    res.status(status).json({
      success: false,
      message: publicHttpErrorMessage(err, status, 'Internal server error'),
    });
  }
};
