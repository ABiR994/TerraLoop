import type { Request, Response } from 'express';
import { Router } from 'express';
import { Types } from 'mongoose';
import { sendError } from '../../lib/http-error.ts';
import { buildPaginationMeta, parsePagination } from '../../lib/pagination.ts';
import { requireAuth } from '../../middleware/auth.ts';
import { Notification } from './notification.model.ts';

export const notificationRouter = Router();

notificationRouter.use(requireAuth);

notificationRouter.get('/', async (req: Request, res: Response) => {
  const userId = res.locals.authUser!.userId;
  const { page, limit, skip } = parsePagination(req.query as Record<string, unknown>, 20);
  const filter = { userId };

  const [items, total, unreadCount] = await Promise.all([
    Notification.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
    Notification.countDocuments(filter),
    Notification.countDocuments({ userId, isRead: false }),
  ]);

  res.json({
    data: items,
    unreadCount,
    pagination: buildPaginationMeta(page, limit, total),
  });
});

notificationRouter.patch('/read-all', async (_req: Request, res: Response) => {
  const userId = res.locals.authUser!.userId;
  await Notification.updateMany({ userId, isRead: false }, { $set: { isRead: true } });
  res.json({ success: true });
});

notificationRouter.patch('/:id/read', async (req: Request, res: Response) => {
  const userId = res.locals.authUser!.userId;
  const id = String(req.params.id);
  if (!Types.ObjectId.isValid(id)) {
    sendError(res, 400, 'INVALID_ID', 'Invalid notification ID.');
    return;
  }

  const updated = await Notification.findOneAndUpdate(
    { _id: id, userId },
    { $set: { isRead: true } },
    { new: true }
  );

  if (!updated) {
    sendError(res, 404, 'NOT_FOUND', 'Notification not found.');
    return;
  }

  res.json({ data: updated });
});
