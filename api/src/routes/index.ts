import { Router } from 'express';
import { analyticsRouter } from '../modules/analytics/analytics.routes.ts';
import { areaRouter } from '../modules/area/area.routes.ts';
import { categoryRouter } from '../modules/category/category.routes.ts';
import { chatRouter } from '../modules/chat/chat.routes.ts';
import { notificationRouter } from '../modules/notification/notification.routes.ts';
import { paymentRouter } from '../modules/payment/payment.routes.ts';
import { recyclingRouter } from '../modules/recycling/recycling.routes.ts';
import { requestRouter } from '../modules/request/request.routes.ts';
import { uploadRouter } from '../modules/upload/upload.routes.ts';
import { userRouter } from '../modules/user/user.routes.ts';

const router = Router();

router.get('/health', (_req, res) => {
  res.json({ ok: true, service: 'terraloop-api', timestamp: new Date().toISOString() });
});

router.use('/categories', categoryRouter);
router.use('/areas', areaRouter);
router.use('/users', userRouter);
router.use('/requests', requestRouter);
router.use('/payments', paymentRouter);
router.use('/recycling', recyclingRouter);
router.use('/notifications', notificationRouter);
router.use('/analytics', analyticsRouter);
router.use('/chat', chatRouter);
router.use('/uploads', uploadRouter);

export default router;
