import { randomBytes } from 'node:crypto';
import { Router, type Request, type Response } from 'express';
import { ObjectId } from 'mongodb';
import { Types } from 'mongoose';
import { z } from 'zod';
import { db } from '../../config/db.ts';
import { sendError } from '../../lib/http-error.ts';
import { buildPaginationMeta, escapeRegex, parsePagination } from '../../lib/pagination.ts';
import { requireAuth, requireRole } from '../../middleware/auth.ts';
import { CollectionArea } from '../area/area.model.ts';
import { WasteCategory } from '../category/category.model.ts';
import { createNotification, notifyAdmins } from '../notification/notification.service.ts';
import { Payment } from '../payment/payment.model.ts';
import { RecyclingRecord } from '../recycling/recycling.model.ts';
import {
  CollectionRequest,
  PAYMENT_STATUSES,
  REQUEST_STATUSES,
  type RequestStatus,
} from './request.model.ts';

const createRequestSchema = z.object({
  items: z
    .array(
      z.object({
        categoryId: z.string().min(1),
        estimatedWeightKg: z.coerce.number().positive('Weight must be greater than 0.').max(10000),
        description: z.string().trim().max(500).optional().default(''),
        imageUrl: z.string().trim().url().optional().or(z.literal('')),
      })
    )
    .min(1, 'Select at least one waste category.'),
  pickupAddress: z.string().trim().min(5, 'Enter a complete pickup address.').max(300),
  areaId: z.string().min(1, 'Select a service area.'),
  preferredPickupDate: z.string().min(1, 'Choose a preferred pickup date.'),
  preferredTimeSlot: z.string().trim().min(2, 'Choose a preferred time slot.'),
  additionalInstructions: z.string().trim().max(500).optional().default(''),
});

const approveSchema = z.object({
  operatorId: z.string().min(1, 'Select an active operator.'),
});

const rejectSchema = z.object({
  reason: z.string().trim().min(3, 'Provide a rejection reason.').max(500),
});

const scheduleSchema = z.object({
  confirmedPickupDate: z.string().min(1, 'Select a confirmed pickup date.'),
  confirmedTimeSlot: z.string().trim().min(2, 'Select a pickup time slot.'),
});

const recordCollectionSchema = z.object({
  items: z
    .array(
      z.object({
        categoryId: z.string().min(1),
        actualWeightKg: z.coerce.number().positive('Actual weight must be greater than 0.').max(10000),
      })
    )
    .min(1),
  collectionProofUrl: z.string().trim().url().optional().or(z.literal('')).nullable(),
  collectionNotes: z.string().trim().max(1000).optional().default(''),
  confirmFinalFee: z.boolean().optional().default(true),
});

function generateRequestNumber(): string {
  const datePart = new Date().toISOString().slice(0, 10).replace(/-/g, '');
  const randomPart = randomBytes(3).toString('hex').toUpperCase();
  return `TL-${datePart}-${randomPart}`;
}

function roundMoney(value: number): number {
  return Math.round(value * 100) / 100;
}

// Dates are submitted as YYYY-MM-DD (UTC midnight). Reject anything before today.
function isBeforeToday(date: Date): boolean {
  const todayUtc = new Date();
  todayUtc.setUTCHours(0, 0, 0, 0);
  return date.getTime() < todayUtc.getTime();
}

const CANCELLABLE_BY_CUSTOMER: RequestStatus[] = ['REQUESTED', 'APPROVED', 'SCHEDULED'];
const REJECTABLE_STATUSES: RequestStatus[] = ['REQUESTED', 'APPROVED', 'SCHEDULED'];
const REASSIGNABLE_STATUSES: RequestStatus[] = ['APPROVED', 'SCHEDULED'];

async function findActiveOperator(operatorId: string) {
  const users = db.collection('user');
  const filter = ObjectId.isValid(operatorId)
    ? { $or: [{ id: operatorId }, { _id: new ObjectId(operatorId) }], role: 'OPERATOR' }
    : { id: operatorId, role: 'OPERATOR' };
  const doc = await users.findOne(filter);
  if (!doc || doc.isActive === false) return null;
  return {
    id: String(doc.id ?? doc._id),
    name: String(doc.name ?? ''),
    email: String(doc.email ?? ''),
  };
}

export const requestRouter = Router();

// Customer: create a new collection request
requestRouter.post('/', requireRole('CUSTOMER'), async (req: Request, res: Response) => {
  const parsed = createRequestSchema.safeParse(req.body);
  if (!parsed.success) {
    sendError(res, 400, 'VALIDATION_ERROR', 'Invalid collection request.', parsed.error.flatten());
    return;
  }

  const user = res.locals.authUser!;
  if (!Types.ObjectId.isValid(parsed.data.areaId)) {
    sendError(res, 400, 'INVALID_AREA', 'Invalid service area selected.');
    return;
  }

  const area = await CollectionArea.findOne({ _id: parsed.data.areaId, isActive: true }).lean();
  if (!area) {
    sendError(res, 400, 'INACTIVE_AREA', 'Selected service area is not active.');
    return;
  }

  const categoryIds = parsed.data.items.map((item) => item.categoryId);
  const uniqueIds = [...new Set(categoryIds)];
  if (uniqueIds.length !== categoryIds.length) {
    sendError(res, 400, 'DUPLICATE_CATEGORY', 'Each waste category can only be added once per request.');
    return;
  }
  if (uniqueIds.some((id) => !Types.ObjectId.isValid(id))) {
    sendError(res, 400, 'INVALID_CATEGORY', 'One or more waste categories are invalid.');
    return;
  }

  const categories = await WasteCategory.find({
    _id: { $in: uniqueIds.map((id) => new Types.ObjectId(id)) },
    isActive: true,
  }).lean();

  if (categories.length !== uniqueIds.length) {
    sendError(res, 400, 'INACTIVE_CATEGORY', 'One or more selected categories are inactive or missing.');
    return;
  }

  const catMap = new Map(categories.map((cat) => [String(cat._id), cat]));

  const items = parsed.data.items.map((item) => {
    const cat = catMap.get(item.categoryId)!;
    return {
      categoryId: cat._id as Types.ObjectId,
      categoryName: cat.name,
      unitPricePerKg: cat.pricePerKg,
      estimatedWeightKg: Math.round(item.estimatedWeightKg * 100) / 100,
      description: item.description ?? '',
      imageUrl: item.imageUrl ?? '',
      processingStatus: 'PENDING' as const,
    };
  });

  const estimatedFee = roundMoney(
    items.reduce((sum, item) => sum + item.estimatedWeightKg * item.unitPricePerKg, 0)
  );

  const preferredDate = new Date(parsed.data.preferredPickupDate);
  if (Number.isNaN(preferredDate.getTime())) {
    sendError(res, 400, 'INVALID_DATE', 'Invalid preferred pickup date.');
    return;
  }
  if (isBeforeToday(preferredDate)) {
    sendError(res, 400, 'DATE_IN_PAST', 'Preferred pickup date cannot be in the past.');
    return;
  }

  let requestNumber = generateRequestNumber();
  while (await CollectionRequest.exists({ requestNumber })) {
    requestNumber = generateRequestNumber();
  }

  const created = await CollectionRequest.create({
    requestNumber,
    customerId: user.userId,
    customerName: user.name,
    customerEmail: user.email,
    customerPhone: user.phone,
    items,
    pickupAddress: parsed.data.pickupAddress,
    areaId: area._id,
    areaName: area.name,
    city: area.city,
    preferredPickupDate: preferredDate,
    preferredTimeSlot: parsed.data.preferredTimeSlot,
    additionalInstructions: parsed.data.additionalInstructions,
    estimatedFee,
    finalFee: null,
    requestStatus: 'REQUESTED',
    paymentStatus: 'UNPAID',
    statusHistory: [
      {
        status: 'REQUESTED',
        changedAt: new Date(),
        changedBy: user.userId,
        note: 'Collection request submitted by customer.',
      },
    ],
  });

  await notifyAdmins(
    'New Collection Request',
    `${user.name} submitted request ${requestNumber} (${area.name}).`,
    'NEW_REQUEST',
    String(created._id)
  );

  res.status(201).json({ data: created });
});

// List requests scoped to role with search, filter, sort, pagination
requestRouter.get('/', requireAuth, async (req: Request, res: Response) => {
  const user = res.locals.authUser!;
  const { page, limit, skip } = parsePagination(req.query as Record<string, unknown>, 10);
  const search = typeof req.query.search === 'string' ? req.query.search.trim() : '';
  const status = typeof req.query.requestStatus === 'string' ? req.query.requestStatus : '';
  const paymentStatus = typeof req.query.paymentStatus === 'string' ? req.query.paymentStatus : '';
  const sortParam = typeof req.query.sort === 'string' ? req.query.sort : 'newest';
  const areaId = typeof req.query.areaId === 'string' ? req.query.areaId : '';

  const filter: Record<string, unknown> = {};

  if (user.role === 'CUSTOMER') {
    filter.customerId = user.userId;
  } else if (user.role === 'OPERATOR') {
    filter.assignedOperatorId = user.userId;
  }

  if (status && (REQUEST_STATUSES as readonly string[]).includes(status)) {
    filter.requestStatus = status;
  }
  if (paymentStatus && (PAYMENT_STATUSES as readonly string[]).includes(paymentStatus)) {
    filter.paymentStatus = paymentStatus;
  }
  if (areaId && Types.ObjectId.isValid(areaId) && user.role === 'ADMIN') {
    filter.areaId = new Types.ObjectId(areaId);
  }
  if (search) {
    const rx = { $regex: escapeRegex(search), $options: 'i' };
    if (user.role === 'CUSTOMER') {
      filter.$or = [{ requestNumber: rx }, { pickupAddress: rx }, { areaName: rx }];
    } else {
      filter.$or = [
        { requestNumber: rx },
        { customerName: rx },
        { customerEmail: rx },
        { pickupAddress: rx },
        { areaName: rx },
      ];
    }
  }

  const sortMap: Record<string, Record<string, 1 | -1>> = {
    newest: { createdAt: -1 },
    oldest: { createdAt: 1 },
    pickup_asc: { preferredPickupDate: 1 },
    pickup_desc: { preferredPickupDate: -1 },
    fee_desc: { estimatedFee: -1 },
    fee_asc: { estimatedFee: 1 },
  };
  const sort = sortMap[sortParam] ?? { createdAt: -1 };

  const [data, total] = await Promise.all([
    CollectionRequest.find(filter).sort(sort).skip(skip).limit(limit).lean(),
    CollectionRequest.countDocuments(filter),
  ]);

  res.json({ data, pagination: buildPaginationMeta(page, limit, total) });
});

// Get single request with strict ownership check
requestRouter.get('/:id', requireAuth, async (req: Request, res: Response) => {
  const id = String(req.params.id);
  if (!Types.ObjectId.isValid(id)) {
    sendError(res, 400, 'INVALID_ID', 'Invalid request ID.');
    return;
  }

  const request = await CollectionRequest.findById(id).lean();
  if (!request) {
    sendError(res, 404, 'NOT_FOUND', 'Collection request not found.');
    return;
  }

  const user = res.locals.authUser!;
  if (user.role === 'CUSTOMER' && request.customerId !== user.userId) {
    sendError(res, 403, 'FORBIDDEN', 'You can only view your own collection requests.');
    return;
  }
  if (user.role === 'OPERATOR' && request.assignedOperatorId !== user.userId) {
    sendError(res, 403, 'FORBIDDEN', 'You can only view requests assigned to you.');
    return;
  }

  const [payments, recyclingRecords] = await Promise.all([
    Payment.find({ requestId: request._id }).sort({ createdAt: -1 }).lean(),
    RecyclingRecord.find({ requestId: request._id }).sort({ createdAt: -1 }).lean(),
  ]);

  res.json({ data: { ...request, payments, recyclingRecords } });
});

// Customer or Admin: cancel before collection starts
requestRouter.patch('/:id/cancel', requireAuth, async (req: Request, res: Response) => {
  const id = String(req.params.id);
  if (!Types.ObjectId.isValid(id)) {
    sendError(res, 400, 'INVALID_ID', 'Invalid request ID.');
    return;
  }

  const request = await CollectionRequest.findById(id);
  if (!request) {
    sendError(res, 404, 'NOT_FOUND', 'Collection request not found.');
    return;
  }

  const user = res.locals.authUser!;
  if (user.role === 'CUSTOMER' && request.customerId !== user.userId) {
    sendError(res, 403, 'FORBIDDEN', 'You can only cancel your own requests.');
    return;
  }
  if (user.role === 'OPERATOR') {
    sendError(res, 403, 'FORBIDDEN', 'Operators cannot cancel collection requests.');
    return;
  }

  if (!CANCELLABLE_BY_CUSTOMER.includes(request.requestStatus)) {
    sendError(
      res,
      409,
      'CANNOT_CANCEL',
      'Requests can only be cancelled while status is REQUESTED, APPROVED, or SCHEDULED.'
    );
    return;
  }

  request.requestStatus = 'CANCELLED';
  request.cancelledAt = new Date();
  request.statusHistory.push({
    status: 'CANCELLED',
    changedAt: new Date(),
    changedBy: user.userId,
    note: `Cancelled by ${user.role.toLowerCase()}.`,
  });
  await request.save();

  if (request.assignedOperatorId) {
    await createNotification({
      userId: request.assignedOperatorId,
      title: 'Request Cancelled',
      message: `Request ${request.requestNumber} was cancelled.`,
      type: 'CANCELLED',
      relatedRequestId: String(request._id),
    });
  }
  if (user.role === 'ADMIN') {
    await createNotification({
      userId: request.customerId,
      title: 'Request Cancelled',
      message: `Your request ${request.requestNumber} was cancelled by Admin.`,
      type: 'CANCELLED',
      relatedRequestId: String(request._id),
    });
  } else {
    await notifyAdmins(
      'Request Cancelled',
      `Customer cancelled request ${request.requestNumber}.`,
      'CANCELLED',
      String(request._id)
    );
  }

  res.json({ data: request });
});

// Admin: approve and assign operator
requestRouter.patch('/:id/approve', requireRole('ADMIN'), async (req: Request, res: Response) => {
  const id = String(req.params.id);
  if (!Types.ObjectId.isValid(id)) {
    sendError(res, 400, 'INVALID_ID', 'Invalid request ID.');
    return;
  }

  const parsed = approveSchema.safeParse(req.body);
  if (!parsed.success) {
    sendError(res, 400, 'VALIDATION_ERROR', 'Please select an operator.', parsed.error.flatten());
    return;
  }

  const request = await CollectionRequest.findById(id);
  if (!request) {
    sendError(res, 404, 'NOT_FOUND', 'Collection request not found.');
    return;
  }

  if (request.requestStatus !== 'REQUESTED') {
    sendError(res, 409, 'INVALID_STATE', 'Only REQUESTED collection requests can be approved.');
    return;
  }

  const operator = await findActiveOperator(parsed.data.operatorId);
  if (!operator) {
    sendError(res, 400, 'INVALID_OPERATOR', 'Selected operator is not active or does not exist.');
    return;
  }

  const admin = res.locals.authUser!;
  request.assignedOperatorId = operator.id;
  request.assignedOperatorName = operator.name;
  request.assignedOperatorEmail = operator.email;
  request.requestStatus = 'APPROVED';
  request.statusHistory.push({
    status: 'APPROVED',
    changedAt: new Date(),
    changedBy: admin.userId,
    note: `Approved and assigned to ${operator.name}.`,
  });
  await request.save();

  await Promise.all([
    createNotification({
      userId: request.customerId,
      title: 'Request Approved',
      message: `Your request ${request.requestNumber} was approved and assigned to ${operator.name}.`,
      type: 'APPROVED',
      relatedRequestId: String(request._id),
    }),
    createNotification({
      userId: operator.id,
      title: 'New Assigned Request',
      message: `You have been assigned collection request ${request.requestNumber} (${request.areaName}).`,
      type: 'ASSIGNED',
      relatedRequestId: String(request._id),
    }),
  ]);

  res.json({ data: request });
});

// Admin: reassign operator before collection starts
requestRouter.patch('/:id/reassign', requireRole('ADMIN'), async (req: Request, res: Response) => {
  const id = String(req.params.id);
  if (!Types.ObjectId.isValid(id)) {
    sendError(res, 400, 'INVALID_ID', 'Invalid request ID.');
    return;
  }

  const parsed = approveSchema.safeParse(req.body);
  if (!parsed.success) {
    sendError(res, 400, 'VALIDATION_ERROR', 'Please select an operator.', parsed.error.flatten());
    return;
  }

  const request = await CollectionRequest.findById(id);
  if (!request) {
    sendError(res, 404, 'NOT_FOUND', 'Collection request not found.');
    return;
  }

  if (!REASSIGNABLE_STATUSES.includes(request.requestStatus)) {
    sendError(
      res,
      409,
      'INVALID_STATE',
      'Operator can only be reassigned before waste collection starts.'
    );
    return;
  }

  const operator = await findActiveOperator(parsed.data.operatorId);
  if (!operator) {
    sendError(res, 400, 'INVALID_OPERATOR', 'Selected operator is not active or does not exist.');
    return;
  }

  const admin = res.locals.authUser!;
  const prevOperatorId = request.assignedOperatorId;
  request.assignedOperatorId = operator.id;
  request.assignedOperatorName = operator.name;
  request.assignedOperatorEmail = operator.email;
  request.statusHistory.push({
    status: request.requestStatus,
    changedAt: new Date(),
    changedBy: admin.userId,
    note: `Reassigned operator to ${operator.name}.`,
  });
  await request.save();

  await Promise.all([
    createNotification({
      userId: operator.id,
      title: 'Request Assigned',
      message: `Collection request ${request.requestNumber} has been assigned to you.`,
      type: 'ASSIGNED',
      relatedRequestId: String(request._id),
    }),
    prevOperatorId && prevOperatorId !== operator.id
      ? createNotification({
          userId: prevOperatorId,
          title: 'Request Reassigned',
          message: `Request ${request.requestNumber} has been reassigned to another operator.`,
          type: 'REASSIGNED',
          relatedRequestId: String(request._id),
        })
      : Promise.resolve(null),
  ]);

  res.json({ data: request });
});

// Admin: reject request before collection starts
requestRouter.patch('/:id/reject', requireRole('ADMIN'), async (req: Request, res: Response) => {
  const id = String(req.params.id);
  if (!Types.ObjectId.isValid(id)) {
    sendError(res, 400, 'INVALID_ID', 'Invalid request ID.');
    return;
  }

  const parsed = rejectSchema.safeParse(req.body);
  if (!parsed.success) {
    sendError(res, 400, 'VALIDATION_ERROR', 'Rejection reason is required.', parsed.error.flatten());
    return;
  }

  const request = await CollectionRequest.findById(id);
  if (!request) {
    sendError(res, 404, 'NOT_FOUND', 'Collection request not found.');
    return;
  }

  if (!REJECTABLE_STATUSES.includes(request.requestStatus)) {
    sendError(res, 409, 'INVALID_STATE', 'Cannot reject a request after collection has started.');
    return;
  }

  const admin = res.locals.authUser!;
  request.requestStatus = 'REJECTED';
  request.rejectionReason = parsed.data.reason;
  request.statusHistory.push({
    status: 'REJECTED',
    changedAt: new Date(),
    changedBy: admin.userId,
    note: parsed.data.reason,
  });
  await request.save();

  await createNotification({
    userId: request.customerId,
    title: 'Request Rejected',
    message: `Your request ${request.requestNumber} was rejected: ${parsed.data.reason}`,
    type: 'REJECTED',
    relatedRequestId: String(request._id),
  });

  res.json({ data: request });
});

// Operator: confirm pickup schedule (APPROVED -> SCHEDULED)
requestRouter.patch(
  '/:id/schedule',
  requireRole('OPERATOR'),
  async (req: Request, res: Response) => {
    const id = String(req.params.id);
    if (!Types.ObjectId.isValid(id)) {
      sendError(res, 400, 'INVALID_ID', 'Invalid request ID.');
      return;
    }

    const parsed = scheduleSchema.safeParse(req.body);
    if (!parsed.success) {
      sendError(res, 400, 'VALIDATION_ERROR', 'Invalid pickup schedule.', parsed.error.flatten());
      return;
    }

    const request = await CollectionRequest.findById(id);
    if (!request) {
      sendError(res, 404, 'NOT_FOUND', 'Collection request not found.');
      return;
    }

    const operator = res.locals.authUser!;
    if (request.assignedOperatorId !== operator.userId) {
      sendError(res, 403, 'FORBIDDEN', 'You can only schedule requests assigned to you.');
      return;
    }

    if (request.requestStatus !== 'APPROVED' && request.requestStatus !== 'SCHEDULED') {
      sendError(res, 409, 'INVALID_STATE', 'Only APPROVED requests can be scheduled.');
      return;
    }

    const confirmedDate = new Date(parsed.data.confirmedPickupDate);
    if (Number.isNaN(confirmedDate.getTime())) {
      sendError(res, 400, 'INVALID_DATE', 'Invalid confirmed pickup date.');
      return;
    }
    if (isBeforeToday(confirmedDate)) {
      sendError(res, 400, 'DATE_IN_PAST', 'Confirmed pickup date cannot be in the past.');
      return;
    }

    request.confirmedPickupDate = confirmedDate;
    request.confirmedTimeSlot = parsed.data.confirmedTimeSlot;
    request.requestStatus = 'SCHEDULED';
    request.statusHistory.push({
      status: 'SCHEDULED',
      changedAt: new Date(),
      changedBy: operator.userId,
      note: `Pickup scheduled for ${confirmedDate.toISOString().slice(0, 10)} (${parsed.data.confirmedTimeSlot}).`,
    });
    await request.save();

    await createNotification({
      userId: request.customerId,
      title: 'Pickup Scheduled',
      message: `Pickup for ${request.requestNumber} is scheduled on ${confirmedDate.toISOString().slice(0, 10)} (${parsed.data.confirmedTimeSlot}).`,
      type: 'SCHEDULED',
      relatedRequestId: String(request._id),
    });

    res.json({ data: request });
  }
);

// Operator: record actual collected waste weights + backend final fee calculation
requestRouter.patch(
  '/:id/collect',
  requireRole('OPERATOR'),
  async (req: Request, res: Response) => {
    const id = String(req.params.id);
    if (!Types.ObjectId.isValid(id)) {
      sendError(res, 400, 'INVALID_ID', 'Invalid request ID.');
      return;
    }

    const parsed = recordCollectionSchema.safeParse(req.body);
    if (!parsed.success) {
      sendError(res, 400, 'VALIDATION_ERROR', 'Invalid collection quantities.', parsed.error.flatten());
      return;
    }

    const request = await CollectionRequest.findById(id);
    if (!request) {
      sendError(res, 404, 'NOT_FOUND', 'Collection request not found.');
      return;
    }

    const operator = res.locals.authUser!;
    if (request.assignedOperatorId !== operator.userId) {
      sendError(res, 403, 'FORBIDDEN', 'You can only record collection for your assigned requests.');
      return;
    }

    if (request.requestStatus !== 'SCHEDULED' && request.requestStatus !== 'COLLECTED') {
      sendError(
        res,
        409,
        'INVALID_STATE',
        'Waste collection can only be recorded after the pickup is SCHEDULED.'
      );
      return;
    }

    const submittedMap = new Map(
      parsed.data.items.map((entry) => [entry.categoryId, entry.actualWeightKg])
    );

    if (submittedMap.size !== request.items.length) {
      sendError(
        res,
        400,
        'INCOMPLETE_WEIGHTS',
        'Actual collected weight must be provided for every waste category in the request.'
      );
      return;
    }

    for (const item of request.items) {
      const weight = submittedMap.get(String(item.categoryId));
      if (weight === undefined || !Number.isFinite(weight) || weight <= 0) {
        sendError(
          res,
          400,
          'INVALID_WEIGHT',
          `Provide a valid positive actual weight for ${item.categoryName}.`
        );
        return;
      }
      item.actualWeightKg = Math.round(weight * 100) / 100;
    }

    // Sanity check: a collected weight far above the estimate must be explained in the notes.
    const largeDeviation = request.items.filter(
      (item) => (item.actualWeightKg ?? 0) > item.estimatedWeightKg * 2 + 1
    );
    if (largeDeviation.length > 0 && !(parsed.data.collectionNotes ?? '').trim()) {
      sendError(
        res,
        400,
        'NOTES_REQUIRED',
        `Actual weight is much higher than estimated for ${largeDeviation
          .map((item) => item.categoryName)
          .join(', ')}. Add a collection note explaining the difference.`
      );
      return;
    }

    // Backend-only Final Fee Calculation using saved unit prices
    const finalFee = roundMoney(
      request.items.reduce(
        (sum, item) => sum + (item.actualWeightKg ?? 0) * item.unitPricePerKg,
        0
      )
    );

    request.finalFee = finalFee;
    request.collectedAt = new Date();
    if (parsed.data.collectionProofUrl !== undefined) {
      request.collectionProofUrl = parsed.data.collectionProofUrl || null;
    }
    request.collectionNotes = parsed.data.collectionNotes || '';
    request.requestStatus = 'COLLECTED';
    request.statusHistory.push({
      status: 'COLLECTED',
      changedAt: new Date(),
      changedBy: operator.userId,
      note: 'Actual waste weights recorded.',
    });

    if (parsed.data.confirmFinalFee) {
      request.requestStatus = 'AWAITING_PAYMENT';
      request.statusHistory.push({
        status: 'AWAITING_PAYMENT',
        changedAt: new Date(),
        changedBy: operator.userId,
        note: `Final fee calculated: BDT ${finalFee.toFixed(2)}.`,
      });
    }

    await request.save();

    await createNotification({
      userId: request.customerId,
      title: parsed.data.confirmFinalFee ? 'Waste Collected — Payment Ready' : 'Waste Collected',
      message: parsed.data.confirmFinalFee
        ? `Your waste for ${request.requestNumber} was collected. Final fee is BDT ${finalFee.toFixed(2)}.`
        : `Your waste for ${request.requestNumber} has been collected.`,
      type: 'COLLECTED',
      relatedRequestId: String(request._id),
    });

    res.json({ data: request });
  }
);

// Operator: confirm final fee (COLLECTED -> AWAITING_PAYMENT) if saved in two steps
requestRouter.patch(
  '/:id/confirm-fee',
  requireRole('OPERATOR'),
  async (req: Request, res: Response) => {
    const id = String(req.params.id);
    if (!Types.ObjectId.isValid(id)) {
      sendError(res, 400, 'INVALID_ID', 'Invalid request ID.');
      return;
    }

    const request = await CollectionRequest.findById(id);
    if (!request) {
      sendError(res, 404, 'NOT_FOUND', 'Collection request not found.');
      return;
    }

    const operator = res.locals.authUser!;
    if (request.assignedOperatorId !== operator.userId) {
      sendError(res, 403, 'FORBIDDEN', 'You can only manage requests assigned to you.');
      return;
    }
    if (request.requestStatus !== 'COLLECTED') {
      sendError(res, 409, 'INVALID_STATE', 'Request must be in COLLECTED status.');
      return;
    }

    const finalFee = roundMoney(
      request.items.reduce(
        (sum, item) => sum + (item.actualWeightKg ?? 0) * item.unitPricePerKg,
        0
      )
    );
    request.finalFee = finalFee;
    request.requestStatus = 'AWAITING_PAYMENT';
    request.statusHistory.push({
      status: 'AWAITING_PAYMENT',
      changedAt: new Date(),
      changedBy: operator.userId,
      note: `Final fee confirmed: BDT ${finalFee.toFixed(2)}.`,
    });
    await request.save();

    await createNotification({
      userId: request.customerId,
      title: 'Final Fee Ready',
      message: `Please complete payment of BDT ${finalFee.toFixed(2)} for ${request.requestNumber}.`,
      type: 'AWAITING_PAYMENT',
      relatedRequestId: String(request._id),
    });

    res.json({ data: request });
  }
);

// Admin: delete guard (cannot delete requests containing collection or payment records)
requestRouter.delete('/:id', requireRole('ADMIN'), async (req: Request, res: Response) => {
  const id = String(req.params.id);
  if (!Types.ObjectId.isValid(id)) {
    sendError(res, 400, 'INVALID_ID', 'Invalid request ID.');
    return;
  }

  const request = await CollectionRequest.findById(id);
  if (!request) {
    sendError(res, 404, 'NOT_FOUND', 'Collection request not found.');
    return;
  }

  const [paymentCount, recyclingCount] = await Promise.all([
    Payment.countDocuments({ requestId: request._id }),
    RecyclingRecord.countDocuments({ requestId: request._id }),
  ]);

  if (
    paymentCount > 0 ||
    recyclingCount > 0 ||
    ['COLLECTED', 'AWAITING_PAYMENT', 'PAID', 'COMPLETED'].includes(request.requestStatus)
  ) {
    sendError(
      res,
      409,
      'DELETE_FORBIDDEN',
      'Cannot delete a request that contains collection, payment, or recycling records.'
    );
    return;
  }

  await CollectionRequest.deleteOne({ _id: id });
  res.json({ message: 'Collection request deleted.' });
});
