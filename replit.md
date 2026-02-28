# E-Commerce Catalog App

## Overview
A full-stack e-commerce catalog application featuring smart search, dynamic filters, rich product cards, personalized recommendations, and WooCommerce synchronization.

## Architecture
- **Frontend**: React SPA with Tailwind CSS and Shadcn UI components
- **Backend**: Express.js API server
- **Database**: PostgreSQL (Neon) via Drizzle ORM
- **Routing**: wouter for client-side routing
- **WooCommerce**: REST API sync via wc/v3 and wp/v2/media

## Key Features
- Smart search with real-time dropdown results
- Dynamic multi-filter sidebar (category, brand, price range, rating, availability)
- Rich product cards with hover effects and quick view modal
- Product detail pages with breadcrumbs and related recommendations
- Featured products section on homepage
- Sort options (price, rating, popularity, newest)
- Dark/light theme toggle
- Responsive design for mobile and desktop
- Personalized "You May Also Like" recommendations based on product category
- WooCommerce sync with dry-run preview and full sync
- SKU-based product identification
- Image versioning with hash-based change detection
- Sync logging with full operation journal

## File Structure

### Shared
- `shared/schema.ts` - Drizzle schema for products and sync_logs tables, Zod validation schemas, TypeScript types

### Server
- `server/index.ts` - Express app setup, middleware, server startup with seed
- `server/db.ts` - Database connection (Neon PostgreSQL)
- `server/storage.ts` - Storage interface and DatabaseStorage implementation with filtering/search/update
- `server/routes.ts` - API routes for products, categories, brands, search, recommendations, and sync
- `server/seed.ts` - Database seeding with 10 product entries (includes SKUs)
- `server/woocommerce.ts` - WooCommerce sync service (export preview/run, import preview/run, media upload/replace, image download, logging)

### Client
- `client/src/App.tsx` - Root component with routing and providers
- `client/src/pages/home.tsx` - Main catalog page with filters, sort, and product grid
- `client/src/pages/product-detail.tsx` - Individual product page with recommendations
- `client/src/pages/sync.tsx` - Admin WooCommerce sync page with Import/Export modes, preview, dry-run, sync, logs
- `client/src/pages/admin-products.tsx` - Product CRUD admin page (create, edit, delete)
- `client/src/components/header.tsx` - Site header with search bar, admin nav (Produits, Sync WC), and theme toggle
- `client/src/components/product-card.tsx` - Product card component
- `client/src/components/product-filters.tsx` - Filter sidebar component
- `client/src/components/product-quick-view.tsx` - Quick view modal dialog
- `client/src/components/featured-section.tsx` - Featured products hero section
- `client/src/components/sort-select.tsx` - Sort dropdown
- `client/src/components/product-grid-skeleton.tsx` - Loading skeleton
- `client/src/components/theme-provider.tsx` - Dark/light theme context
- `client/src/components/html-editor.tsx` - WYSIWYG HTML editor (react-quill-new) for descriptions
- `client/src/hooks/use-products.ts` - React Query hooks for all product data fetching

### Product Images
- Generated AI product images stored in `client/public/images/`

## API Endpoints
- `GET /api/products` - List products with optional filters
- `GET /api/products/featured` - Featured products
- `GET /api/products/search?q=` - Search products
- `GET /api/products/:id` - Single product
- `POST /api/products` - Create new product
- `PUT /api/products/:id` - Update product
- `DELETE /api/products/:id` - Delete product
- `GET /api/products/:id/recommendations` - Related product recommendations
- `GET /api/categories` - All categories
- `GET /api/brands` - All brands
- `GET /api/sync/config` - Check WooCommerce configuration status
- `GET /api/sync/preview` - Preview export differences (NEW/UPDATE/OK)
- `POST /api/sync/run` - Execute export sync (body: { dryRun: boolean })
- `GET /api/sync/import/preview` - Preview import differences from WooCommerce
- `POST /api/sync/import/run` - Execute import from WooCommerce (body: { dryRun: boolean })
- `GET /api/sync/logs` - Fetch sync operation logs

## Environment Variables
- `DATABASE_URL` - PostgreSQL connection string
- `WP_BASE_URL` - WordPress site base URL
- `WC_CONSUMER_KEY` - WooCommerce REST API consumer key
- `WC_CONSUMER_SECRET` - WooCommerce REST API consumer secret
- `WP_USER` - WordPress username for media API
- `WP_APP_PASSWORD` - WordPress application password for media API

## Database Schema
### products table
Core fields:
- id, name, description, short_description, price, original_price, category, brand
- rating, review_count, image, tags[], in_stock, featured
- sku (unique), wc_product_id, wc_image_media_id, image_hash, last_synced_at

WooCommerce extended fields:
- slug, permalink, product_type (simple/variable/grouped), status (publish/draft)
- catalog_visibility (visible/hidden/search/catalog)
- weight, dimension_length, dimension_width, dimension_height
- total_sales, manage_stock, stock_quantity, backorders
- sold_individually, purchasable, on_sale, virtual, downloadable
- tax_status, tax_class, shipping_class, purchase_note
- menu_order, parent_id
- wc_date_created, wc_date_modified
- related_ids[], upsell_ids[], cross_sell_ids[]
- wc_categories (jsonb), attributes (jsonb), default_attributes (jsonb)
- variations[], gallery_images (jsonb)

### sync_logs table
- id, productId, sku, operation, status, message, details, createdAt

## Design Theme
- Primary color: Purple/Violet (262, 83%, 58%)
- Clean, modern design with Inter font
- Light and dark mode support
- Subtle hover elevations using the built-in elevation system
