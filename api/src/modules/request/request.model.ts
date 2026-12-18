import { Schema, model, Types, type Document } from 'mongoose';

export const REQUEST_STATUSES = [
  'REQUESTED',
  'APPROVED',
  'REJECTED',
  'SCHEDULED',
  'COLLECTED',
  'AWAITING_PAYMENT',
  'PAID',
  'COMPLETED',
  'CANCELLED',
] as const;

export type RequestStatus = (typeof REQUEST_STATUSES)[number];

export const PAYMENT_STATUSES = ['UNPAID', 'PENDING', 'PAID', 'FAILED'] as const;
export type PaymentStatus = (typeof PAYMENT_STATUSES)[number];

export const PROCESSING_STATUSES = ['PENDING', 'PROCESSED'] as const;
export type ProcessingStatus = (typeof PROCESSING_STATUSES)[number];

export interface IRequestWasteItem {
  categoryId: Types.ObjectId;
  categoryName: string;
  unitPricePerKg: number;
  estimatedWeightKg: number;
  actualWeightKg?: number;
  description?: string;
  imageUrl?: string;
  recyclableWeightKg?: number;
  nonRecyclableWeightKg?: number;
  recyclingCenterId?: Types.ObjectId;
  recyclingCenterName?: string;
  processingNotes?: string;
  processingStatus: ProcessingStatus;
}

export interface ICollectionRequest extends Document {
  requestNumber: string;
  customerId: string;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  assignedOperatorId?: string | null;
  assignedOperatorName?: string | null;
  assignedOperatorEmail?: string | null;
  items: IRequestWasteItem[];
  pickupAddress: string;
  areaId: Types.ObjectId;
  areaName: string;
  city: string;
  preferredPickupDate: Date;
  preferredTimeSlot: string;
  confirmedPickupDate?: Date | null;
  confirmedTimeSlot?: string | null;
  additionalInstructions: string;
  estimatedFee: number;
  finalFee?: number | null;
  requestStatus: RequestStatus;
  paymentStatus: PaymentStatus;
  rejectionReason?: string | null;
  collectionNotes?: string | null;
  collectionProofUrl?: string | null;
  collectedAt?: Date | null;
  completedAt?: Date | null;
  cancelledAt?: Date | null;
  activeTransactionId?: string | null;
  statusHistory: Array<{
    status: RequestStatus;
    changedAt: Date;
    changedBy: string;
    note?: string;
  }>;
  createdAt: Date;
  updatedAt: Date;
}

const requestWasteItemSchema = new Schema<IRequestWasteItem>(
  {
    categoryId: { type: Schema.Types.ObjectId, ref: 'WasteCategory', required: true },
    categoryName: { type: String, required: true },
    unitPricePerKg: { type: Number, required: true, min: 0 },
    estimatedWeightKg: { type: Number, required: true, min: 0.1 },
    actualWeightKg: { type: Number, min: 0 },
    description: { type: String, default: '' },
    imageUrl: { type: String, default: '' },
    recyclableWeightKg: { type: Number, min: 0 },
    nonRecyclableWeightKg: { type: Number, min: 0 },
    recyclingCenterId: { type: Schema.Types.ObjectId, ref: 'RecyclingCenter' },
    recyclingCenterName: { type: String },
    processingNotes: { type: String, default: '' },
    processingStatus: {
      type: String,
      enum: PROCESSING_STATUSES,
      default: 'PENDING',
    },
  },
  { _id: false }
);

const collectionRequestSchema = new Schema<ICollectionRequest>(
  {
    requestNumber: { type: String, required: true, unique: true, index: true },
    customerId: { type: String, required: true, index: true },
    customerName: { type: String, required: true },
    customerEmail: { type: String, required: true },
    customerPhone: { type: String, default: '' },
    assignedOperatorId: { type: String, default: null, index: true },
    assignedOperatorName: { type: String, default: null },
    assignedOperatorEmail: { type: String, default: null },
    items: { type: [requestWasteItemSchema], required: true },
    pickupAddress: { type: String, required: true, trim: true },
    areaId: { type: Schema.Types.ObjectId, ref: 'CollectionArea', required: true, index: true },
    areaName: { type: String, required: true },
    city: { type: String, required: true },
    preferredPickupDate: { type: Date, required: true },
    preferredTimeSlot: { type: String, required: true },
    confirmedPickupDate: { type: Date, default: null },
    confirmedTimeSlot: { type: String, default: null },
    additionalInstructions: { type: String, default: '' },
    estimatedFee: { type: Number, required: true, min: 0 },
    finalFee: { type: Number, default: null, min: 0 },
    requestStatus: {
      type: String,
      enum: REQUEST_STATUSES,
      default: 'REQUESTED',
      index: true,
    },
    paymentStatus: {
      type: String,
      enum: PAYMENT_STATUSES,
      default: 'UNPAID',
      index: true,
    },
    rejectionReason: { type: String, default: null },
    collectionNotes: { type: String, default: null },
    collectionProofUrl: { type: String, default: null },
    collectedAt: { type: Date, default: null },
    completedAt: { type: Date, default: null },
    cancelledAt: { type: Date, default: null },
    activeTransactionId: { type: String, default: null, index: true },
    statusHistory: [
      {
        status: { type: String, enum: REQUEST_STATUSES, required: true },
        changedAt: { type: Date, default: Date.now },
        changedBy: { type: String, required: true },
        note: { type: String },
      },
    ],
  },
  { timestamps: true }
);

collectionRequestSchema.index({ createdAt: -1 });
collectionRequestSchema.index({ requestStatus: 1, paymentStatus: 1 });

export const CollectionRequest = model<ICollectionRequest>(
  'CollectionRequest',
  collectionRequestSchema
);
