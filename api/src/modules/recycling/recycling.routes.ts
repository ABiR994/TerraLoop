import { Router, type Request, type Response } from 'express';
import { Types } from 'mongoose';
import { z } from 'zod';
import { sendError } from '../../lib/http-error.ts';
import { requireAuth, requireRole } from '../../middleware/auth.ts';
import { createNotification, notifyAdmins } from '../notification/notification.service.ts';
import { CollectionRequest } from '../request/request.model.ts';
import { RecyclingCenter } from './recycling-center.model.ts';
import { RecyclingRecord } from './recycling.model.ts';

const centerSchema = z.object({
  name: z.string().trim().min(2).max(120),
  address: z.string().trim().min(4).max(300),
  city: z.string().trim().min(2).max(100),
  acceptedCategories: z.array(z.string().trim()).optional().default([]),
  isActive: z.boolean().optional().default(true),
});

const recordRecyclingSchema = z.object({
  requestId: z.string().min(1),
  entries: z
    .array(
      z.object({
        categoryId: z.string().min(1),
        recyclableWeightKg: z.coerce.number().min(0),
        nonRecyclableWeightKg: z.coerce.number().min(0),
        recyclingCenterId: z.string().optional().nullable().or(z.literal('')),
        processingNotes: z.string().trim().max(500).optional().default(''),
      })
    )
    .min(1),
});

export const recyclingRouter = Router();

// Public/auth: list active recycling centers
recyclingRouter.get('/centers', async (_req: Request, res: Response) => {
  const centers = await RecyclingCenter.find({ isActive: true }).sort({ name: 1 }).lean();
  res.json({ data: centers });
});

// Admin: all recycling centers
recyclingRouter.get('/centers/admin/all', requireRole('ADMIN'), async (_req: Request, res: Response) => {
  const centers = await RecyclingCenter.find().sort({ createdAt: -1 }).lean();
  res.json({ data: centers });
});

recyclingRouter.post('/centers', requireRole('ADMIN'), async (req: Request, res: Response) => {
  const parsed = centerSchema.safeParse(req.body);
  if (!parsed.success) {
    sendError(res, 400, 'VALIDATION_ERROR', 'Invalid recycling center details.', parsed.error.flatten());
    return;
  }

  const center = await RecyclingCenter.create(parsed.data);
  res.status(201).json({ data: center });
});

recyclingRouter.patch('/centers/:id', requireRole('ADMIN'), async (req: Request, res: Response) => {
  const id = String(req.params.id);
  if (!Types.ObjectId.isValid(id)) {
    sendError(res, 400, 'INVALID_ID', 'Invalid recycling center ID.');
    return;
  }
  const parsed = centerSchema.partial().safeParse(req.body);
  if (!parsed.success) {
    sendError(res, 400, 'VALIDATION_ERROR', 'Invalid update data.', parsed.error.flatten());
    return;
  }
  const updated = await RecyclingCenter.findByIdAndUpdate(id, { $set: parsed.data }, { new: true });
  if (!updated) {
    sendError(res, 404, 'NOT_FOUND', 'Recycling center not found.');
    return;
  }
  res.json({ data: updated });
});

recyclingRouter.delete('/centers/:id', requireRole('ADMIN'), async (req: Request, res: Response) => {
  const id = String(req.params.id);
  if (!Types.ObjectId.isValid(id)) {
    sendError(res, 400, 'INVALID_ID', 'Invalid recycling center ID.');
    return;
  }
  const used = await RecyclingRecord.countDocuments({ recyclingCenterId: new Types.ObjectId(id) });
  if (used > 0) {
    const center = await RecyclingCenter.findByIdAndUpdate(
      id,
      { $set: { isActive: false } },
      { new: true }
    );
    res.json({ action: 'deactivated', data: center });
    return;
  }
  await RecyclingCenter.deleteOne({ _id: id });
  res.json({ action: 'deleted' });
});

// Operator: list paid requests awaiting or finished recycling
recyclingRouter.get('/queue', requireRole('OPERATOR'), async (_req: Request, res: Response) => {
  const operator = res.locals.authUser!;
  const requests = await CollectionRequest.find({
    assignedOperatorId: operator.userId,
    requestStatus: { $in: ['PAID', 'COMPLETED'] },
  })
    .sort({ updatedAt: -1 })
    .lean();

  res.json({ data: requests });
});

// Auth: list recycling records scoped by role
recyclingRouter.get('/records', requireAuth, async (req: Request, res: Response) => {
  const user = res.locals.authUser!;
  const filter: Record<string, unknown> = {};
  if (user.role === 'OPERATOR') {
    filter.operatorId = user.userId;
  } else if (user.role === 'CUSTOMER') {
    const ownIds = await CollectionRequest.find({ customerId: user.userId })
      .distinct('_id');
    filter.requestId = { $in: ownIds };
  }
  if (typeof req.query.requestId === 'string' && Types.ObjectId.isValid(req.query.requestId)) {
    filter.requestId = new Types.ObjectId(req.query.requestId);
  }

  const records = await RecyclingRecord.find(filter).sort({ createdAt: -1 }).lean();
  res.json({ data: records });
});

// Operator: save waste sorting & recycling quantities (strict sum validation!)
recyclingRouter.post('/records', requireRole('OPERATOR'), async (req: Request, res: Response) => {
  const parsed = recordRecyclingSchema.safeParse(req.body);
  if (!parsed.success) {
    sendError(res, 400, 'VALIDATION_ERROR', 'Invalid recycling data.', parsed.error.flatten());
    return;
  }

  if (!Types.ObjectId.isValid(parsed.data.requestId)) {
    sendError(res, 400, 'INVALID_ID', 'Invalid request ID.');
    return;
  }

  const request = await CollectionRequest.findById(parsed.data.requestId);
  if (!request) {
    sendError(res, 404, 'NOT_FOUND', 'Collection request not found.');
    return;
  }

  const operator = res.locals.authUser!;
  if (request.assignedOperatorId !== operator.userId) {
    sendError(res, 403, 'FORBIDDEN', 'You can only process requests assigned to you.');
    return;
  }

  if (request.paymentStatus !== 'PAID' || !['PAID', 'COMPLETED'].includes(request.requestStatus)) {
    sendError(
      res,
      409,
      'PAYMENT_REQUIRED',
      'Waste sorting and recycling can only be recorded after payment is verified as PAID.'
    );
    return;
  }

  if (request.requestStatus === 'COMPLETED') {
    sendError(res, 409, 'ALREADY_COMPLETED', 'This collection request is already completed.');
    return;
  }

  // Resolve selected recycling centers (must be active when provided)
  const requestedCenterIds = [
    ...new Set(
      parsed.data.entries
        .map((e) => e.recyclingCenterId)
        .filter((id): id is string => typeof id === 'string' && id.trim() !== '')
    ),
  ];
  if (requestedCenterIds.some((id) => !Types.ObjectId.isValid(id))) {
    sendError(res, 400, 'INVALID_CENTER', 'Invalid recycling center selected.');
    return;
  }
  const centers = requestedCenterIds.length
    ? await RecyclingCenter.find({
        _id: { $in: requestedCenterIds.map((id) => new Types.ObjectId(id)) },
        isActive: true,
      }).lean()
    : [];
  const centerMap = new Map(centers.map((c) => [String(c._id), c]));

  // PASS 1: validate every entry before anything is written (all-or-nothing)
  const seenCategories = new Set<string>();
  const planned: Array<{
    item: (typeof request.items)[number];
    entry: (typeof parsed.data.entries)[number];
    actual: number;
    recyclable: number;
    nonRecyclable: number;
    center: (typeof centers)[number] | null;
  }> = [];

  for (const entry of parsed.data.entries) {
    if (seenCategories.has(entry.categoryId)) {
      sendError(res, 400, 'DUPLICATE_CATEGORY', 'Each waste category can only be submitted once.');
      return;
    }
    seenCategories.add(entry.categoryId);

    const item = request.items.find((it) => String(it.categoryId) === entry.categoryId);
    if (!item) {
      sendError(res, 400, 'INVALID_CATEGORY', 'Category does not belong to this collection request.');
      return;
    }

    const actual = Number(item.actualWeightKg ?? 0);
    const recyclable = Math.round(entry.recyclableWeightKg * 100) / 100;
    const nonRecyclable = Math.round(entry.nonRecyclableWeightKg * 100) / 100;

    if (Math.abs(recyclable + nonRecyclable - actual) > 0.01) {
      sendError(
        res,
        400,
        'WEIGHT_MISMATCH',
        `For ${item.categoryName}: Recyclable (${recyclable} kg) + Non-recyclable (${nonRecyclable} kg) must equal Actual collected weight (${actual} kg).`
      );
      return;
    }

    let center: (typeof centers)[number] | null = null;
    if (entry.recyclingCenterId && entry.recyclingCenterId.trim() !== '') {
      center = centerMap.get(entry.recyclingCenterId) ?? null;
      if (!center) {
        sendError(
          res,
          400,
          'INVALID_CENTER',
          `The selected recycling center for ${item.categoryName} is not active or does not exist.`
        );
        return;
      }
    }

    planned.push({ item, entry, actual, recyclable, nonRecyclable, center });
  }

  // PASS 2: everything is valid, now apply the changes
  for (const { item, entry, actual, recyclable, nonRecyclable, center } of planned) {
    item.recyclableWeightKg = recyclable;
    item.nonRecyclableWeightKg = nonRecyclable;
    item.recyclingCenterId = center ? (center._id as Types.ObjectId) : undefined;
    item.recyclingCenterName = center ? center.name : undefined;
    item.processingNotes = entry.processingNotes ?? '';
    item.processingStatus = 'PROCESSED';

    await RecyclingRecord.findOneAndUpdate(
      { requestId: request._id, categoryId: item.categoryId },
      {
        $set: {
          requestNumber: request.requestNumber,
          operatorId: operator.userId,
          operatorName: operator.name,
          categoryName: item.categoryName,
          actualWeightKg: actual,
          recyclableWeightKg: recyclable,
          nonRecyclableWeightKg: nonRecyclable,
          recyclingCenterId: center ? center._id : null,
          recyclingCenterName: center ? center.name : null,
          processingNotes: entry.processingNotes ?? '',
          processingStatus: 'PROCESSED',
          processedAt: new Date(),
        },
      },
      { upsert: true, new: true }
    );
  }

  await request.save();
  res.json({ data: request });
});

// Operator: mark request COMPLETED once all categories are PROCESSED
recyclingRouter.patch(
  '/complete/:requestId',
  requireRole('OPERATOR'),
  async (req: Request, res: Response) => {
    const requestId = String(req.params.requestId);
    if (!Types.ObjectId.isValid(requestId)) {
      sendError(res, 400, 'INVALID_ID', 'Invalid request ID.');
      return;
    }

    const request = await CollectionRequest.findById(requestId);
    if (!request) {
      sendError(res, 404, 'NOT_FOUND', 'Collection request not found.');
      return;
    }

    const operator = res.locals.authUser!;
    if (request.assignedOperatorId !== operator.userId) {
      sendError(res, 403, 'FORBIDDEN', 'You can only complete requests assigned to you.');
      return;
    }

    if (request.paymentStatus !== 'PAID' || request.requestStatus !== 'PAID') {
      sendError(res, 409, 'INVALID_STATE', 'Request must be PAID before completion.');
      return;
    }

    const allProcessed = request.items.every((item) => item.processingStatus === 'PROCESSED');
    if (!allProcessed) {
      sendError(
        res,
        409,
        'UNPROCESSED_ITEMS',
        'All waste categories must be sorted and marked PROCESSED before completing the request.'
      );
      return;
    }

    request.requestStatus = 'COMPLETED';
    request.completedAt = new Date();
    request.statusHistory.push({
      status: 'COMPLETED',
      changedAt: new Date(),
      changedBy: operator.userId,
      note: 'All waste categories processed and recycled.',
    });
    await request.save();

    await Promise.all([
      createNotification({
        userId: request.customerId,
        title: 'Recycling Completed',
        message: `Your collection request ${request.requestNumber} is now COMPLETED. View your recycling summary in request details.`,
        type: 'COMPLETED',
        relatedRequestId: String(request._id),
      }),
      notifyAdmins(
        'Collection Completed',
        `${operator.name} completed recycling for ${request.requestNumber}.`,
        'COMPLETED',
        String(request._id)
      ),
    ]);

    res.json({ data: request });
  }
);
