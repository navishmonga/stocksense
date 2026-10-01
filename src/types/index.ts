import { ObjectId } from "mongodb";

export type ProductCategory = "apparel" | "footwear" | "camping_gear" | "accessories";
export type ProductStatus = "active" | "archived";
export type POStatus = "draft" | "ordered" | "partially_received" | "received" | "cancelled";
export type SOStatus = "pending" | "fulfilled" | "shipped" | "cancelled";
export type MovementType = "purchase_receipt" | "sale" | "manual_adjustment" | "initial_stock";
export type MovementDirection = "in" | "out";
export type UserRole = "admin" | "staff";
export type Urgency = "critical" | "warning" | "watch" | "healthy";
export type WarehouseCode = "EAST" | "WEST";
export type ModelConfidence = "high" | "medium" | "low";

export interface UserDoc {
  _id: ObjectId;
  email: string;
  name: string;
  passwordHash: string;
  role: UserRole;
  createdAt: Date;
}

export interface WarehouseDoc {
  _id: ObjectId;
  code: WarehouseCode;
  name: string;
  address: string;
  createdAt: Date;
}

export interface ProductDoc {
  _id: ObjectId;
  sku: string;
  name: string;
  category: ProductCategory;
  description?: string | null;
  costPrice: number;
  sellPrice: number;
  supplierName?: string | null;
  supplierLeadTimeDays?: number | null;
  reorderPoint?: number | null;
  reorderQuantityDefault?: number | null;
  imageUrl?: string | null;
  status: ProductStatus;
  createdAt: Date;
  updatedAt: Date;
}

export interface InventoryDoc {
  _id: ObjectId;
  productId: ObjectId;
  warehouseId: ObjectId;
  quantityOnHand: number;
  quantityReserved: number;
  updatedAt: Date;
}

export interface StockMovementDoc {
  _id: ObjectId;
  productId: ObjectId;
  warehouseId: ObjectId;
  type: MovementType;
  direction: MovementDirection;
  quantity: number;
  referenceType?: "purchase_order" | "sales_order" | "manual" | null;
  referenceId?: ObjectId | null;
  reason?: string | null;
  occurredAt: Date;
  createdAt: Date;
  createdBy: string;
}

export interface POLineItem {
  productId: ObjectId;
  quantityOrdered: number;
  quantityReceived: number;
  unitCost: number;
}

export interface PurchaseOrderDoc {
  _id: ObjectId;
  reference: string;
  supplierName: string;
  warehouseId: ObjectId;
  status: POStatus;
  lineItems: POLineItem[];
  expectedDate?: Date | null;
  notes?: string | null;
  createdBy: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface SOLineItem {
  productId: ObjectId;
  quantity: number;
  unitPrice: number;
}

export interface SalesOrderDoc {
  _id: ObjectId;
  reference: string;
  customerName: string;
  warehouseId: ObjectId;
  status: SOStatus;
  lineItems: SOLineItem[];
  orderedAt: Date;
  createdBy: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface PredictedDailyDemand {
  date: string; // ISO date YYYY-MM-DD
  expected: number;
  lower: number;
  upper: number;
}

export interface ForecastDoc {
  _id: ObjectId;
  productId: ObjectId;
  dailyAvgDemand: number;
  weeklySeasonalityIndex: number[];
  trendSlopePerDay: number;
  predictedDemand30d: number;
  predictedDailyDemand: PredictedDailyDemand[];
  currentStockTotal: number;
  predictedStockoutDate?: Date | null;
  modelConfidence: ModelConfidence;
  dataPointsUsed: number;
  computedAt: Date;
}

export interface SettingsDoc {
  _id: string; // "singleton"
  companyName: string;
  currencySymbol: string;
  defaultLeadTimeDays: number;
  defaultSafetyStockDays: number;
  lowStockThresholdPct: number;
  updatedAt: Date;
}

export interface ReorderSuggestion {
  productId: string;
  sku: string;
  name: string;
  category: ProductCategory;
  supplierName: string;
  currentStock: number;
  demandDuringLeadTime: number;
  safetyStock: number;
  reorderThreshold: number;
  predictedStockoutDate: string | null;
  daysUntilStockout: number | null;
  suggestedOrderByDate: string;
  suggestedQuantity: number;
  urgency: Urgency;
  preferredWarehouseId: string;
  preferredWarehouseCode: WarehouseCode;
  unitCost: number;
  modelConfidence: ModelConfidence;
}
