import { Router, type Request, type Response } from 'express';
import { Types } from 'mongoose';
import { z } from 'zod';
import { sendError } from '../../lib/http-error.ts';
import { buildPaginationMeta, escapeRegex, parsePagination } from '../../lib/pagination.ts';
import { requireRole } from '../../middleware/auth.ts';
import { CollectionRequest } from '../request/request.model.ts';
import { WasteCategory } from './category.model.ts';

const createCategorySchema = z.object({
  name: z.string().trim().min(2).max(80),
  description: z.string().trim().min(10).max(1000),
  examples: z.array(z.string().trim().min(1)).optional().default([]),
  imageUrl: z.string().trim().url('A valid image URL is required.'),
  pricePerKg: z.coerce.number().min(0, 'Price per kg must be 0 or greater.'),
  isActive: z.boolean().optional().default(true),
});

const updateCategorySchema = createCategorySchema.partial();

function toSlug(name: string): string {
  return name
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

export const categoryRouter = Router();

// Public: only active categories
categoryRouter.get('/', async (req: Request, res: Response) => {
  const search = typeof req.query.search === 'string' ? req.query.search.trim() : '';
  const filter: Record<string, unknown> = { isActive: true };
  if (search) {
    filter.name = { $regex: escapeRegex(search), $options: 'i' };
  }
  const categories = await WasteCategory.find(filter).sort({ name: 1 }).lean();
  res.json({ data: categories });
});

// Admin: list all categories with search, filter, sort, pagination
categoryRouter.get('/admin/all', requireRole('ADMIN'), async (req: Request, res: Response) => {
  const { page, limit, skip } = parsePagination(req.query as Record<string, unknown>, 12);
  const search = typeof req.query.search === 'string' ? req.query.search.trim() : '';
  const status = typeof req.query.status === 'string' ? req.query.status : '';
  const sortParam = typeof req.query.sort === 'string' ? req.query.sort : 'newest';

  const filter: Record<string, unknown> = {};
  if (search) {
    const rx = { $regex: escapeRegex(search), $options: 'i' };
    filter.$or = [{ name: rx }, { description: rx }];
  }
  if (status === 'active') filter.isActive = true;
  if (status === 'inactive') filter.isActive = false;

  const sortMap: Record<string, Record<string, 1 | -1>> = {
    newest: { createdAt: -1 },
    oldest: { createdAt: 1 },
    name_asc: { name: 1 },
    price_asc: { pricePerKg: 1 },
    price_desc: { pricePerKg: -1 },
  };
  const sort = sortMap[sortParam] ?? { createdAt: -1 };

  const [data, total] = await Promise.all([
    WasteCategory.find(filter).sort(sort).skip(skip).limit(limit).lean(),
    WasteCategory.countDocuments(filter),
  ]);

  res.json({ data, pagination: buildPaginationMeta(page, limit, total) });
});

categoryRouter.get('/:id', async (req: Request, res: Response) => {
  const id = String(req.params.id);
  const query = Types.ObjectId.isValid(id) ? { _id: id } : { slug: id };
  const category = await WasteCategory.findOne(query).lean();
  if (!category) {
    sendError(res, 404, 'NOT_FOUND', 'Waste category not found.');
    return;
  }
  res.json({ data: category });
});

categoryRouter.post('/', requireRole('ADMIN'), async (req: Request, res: Response) => {
  const parsed = createCategorySchema.safeParse(req.body);
  if (!parsed.success) {
    sendError(res, 400, 'VALIDATION_ERROR', 'Invalid category details.', parsed.error.flatten());
    return;
  }

  const slug = toSlug(parsed.data.name);
  const exists = await WasteCategory.findOne({
    $or: [{ slug }, { name: { $regex: `^${escapeRegex(parsed.data.name)}$`, $options: 'i' } }],
  });
  if (exists) {
    sendError(res, 409, 'DUPLICATE', 'A waste category with this name already exists.');
    return;
  }

  const category = await WasteCategory.create({
    ...parsed.data,
    slug,
  });

  res.status(201).json({ data: category });
});

categoryRouter.patch('/:id', requireRole('ADMIN'), async (req: Request, res: Response) => {
  const id = String(req.params.id);
  if (!Types.ObjectId.isValid(id)) {
    sendError(res, 400, 'INVALID_ID', 'Invalid category ID.');
    return;
  }

  const parsed = updateCategorySchema.safeParse(req.body);
  if (!parsed.success) {
    sendError(res, 400, 'VALIDATION_ERROR', 'Invalid category update.', parsed.error.flatten());
    return;
  }

  const update: Record<string, unknown> = { ...parsed.data };
  if (parsed.data.name) {
    const slug = toSlug(parsed.data.name);
    update.slug = slug;
    const conflict = await WasteCategory.findOne({
      _id: { $ne: id },
      $or: [
        { slug },
        { name: { $regex: `^${escapeRegex(parsed.data.name)}$`, $options: 'i' } },
      ],
    });
    if (conflict) {
      sendError(res, 409, 'DUPLICATE', 'Another category already uses this name.');
      return;
    }
  }

  const updated = await WasteCategory.findByIdAndUpdate(id, { $set: update }, { new: true });
  if (!updated) {
    sendError(res, 404, 'NOT_FOUND', 'Waste category not found.');
    return;
  }

  res.json({ data: updated });
});

categoryRouter.delete('/:id', requireRole('ADMIN'), async (req: Request, res: Response) => {
  const id = String(req.params.id);
  if (!Types.ObjectId.isValid(id)) {
    sendError(res, 400, 'INVALID_ID', 'Invalid category ID.');
    return;
  }

  const category = await WasteCategory.findById(id);
  if (!category) {
    sendError(res, 404, 'NOT_FOUND', 'Waste category not found.');
    return;
  }

  const usedCount = await CollectionRequest.countDocuments({
    'items.categoryId': new Types.ObjectId(id),
  });

  if (usedCount > 0) {
    category.isActive = false;
    await category.save();
    res.json({
      action: 'deactivated',
      message: 'Category is used in existing collection requests, so it was deactivated instead of deleted.',
      data: category,
    });
    return;
  }

  await WasteCategory.deleteOne({ _id: id });
  res.json({ action: 'deleted', message: 'Unused waste category deleted.' });
});
