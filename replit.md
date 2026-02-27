# E-Commerce Catalog App

## Overview
A full-stack e-commerce catalog application featuring smart search, dynamic filters, rich product cards, and personalized recommendations.

## Architecture
- **Frontend**: React SPA with Tailwind CSS and Shadcn UI components
- **Backend**: Express.js API server
- **Database**: PostgreSQL (Neon) via Drizzle ORM
- **Routing**: wouter for client-side routing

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

## File Structure

### Shared
- `shared/schema.ts` - Drizzle schema for products table, Zod validation schemas, TypeScript types

### Server
- `server/index.ts` - Express app setup, middleware, server startup with seed
- `server/db.ts` - Database connection (Neon PostgreSQL)
- `server/storage.ts` - Storage interface and DatabaseStorage implementation with filtering/search
- `server/routes.ts` - API routes (/api/products, /api/categories, /api/brands, search, recommendations)
- `server/seed.ts` - Database seeding with 10 product entries

### Client
- `client/src/App.tsx` - Root component with routing and providers
- `client/src/pages/home.tsx` - Main catalog page with filters, sort, and product grid
- `client/src/pages/product-detail.tsx` - Individual product page with recommendations
- `client/src/components/header.tsx` - Site header with search bar and theme toggle
- `client/src/components/product-card.tsx` - Product card component with hover states
- `client/src/components/product-filters.tsx` - Filter sidebar component
- `client/src/components/product-quick-view.tsx` - Quick view modal dialog
- `client/src/components/featured-section.tsx` - Featured products hero section
- `client/src/components/sort-select.tsx` - Sort dropdown
- `client/src/components/product-grid-skeleton.tsx` - Loading skeleton
- `client/src/components/theme-provider.tsx` - Dark/light theme context
- `client/src/hooks/use-products.ts` - React Query hooks for all product data fetching

### Product Images
- Generated AI product images stored in `client/public/images/`

## API Endpoints
- `GET /api/products` - List products with optional filters (category, brand, price range, rating, stock, sort, search)
- `GET /api/products/featured` - Featured products
- `GET /api/products/search?q=` - Search products
- `GET /api/products/:id` - Single product
- `GET /api/products/:id/recommendations` - Related product recommendations
- `GET /api/categories` - All categories
- `GET /api/brands` - All brands

## Design Theme
- Primary color: Purple/Violet (262, 83%, 58%)
- Clean, modern design with Inter font
- Light and dark mode support
- Subtle hover elevations using the built-in elevation system
