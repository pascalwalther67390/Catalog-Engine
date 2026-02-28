import type { Express } from "express";
import { createServer, type Server } from "http";
import multer from "multer";
import path from "path";
import crypto from "crypto";
import fs from "fs";
import { storage } from "./storage";
import type { ProductFilters } from "./storage";
import { insertProductSchema } from "@shared/schema";
import { getSyncPreview, syncProducts, getImportPreview, importProducts, getSyncLogs, checkConfig } from "./woocommerce";

function sanitizeFilename(original: string): string {
  const ext = path.extname(original) || ".jpg";
  const base = path.basename(original, ext)
    .normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-zA-Z0-9_-]/g, "_")
    .replace(/_+/g, "_")
    .substring(0, 80);
  const uid = crypto.randomBytes(3).toString("hex");
  return `${base}-${uid}${ext}`;
}

const imageUpload = multer({
  storage: multer.diskStorage({
    destination: path.resolve(process.cwd(), "client/public/images"),
    filename: (_req, file, cb) => {
      cb(null, sanitizeFilename(file.originalname));
    },
  }),
  limits: { fileSize: 10 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    if (file.mimetype.startsWith("image/")) cb(null, true);
    else cb(new Error("Seuls les fichiers image sont acceptés."));
  },
});

export async function registerRoutes(
  httpServer: Server,
  app: Express
): Promise<Server> {
  app.get("/api/products", async (req, res) => {
    try {
      const filters: ProductFilters = {};

      if (req.query.category) filters.category = String(req.query.category);
      if (req.query.brand) filters.brand = String(req.query.brand);
      if (req.query.minPrice) filters.minPrice = Number(req.query.minPrice);
      if (req.query.maxPrice) filters.maxPrice = Number(req.query.maxPrice);
      if (req.query.minRating) filters.minRating = Number(req.query.minRating);
      if (req.query.inStock) filters.inStock = req.query.inStock === "true";
      if (req.query.sortBy) filters.sortBy = String(req.query.sortBy) as ProductFilters["sortBy"];
      if (req.query.search) filters.search = String(req.query.search);

      const products = await storage.getProducts(filters);
      res.json(products);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch products" });
    }
  });

  app.get("/api/products/featured", async (_req, res) => {
    try {
      const products = await storage.getFeaturedProducts();
      res.json(products);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch featured products" });
    }
  });

  app.get("/api/products/search", async (req, res) => {
    try {
      const query = String(req.query.q || "");
      if (!query) {
        return res.json([]);
      }
      const products = await storage.searchProducts(query);
      res.json(products);
    } catch (error) {
      res.status(500).json({ message: "Search failed" });
    }
  });

  app.get("/api/products/:id", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      const product = await storage.getProduct(id);
      if (!product) {
        return res.status(404).json({ message: "Product not found" });
      }
      res.json(product);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch product" });
    }
  });

  app.post("/api/products", async (req, res) => {
    try {
      const parsed = insertProductSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ message: `Validation error: ${parsed.error.issues.map(i => i.message).join(", ")}` });
      }
      const product = await storage.createProduct(parsed.data);
      res.status(201).json(product);
    } catch (error: any) {
      res.status(500).json({ message: `Failed to create product: ${error.message}` });
    }
  });

  app.put("/api/products/:id", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      const parsed = insertProductSchema.partial().safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ message: `Validation error: ${parsed.error.issues.map(i => i.message).join(", ")}` });
      }
      const updated = await storage.updateProduct(id, parsed.data);
      if (!updated) {
        return res.status(404).json({ message: "Product not found" });
      }
      res.json(updated);
    } catch (error) {
      res.status(500).json({ message: "Failed to update product" });
    }
  });

  app.delete("/api/products/:id", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      const deleted = await storage.deleteProduct(id);
      if (!deleted) {
        return res.status(404).json({ message: "Product not found" });
      }
      res.json({ success: true });
    } catch (error) {
      res.status(500).json({ message: "Failed to delete product" });
    }
  });

  app.post("/api/products/:id/upload-image", imageUpload.single("image"), async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      const file = req.file;
      if (!file) {
        return res.status(400).json({ message: "Aucun fichier envoyé." });
      }
      const imagePath = `/images/${file.filename}`;
      const buffer = fs.readFileSync(file.path);
      const imageHash = crypto.createHash("md5").update(buffer).digest("hex");
      const updated = await storage.updateProduct(id, {
        image: imagePath,
        imageHash,
        wcImageMediaId: null,
      });
      if (!updated) {
        return res.status(404).json({ message: "Produit non trouvé." });
      }
      res.json({ image: imagePath, imageHash });
    } catch (error: any) {
      res.status(500).json({ message: `Échec de l'upload : ${error.message}` });
    }
  });

  app.post("/api/upload-image", imageUpload.single("image"), async (req, res) => {
    try {
      const file = req.file;
      if (!file) {
        return res.status(400).json({ message: "Aucun fichier envoyé." });
      }
      const imagePath = `/images/${file.filename}`;
      res.json({ image: imagePath });
    } catch (error: any) {
      res.status(500).json({ message: `Échec de l'upload : ${error.message}` });
    }
  });

  app.get("/api/products/:id/recommendations", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      const recommendations = await storage.getRecommendations(id);
      res.json(recommendations);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch recommendations" });
    }
  });

  app.get("/api/categories", async (_req, res) => {
    try {
      const categories = await storage.getCategories();
      res.json(categories);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch categories" });
    }
  });

  app.get("/api/brands", async (_req, res) => {
    try {
      const brands = await storage.getBrands();
      res.json(brands);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch brands" });
    }
  });

  app.get("/api/sync/config", async (_req, res) => {
    try {
      const config = checkConfig();
      res.json(config);
    } catch (error) {
      res.status(500).json({ message: "Failed to check config" });
    }
  });

  app.get("/api/sync/preview", async (_req, res) => {
    try {
      const config = checkConfig();
      if (!config.configured) {
        return res.status(400).json({ message: `Missing configuration: ${config.missing.join(", ")}` });
      }
      const preview = await getSyncPreview();
      res.json(preview);
    } catch (error: any) {
      res.status(500).json({ message: `Sync preview failed: ${error.message}` });
    }
  });

  app.post("/api/sync/run", async (req, res) => {
    try {
      const config = checkConfig();
      if (!config.configured) {
        return res.status(400).json({ message: `Missing configuration: ${config.missing.join(", ")}` });
      }
      const dryRun = req.body.dryRun === true;
      const productIds = Array.isArray(req.body.productIds) ? req.body.productIds : undefined;
      const result = await syncProducts(dryRun, productIds);
      res.json(result);
    } catch (error: any) {
      res.status(500).json({ message: `Sync failed: ${error.message}` });
    }
  });

  app.get("/api/sync/import/preview", async (_req, res) => {
    try {
      const config = checkConfig();
      if (!config.configured) {
        return res.status(400).json({ message: `Missing configuration: ${config.missing.join(", ")}` });
      }
      const preview = await getImportPreview();
      res.json(preview);
    } catch (error: any) {
      res.status(500).json({ message: `Import preview failed: ${error.message}` });
    }
  });

  app.post("/api/sync/import/run", async (req, res) => {
    try {
      const config = checkConfig();
      if (!config.configured) {
        return res.status(400).json({ message: `Missing configuration: ${config.missing.join(", ")}` });
      }
      const dryRun = req.body.dryRun === true;
      const result = await importProducts(dryRun);
      res.json(result);
    } catch (error: any) {
      res.status(500).json({ message: `Import failed: ${error.message}` });
    }
  });

  app.get("/api/sync/logs", async (req, res) => {
    try {
      const limit = parseInt(String(req.query.limit || "100"));
      const logs = await getSyncLogs(limit);
      res.json(logs);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch sync logs" });
    }
  });

  return httpServer;
}
