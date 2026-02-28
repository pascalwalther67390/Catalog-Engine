import { db } from "./db";
import { products, syncLogs, type Product, type ProductSyncPreview, type ImportSyncPreview, type SyncStatus } from "@shared/schema";
import { eq, desc } from "drizzle-orm";
import { storage } from "./storage";
import * as fs from "fs";
import * as path from "path";
import * as crypto from "crypto";
import sanitizeHtml from "sanitize-html";

function sanitize(html: string): string {
  return sanitizeHtml(html, {
    allowedTags: sanitizeHtml.defaults.allowedTags.concat(["img", "h1", "h2", "h3", "h4", "h5", "h6", "span", "div", "br"]),
    allowedAttributes: {
      ...sanitizeHtml.defaults.allowedAttributes,
      span: ["style"],
      div: ["style", "dir"],
      img: ["src", "alt", "width", "height"],
    },
    allowedStyles: {
      span: { color: [/.*/] },
      div: { color: [/.*/] },
    },
  });
}

const getConfig = () => ({
  wpBaseUrl: process.env.WP_BASE_URL || "",
  wcConsumerKey: process.env.WC_CONSUMER_KEY || "",
  wcConsumerSecret: process.env.WC_CONSUMER_SECRET || "",
  wpUser: process.env.WP_USER || "",
  wpAppPassword: process.env.WP_APP_PASSWORD || "",
});

function wpAuth(): string {
  const { wpUser, wpAppPassword } = getConfig();
  const cleanPassword = wpAppPassword.trim().replace(/\s+/g, " ");
  return "Basic " + Buffer.from(`${wpUser}:${cleanPassword}`).toString("base64");
}

function wcUrl(endpoint: string): string {
  const { wpBaseUrl, wcConsumerKey, wcConsumerSecret } = getConfig();
  const base = wpBaseUrl.replace(/\/+$/, "");
  const separator = endpoint.includes("?") ? "&" : "?";
  return `${base}/wp-json/wc/v3/${endpoint}${separator}consumer_key=${encodeURIComponent(wcConsumerKey)}&consumer_secret=${encodeURIComponent(wcConsumerSecret)}`;
}

function wpUrl(endpoint: string): string {
  const { wpBaseUrl } = getConfig();
  const base = wpBaseUrl.replace(/\/+$/, "");
  return `${base}/wp-json/wp/v2/${endpoint}`;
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
    const res = await fetch(wcUrl(`products?sku=${encodeURIComponent(sku)}`));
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

async function lookupWcProductById(wcProductId: number): Promise<{ found: boolean; product: any | null; error?: string }> {
  try {
    const res = await fetch(wcUrl(`products/${wcProductId}`));
    if (res.status === 404) {
      return { found: false, product: null };
    }
    if (res.status === 401 || res.status === 403) {
      return { found: false, product: null, error: `Authentication failed (${res.status})` };
    }
    if (!res.ok) {
      return { found: false, product: null, error: `WC API error (${res.status})` };
    }
    const data = await res.json();
    return { found: true, product: data };
  } catch (err: any) {
    return { found: false, product: null, error: `Network error: ${err.message}` };
  }
}

async function lookupWcProduct(product: Product): Promise<{ found: boolean; product: any | null; error?: string }> {
  if (product.sku) {
    return lookupWcProductBySku(product.sku);
  }
  if (product.wcProductId) {
    return lookupWcProductById(product.wcProductId);
  }
  return { found: false, product: null };
}

function stripHtml(html: string): string {
  return sanitizeHtml(html, { allowedTags: [], allowedAttributes: {} }).replace(/\s+/g, " ").trim();
}

function computeDiffs(product: Product, wcProduct: any): string[] {
  const diffs: string[] = [];

  if (wcProduct.name !== product.name) diffs.push(`Name: "${wcProduct.name}" → "${product.name}"`);

  const wcRegularPrice = wcProduct.regular_price || "";
  const localRegularPrice = product.originalPrice ? String(product.originalPrice) : String(product.price);
  if (wcRegularPrice && parseFloat(wcRegularPrice) !== parseFloat(localRegularPrice)) diffs.push(`Regular price: ${wcRegularPrice} → ${localRegularPrice}`);

  const wcSalePrice = wcProduct.sale_price || "";
  const localSalePrice = product.originalPrice ? String(product.price) : "";
  const wcSaleNum = wcSalePrice ? parseFloat(wcSalePrice) : 0;
  const localSaleNum = localSalePrice ? parseFloat(localSalePrice) : 0;
  if (wcSaleNum !== localSaleNum) diffs.push(`Sale price: "${wcSalePrice}" → "${localSalePrice}"`);

  if (product.wcDescription) {
    const storedWcDescPlain = stripHtml(product.wcDescription);
    const localDescPlain = stripHtml(product.description || "");
    if (storedWcDescPlain !== localDescPlain) diffs.push("Description changed");
  } else {
    const wcDescPlain = stripHtml(wcProduct.description || "");
    const localDescPlain = stripHtml(product.description || "");
    if (wcDescPlain !== localDescPlain) diffs.push("Description changed");
  }

  if (product.wcShortDescription) {
    const storedWcShortPlain = stripHtml(product.wcShortDescription);
    const localShortPlain = stripHtml(product.shortDescription || "");
    if (storedWcShortPlain !== localShortPlain) diffs.push("Résumé modifié");
  } else {
    const wcShortPlain = stripHtml(wcProduct.short_description || "");
    const localShortPlain = stripHtml(product.shortDescription || "");
    if (wcShortPlain !== localShortPlain) diffs.push("Résumé modifié");
  }

  const wcStock = wcProduct.stock_status === "instock";
  if (wcStock !== product.inStock) diffs.push(`Stock: ${wcStock ? "in stock" : "out of stock"} → ${product.inStock ? "in stock" : "out of stock"}`);

  return diffs;
}

async function createWcProduct(product: Product): Promise<any> {
  const body: any = {
    name: product.name,
    description: product.description,
    short_description: product.shortDescription || product.description.substring(0, 200),
    regular_price: product.originalPrice ? String(product.originalPrice) : String(product.price),
    sale_price: product.originalPrice ? String(product.price) : "",
    manage_stock: true,
    stock_status: product.inStock ? "instock" : "outofstock",
    categories: [{ name: product.category }],
    tags: product.tags.map((t) => ({ name: t })),
  };
  if (product.sku) body.sku = product.sku;

  const res = await fetch(wcUrl("products"), {
    method: "POST",
    headers: {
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
    short_description: product.shortDescription || product.description.substring(0, 200),
    regular_price: product.originalPrice ? String(product.originalPrice) : String(product.price),
    sale_price: product.originalPrice ? String(product.price) : "",
    manage_stock: true,
    stock_status: product.inStock ? "instock" : "outofstock",
    categories: [{ name: product.category }],
    tags: product.tags.map((t) => ({ name: t })),
  };
  if (product.sku) body.sku = product.sku;

  const res = await fetch(wcUrl(`products/${wcProductId}`), {
    method: "PUT",
    headers: {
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

function getPublicImageUrl(imagePath: string): string {
  const devDomain = process.env.REPLIT_DEV_DOMAIN;
  if (devDomain) {
    return `https://${devDomain}${imagePath.startsWith("/") ? "" : "/"}${imagePath}`;
  }
  return `http://localhost:5000${imagePath.startsWith("/") ? "" : "/"}${imagePath}`;
}

async function uploadImageViaWcApi(wcProductId: number, imagePath: string): Promise<number | null> {
  const imageUrl = getPublicImageUrl(imagePath);
  const filename = path.basename(imagePath);
  const nameWithoutExt = path.basename(filename, path.extname(filename))
    .replace(/-[a-f0-9]{6}$/, "");
  const body: any = {
    images: [{ src: imageUrl, name: nameWithoutExt, title: nameWithoutExt }],
  };
  const res = await fetch(wcUrl(`products/${wcProductId}`), {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`WC image update failed (${res.status}): ${text}`);
  }
  const data = await res.json();
  if (data.images && data.images.length > 0) {
    return data.images[0].id;
  }
  return null;
}

async function setProductImage(wcProductId: number, mediaId: number): Promise<void> {
  const res = await fetch(wcUrl(`products/${wcProductId}`), {
    method: "PUT",
    headers: {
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
    if (!product.sku && !product.wcProductId) continue;

    const changes: string[] = [];
    let syncStatus: SyncStatus;
    const productLabel = product.sku || `WC#${product.wcProductId}`;

    if (!product.wcProductId) {
      const lookup = await lookupWcProduct(product);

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
      const imageChanged = (currentHash !== null && currentHash !== product.imageHash) ||
        (product.image && !product.wcImageMediaId);

      const lookup = await lookupWcProduct(product);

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
        if (imageChanged) diffs.push("Image modifiée (sera uploadée vers WordPress)");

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

export async function syncProducts(dryRun: boolean = false, productIds?: number[]): Promise<{ results: Array<{ sku: string; status: string; message: string }>; totalNew: number; totalUpdated: number; totalSkipped: number; totalErrors: number }> {
  let allProducts = await db.select().from(products);
  if (productIds && productIds.length > 0) {
    allProducts = allProducts.filter((p) => productIds.includes(p.id));
  }
  const results: Array<{ sku: string; status: string; message: string }> = [];
  let totalNew = 0;
  let totalUpdated = 0;
  let totalSkipped = 0;
  let totalErrors = 0;

  await addLog(null, null, "SYNC_START", "info", `Sync started (dry_run=${dryRun}), ${allProducts.length} products`);

  for (const product of allProducts) {
    const productLabel = product.sku || (product.wcProductId ? `WC#${product.wcProductId}` : null);

    if (!product.sku && !product.wcProductId) {
      results.push({ sku: "N/A", status: "SKIPPED", message: `Product #${product.id} "${product.name}" has no SKU and no WC ID` });
      await addLog(product.id, null, "SKIP", "warning", "Product has no SKU and no WC ID");
      totalSkipped++;
      continue;
    }

    try {
      const lookup = await lookupWcProduct(product);

      if (lookup.error) {
        throw new Error(`WC API error for ${productLabel}: ${lookup.error}`);
      }

      if (!lookup.found) {
        if (dryRun) {
          results.push({ sku: productLabel!, status: "DRY_NEW", message: `Would create product "${product.name}"` });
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
            mediaId = await uploadImageViaWcApi(wcProductId, product.image);
            await addLog(product.id, product.sku, "MEDIA_UPLOAD", "success", `Image uploaded via WC API${mediaId ? ` (media #${mediaId})` : ""}`);
          } catch (wcImgErr: any) {
            try {
              const ext = path.extname(product.image) || ".png";
              const filename = `${product.sku || `product-${product.id}`}${ext}`;
              const mediaResult = await uploadWpMedia(product.image, filename);
              mediaId = mediaResult.id;
              await setProductImage(wcProductId, mediaId);
              await addLog(product.id, product.sku, "MEDIA_UPLOAD", "success", `Image uploaded via WP Media #${mediaId}`);
            } catch (wpImgErr: any) {
              imageError = wcImgErr.message;
              await addLog(product.id, product.sku, "MEDIA_UPLOAD", "error", `Image upload failed: ${wcImgErr.message}`);
            }
          }
        }

        const currentHash = computeImageHash(product.image);
        await db.update(products).set({
          wcProductId: wcProductId,
          wcImageMediaId: mediaId,
          imageHash: currentHash || product.imageHash,
          wcDescription: product.description,
          wcShortDescription: product.shortDescription || product.description.substring(0, 200),
          lastSyncedAt: new Date(),
        }).where(eq(products.id, product.id));

        const msg = `Created WC product #${wcProductId}${imageError ? ` (image error: ${imageError})` : ""}`;
        results.push({ sku: productLabel!, status: imageError ? "CREATED_WITH_WARNINGS" : "CREATED", message: msg });
        totalNew++;
      } else {
        const wcProduct = lookup.product;
        const wcProductId = wcProduct.id;

        const diffs = computeDiffs(product, wcProduct);
        const currentHash = computeImageHash(product.image);
        const imageChanged = (currentHash !== null && currentHash !== product.imageHash) ||
          (product.image && !product.wcImageMediaId);
        if (imageChanged) diffs.push("Image changed");

        const needsIdLink = product.wcProductId !== wcProductId;

        if (diffs.length === 0 && !needsIdLink) {
          results.push({ sku: productLabel!, status: "OK", message: `Product is up to date (WC #${wcProductId})` });
          await addLog(product.id, product.sku, "OK", "info", `No changes needed for WC #${wcProductId}`);
          totalSkipped++;
          continue;
        }

        if (dryRun) {
          const changeDesc = diffs.length > 0 ? diffs.join(", ") : "Link WC ID";
          results.push({ sku: productLabel!, status: "DRY_UPDATE", message: `Would update "${product.name}" (WC #${wcProductId}): ${changeDesc}` });
          await addLog(product.id, product.sku, "DRY_UPDATE", "info", `Would update: ${changeDesc}`);
          totalUpdated++;
          continue;
        }

        if (diffs.filter(d => d !== "Image changed").length > 0) {
          await updateWcProduct(wcProductId, product);
          await addLog(product.id, product.sku, "UPDATE", "success", `Updated WC product #${wcProductId}`);
        }

        let mediaId = product.wcImageMediaId;
        let imageError: string | null = null;

        if (imageChanged && product.image) {
          try {
            mediaId = await uploadImageViaWcApi(wcProductId, product.image);
            await addLog(product.id, product.sku, "MEDIA_UPLOAD", "success", `Image uploaded via WC API${mediaId ? ` (media #${mediaId})` : ""}`);
          } catch (wcImgErr: any) {
            try {
              const ext = path.extname(product.image) || ".png";
              const filename = `${product.sku || `product-${product.id}`}${ext}`;
              if (product.wcImageMediaId) {
                const mediaResult = await replaceWpMedia(product.wcImageMediaId, product.image, filename);
                mediaId = mediaResult.id;
              } else {
                const mediaResult = await uploadWpMedia(product.image, filename);
                mediaId = mediaResult.id;
              }
              await setProductImage(wcProductId, mediaId!);
              await addLog(product.id, product.sku, "MEDIA_UPLOAD", "success", `Image uploaded via WP Media #${mediaId}`);
            } catch (wpImgErr: any) {
              imageError = wcImgErr.message;
              await addLog(product.id, product.sku, "MEDIA_SYNC", "error", `Image sync failed: ${wcImgErr.message}`);
            }
          }
        }

        await db.update(products).set({
          wcProductId: wcProductId,
          wcImageMediaId: mediaId,
          imageHash: currentHash || product.imageHash,
          wcDescription: product.description,
          wcShortDescription: product.shortDescription || product.description.substring(0, 200),
          lastSyncedAt: new Date(),
        }).where(eq(products.id, product.id));

        const msg = `Updated WC product #${wcProductId}${imageError ? ` (image error: ${imageError})` : ""}`;
        results.push({ sku: productLabel!, status: imageError ? "UPDATED_WITH_WARNINGS" : "UPDATED", message: msg });
        totalUpdated++;
      }
    } catch (err: any) {
      totalErrors++;
      results.push({ sku: productLabel!, status: "ERROR", message: err.message });
      await addLog(product.id, product.sku, "ERROR", "error", err.message);
    }
  }

  await addLog(null, null, "SYNC_END", "info", `Sync completed: ${totalNew} new, ${totalUpdated} updated, ${totalSkipped} skipped, ${totalErrors} errors`);

  return { results, totalNew, totalUpdated, totalSkipped, totalErrors };
}

async function fetchAllWcProducts(): Promise<any[]> {
  const allProducts: any[] = [];
  let page = 1;
  const perPage = 100;

  while (true) {
    const res = await fetch(wcUrl(`products?page=${page}&per_page=${perPage}`));

    if (res.status === 401 || res.status === 403) {
      throw new Error(`WC authentication failed (${res.status})`);
    }
    if (!res.ok) {
      throw new Error(`WC API error fetching products (${res.status})`);
    }

    const data = await res.json();
    if (!Array.isArray(data) || data.length === 0) break;

    allProducts.push(...data);
    if (data.length < perPage) break;
    page++;
  }

  return allProducts;
}

function computeImportDiffs(wcProduct: any, localProduct: Product): string[] {
  const diffs: string[] = [];

  if (wcProduct.name !== localProduct.name) diffs.push(`Name: "${localProduct.name}" → "${wcProduct.name}"`);

  const wcPrice = wcProduct.sale_price || wcProduct.regular_price || wcProduct.price || "0";
  if (wcPrice !== String(localProduct.price)) diffs.push(`Price: ${localProduct.price} → ${wcPrice}`);

  const wcOriginalPrice = wcProduct.sale_price ? wcProduct.regular_price : null;
  const localOriginal = localProduct.originalPrice ? String(localProduct.originalPrice) : null;
  if (wcOriginalPrice !== localOriginal) diffs.push(`Original price: ${localOriginal || "none"} → ${wcOriginalPrice || "none"}`);

  if (wcProduct.description !== localProduct.description) diffs.push("Description changed");

  const wcInStock = wcProduct.stock_status === "instock";
  if (wcInStock !== localProduct.inStock) diffs.push(`Stock: ${localProduct.inStock ? "in stock" : "out of stock"} → ${wcInStock ? "in stock" : "out of stock"}`);

  const wcCategory = wcProduct.categories?.[0]?.name || "";
  if (wcCategory && wcCategory !== localProduct.category) diffs.push(`Category: "${localProduct.category}" → "${wcCategory}"`);

  const wcImageSrc = wcProduct.images?.[0]?.src || "";
  const hasNewImage = wcImageSrc && wcImageSrc !== localProduct.image;
  if (hasNewImage) diffs.push("Product image changed");

  return diffs;
}

async function downloadImage(url: string, sku: string): Promise<string> {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Failed to download image from ${url}`);

  const buffer = Buffer.from(await res.arrayBuffer());
  const ext = url.match(/\.(jpg|jpeg|png|gif|webp)/i)?.[0] || ".jpg";
  const filename = `${sku.replace(/[^a-zA-Z0-9-_]/g, "_")}${ext}`;
  const dir = path.resolve(process.cwd(), "client/public/images");

  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }

  const filePath = path.join(dir, filename);
  fs.writeFileSync(filePath, buffer);

  return `/images/${filename}`;
}

async function findLocalProduct(wcp: any): Promise<Product | undefined> {
  if (wcp.sku) {
    const bysku = await storage.getProductBySku(wcp.sku);
    if (bysku) return bysku;
  }
  return storage.getProductByWcProductId(wcp.id);
}

export async function getImportPreview(): Promise<ImportSyncPreview[]> {
  const wcProducts = await fetchAllWcProducts();
  const previews: ImportSyncPreview[] = [];

  for (const wcp of wcProducts) {
    const localProduct = await findLocalProduct(wcp);
    const changes: string[] = [];
    let syncStatus: SyncStatus;

    const wcData = {
      id: wcp.id,
      name: wcp.name,
      sku: wcp.sku || "",
      price: wcp.price,
      regular_price: wcp.regular_price || "",
      sale_price: wcp.sale_price || "",
      description: sanitize(wcp.description || ""),
      short_description: sanitize(wcp.short_description || ""),
      stock_status: wcp.stock_status || "",
      type: wcp.type || "",
      status: wcp.status || "",
      slug: wcp.slug || "",
      permalink: wcp.permalink || "",
      catalog_visibility: wcp.catalog_visibility || "",
      weight: wcp.weight || "",
      dimensions: wcp.dimensions || { length: "", width: "", height: "" },
      total_sales: wcp.total_sales || 0,
      average_rating: wcp.average_rating || "0",
      rating_count: wcp.rating_count || 0,
      manage_stock: wcp.manage_stock || false,
      stock_quantity: wcp.stock_quantity,
      backorders: wcp.backorders || "no",
      sold_individually: wcp.sold_individually || false,
      purchasable: wcp.purchasable ?? true,
      on_sale: wcp.on_sale || false,
      virtual: wcp.virtual || false,
      downloadable: wcp.downloadable || false,
      tax_status: wcp.tax_status || "",
      tax_class: wcp.tax_class || "",
      shipping_class: wcp.shipping_class || "",
      purchase_note: wcp.purchase_note || "",
      menu_order: wcp.menu_order || 0,
      parent_id: wcp.parent_id || 0,
      date_created: wcp.date_created || "",
      date_modified: wcp.date_modified || "",
      featured: wcp.featured || false,
      related_ids: wcp.related_ids || [],
      upsell_ids: wcp.upsell_ids || [],
      cross_sell_ids: wcp.cross_sell_ids || [],
      categories: (wcp.categories || []).map((c: any) => ({ id: c.id, name: c.name, slug: c.slug })),
      tags: (wcp.tags || []).map((t: any) => ({ id: t.id, name: t.name, slug: t.slug })),
      attributes: (wcp.attributes || []).map((a: any) => ({ id: a.id, name: a.name, slug: a.slug, options: a.options || [] })),
      default_attributes: (wcp.default_attributes || []).map((a: any) => ({ id: a.id, name: a.name, option: a.option })),
      variations: wcp.variations || [],
      images: (wcp.images || []).map((img: any) => ({ id: img.id, src: img.src, name: img.name || "", alt: img.alt || "" })),
    };

    if (!localProduct) {
      syncStatus = "NEW";
      changes.push("Product will be created in local catalog");
      if (wcp.images?.length > 0) {
        changes.push("Image will be downloaded from WooCommerce");
      }
    } else {
      const diffs = computeImportDiffs(wcp, localProduct);

      if (diffs.length > 0) {
        syncStatus = "UPDATE";
        changes.push(...diffs);
      } else {
        syncStatus = "OK";
        changes.push("Product is up to date");
      }
    }

    previews.push({ wcProduct: wcData, localProduct, syncStatus, changes });
  }

  return previews;
}

export async function importProducts(dryRun: boolean = false): Promise<{ results: Array<{ sku: string; status: string; message: string }>; totalNew: number; totalUpdated: number; totalSkipped: number; totalErrors: number }> {
  const wcProducts = await fetchAllWcProducts();
  const results: Array<{ sku: string; status: string; message: string }> = [];
  let totalNew = 0;
  let totalUpdated = 0;
  let totalSkipped = 0;
  let totalErrors = 0;

  await addLog(null, null, "IMPORT_START", "info", `Import started (dry_run=${dryRun}), ${wcProducts.length} WC products`);

  for (const wcp of wcProducts) {
    const sku = wcp.sku || "";
    const identifier = sku || `WC#${wcp.id}`;

    try {
      const localProduct = await findLocalProduct(wcp);

      if (!localProduct) {
        if (dryRun) {
          results.push({ sku: identifier, status: "DRY_NEW", message: `Would import "${wcp.name}" from WC #${wcp.id}` });
          await addLog(null, sku || null, "DRY_IMPORT_CREATE", "info", `Would import "${wcp.name}"`);
          totalNew++;
          continue;
        }

        const fileId = sku || `wc-${wcp.id}`;
        let imagePath = "";
        let mediaId: number | null = null;
        if (wcp.images?.length > 0) {
          try {
            imagePath = await downloadImage(wcp.images[0].src, fileId);
            mediaId = wcp.images[0].id;
          } catch (imgErr: any) {
            await addLog(null, sku || null, "IMPORT_IMAGE", "error", `Image download failed: ${imgErr.message}`);
          }
        }

        const wcPrice = wcp.sale_price || wcp.regular_price || wcp.price || "0";
        const wcOriginalPrice = wcp.sale_price ? wcp.regular_price : null;
        const category = wcp.categories?.[0]?.name || "Uncategorized";
        const brand = wcp.tags?.find((t: any) => t.name)?.name || "Unknown";
        const tags = (wcp.tags || []).map((t: any) => t.name);

        const imageHash = computeImageHash(imagePath || null);

        const created = await storage.createProduct({
          name: wcp.name,
          description: sanitize(wcp.description || ""),
          shortDescription: sanitize(wcp.short_description || ""),
          price: wcPrice,
          originalPrice: wcOriginalPrice,
          category,
          brand,
          rating: wcp.average_rating || "0",
          reviewCount: wcp.rating_count || 0,
          image: imagePath,
          tags,
          inStock: wcp.stock_status === "instock",
          featured: wcp.featured || false,
          sku: sku || null,
          wcProductId: wcp.id,
          wcImageMediaId: mediaId,
          imageHash,
          lastSyncedAt: new Date(),
          slug: wcp.slug || null,
          permalink: wcp.permalink || null,
          productType: wcp.type || null,
          status: wcp.status || null,
          catalogVisibility: wcp.catalog_visibility || null,
          weight: wcp.weight || null,
          dimensionLength: wcp.dimensions?.length || null,
          dimensionWidth: wcp.dimensions?.width || null,
          dimensionHeight: wcp.dimensions?.height || null,
          totalSales: wcp.total_sales || 0,
          manageStock: wcp.manage_stock || false,
          stockQuantity: wcp.stock_quantity ?? null,
          backorders: wcp.backorders || null,
          soldIndividually: wcp.sold_individually || false,
          purchasable: wcp.purchasable ?? true,
          onSale: wcp.on_sale || false,
          virtual: wcp.virtual || false,
          downloadable: wcp.downloadable || false,
          taxStatus: wcp.tax_status || null,
          taxClass: wcp.tax_class || null,
          shippingClass: wcp.shipping_class || null,
          purchaseNote: wcp.purchase_note || null,
          menuOrder: wcp.menu_order || 0,
          parentId: wcp.parent_id || null,
          wcDateCreated: wcp.date_created ? new Date(wcp.date_created) : null,
          wcDateModified: wcp.date_modified ? new Date(wcp.date_modified) : null,
          relatedIds: wcp.related_ids || [],
          upsellIds: wcp.upsell_ids || [],
          crossSellIds: wcp.cross_sell_ids || [],
          wcCategories: (wcp.categories || []).map((c: any) => ({ id: c.id, name: c.name, slug: c.slug })),
          attributes: (wcp.attributes || []).map((a: any) => ({ id: a.id, name: a.name, slug: a.slug, options: a.options || [] })),
          defaultAttributes: (wcp.default_attributes || []).map((a: any) => ({ id: a.id, name: a.name, option: a.option })),
          variations: wcp.variations || [],
          galleryImages: (wcp.images || []).slice(1).map((img: any) => ({ id: img.id, src: img.src, name: img.name || "", alt: img.alt || "" })),
          wcDescription: wcp.description || null,
          wcShortDescription: wcp.short_description || null,
        });

        await addLog(created.id, sku || null, "IMPORT_CREATE", "success", `Imported "${wcp.name}" as local #${created.id}`);
        results.push({ sku: identifier, status: "CREATED", message: `Imported "${wcp.name}" from WC #${wcp.id}` });
        totalNew++;
      } else {
        const diffs = computeImportDiffs(wcp, localProduct);

        if (diffs.length === 0) {
          results.push({ sku: identifier, status: "OK", message: `"${wcp.name}" is up to date` });
          await addLog(localProduct.id, sku || null, "IMPORT_OK", "info", `No changes needed`);
          totalSkipped++;
          continue;
        }

        if (dryRun) {
          results.push({ sku: identifier, status: "DRY_UPDATE", message: `Would update "${wcp.name}": ${diffs.join(", ")}` });
          await addLog(localProduct.id, sku || null, "DRY_IMPORT_UPDATE", "info", `Would update: ${diffs.join(", ")}`);
          totalUpdated++;
          continue;
        }

        const wcPrice = wcp.sale_price || wcp.regular_price || wcp.price || "0";
        const wcOriginalPrice = wcp.sale_price ? wcp.regular_price : null;
        const category = wcp.categories?.[0]?.name || localProduct.category;
        const tags = (wcp.tags || []).map((t: any) => t.name);

        const updateData: any = {
          name: wcp.name,
          description: sanitize(wcp.description || "") || localProduct.description,
          shortDescription: sanitize(wcp.short_description || "") || localProduct.shortDescription || "",
          price: wcPrice,
          originalPrice: wcOriginalPrice,
          category,
          tags: tags.length > 0 ? tags : localProduct.tags,
          inStock: wcp.stock_status === "instock",
          featured: wcp.featured || false,
          wcProductId: wcp.id,
          lastSyncedAt: new Date(),
          rating: wcp.average_rating || localProduct.rating,
          reviewCount: wcp.rating_count || localProduct.reviewCount,
          slug: wcp.slug || localProduct.slug,
          permalink: wcp.permalink || localProduct.permalink,
          productType: wcp.type || localProduct.productType,
          status: wcp.status || localProduct.status,
          catalogVisibility: wcp.catalog_visibility || localProduct.catalogVisibility,
          weight: wcp.weight || localProduct.weight,
          dimensionLength: wcp.dimensions?.length || localProduct.dimensionLength,
          dimensionWidth: wcp.dimensions?.width || localProduct.dimensionWidth,
          dimensionHeight: wcp.dimensions?.height || localProduct.dimensionHeight,
          totalSales: wcp.total_sales ?? localProduct.totalSales,
          manageStock: wcp.manage_stock ?? localProduct.manageStock,
          stockQuantity: wcp.stock_quantity ?? localProduct.stockQuantity,
          backorders: wcp.backorders || localProduct.backorders,
          soldIndividually: wcp.sold_individually ?? localProduct.soldIndividually,
          purchasable: wcp.purchasable ?? localProduct.purchasable,
          onSale: wcp.on_sale ?? localProduct.onSale,
          virtual: wcp.virtual ?? localProduct.virtual,
          downloadable: wcp.downloadable ?? localProduct.downloadable,
          taxStatus: wcp.tax_status || localProduct.taxStatus,
          taxClass: wcp.tax_class ?? localProduct.taxClass,
          shippingClass: wcp.shipping_class ?? localProduct.shippingClass,
          purchaseNote: wcp.purchase_note ?? localProduct.purchaseNote,
          menuOrder: wcp.menu_order ?? localProduct.menuOrder,
          parentId: wcp.parent_id || localProduct.parentId,
          wcDateCreated: wcp.date_created ? new Date(wcp.date_created) : localProduct.wcDateCreated,
          wcDateModified: wcp.date_modified ? new Date(wcp.date_modified) : localProduct.wcDateModified,
          relatedIds: wcp.related_ids || localProduct.relatedIds,
          upsellIds: wcp.upsell_ids || localProduct.upsellIds,
          crossSellIds: wcp.cross_sell_ids || localProduct.crossSellIds,
          wcCategories: (wcp.categories || []).map((c: any) => ({ id: c.id, name: c.name, slug: c.slug })),
          attributes: (wcp.attributes || []).map((a: any) => ({ id: a.id, name: a.name, slug: a.slug, options: a.options || [] })),
          defaultAttributes: (wcp.default_attributes || []).map((a: any) => ({ id: a.id, name: a.name, option: a.option })),
          variations: wcp.variations || localProduct.variations,
          galleryImages: (wcp.images || []).slice(1).map((img: any) => ({ id: img.id, src: img.src, name: img.name || "", alt: img.alt || "" })),
          wcDescription: wcp.description || localProduct.wcDescription,
          wcShortDescription: wcp.short_description || localProduct.wcShortDescription,
        };

        const fileId = sku || `wc-${wcp.id}`;
        const wcImageSrc = wcp.images?.[0]?.src || "";
        const hasNewImage = wcImageSrc && wcImageSrc !== localProduct.image;
        if (hasNewImage) {
          try {
            const newImagePath = await downloadImage(wcImageSrc, fileId);
            updateData.image = newImagePath;
            updateData.wcImageMediaId = wcp.images[0].id;
            updateData.imageHash = computeImageHash(newImagePath);
          } catch (imgErr: any) {
            await addLog(localProduct.id, sku || null, "IMPORT_IMAGE", "error", `Image download failed: ${imgErr.message}`);
          }
        }

        await storage.updateProduct(localProduct.id, updateData);
        await addLog(localProduct.id, sku || null, "IMPORT_UPDATE", "success", `Updated from WC #${wcp.id}: ${diffs.join(", ")}`);
        results.push({ sku: identifier, status: "UPDATED", message: `Updated "${wcp.name}" from WC #${wcp.id}` });
        totalUpdated++;
      }
    } catch (err: any) {
      totalErrors++;
      results.push({ sku, status: "ERROR", message: err.message });
      await addLog(null, sku, "IMPORT_ERROR", "error", err.message);
    }
  }

  await addLog(null, null, "IMPORT_END", "info", `Import completed: ${totalNew} new, ${totalUpdated} updated, ${totalSkipped} skipped, ${totalErrors} errors`);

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
