import { Router, type Request, type Response } from 'express';
import { ObjectId } from 'mongodb';
import { z } from 'zod';
import { db } from '../../config/db.ts';
import { auth } from '../../lib/auth.ts';
import { sendError } from '../../lib/http-error.ts';
import { buildPaginationMeta, escapeRegex, parsePagination } from '../../lib/pagination.ts';
import { requireAuth, requireRole } from '../../middleware/auth.ts';
import { CollectionRequest } from '../request/request.model.ts';

const updateProfileSchema = z.object({
  name: z.string().trim().min(2).max(100).optional(),
  phone: z.string().trim().max(25).optional(),
  address: z.string().trim().max(300).optional(),
  image: z.string().trim().url().nullable().optional().or(z.literal('')),
});

const createOperatorSchema = z.object({
  name: z.string().trim().min(2).max(100),
  email: z.string().trim().email(),
  phone: z.string().trim().min(7).max(25),
  password: z.string().min(8).max(128),
});

const updateOperatorSchema = z.object({
  name: z.string().trim().min(2).max(100).optional(),
  phone: z.string().trim().min(7).max(25).optional(),
  address: z.string().trim().max(300).optional(),
  isActive: z.boolean().optional(),
});

function buildUserFilter(userId: string) {
  if (ObjectId.isValid(userId)) {
    return { $or: [{ id: userId }, { _id: new ObjectId(userId) }] };
  }
  return { id: userId };
}

function serializeUser(doc: Record<string, unknown>) {
  return {
    id: String(doc.id ?? doc._id),
    name: String(doc.name ?? ''),
    email: String(doc.email ?? ''),
    role: String(doc.role ?? 'CUSTOMER'),
    phone: typeof doc.phone === 'string' ? doc.phone : '',
    address: typeof doc.address === 'string' ? doc.address : '',
    image: typeof doc.image === 'string' ? doc.image : null,
    isActive: doc.isActive !== false,
    createdAt: doc.createdAt ?? null,
  };
}

export const userRouter = Router();

// Logged-in user profile (email & role cannot be modified here)
userRouter.get('/me', requireAuth, async (_req: Request, res: Response) => {
  const user = res.locals.authUser!;
  res.json({
    data: {
      id: user.userId,
      name: user.name,
      email: user.email,
      role: user.role,
      phone: user.phone,
      address: user.address,
      image: user.image,
      isActive: user.isActive,
    },
  });
});

userRouter.patch('/me', requireAuth, async (req: Request, res: Response) => {
  const parsed = updateProfileSchema.safeParse(req.body);
  if (!parsed.success) {
    sendError(res, 400, 'VALIDATION_ERROR', 'Invalid profile data.', parsed.error.flatten());
    return;
  }

  const user = res.locals.authUser!;
  const update: Record<string, unknown> = { updatedAt: new Date() };
  if (parsed.data.name !== undefined) update.name = parsed.data.name;
  if (parsed.data.phone !== undefined) update.phone = parsed.data.phone;
  if (parsed.data.address !== undefined) update.address = parsed.data.address;
  if (parsed.data.image !== undefined) {
    update.image = parsed.data.image === '' ? null : parsed.data.image;
  }

  const users = db.collection('user');
  await users.updateOne(buildUserFilter(user.userId), { $set: update });
  const updated = await users.findOne(buildUserFilter(user.userId));

  res.json({ data: updated ? serializeUser(updated) : null });
});

// Admin: Operators management
userRouter.get('/operators', requireRole('ADMIN'), async (req: Request, res: Response) => {
  const { page, limit, skip } = parsePagination(req.query as Record<string, unknown>, 12);
  const search = typeof req.query.search === 'string' ? req.query.search.trim() : '';
  const status = typeof req.query.status === 'string' ? req.query.status : '';

  const filter: Record<string, unknown> = { role: 'OPERATOR' };
  if (search) {
    const rx = { $regex: escapeRegex(search), $options: 'i' };
    filter.$or = [{ name: rx }, { email: rx }, { phone: rx }];
  }
  if (status === 'active') filter.isActive = { $ne: false };
  if (status === 'inactive') filter.isActive = false;

  const users = db.collection('user');
  const [docs, total] = await Promise.all([
    users.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit).toArray(),
    users.countDocuments(filter),
  ]);

  const operatorIds = docs.map((doc) => String(doc.id ?? doc._id));
  const statsRows = await CollectionRequest.aggregate<{
    _id: string;
    totalAssigned: number;
    completedCount: number;
    collectedWeightKg: number;
  }>([
    { $match: { assignedOperatorId: { $in: operatorIds } } },
    {
      $project: {
        assignedOperatorId: 1,
        requestStatus: 1,
        totalActualWeight: {
          $sum: {
            $map: {
              input: '$items',
              as: 'item',
              in: { $ifNull: ['$$item.actualWeightKg', 0] },
            },
          },
        },
      },
    },
    {
      $group: {
        _id: '$assignedOperatorId',
        totalAssigned: { $sum: 1 },
        completedCount: {
          $sum: { $cond: [{ $eq: ['$requestStatus', 'COMPLETED'] }, 1, 0] },
        },
        collectedWeightKg: { $sum: '$totalActualWeight' },
      },
    },
  ]);

  const statsMap = new Map(statsRows.map((row) => [row._id, row]));

  const data = docs.map((doc) => {
    const base = serializeUser(doc);
    const stat = statsMap.get(base.id);
    return {
      ...base,
      stats: {
        totalAssigned: stat?.totalAssigned ?? 0,
        completedCount: stat?.completedCount ?? 0,
        collectedWeightKg: Math.round((stat?.collectedWeightKg ?? 0) * 100) / 100,
      },
    };
  });

  res.json({ data, pagination: buildPaginationMeta(page, limit, total) });
});

userRouter.get('/operators/:id', requireRole('ADMIN'), async (req: Request, res: Response) => {
  const id = String(req.params.id);
  const users = db.collection('user');
  const doc = await users.findOne({ ...buildUserFilter(id), role: 'OPERATOR' });
  if (!doc) {
    sendError(res, 404, 'NOT_FOUND', 'Operator not found.');
    return;
  }

  const operator = serializeUser(doc);
  const assignedRequests = await CollectionRequest.find({
    assignedOperatorId: operator.id,
  })
    .sort({ createdAt: -1 })
    .limit(50)
    .lean();

  res.json({ data: { operator, assignedRequests } });
});

userRouter.post('/operators', requireRole('ADMIN'), async (req: Request, res: Response) => {
  const parsed = createOperatorSchema.safeParse(req.body);
  if (!parsed.success) {
    sendError(res, 400, 'VALIDATION_ERROR', 'Invalid operator details.', parsed.error.flatten());
    return;
  }

  const email = parsed.data.email.toLowerCase();
  const users = db.collection('user');
  const existing = await users.findOne({ email });
  if (existing) {
    sendError(res, 409, 'DUPLICATE_EMAIL', 'An account with this email already exists.');
    return;
  }

  try {
    const created = await auth.api.signUpEmail({
      body: {
        name: parsed.data.name,
        email,
        password: parsed.data.password,
        phone: parsed.data.phone,
      },
    });
    const userId = created.user.id;
    await users.updateOne(buildUserFilter(userId), {
      $set: { role: 'OPERATOR', isActive: true, phone: parsed.data.phone },
    });
    const doc = await users.findOne(buildUserFilter(userId));
    res.status(201).json({ data: doc ? serializeUser(doc) : null });
  } catch (err) {
    console.error('Failed to create operator:', err);
    sendError(res, 400, 'OPERATOR_CREATE_FAILED', 'Could not create operator account.');
  }
});

userRouter.patch('/operators/:id', requireRole('ADMIN'), async (req: Request, res: Response) => {
  const id = String(req.params.id);
  const parsed = updateOperatorSchema.safeParse(req.body);
  if (!parsed.success) {
    sendError(res, 400, 'VALIDATION_ERROR', 'Invalid operator update.', parsed.error.flatten());
    return;
  }

  const users = db.collection('user');
  const existing = await users.findOne({ ...buildUserFilter(id), role: 'OPERATOR' });
  if (!existing) {
    sendError(res, 404, 'NOT_FOUND', 'Operator not found.');
    return;
  }

  await users.updateOne(
    { _id: existing._id },
    { $set: { ...parsed.data, updatedAt: new Date() } }
  );
  const updated = await users.findOne({ _id: existing._id });
  res.json({ data: updated ? serializeUser(updated) : null });
});

userRouter.delete('/operators/:id', requireRole('ADMIN'), async (req: Request, res: Response) => {
  const id = String(req.params.id);
  const users = db.collection('user');
  const existing = await users.findOne({ ...buildUserFilter(id), role: 'OPERATOR' });
  if (!existing) {
    sendError(res, 404, 'NOT_FOUND', 'Operator not found.');
    return;
  }

  const operatorId = String(existing.id ?? existing._id);
  const assignedCount = await CollectionRequest.countDocuments({
    assignedOperatorId: operatorId,
  });

  if (assignedCount > 0) {
    await users.updateOne(
      { _id: existing._id },
      { $set: { isActive: false, updatedAt: new Date() } }
    );
    const updated = await users.findOne({ _id: existing._id });
    res.json({
      action: 'deactivated',
      message: 'Operator has existing collection records, so the account was deactivated instead of deleted.',
      data: updated ? serializeUser(updated) : null,
    });
    return;
  }

  const authUserIds = [existing._id, String(existing._id), operatorId];
  await db.collection('account').deleteMany({ userId: { $in: authUserIds } });
  await db.collection('session').deleteMany({ userId: { $in: authUserIds } });
  await users.deleteOne({ _id: existing._id });
  res.json({ action: 'deleted', message: 'Unused operator account deleted.' });
});

userRouter.get('/customers', requireRole('ADMIN'), async (req: Request, res: Response) => {
  const { page, limit, skip } = parsePagination(req.query as Record<string, unknown>, 12);
  const search = typeof req.query.search === 'string' ? req.query.search.trim() : '';

  const filter: Record<string, unknown> = { role: 'CUSTOMER' };
  if (search) {
    const rx = { $regex: escapeRegex(search), $options: 'i' };
    filter.$or = [{ name: rx }, { email: rx }, { phone: rx }];
  }

  const users = db.collection('user');
  const [docs, total] = await Promise.all([
    users.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit).toArray(),
    users.countDocuments(filter),
  ]);

  res.json({
    data: docs.map(serializeUser),
    pagination: buildPaginationMeta(page, limit, total),
  });
});
