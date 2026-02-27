import { type Product, type InsertProduct, type User, type InsertUser, products, users } from "@shared/schema";
import { db } from "./db";
import { eq, ilike, and, gte, lte, inArray, desc, asc, sql, or } from "drizzle-orm";

export interface IStorage {
  getProducts(filters?: ProductFilters): Promise<Product[]>;
  getProduct(id: number): Promise<Product | undefined>;
  updateProduct(id: number, data: Partial<InsertProduct>): Promise<Product | undefined>;
  getCategories(): Promise<string[]>;
  getBrands(): Promise<string[]>;
  searchProducts(query: string): Promise<Product[]>;
  getFeaturedProducts(): Promise<Product[]>;
  getRecommendations(productId: number): Promise<Product[]>;
  createProduct(product: InsertProduct): Promise<Product>;
  deleteProduct(id: number): Promise<boolean>;
  getProductBySku(sku: string): Promise<Product | undefined>;
  getProductByWcProductId(wcProductId: number): Promise<Product | undefined>;
  getUser(id: string): Promise<User | undefined>;
  getUserByUsername(username: string): Promise<User | undefined>;
  createUser(user: InsertUser): Promise<User>;
}

export interface ProductFilters {
  category?: string;
  brand?: string;
  minPrice?: number;
  maxPrice?: number;
  minRating?: number;
  inStock?: boolean;
  sortBy?: "price_asc" | "price_desc" | "rating" | "newest" | "popular";
  search?: string;
}

export class DatabaseStorage implements IStorage {
  async getProducts(filters?: ProductFilters): Promise<Product[]> {
    const conditions = [];

    if (filters?.category) {
      conditions.push(eq(products.category, filters.category));
    }
    if (filters?.brand) {
      conditions.push(eq(products.brand, filters.brand));
    }
    if (filters?.minPrice !== undefined) {
      conditions.push(gte(products.price, String(filters.minPrice)));
    }
    if (filters?.maxPrice !== undefined) {
      conditions.push(lte(products.price, String(filters.maxPrice)));
    }
    if (filters?.minRating !== undefined) {
      conditions.push(gte(products.rating, String(filters.minRating)));
    }
    if (filters?.inStock !== undefined) {
      conditions.push(eq(products.inStock, filters.inStock));
    }
    if (filters?.search) {
      const searchTerm = `%${filters.search}%`;
      conditions.push(
        or(
          ilike(products.name, searchTerm),
          ilike(products.description, searchTerm),
          ilike(products.brand, searchTerm),
          ilike(products.category, searchTerm)
        )!
      );
    }

    let orderBy;
    switch (filters?.sortBy) {
      case "price_asc":
        orderBy = asc(products.price);
        break;
      case "price_desc":
        orderBy = desc(products.price);
        break;
      case "rating":
        orderBy = desc(products.rating);
        break;
      case "popular":
        orderBy = desc(products.reviewCount);
        break;
      case "newest":
        orderBy = desc(products.id);
        break;
      default:
        orderBy = desc(products.featured);
    }

    const where = conditions.length > 0 ? and(...conditions) : undefined;
    return db.select().from(products).where(where).orderBy(orderBy);
  }

  async getProduct(id: number): Promise<Product | undefined> {
    const [product] = await db.select().from(products).where(eq(products.id, id));
    return product;
  }

  async updateProduct(id: number, data: Partial<InsertProduct>): Promise<Product | undefined> {
    const [updated] = await db.update(products).set(data).where(eq(products.id, id)).returning();
    return updated;
  }

  async getCategories(): Promise<string[]> {
    const result = await db.selectDistinct({ category: products.category }).from(products);
    return result.map(r => r.category);
  }

  async getBrands(): Promise<string[]> {
    const result = await db.selectDistinct({ brand: products.brand }).from(products);
    return result.map(r => r.brand);
  }

  async searchProducts(query: string): Promise<Product[]> {
    const searchTerm = `%${query}%`;
    return db.select().from(products).where(
      or(
        ilike(products.name, searchTerm),
        ilike(products.description, searchTerm),
        ilike(products.brand, searchTerm),
        ilike(products.category, searchTerm)
      )
    ).limit(20);
  }

  async getFeaturedProducts(): Promise<Product[]> {
    return db.select().from(products).where(eq(products.featured, true)).limit(6);
  }

  async getRecommendations(productId: number): Promise<Product[]> {
    const product = await this.getProduct(productId);
    if (!product) return [];

    return db.select().from(products)
      .where(
        and(
          eq(products.category, product.category),
          sql`${products.id} != ${productId}`
        )
      )
      .orderBy(desc(products.rating))
      .limit(4);
  }

  async createProduct(product: InsertProduct): Promise<Product> {
    const [created] = await db.insert(products).values(product).returning();
    return created;
  }

  async deleteProduct(id: number): Promise<boolean> {
    const result = await db.delete(products).where(eq(products.id, id)).returning();
    return result.length > 0;
  }

  async getProductBySku(sku: string): Promise<Product | undefined> {
    const [product] = await db.select().from(products).where(eq(products.sku, sku));
    return product;
  }

  async getProductByWcProductId(wcProductId: number): Promise<Product | undefined> {
    const [product] = await db.select().from(products).where(eq(products.wcProductId, wcProductId));
    return product;
  }

  async getUser(id: string): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.id, id));
    return user;
  }

  async getUserByUsername(username: string): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.username, username));
    return user;
  }

  async createUser(insertUser: InsertUser): Promise<User> {
    const [user] = await db.insert(users).values(insertUser).returning();
    return user;
  }
}

export const storage = new DatabaseStorage();
