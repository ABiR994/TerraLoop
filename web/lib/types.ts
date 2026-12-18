export type UserRole = 'ADMIN' | 'OPERATOR' | 'CUSTOMER';

export type RequestStatus =
  | 'REQUESTED'
  | 'APPROVED'
  | 'REJECTED'
  | 'SCHEDULED'
  | 'COLLECTED'
  | 'AWAITING_PAYMENT'
  | 'PAID'
  | 'COMPLETED'
  | 'CANCELLED';

export type PaymentStatus = 'UNPAID' | 'PENDING' | 'PAID' | 'FAILED';

export type ProcessingStatus = 'PENDING' | 'PROCESSED';

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  phone?: string;
  address?: string;
  image?: string | null;
  isActive?: boolean;
  createdAt?: string;
}

export interface WasteCategory {
  _id: string;
  name: string;
  slug: string;
  description: string;
  examples: string[];
  imageUrl: string;
  pricePerKg: number;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface CollectionArea {
  _id: string;
  name: string;
  city: string;
  description: string;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface RecyclingCenter {
  _id: string;
  name: string;
  address: string;
  city: string;
  acceptedCategories: string[];
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface RequestWasteItem {
  categoryId: string;
  categoryName: string;
  unitPricePerKg: number;
  estimatedWeightKg: number;
  actualWeightKg?: number;
  description?: string;
  imageUrl?: string;
  recyclableWeightKg?: number;
  nonRecyclableWeightKg?: number;
  recyclingCenterId?: string;
  recyclingCenterName?: string;
  processingNotes?: string;
  processingStatus?: ProcessingStatus;
}

export interface CollectionRequest {
  _id: string;
  requestNumber: string;
  customerId: string;
  customerName: string;
  customerEmail: string;
  customerPhone?: string;
  assignedOperatorId?: string | null;
  assignedOperatorName?: string | null;
  assignedOperatorEmail?: string | null;
  items: RequestWasteItem[];
  pickupAddress: string;
  areaId: string;
  areaName: string;
  city: string;
  preferredPickupDate: string;
  preferredTimeSlot: string;
  confirmedPickupDate?: string | null;
  confirmedTimeSlot?: string | null;
  additionalInstructions?: string;
  estimatedFee: number;
  finalFee?: number | null;
  requestStatus: RequestStatus;
  paymentStatus: PaymentStatus;
  rejectionReason?: string | null;
  collectionNotes?: string | null;
  collectionProofUrl?: string | null;
  collectedAt?: string | null;
  completedAt?: string | null;
  cancelledAt?: string | null;
  statusHistory: Array<{
    status: RequestStatus;
    changedAt: string;
    note?: string;
  }>;
  createdAt: string;
  updatedAt: string;
}

export interface PaymentRecord {
  _id: string;
  requestId: string;
  requestNumber: string;
  customerId: string;
  customerName?: string;
  transactionId: string;
  validationId?: string | null;
  amount: number;
  currency: string;
  provider: string;
  paymentMethod?: string | null;
  status: PaymentStatus;
  paidAt?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface RecyclingRecord {
  _id: string;
  requestId: string;
  requestNumber: string;
  operatorId: string;
  operatorName: string;
  categoryId: string;
  categoryName: string;
  actualWeightKg: number;
  recyclableWeightKg: number;
  nonRecyclableWeightKg: number;
  recyclingCenterId?: string | null;
  recyclingCenterName?: string | null;
  processingNotes?: string;
  processingStatus: ProcessingStatus;
  processedAt?: string | null;
  createdAt: string;
}

export interface NotificationItem {
  _id: string;
  userId: string;
  title: string;
  message: string;
  type: string;
  relatedRequestId?: string | null;
  isRead: boolean;
  createdAt: string;
}

export interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface PaginatedResponse<T> {
  data: T[];
  pagination: PaginationMeta;
}
