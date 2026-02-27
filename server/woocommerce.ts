import { db } from "./db";
import { products, syncLogs, type Product, type ProductSyncPreview, type SyncStatus } from "@shared/schema";
import { eq, desc } from "drizzle-orm";
import * as fs from "fs";
import * as path from "path";
import * as crypto from "crypto";

const getConfig = () => ({
  wpBaseUrl: process.env.WP_BASE_URL || "",
  wcConsumerKey: process.env.WC_CONSUMER_KEY || "",
  wcConsumerSecret: process.env.WC_CONSUMER_SECRET || "",
  wpUser: process.env.WP_USER || "",
  wpAppPassword: process.env.WP_APP_PASSWORD || "",
});

function wcAuth(): string {
  const { wcConsumerKey, wcConsumerSecret } = getConfig();
  return "Basic " + Buffer.from(`${wcConsumerKey}:${wcConsumerSecret}`).toString("base64");
}

function wpAuth(): string {
  const { wpUser, wpAppPassword } = getConfig();
  return "Basic " + Buffer.from(`${wpUser}:${wpAppPassword}`).toString("base64");
}

function wcUrl(endpoint: string): string {
  const { wpBaseUrl } = getConfig();
  return `${wpBaseUrl}/wp-json/wc/v3/${endpoint}`;
}

function wpUrl(endpoint: string): string {
  const { wpBaseUrl } = getConfig();
  return `${wpBaseUrl}/wp-json/wp/v2/${endpoint}`;
}

async function addLog(productId: number | null, sku: string | null, operation: string, status: string, message: string, details?: string) {
  await db.insert(syncLogs).values({
    productId,
    sku,
    operation,
    status,
    message,
    details: details || null,
  });
}

function computeImageHash(filePath: string | null): string | null {
  if (!filePath) return null;
  try {
    const resolvedPath = path.resolve(process.cwd(), "client/public", filePath.replace(/^\//, ""));
    if (!fs.existsSync(resolvedPath)) return null;
    const buffer = fs.readFileSync(resolvedPath);
    return crypto.createHash("md5").update(buffer).digest("hex");
  } catch {
    return null;
  }
}

async function lookupWcProductBySku(sku: string): Promise<{ found: boolean; product: any | null; error?: string }> {
  try {
    const res = await fetch(wcUrl(`products?sku=${encodeURIComponent(sku)}`), {
      headers: { Authorization: wcAuth() },
    });
    if (res.status === 401 || res.status === 403) {
      return { found: false, product: null, error: `Authentication failed (${res.status})` };
    }
    if (!res.ok) {
      return { found: false, product: null, error: `WC API error (${res.status})` };
    }
    const data = await res.json();
    return { found: data.length > 0, product: data.length > 0 ? data[0] : null };
  } catch (err: any) {
    return { found: false, product: null, error: `Network error: ${err.message}` };
  }
}

function computeDiffs(product: Product, wcProduct: any): string[] {
  const diffs: string[] = [];

  if (wcProduct.name !== product.name) diffs.push(`Name: "${wcProduct.name}" → "${product.name}"`);

  const wcRegularPrice = wcProduct.regular_price || "0";
  const localRegularPrice = product.originalPrice ? String(product.originalPrice) : String(product.price);
  if (wcRegularPrice !== localRegularPrice) diffs.push(`Regular price: ${wcRegularPrice} → ${localRegularPrice}`);

  const wcSalePrice = wcProduct.sale_price || "";
  const localSalePrice = product.originalPrice ? String(product.price) : "";
  if (wcSalePrice !== localSalePrice) diffs.push(`Sale price: "${wcSalePrice}" → "${localSalePrice}"`);

  if (wcProduct.description !== product.description) diffs.push("Description changed");

  const wcStock = wcProduct.stock_status === "instock";
  if (wcStock !== product.inStock) diffs.push(`Stock: ${wcStock ? "in stock" : "out of stock"} → ${product.inStock ? "in stock" : "out of stock"}`);

  return diffs;
}

async function createWcProduct(product: Product): Promise<any> {
  const body: any = {
    name: product.name,
    description: product.description,
    short_description: product.description.substring(0, 200),
    regular_price: product.originalPrice ? String(product.originalPrice) : String(product.price),
    sale_price: product.originalPrice ? String(product.price) : "",
    sku: product.sku,
    manage_stock: true,
    stock_status: product.inStock ? "instock" : "outofstock",
    categories: [{ name: product.category }],
    tags: product.tags.map((t) => ({ name: t })),
  };

  const res = await fetch(wcUrl("products"), {
    method: "POST",
    headers: {
      Authorization: wcAuth(),
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
  });

  if (!res.ok) {
    const text = await res.text();
    throw new Error(`WC create product failed (${res.status}): ${text}`);
  }

  return res.json();
}

async function updateWcProduct(wcProductId: number, product: Product): Promise<any> {
  const body: any = {
    name: product.name,
    description: product.description,
    short_description: product.description.substring(0, 200),
    regular_price: product.originalPrice ? String(product.originalPrice) : String(product.price),
    sale_price: product.originalPrice ? String(product.price) : "",
    sku: product.sku,
    manage_stock: true,
    stock_status: product.inStock ? "instock" : "outofstock",
    categories: [{ name: product.category }],
    tags: product.tags.map((t) => ({ name: t })),
  };

  const res = await fetch(wcUrl(`products/${wcProductId}`), {
    method: "PUT",
    headers: {
      Authorization: wcAuth(),
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
  });

  if (!res.ok) {
    const text = await res.text();
    throw new Error(`WC update product failed (${res.status}): ${text}`);
  }

  return res.json();
}

async function uploadWpMedia(filePath: string, filename: string): Promise<any> {
  const resolvedPath = path.resolve(process.cwd(), "client/public", filePath.replace(/^\//, ""));
  if (!fs.existsSync(resolvedPath)) {
    throw new Error(`Image file not found: ${resolvedPath}`);
  }

  const fileBuffer = fs.readFileSync(resolvedPath);
  const mimeType = filePath.endsWith(".png") ? "image/png" : "image/jpeg";

  const res = await fetch(wpUrl("media"), {
    method: "POST",
    headers: {
      Authorization: wpAuth(),
      "Content-Disposition": `attachment; filename="${filename}"`,
      "Content-Type": mimeType,
    },
    body: fileBuffer,
  });

  if (!res.ok) {
    const text = await res.text();
    throw new Error(`WP media upload failed (${res.status}): ${text}`);
  }

  return res.json();
}

async function replaceWpMedia(mediaId: number, filePath: string, filename: string): Promise<any> {
  const resolvedPath = path.resolve(process.cwd(), "client/public", filePath.replace(/^\//, ""));
  if (!fs.existsSync(resolvedPath)) {
    throw new Error(`Image file not found: ${resolvedPath}`);
  }

  const fileBuffer = fs.readFileSync(resolvedPath);
  const mimeType = filePath.endsWith(".png") ? "image/png" : "image/jpeg";

  const res = await fetch(wpUrl(`media/${mediaId}`), {
    method: "POST",
    headers: {
      Authorization: wpAuth(),
      "Content-Disposition": `attachment; filename="${filename}"`,
      "Content-Type": mimeType,
    },
    body: fileBuffer,
  });

  if (!res.ok) {
    const uploadRes = await uploadWpMedia(filePath, filename);
    return uploadRes;
  }

  return res.json();
}

async function setProductImage(wcProductId: number, mediaId: number): Promise<void> {
  const res = await fetch(wcUrl(`products/${wcProductId}`), {
    method: "PUT",
    headers: {
      Authorization: wcAuth(),
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ images: [{ id: mediaId }] }),
  });

  if (!res.ok) {
    const text = await res.text();
    throw new Error(`WC set image failed (${res.status}): ${text}`);
  }
}

export async function getSyncPreview(): Promise<ProductSyncPreview[]> {
  const allProducts = await db.select().from(products);
  const previews: ProductSyncPreview[] = [];

  for (const product of allProducts) {
    if (!product.sku) continue;

    const changes: string[] = [];
    let syncStatus: SyncStatus;

    if (!product.wcProductId) {
      const lookup = await lookupWcProductBySku(product.sku);

      if (lookup.error) {
        syncStatus = "NEW";
        changes.push(`WC API error: ${lookup.error}`);
      } else if (lookup.found && lookup.product) {
        syncStatus = "UPDATE";
        changes.push(`Product exists in WC (#${lookup.product.id}) but not linked locally. Will link and update.`);
        const diffs = computeDiffs(product, lookup.product);
        if (diffs.length > 0) changes.push(...diffs);
      } else {
        syncStatus = "NEW";
        changes.push("Product will be created in WooCommerce");
        if (product.image) {
          changes.push("Image will be uploaded to WordPress Media");
        }
      }
    } else {
      const currentHash = computeImageHash(product.image);
      const imageChanged = currentHash !== null && currentHash !== product.imageHash;

      const lookup = await lookupWcProductBySku(product.sku);

      if (lookup.error) {
        syncStatus = "UPDATE";
        changes.push(`WC API error: ${lookup.error} - cannot determine status`);
      } else if (!lookup.found) {
        syncStatus = "NEW";
        changes.push("Product not found in WooCommerce (will be re-created)");
      } else {
        const wcProduct = lookup.product;

        if (wcProduct.id !== product.wcProductId) {
          syncStatus = "UPDATE";
          changes.push(`WC product ID mismatch: local=${product.wcProductId}, remote=${wcProduct.id} (will use remote)`);
        }

        const diffs = computeDiffs(product, wcProduct);
        if (imageChanged) diffs.push("Image file has been modified");

        if (diffs.length > 0) {
          syncStatus = syncStatus! || "UPDATE";
          changes.push(...diffs);
        } else {
          syncStatus = syncStatus! || "OK";
          changes.push("Product is up to date");
        }
      }
    }

    previews.push({ product, syncStatus: syncStatus!, changes });
  }

  return previews;
}

export async function syncProducts(dryRun: boolean = false): Promise<{ results: Array<{ sku: string; status: string; message: string }>; totalNew: number; totalUpdated: number; totalSkipped: number; totalErrors: number }> {
  const allProducts = await db.select().from(products);
  const results: Array<{ sku: string; status: string; message: string }> = [];
  let totalNew = 0;
  let totalUpdated = 0;
  let totalSkipped = 0;
  let totalErrors = 0;

  await addLog(null, null, "SYNC_START", "info", `Sync started (dry_run=${dryRun}), ${allProducts.length} products`);

  for (const product of allProducts) {
    if (!product.sku) {
      results.push({ sku: "N/A", status: "SKIPPED", message: `Product #${product.id} has no SKU` });
      await addLog(product.id, null, "SKIP", "warning", "Product has no SKU");
      totalSkipped++;
      continue;
    }

    try {
      const lookup = await lookupWcProductBySku(product.sku);

      if (lookup.error) {
        throw new Error(`WC API error for SKU ${product.sku}: ${lookup.error}`);
      }

      if (!lookup.found) {
        if (dryRun) {
          results.push({ sku: product.sku, status: "DRY_NEW", message: `Would create product "${product.name}"` });
          await addLog(product.id, product.sku, "DRY_CREATE", "info", `Would create product "${product.name}"`);
          totalNew++;
          continue;
        }

        const created = await createWcProduct(product);
        const wcProductId = created.id;

        await addLog(product.id, product.sku, "CREATE", "success", `Created WC product #${wcProductId}`);

        let mediaId: number | null = null;
        let imageError: string | null = null;
        if (product.image) {
          try {
            const ext = path.extname(product.image) || ".png";
            const filename = `${product.sku}${ext}`;
            const mediaResult = await uploadWpMedia(product.image, filename);
            mediaId = mediaResult.id;
            await setProductImage(wcProductId, mediaId);
            await addLog(product.id, product.sku, "MEDIA_UPLOAD", "success", `Uploaded media #${mediaId}`);
          } catch (imgErr: any) {
            imageError = imgErr.message;
            await addLog(product.id, product.sku, "MEDIA_UPLOAD", "error", `Image upload failed: ${imgErr.message}`);
          }
        }

        const currentHash = computeImageHash(product.image);
        await db.update(products).set({
          wcProductId: wcProductId,
          wcImageMediaId: mediaId,
          imageHash: currentHash || product.imageHash,
          lastSyncedAt: new Date(),
        }).where(eq(products.id, product.id));

        const msg = `Created WC product #${wcProductId}${imageError ? ` (image error: ${imageError})` : ""}`;
        results.push({ sku: product.sku, status: imageError ? "CREATED_WITH_WARNINGS" : "CREATED", message: msg });
        totalNew++;
      } else {
        const wcProduct = lookup.product;
        const wcProductId = wcProduct.id;

        const diffs = computeDiffs(product, wcProduct);
        const currentHash = computeImageHash(product.image);
        const imageChanged = currentHash !== null && currentHash !== product.imageHash;
        if (imageChanged) diffs.push("Image changed");

        const needsIdLink = product.wcProductId !== wcProductId;

        if (diffs.length === 0 && !needsIdLink) {
          results.push({ sku: product.sku, status: "OK", message: `Product is up to date (WC #${wcProductId})` });
          await addLog(product.id, product.sku, "OK", "info", `No changes needed for WC #${wcProductId}`);
          totalSkipped++;
          continue;
        }

        if (dryRun) {
          const changeDesc = diffs.length > 0 ? diffs.join(", ") : "Link WC ID";
          results.push({ sku: product.sku, status: "DRY_UPDATE", message: `Would update "${product.name}" (WC #${wcProductId}): ${changeDesc}` });
          await addLog(product.id, product.sku, "DRY_UPDATE", "info", `Would update: ${changeDesc}`);
          totalUpdated++;
          continue;
        }

        if (diffs.filter(d => d !== "Image changed").length > 0) {
          await updateWcProduct(wcProductId, product);
          await addLog(product.id, product.sku, "UPDATE", "success", `Updated WC product #${wcProductId}`);
        }

        let mediaId = product.wcImageMediaId;

        if (imageChanged && product.image) {
          try {
            const ext = path.extname(product.image) || ".png";
            const filename = `${product.sku}${ext}`;

            if (product.wcImageMediaId) {
              const mediaResult = await replaceWpMedia(product.wcImageMediaId, product.image, filename);
              mediaId = mediaResult.id;
              await addLog(product.id, product.sku, "MEDIA_REPLACE", "success", `Replaced media #${mediaId}`);
            } else {
              const mediaResult = await uploadWpMedia(product.image, filename);
              mediaId = mediaResult.id;
              await addLog(product.id, product.sku, "MEDIA_UPLOAD", "success", `Uploaded new media #${mediaId}`);
            }

            await setProductImage(wcProductId, mediaId!);
          } catch (imgErr: any) {
            await addLog(product.id, product.sku, "MEDIA_SYNC", "error", `Image sync failed: ${imgErr.message}`);
          }
        }

        await db.update(products).set({
          wcProductId: wcProductId,
          wcImageMediaId: mediaId,
          imageHash: currentHash || product.imageHash,
          lastSyncedAt: new Date(),
        }).where(eq(products.id, product.id));

        results.push({ sku: product.sku, status: "UPDATED", message: `Updated WC product #${wcProductId}` });
        totalUpdated++;
      }
    } catch (err: any) {
      totalErrors++;
      results.push({ sku: product.sku, status: "ERROR", message: err.message });
      await addLog(product.id, product.sku, "ERROR", "error", err.message);
    }
  }

  await addLog(null, null, "SYNC_END", "info", `Sync completed: ${totalNew} new, ${totalUpdated} updated, ${totalSkipped} skipped, ${totalErrors} errors`);

  return { results, totalNew, totalUpdated, totalSkipped, totalErrors };
}

export async function getSyncLogs(limit: number = 100): Promise<any[]> {
  return db.select().from(syncLogs).orderBy(desc(syncLogs.createdAt)).limit(limit);
}

export function checkConfig(): { configured: boolean; missing: string[] } {
  const config = getConfig();
  const missing: string[] = [];
  if (!config.wpBaseUrl) missing.push("WP_BASE_URL");
  if (!config.wcConsumerKey) missing.push("WC_CONSUMER_KEY");
  if (!config.wcConsumerSecret) missing.push("WC_CONSUMER_SECRET");
  if (!config.wpUser) missing.push("WP_USER");
  if (!config.wpAppPassword) missing.push("WP_APP_PASSWORD");
  return { configured: missing.length === 0, missing };
}
