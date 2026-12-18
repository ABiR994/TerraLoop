import { db } from '../../config/db.ts';
import { Notification } from './notification.model.ts';

interface CreateNotificationInput {
  userId: string;
  title: string;
  message: string;
  type: string;
  relatedRequestId?: string | null;
}

export async function createNotification(input: CreateNotificationInput) {
  try {
    return await Notification.create({
      userId: input.userId,
      title: input.title,
      message: input.message,
      type: input.type,
      relatedRequestId: input.relatedRequestId ?? null,
    });
  } catch (err) {
    console.error('Failed to create notification:', err);
    return null;
  }
}

export async function notifyAdmins(
  title: string,
  message: string,
  type: string,
  relatedRequestId?: string | null
) {
  try {
    const admins = await db
      .collection('user')
      .find({ role: 'ADMIN', isActive: { $ne: false } })
      .project({ id: 1, _id: 1 })
      .toArray();

    if (admins.length === 0) return;

    await Notification.insertMany(
      admins.map((admin) => ({
        userId: String(admin.id ?? admin._id),
        title,
        message,
        type,
        relatedRequestId: relatedRequestId ?? null,
        isRead: false,
      }))
    );
  } catch (err) {
    console.error('Failed to notify admins:', err);
  }
}
