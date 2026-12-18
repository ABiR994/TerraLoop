import { Schema, model, type Document } from 'mongoose';

export interface IWasteCategory extends Document {
  name: string;
  slug: string;
  description: string;
  examples: string[];
  imageUrl: string;
  pricePerKg: number;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const wasteCategorySchema = new Schema<IWasteCategory>(
  {
    name: { type: String, required: true, trim: true, unique: true },
    slug: { type: String, required: true, trim: true, unique: true },
    description: { type: String, required: true, trim: true },
    examples: { type: [String], default: [] },
    imageUrl: { type: String, required: true, trim: true },
    pricePerKg: { type: Number, required: true, min: 0 },
    isActive: { type: Boolean, default: true, index: true },
  },
  { timestamps: true }
);

export const WasteCategory = model<IWasteCategory>('WasteCategory', wasteCategorySchema);
