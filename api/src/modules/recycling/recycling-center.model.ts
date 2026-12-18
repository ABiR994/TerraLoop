import { Schema, model, type Document } from 'mongoose';

export interface IRecyclingCenter extends Document {
  name: string;
  address: string;
  city: string;
  acceptedCategories: string[];
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const recyclingCenterSchema = new Schema<IRecyclingCenter>(
  {
    name: { type: String, required: true, trim: true, unique: true },
    address: { type: String, required: true, trim: true },
    city: { type: String, required: true, trim: true },
    acceptedCategories: { type: [String], default: [] },
    isActive: { type: Boolean, default: true, index: true },
  },
  { timestamps: true }
);

export const RecyclingCenter = model<IRecyclingCenter>(
  'RecyclingCenter',
  recyclingCenterSchema
);
