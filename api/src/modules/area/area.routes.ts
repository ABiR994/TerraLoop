import { Router, type Request, type Response } from 'express';
import { Types } from 'mongoose';
import { z } from 'zod';
import { sendError } from '../../lib/http-error.ts';
import { buildPaginationMeta, escapeRegex, parsePagination } from '../../lib/pagination.ts';
import { requireRole } from '../../middleware/auth.ts';
import { CollectionRequest } from '../request/request.model.ts';
import { CollectionArea } from './area.model.ts';

const createAreaSchema = z.object({
  name: z.string().trim().min(2).max(100),
  city: z.string().trim().min(2).max(100),
  description: z.string().trim().max(500).optional().default(''),
  isActive: z.boolean().optional().default(true),
});

const updateAreaSchema = createAreaSchema.partial();

export const areaRouter = Router();

// Public: active areas for pickup requests
areaRouter.get('/', async (_req: Request, res: Response) => {
  const areas = await CollectionArea.find({ isActive: true })
    .sort({ city: 1, name: 1 })
    .lean();
  res.json({ data: areas });
});

areaRouter.get('/admin/all', requireRole('ADMIN'), async (req: Request, res: Response) => {
  const { page, limit, skip } = parsePagination(req.query as Record<string, unknown>, 12);
  const search = typeof req.query.search === 'string' ? req.query.search.trim() : '';
  const status = typeof req.query.status === 'string' ? req.query.status : '';

  const filter: Record<string, unknown> = {};
  if (search) {
    const rx = { $regex: escapeRegex(search), $options: 'i' };
    filter.$or = [{ name: rx }, { city: rx }, { description: rx }];
  }
  if (status === 'active') filter.isActive = true;
  if (status === 'inactive') filter.isActive = false;

  const [data, total] = await Promise.all([
    CollectionArea.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
    CollectionArea.countDocuments(filter),
  ]);

  res.json({ data, pagination: buildPaginationMeta(page, limit, total) });
});

areaRouter.post('/', requireRole('ADMIN'), async (req: Request, res: Response) => {
  const parsed = createAreaSchema.safeParse(req.body);
  if (!parsed.success) {
    sendError(res, 400, 'VALIDATION_ERROR', 'Invalid collection area.', parsed.error.flatten());
    return;
  }

  const duplicate = await CollectionArea.findOne({
    name: { $regex: `^${escapeRegex(parsed.data.name)}$`, $options: 'i' },
    city: { $regex: `^${escapeRegex(parsed.data.city)}$`, $options: 'i' },
  });
  if (duplicate) {
    sendError(res, 409, 'DUPLICATE', 'This area already exists in the selected city.');
    return;
  }

  const area = await CollectionArea.create(parsed.data);
  res.status(201).json({ data: area });
});

areaRouter.patch('/:id', requireRole('ADMIN'), async (req: Request, res: Response) => {
  const id = String(req.params.id);
  if (!Types.ObjectId.isValid(id)) {
    sendError(res, 400, 'INVALID_ID', 'Invalid area ID.');
    return;
  }

  const parsed = updateAreaSchema.safeParse(req.body);
  if (!parsed.success) {
    sendError(res, 400, 'VALIDATION_ERROR', 'Invalid area update.', parsed.error.flatten());
    return;
  }

  const updated = await CollectionArea.findByIdAndUpdate(
    id,
    { $set: parsed.data },
    { new: true }
  );
  if (!updated) {
    sendError(res, 404, 'NOT_FOUND', 'Collection area not found.');
    return;
  }

  res.json({ data: updated });
});

areaRouter.delete('/:id', requireRole('ADMIN'), async (req: Request, res: Response) => {
  const id = String(req.params.id);
  if (!Types.ObjectId.isValid(id)) {
    sendError(res, 400, 'INVALID_ID', 'Invalid area ID.');
    return;
  }

  const area = await CollectionArea.findById(id);
  if (!area) {
    sendError(res, 404, 'NOT_FOUND', 'Collection area not found.');
    return;
  }

  const usedCount = await CollectionRequest.countDocuments({ areaId: new Types.ObjectId(id) });
  if (usedCount > 0) {
    area.isActive = false;
    await area.save();
    res.json({
      action: 'deactivated',
      message: 'Area is linked to existing requests, so it was deactivated instead of deleted.',
      data: area,
    });
    return;
  }

  await CollectionArea.deleteOne({ _id: id });
  res.json({ action: 'deleted', message: 'Unused collection area deleted.' });
});
