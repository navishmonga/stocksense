import { z } from "zod";

export const loginSchema = z.object({
  email: z.string().email("Invalid email address"),
  password: z.string().min(6, "Password must be at least 6 characters"),
});

export const productSchema = z.object({
  sku: z.string().min(2, "SKU is required").toUpperCase().trim(),
  name: z.string().min(2, "Name is required").trim(),
  category: z.enum(["apparel", "footwear", "camping_gear", "accessories"]),
  description: z.string().optional().nullable(),
  costPrice: z.coerce.number().min(0, "Cost price must be >= 0"),
  sellPrice: z.coerce.number().min(0, "Sell price must be >= 0"),
  supplierName: z.string().optional().nullable(),
  supplierLeadTimeDays: z.coerce.number().int().min(0).default(7),
  reorderPoint: z.coerce.number().int().min(0).default(10),
  reorderQuantityDefault: z.coerce.number().int().min(1).default(30),
  imageUrl: z.string().url().optional().nullable().or(z.literal("")),
  status: z.enum(["active", "archived"]).default("active"),
});

export const inventoryAdjustSchema = z.object({
  productId: z.string().min(1, "Product is required"),
  warehouseId: z.string().min(1, "Warehouse is required"),
  quantityDelta: z.coerce.number().refine((val) => val !== 0, "Delta cannot be zero"),
  reason: z.string().min(3, "Reason must be at least 3 characters"),
});

export const poLineItemSchema = z.object({
  productId: z.string().min(1, "Product is required"),
  quantityOrdered: z.coerce.number().int().min(1, "Quantity must be at least 1"),
  unitCost: z.coerce.number().min(0, "Cost must be >= 0"),
});

export const purchaseOrderSchema = z.object({
  supplierName: z.string().min(2, "Supplier name is required"),
  warehouseId: z.string().min(1, "Warehouse is required"),
  expectedDate: z.string().optional().nullable(),
  notes: z.string().optional().nullable(),
  lineItems: z.array(poLineItemSchema).min(1, "At least one line item is required"),
});

export const soLineItemSchema = z.object({
  productId: z.string().min(1, "Product is required"),
  quantity: z.coerce.number().int().min(1, "Quantity must be at least 1"),
  unitPrice: z.coerce.number().min(0, "Price must be >= 0"),
});

export const salesOrderSchema = z.object({
  customerName: z.string().min(2, "Customer name is required"),
  warehouseId: z.string().min(1, "Warehouse is required"),
  orderedAt: z.string().optional().nullable(),
  lineItems: z.array(soLineItemSchema).min(1, "At least one line item is required"),
});

export const settingsSchema = z.object({
  companyName: z.string().min(2, "Company name is required"),
  currencySymbol: z.string().min(1, "Currency symbol is required"),
  defaultLeadTimeDays: z.coerce.number().int().min(1),
  defaultSafetyStockDays: z.coerce.number().int().min(1),
  lowStockThresholdPct: z.coerce.number().min(1).max(100),
});
