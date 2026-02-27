import { sql } from "drizzle-orm";
import { pgTable, text, varchar, integer, numeric, boolean, timestamp, jsonb } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

export const products = pgTable("products", {
  id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
  name: text("name").notNull(),
  description: text("description").notNull(),
  shortDescription: text("short_description").default(""),
  price: numeric("price", { precision: 10, scale: 2 }).notNull(),
  originalPrice: numeric("original_price", { precision: 10, scale: 2 }),
  category: text("category").notNull(),
  brand: text("brand").notNull(),
  rating: numeric("rating", { precision: 2, scale: 1 }).notNull().default("0"),
  reviewCount: integer("review_count").notNull().default(0),
  image: text("image").notNull(),
  tags: text("tags").array().notNull().default(sql`'{}'::text[]`),
  inStock: boolean("in_stock").notNull().default(true),
  featured: boolean("featured").notNull().default(false),
  sku: text("sku").unique(),
  wcProductId: integer("wc_product_id"),
  wcImageMediaId: integer("wc_image_media_id"),
  imageHash: text("image_hash"),
  lastSyncedAt: timestamp("last_synced_at"),
  slug: text("slug"),
  permalink: text("permalink"),
  productType: text("product_type"),
  status: text("status"),
  catalogVisibility: text("catalog_visibility"),
  weight: text("weight"),
  dimensionLength: text("dimension_length"),
  dimensionWidth: text("dimension_width"),
  dimensionHeight: text("dimension_height"),
  totalSales: integer("total_sales").default(0),
  manageStock: boolean("manage_stock").default(false),
  stockQuantity: integer("stock_quantity"),
  backorders: text("backorders"),
  soldIndividually: boolean("sold_individually").default(false),
  purchasable: boolean("purchasable").default(true),
  onSale: boolean("on_sale").default(false),
  virtual: boolean("virtual").default(false),
  downloadable: boolean("downloadable").default(false),
  taxStatus: text("tax_status"),
  taxClass: text("tax_class"),
  shippingClass: text("shipping_class"),
  purchaseNote: text("purchase_note"),
  menuOrder: integer("menu_order").default(0),
  parentId: integer("parent_id"),
  wcDateCreated: timestamp("wc_date_created"),
  wcDateModified: timestamp("wc_date_modified"),
  relatedIds: integer("related_ids").array().default(sql`'{}'::int[]`),
  upsellIds: integer("upsell_ids").array().default(sql`'{}'::int[]`),
  crossSellIds: integer("cross_sell_ids").array().default(sql`'{}'::int[]`),
  wcCategories: jsonb("wc_categories").default(sql`'[]'::jsonb`),
  attributes: jsonb("attributes").default(sql`'[]'::jsonb`),
  defaultAttributes: jsonb("default_attributes").default(sql`'[]'::jsonb`),
  variations: integer("variations").array().default(sql`'{}'::int[]`),
  galleryImages: jsonb("gallery_images").default(sql`'[]'::jsonb`),
  wcDescription: text("wc_description"),
  wcShortDescription: text("wc_short_description"),
});

export const insertProductSchema = createInsertSchema(products).omit({
  id: true,
});

export type InsertProduct = z.infer<typeof insertProductSchema>;
export type Product = typeof products.$inferSelect;

export const syncLogs = pgTable("sync_logs", {
  id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
  productId: integer("product_id"),
  sku: text("sku"),
  operation: text("operation").notNull(),
  status: text("status").notNull(),
  message: text("message").notNull(),
  details: text("details"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const insertSyncLogSchema = createInsertSchema(syncLogs).omit({
  id: true,
});

export type InsertSyncLog = z.infer<typeof insertSyncLogSchema>;
export type SyncLog = typeof syncLogs.$inferSelect;

export type SyncStatus = "NEW" | "UPDATE" | "DELETE" | "OK";

export interface ProductSyncPreview {
  product: Product;
  syncStatus: SyncStatus;
  changes: string[];
}

export interface ImportSyncPreview {
  wcProduct: {
    id: number;
    name: string;
    sku: string;
    price: string;
    regular_price: string;
    sale_price: string;
    description: string;
    short_description: string;
    stock_status: string;
    type: string;
    status: string;
    slug: string;
    permalink: string;
    catalog_visibility: string;
    weight: string;
    dimensions: { length: string; width: string; height: string };
    total_sales: number;
    average_rating: string;
    rating_count: number;
    manage_stock: boolean;
    stock_quantity: number | null;
    backorders: string;
    sold_individually: boolean;
    purchasable: boolean;
    on_sale: boolean;
    virtual: boolean;
    downloadable: boolean;
    tax_status: string;
    tax_class: string;
    shipping_class: string;
    purchase_note: string;
    menu_order: number;
    parent_id: number;
    date_created: string;
    date_modified: string;
    featured: boolean;
    related_ids: number[];
    upsell_ids: number[];
    cross_sell_ids: number[];
    categories: Array<{ id: number; name: string; slug: string }>;
    tags: Array<{ id: number; name: string; slug: string }>;
    attributes: Array<{ id: number; name: string; slug: string; options: string[] }>;
    default_attributes: Array<{ id: number; name: string; option: string }>;
    variations: number[];
    images: Array<{ id: number; src: string; name: string; alt: string }>;
  };
  localProduct: Product | null;
  syncStatus: SyncStatus;
  changes: string[];
}

export const users = pgTable("users", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  username: text("username").notNull().unique(),
  password: text("password").notNull(),
});

export const insertUserSchema = createInsertSchema(users).pick({
  username: true,
  password: true,
});

export type InsertUser = z.infer<typeof insertUserSchema>;
export type User = typeof users.$inferSelect;
