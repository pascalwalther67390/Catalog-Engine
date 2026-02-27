import { sql } from "drizzle-orm";
import { pgTable, text, varchar, integer, numeric, boolean, timestamp } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

export const products = pgTable("products", {
  id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
  name: text("name").notNull(),
  description: text("description").notNull(),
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
    stock_status: string;
    categories: Array<{ name: string }>;
    tags: Array<{ name: string }>;
    images: Array<{ id: number; src: string }>;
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
