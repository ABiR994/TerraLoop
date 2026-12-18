import { Schema, model, Types, type Document } from 'mongoose';
import { PROCESSING_STATUSES, type ProcessingStatus } from '../request/request.model.ts';

export interface IRecyclingRecord extends Document {
  requestId: Types.ObjectId;
  requestNumber: string;
  operatorId: string;
  operatorName: string;
  categoryId: Types.ObjectId;
  categoryName: string;
  actualWeightKg: number;
  recyclableWeightKg: number;
  nonRecyclableWeightKg: number;
  recyclingCenterId?: Types.ObjectId | null;
  recyclingCenterName?: string | null;
  processingNotes: string;
  processingStatus: ProcessingStatus;
  processedAt: Date;
  createdAt: Date;
  updatedAt: Date;
}

const recyclingRecordSchema = new Schema<IRecyclingRecord>(
  {
    requestId: {
      type: Schema.Types.ObjectId,
      ref: 'CollectionRequest',
      required: true,
      index: true,
    },
    requestNumber: { type: String, required: true, index: true },
    operatorId: { type: String, required: true, index: true },
    operatorName: { type: String, required: true },
    categoryId: { type: Schema.Types.ObjectId, ref: 'WasteCategory', required: true },
    categoryName: { type: String, required: true },
    actualWeightKg: { type: Number, required: true, min: 0 },
    recyclableWeightKg: { type: Number, required: true, min: 0 },
    nonRecyclableWeightKg: { type: Number, required: true, min: 0 },
    recyclingCenterId: { type: Schema.Types.ObjectId, ref: 'RecyclingCenter', default: null },
    recyclingCenterName: { type: String, default: null },
    processingNotes: { type: String, default: '' },
    processingStatus: {
      type: String,
      enum: PROCESSING_STATUSES,
      default: 'PROCESSED',
    },
    processedAt: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

recyclingRecordSchema.index({ requestId: 1, categoryId: 1 }, { unique: true });

export const RecyclingRecord = model<IRecyclingRecord>(
  'RecyclingRecord',
  recyclingRecordSchema
);
