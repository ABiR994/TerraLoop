import { Schema, model, Types, type Document } from 'mongoose';
import { PAYMENT_STATUSES, type PaymentStatus } from '../request/request.model.ts';

export interface IPayment extends Document {
  requestId: Types.ObjectId;
  requestNumber: string;
  customerId: string;
  customerName: string;
  transactionId: string;
  validationId?: string | null;
  providerSessionId?: string | null;
  amount: number;
  currency: string;
  provider: string;
  paymentMethod?: string | null;
  bankTranId?: string | null;
  status: PaymentStatus;
  paidAt?: Date | null;
  rawStatus?: string | null;
  createdAt: Date;
  updatedAt: Date;
}

const paymentSchema = new Schema<IPayment>(
  {
    requestId: {
      type: Schema.Types.ObjectId,
      ref: 'CollectionRequest',
      required: true,
      index: true,
    },
    requestNumber: { type: String, required: true, index: true },
    customerId: { type: String, required: true, index: true },
    customerName: { type: String, default: '' },
    transactionId: { type: String, required: true, unique: true, index: true },
    validationId: { type: String, default: null },
    providerSessionId: { type: String, default: null },
    amount: { type: Number, required: true, min: 0 },
    currency: { type: String, default: 'BDT' },
    provider: { type: String, default: 'STRIPE' },
    paymentMethod: { type: String, default: null },
    bankTranId: { type: String, default: null },
    status: {
      type: String,
      enum: PAYMENT_STATUSES,
      default: 'PENDING',
      index: true,
    },
    paidAt: { type: Date, default: null },
    rawStatus: { type: String, default: null },
  },
  { timestamps: true }
);

// Prevent more than one successful PAID payment record per collection request.
paymentSchema.index(
  { requestId: 1 },
  { unique: true, partialFilterExpression: { status: 'PAID' } }
);

export const Payment = model<IPayment>('Payment', paymentSchema);
