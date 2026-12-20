import { randomBytes } from 'node:crypto';
import { Router, type Request, type Response } from 'express';
import { Types } from 'mongoose';
import SSLCommerzPayment from 'sslcommerz-lts';
import { z } from 'zod';
import { env } from '../../config/env.ts';
import { sendError } from '../../lib/http-error.ts';
import { buildPaginationMeta, parsePagination } from '../../lib/pagination.ts';
import { requireAuth, requireRole } from '../../middleware/auth.ts';
import { createNotification, notifyAdmins } from '../notification/notification.service.ts';
import { CollectionRequest } from '../request/request.model.ts';
import { Payment } from './payment.model.ts';

const initSchema = z.object({
  requestId: z.string().min(1),
});

function createSslClient() {
  if (!env.sslcommerzStoreId || !env.sslcommerzStorePass) {
    return null;
  }
  return new SSLCommerzPayment(
    env.sslcommerzStoreId,
    env.sslcommerzStorePass,
    env.sslcommerzIsLive
  );
}

function isDuplicateKey(error: unknown): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    (error as { code?: unknown }).code === 11000
  );
}

export const paymentRouter = Router();

// Customer / Admin: list payment records
paymentRouter.get('/', requireAuth, async (req: Request, res: Response) => {
  const user = res.locals.authUser!;
  if (user.role === 'OPERATOR') {
    sendError(res, 403, 'FORBIDDEN', 'Operators cannot access payment history.');
    return;
  }

  const { page, limit, skip } = parsePagination(req.query as Record<string, unknown>, 12);
  const filter: Record<string, unknown> = {};
  if (user.role === 'CUSTOMER') {
    filter.customerId = user.userId;
  }
  if (typeof req.query.status === 'string' && ['UNPAID', 'PENDING', 'PAID', 'FAILED'].includes(req.query.status)) {
    filter.status = req.query.status;
  }

  const [data, total] = await Promise.all([
    Payment.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
    Payment.countDocuments(filter),
  ]);

  res.json({ data, pagination: buildPaginationMeta(page, limit, total) });
});

paymentRouter.get('/:id', requireAuth, async (req: Request, res: Response) => {
  const id = String(req.params.id);
  if (!Types.ObjectId.isValid(id)) {
    sendError(res, 400, 'INVALID_ID', 'Invalid payment ID.');
    return;
  }

  const payment = await Payment.findById(id).lean();
  if (!payment) {
    sendError(res, 404, 'NOT_FOUND', 'Payment record not found.');
    return;
  }

  const user = res.locals.authUser!;
  if (user.role === 'CUSTOMER' && payment.customerId !== user.userId) {
    sendError(res, 403, 'FORBIDDEN', 'You can only view your own payment records.');
    return;
  }
  if (user.role === 'OPERATOR') {
    sendError(res, 403, 'FORBIDDEN', 'Access denied.');
    return;
  }

  res.json({ data: payment });
});

// Customer: initialize SSLCommerz payment session (amount strictly from backend finalFee!)
paymentRouter.post('/init', requireRole('CUSTOMER'), async (req: Request, res: Response) => {
  const parsed = initSchema.safeParse(req.body);
  if (!parsed.success || !Types.ObjectId.isValid(parsed.data.requestId)) {
    sendError(res, 400, 'VALIDATION_ERROR', 'A valid requestId is required.');
    return;
  }

  const user = res.locals.authUser!;
  const request = await CollectionRequest.findById(parsed.data.requestId);
  if (!request) {
    sendError(res, 404, 'NOT_FOUND', 'Collection request not found.');
    return;
  }

  if (request.customerId !== user.userId) {
    sendError(res, 403, 'FORBIDDEN', 'You can only pay for your own collection requests.');
    return;
  }

  if (request.paymentStatus === 'PAID' || request.requestStatus === 'PAID' || request.requestStatus === 'COMPLETED') {
    sendError(res, 409, 'ALREADY_PAID', 'This collection request has already been paid.');
    return;
  }

  const alreadyPaid = await Payment.exists({ requestId: request._id, status: 'PAID' });
  if (alreadyPaid) {
    sendError(res, 409, 'ALREADY_PAID', 'A verified successful payment already exists for this request.');
    return;
  }

  if (request.requestStatus !== 'AWAITING_PAYMENT') {
    sendError(
      res,
      409,
      'NOT_PAYABLE',
      'Payment is only available once the operator records actual weight and final fee is confirmed.'
    );
    return;
  }

  const amount = Number(request.finalFee ?? 0);
  if (!Number.isFinite(amount) || amount <= 0) {
    sendError(res, 400, 'INVALID_AMOUNT', 'Final fee is not ready for payment.');
    return;
  }

  const sslcz = createSslClient();
  if (!sslcz) {
    sendError(
      res,
      503,
      'PAYMENT_UNAVAILABLE',
      'SSLCommerz credentials are not configured yet. Set SSLCOMMERZ_STORE_ID and SSLCOMMERZ_STORE_PASS in api/.env.'
    );
    return;
  }

  // Unique transaction ID per attempt allows safe retries after FAILED/CANCELLED
  const tranId = `TL-${request.requestNumber}-${randomBytes(3).toString('hex').toUpperCase()}`;

  await Payment.create({
    requestId: request._id,
    requestNumber: request.requestNumber,
    customerId: user.userId,
    customerName: user.name,
    transactionId: tranId,
    amount,
    currency: 'BDT',
    provider: 'SSLCOMMERZ',
    status: 'PENDING',
  });

  request.paymentStatus = 'PENDING';
  request.activeTransactionId = tranId;
  await request.save();

  try {
    const response = await sslcz.init({
      total_amount: Number(amount.toFixed(2)),
      currency: 'BDT',
      tran_id: tranId,
      success_url: `${env.serverHostUrl}/api/v1/payments/success`,
      fail_url: `${env.serverHostUrl}/api/v1/payments/fail`,
      cancel_url: `${env.serverHostUrl}/api/v1/payments/cancel`,
      ipn_url: `${env.serverHostUrl}/api/v1/payments/ipn`,
      shipping_method: 'NO',
      product_name: `Waste Collection ${request.requestNumber}`,
      product_category: 'Waste Management',
      product_profile: 'general',
      cus_name: user.name || 'Customer',
      cus_email: user.email || 'customer@terraloop.local',
      cus_add1: request.pickupAddress,
      cus_city: request.city,
      cus_state: request.city,
      cus_postcode: '1000',
      cus_country: 'Bangladesh',
      cus_phone: user.phone || '01700000000',
    });

    if (!response?.GatewayPageURL) {
      console.error('SSLCommerz init response:', JSON.stringify(response));
      await Payment.updateOne({ transactionId: tranId }, { $set: { status: 'FAILED', rawStatus: 'NO_GATEWAY_URL' } });
      request.paymentStatus = 'FAILED';
      await request.save();
      const reason = (response as { failedreason?: string } | undefined)?.failedreason;
      sendError(
        res,
        502,
        'UPSTREAM_ERROR',
        `Payment gateway did not return a checkout URL.${reason ? ` Reason: ${reason}` : ''}`
      );
      return;
    }

    res.json({ success: true, gatewayUrl: response.GatewayPageURL, transactionId: tranId });
  } catch (err) {
    console.error('SSLCommerz init error:', err);
    await Payment.updateOne({ transactionId: tranId }, { $set: { status: 'FAILED', rawStatus: 'INIT_ERROR' } });
    request.paymentStatus = 'FAILED';
    await request.save();
    sendError(res, 502, 'UPSTREAM_ERROR', 'Unable to connect to SSLCommerz.');
  }
});

// Server-side verification helper — NEVER trusts frontend redirect alone!
async function verifyAndCompleteTransaction(body: Record<string, unknown>): Promise<{
  outcome: 'paid' | 'duplicate' | 'failed';
  requestId?: string;
  tranId?: string;
}> {
  const valId = typeof body.val_id === 'string' ? body.val_id : '';
  const fallbackTranId = typeof body.tran_id === 'string' ? body.tran_id : '';

  const sslcz = createSslClient();
  if (!valId || !sslcz) {
    if (fallbackTranId) {
      await Payment.updateOne(
        { transactionId: fallbackTranId, status: 'PENDING' },
        { $set: { status: 'FAILED', rawStatus: 'MISSING_VALIDATION' } }
      );
    }
    return { outcome: 'failed', tranId: fallbackTranId };
  }

  let validation;
  try {
    validation = await sslcz.validate({ val_id: valId });
  } catch (err) {
    console.error('SSLCommerz validation failed:', err);
    return { outcome: 'failed', tranId: fallbackTranId };
  }

  if (validation?.status !== 'VALID' && validation?.status !== 'VALIDATED') {
    return { outcome: 'failed', tranId: fallbackTranId };
  }

  const tranId = validation.tran_id || fallbackTranId;
  if (!tranId) {
    return { outcome: 'failed' };
  }

  const payment = await Payment.findOne({ transactionId: tranId });
  if (!payment) {
    return { outcome: 'failed', tranId };
  }

  if (payment.status === 'PAID') {
    return { outcome: 'duplicate', requestId: String(payment.requestId), tranId };
  }

  const request = await CollectionRequest.findById(payment.requestId);
  if (!request) {
    return { outcome: 'failed', tranId };
  }

  if (request.paymentStatus === 'PAID') {
    return { outcome: 'duplicate', requestId: String(request._id), tranId };
  }

  const reportedAmount = Number(validation.amount);
  const reportedCurrency = validation.currency ?? validation.currency_type ?? 'BDT';
  if (
    !Number.isFinite(reportedAmount) ||
    Math.abs(reportedAmount - Number(request.finalFee ?? 0)) > 0.01 ||
    reportedCurrency !== 'BDT'
  ) {
    payment.status = 'FAILED';
    payment.rawStatus = 'AMOUNT_MISMATCH';
    await payment.save();
    request.paymentStatus = 'FAILED';
    await request.save();
    return { outcome: 'failed', requestId: String(request._id), tranId };
  }

  try {
    payment.status = 'PAID';
    payment.validationId = valId;
    payment.paymentMethod = validation.card_type ?? 'SSLCommerz';
    payment.bankTranId = validation.bank_tran_id ?? null;
    payment.rawStatus = validation.status;
    payment.paidAt = new Date();
    await payment.save();
  } catch (error) {
    if (isDuplicateKey(error)) {
      return { outcome: 'duplicate', requestId: String(request._id), tranId };
    }
    throw error;
  }

  request.paymentStatus = 'PAID';
  request.requestStatus = 'PAID';
  request.statusHistory.push({
    status: 'PAID',
    changedAt: new Date(),
    changedBy: 'SYSTEM',
    note: `Verified SSLCommerz payment (${tranId}).`,
  });
  await request.save();

  await Promise.all([
    createNotification({
      userId: request.customerId,
      title: 'Payment Completed',
      message: `Your payment of BDT ${payment.amount.toFixed(2)} for ${request.requestNumber} is verified.`,
      type: 'PAYMENT_PAID',
      relatedRequestId: String(request._id),
    }),
    request.assignedOperatorId
      ? createNotification({
          userId: request.assignedOperatorId,
          title: 'Payment Received — Ready for Sorting',
          message: `Request ${request.requestNumber} is PAID. You can now record waste sorting and recycling.`,
          type: 'PAYMENT_PAID',
          relatedRequestId: String(request._id),
        })
      : Promise.resolve(null),
    notifyAdmins(
      'Payment Verified',
      `Payment of BDT ${payment.amount.toFixed(2)} received for ${request.requestNumber}.`,
      'PAYMENT_PAID',
      String(request._id)
    ),
  ]);

  return { outcome: 'paid', requestId: String(request._id), tranId };
}

paymentRouter.post('/success', async (req: Request, res: Response) => {
  const body =
    typeof req.body === 'object' && req.body !== null ? (req.body as Record<string, unknown>) : {};
  const result = await verifyAndCompleteTransaction(body);
  const query = new URLSearchParams();
  if (result.requestId) query.set('requestId', result.requestId);
  if (result.tranId) query.set('tranId', result.tranId);

  if (result.outcome === 'paid' || result.outcome === 'duplicate') {
    res.redirect(303, `${env.clientHostUrl}/payment/success?${query.toString()}`);
    return;
  }
  res.redirect(303, `${env.clientHostUrl}/payment/failure?${query.toString()}`);
});

paymentRouter.post('/fail', async (req: Request, res: Response) => {
  const body =
    typeof req.body === 'object' && req.body !== null ? (req.body as Record<string, unknown>) : {};
  const tranId = typeof body.tran_id === 'string' ? body.tran_id : '';
  let requestId = '';

  if (tranId) {
    const payment = await Payment.findOne({ transactionId: tranId });
    if (payment && payment.status !== 'PAID') {
      payment.status = 'FAILED';
      payment.rawStatus = 'GATEWAY_FAILED';
      await payment.save();
      requestId = String(payment.requestId);
      await CollectionRequest.updateOne(
        { _id: payment.requestId, paymentStatus: { $ne: 'PAID' } },
        { $set: { paymentStatus: 'FAILED' } }
      );
    }
  }

  const query = new URLSearchParams();
  if (requestId) query.set('requestId', requestId);
  if (tranId) query.set('tranId', tranId);
  res.redirect(303, `${env.clientHostUrl}/payment/failure?${query.toString()}`);
});

paymentRouter.post('/cancel', async (req: Request, res: Response) => {
  const body =
    typeof req.body === 'object' && req.body !== null ? (req.body as Record<string, unknown>) : {};
  const tranId = typeof body.tran_id === 'string' ? body.tran_id : '';
  let requestId = '';

  if (tranId) {
    const payment = await Payment.findOne({ transactionId: tranId });
    if (payment && payment.status !== 'PAID') {
      payment.status = 'FAILED';
      payment.rawStatus = 'USER_CANCELLED';
      await payment.save();
      requestId = String(payment.requestId);
      await CollectionRequest.updateOne(
        { _id: payment.requestId, paymentStatus: { $ne: 'PAID' } },
        { $set: { paymentStatus: 'UNPAID' } }
      );
    }
  }

  const query = new URLSearchParams();
  if (requestId) query.set('requestId', requestId);
  if (tranId) query.set('tranId', tranId);
  res.redirect(303, `${env.clientHostUrl}/payment/cancel?${query.toString()}`);
});

paymentRouter.post('/ipn', async (req: Request, res: Response) => {
  const body =
    typeof req.body === 'object' && req.body !== null ? (req.body as Record<string, unknown>) : {};
  const result = await verifyAndCompleteTransaction(body);
  res.json({ received: true, outcome: result.outcome });
});