import { randomBytes } from 'node:crypto';
import { Router, type Request, type Response } from 'express';
import { Types } from 'mongoose';
import Stripe from 'stripe';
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

let stripeClient: Stripe | null = null;
function getStripe(): Stripe | null {
  if (!env.stripeSecretKey) return null;
  if (!stripeClient) stripeClient = new Stripe(env.stripeSecretKey);
  return stripeClient;
}

// Converts the BDT fee (saved in the database) into the Stripe charge amount in minor units.
function toStripeMinorUnits(feeBdt: number): number {
  const major = env.stripeCurrency === 'bdt' ? feeBdt : feeBdt / env.stripeBdtPerUsd;
  return Math.round(major * 100);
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

// Customer: create a Stripe Checkout Session (amount strictly from backend finalFee!)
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

  const stripe = getStripe();
  if (!stripe) {
    sendError(
      res,
      503,
      'PAYMENT_UNAVAILABLE',
      'Stripe is not configured yet. Set STRIPE_SECRET_KEY in the API environment variables.'
    );
    return;
  }

  const unitAmount = toStripeMinorUnits(amount);
  if (env.stripeCurrency === 'usd' && unitAmount < 50) {
    sendError(
      res,
      400,
      'AMOUNT_TOO_SMALL',
      'The amount is below the minimum Stripe charge (0.50 USD). Collect a larger weight for this test.'
    );
    return;
  }

  // Retry safety: close any earlier unfinished checkout sessions so only ONE session can be paid.
  const staleAttempts = await Payment.find({
    requestId: request._id,
    status: 'PENDING',
    providerSessionId: { $ne: null },
  });
  for (const stale of staleAttempts) {
    try {
      await stripe.checkout.sessions.expire(String(stale.providerSessionId));
    } catch {
      // Already completed/expired on Stripe's side: nothing to close.
    }
    stale.status = 'FAILED';
    stale.rawStatus = 'SUPERSEDED';
    await stale.save();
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
    provider: 'STRIPE',
    status: 'PENDING',
  });

  request.paymentStatus = 'PENDING';
  request.activeTransactionId = tranId;
  await request.save();

  try {
    const session = await stripe.checkout.sessions.create({
      mode: 'payment',
      client_reference_id: tranId,
      customer_email: user.email || undefined,
      line_items: [
        {
          quantity: 1,
          price_data: {
            currency: env.stripeCurrency,
            unit_amount: unitAmount,
            product_data: { name: `Waste Collection ${request.requestNumber}` },
          },
        },
      ],
      metadata: {
        tranId,
        requestId: String(request._id),
        requestNumber: request.requestNumber,
      },
      expires_at: Math.floor(Date.now() / 1000) + 30 * 60,
      success_url: `${env.serverHostUrl}/api/v1/payments/success?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${env.serverHostUrl}/api/v1/payments/cancel?tran_id=${encodeURIComponent(tranId)}`,
    });

    if (!session.url) {
      throw new Error('Stripe did not return a checkout URL.');
    }

    await Payment.updateOne({ transactionId: tranId }, { $set: { providerSessionId: session.id } });
    res.json({ success: true, gatewayUrl: session.url, transactionId: tranId });
  } catch (err) {
    console.error('Stripe init error:', err);
    await Payment.updateOne({ transactionId: tranId }, { $set: { status: 'FAILED', rawStatus: 'INIT_ERROR' } });
    request.paymentStatus = 'FAILED';
    await request.save();
    const reason = err instanceof Error ? err.message : '';
    sendError(res, 502, 'UPSTREAM_ERROR', `Unable to create the Stripe checkout session.${reason ? ` ${reason}` : ''}`);
  }
});

type CompletionOutcome = {
  outcome: 'paid' | 'duplicate' | 'failed' | 'pending';
  requestId?: string;
  tranId?: string;
};

// Server-side verification helper. The session always comes from Stripe's API
// (or a signature-verified webhook) — NEVER from the browser redirect alone.
async function completeFromStripeSession(session: Stripe.Checkout.Session): Promise<CompletionOutcome> {
  const tranId = session.metadata?.tranId || session.client_reference_id || '';
  if (!tranId) {
    return { outcome: 'failed' };
  }

  const payment = await Payment.findOne({ transactionId: tranId });
  if (!payment) {
    return { outcome: 'failed', tranId };
  }
  const requestId = String(payment.requestId);

  if (payment.status === 'PAID') {
    return { outcome: 'duplicate', requestId, tranId };
  }

  if (payment.providerSessionId && payment.providerSessionId !== session.id) {
    return { outcome: 'failed', requestId, tranId };
  }

  if (session.payment_status !== 'paid') {
    // Not paid (yet): never mark as PAID.
    return { outcome: 'pending', requestId, tranId };
  }

  const request = await CollectionRequest.findById(payment.requestId);
  if (!request) {
    return { outcome: 'failed', requestId, tranId };
  }

  if (request.paymentStatus === 'PAID') {
    return { outcome: 'duplicate', requestId, tranId };
  }

  const expectedMinor = toStripeMinorUnits(Number(request.finalFee ?? 0));
  if (
    session.amount_total !== expectedMinor ||
    (session.currency ?? '').toLowerCase() !== env.stripeCurrency
  ) {
    payment.status = 'FAILED';
    payment.rawStatus = 'AMOUNT_MISMATCH';
    await payment.save();
    request.paymentStatus = 'FAILED';
    await request.save();
    return { outcome: 'failed', requestId, tranId };
  }

  const paymentIntentId =
    typeof session.payment_intent === 'string' ? session.payment_intent : session.payment_intent?.id ?? null;

  try {
    payment.status = 'PAID';
    payment.validationId = paymentIntentId;
    payment.providerSessionId = session.id;
    payment.paymentMethod = 'Stripe (card)';
    payment.rawStatus = 'paid';
    payment.paidAt = new Date();
    await payment.save();
  } catch (error) {
    if (isDuplicateKey(error)) {
      return { outcome: 'duplicate', requestId, tranId };
    }
    throw error;
  }

  request.paymentStatus = 'PAID';
  request.requestStatus = 'PAID';
  request.statusHistory.push({
    status: 'PAID',
    changedAt: new Date(),
    changedBy: 'SYSTEM',
    note: `Verified Stripe payment (${tranId}).`,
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

  return { outcome: 'paid', requestId, tranId };
}

function redirectQuery(result: { requestId?: string; tranId?: string }): string {
  const query = new URLSearchParams();
  if (result.requestId) query.set('requestId', result.requestId);
  if (result.tranId) query.set('tranId', result.tranId);
  return query.toString();
}

// Stripe sends the customer's browser here after checkout. We re-fetch the session from Stripe.
paymentRouter.get('/success', async (req: Request, res: Response) => {
  const sessionId = typeof req.query.session_id === 'string' ? req.query.session_id : '';
  const stripe = getStripe();

  let result: CompletionOutcome = { outcome: 'failed' };
  if (stripe && sessionId.startsWith('cs_')) {
    try {
      const session = await stripe.checkout.sessions.retrieve(sessionId);
      result = await completeFromStripeSession(session);
    } catch (err) {
      console.error('Stripe session verification failed:', err);
    }
  }

  const query = redirectQuery(result);
  if (result.outcome === 'paid' || result.outcome === 'duplicate') {
    res.redirect(303, `${env.clientHostUrl}/payment/success?${query}`);
    return;
  }
  res.redirect(303, `${env.clientHostUrl}/payment/failure?${query}`);
});

// Customer pressed "back" / cancel on the Stripe page.
paymentRouter.get('/cancel', async (req: Request, res: Response) => {
  const tranId = typeof req.query.tran_id === 'string' ? req.query.tran_id : '';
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

  res.redirect(303, `${env.clientHostUrl}/payment/cancel?${redirectQuery({ requestId, tranId })}`);
});

// Stripe webhook (backup confirmation). Signature-verified; uses the raw request body.
paymentRouter.post('/webhook', async (req: Request, res: Response) => {
  const stripe = getStripe();
  if (!stripe || !env.stripeWebhookSecret) {
    sendError(res, 503, 'WEBHOOK_UNAVAILABLE', 'Stripe webhook is not configured.');
    return;
  }

  const signature = req.headers['stripe-signature'];
  if (typeof signature !== 'string' || !Buffer.isBuffer(req.body)) {
    sendError(res, 400, 'INVALID_WEBHOOK', 'Missing signature or raw body.');
    return;
  }

  let event: Stripe.Event;
  try {
    event = stripe.webhooks.constructEvent(req.body, signature, env.stripeWebhookSecret);
  } catch (err) {
    console.error('Stripe webhook signature verification failed:', err);
    sendError(res, 400, 'INVALID_SIGNATURE', 'Webhook signature verification failed.');
    return;
  }

  if (
    event.type === 'checkout.session.completed' ||
    event.type === 'checkout.session.async_payment_succeeded'
  ) {
    await completeFromStripeSession(event.data.object as Stripe.Checkout.Session);
  } else if (
    event.type === 'checkout.session.expired' ||
    event.type === 'checkout.session.async_payment_failed'
  ) {
    const session = event.data.object as Stripe.Checkout.Session;
    const tranId = session.metadata?.tranId || session.client_reference_id || '';
    if (tranId) {
      const payment = await Payment.findOne({ transactionId: tranId, status: 'PENDING' });
      if (payment) {
        payment.status = 'FAILED';
        payment.rawStatus = event.type === 'checkout.session.expired' ? 'SESSION_EXPIRED' : 'ASYNC_FAILED';
        await payment.save();
        await CollectionRequest.updateOne(
          { _id: payment.requestId, paymentStatus: { $ne: 'PAID' } },
          { $set: { paymentStatus: 'FAILED' } }
        );
      }
    }
  }

  res.json({ received: true });
});

// NOTE: keep this parameterised route LAST so it never shadows /success, /cancel or /webhook.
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
