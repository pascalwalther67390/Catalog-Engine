import { useState, useMemo } from "react";
import { useLocation } from "wouter";
import { LayoutGrid, LayoutList, SlidersHorizontal, Package } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Sheet, SheetContent, SheetTrigger, SheetTitle } from "@/components/ui/sheet";
import { ProductCard } from "@/components/product-card";
import { ProductFilters } from "@/components/product-filters";
import { ProductQuickView } from "@/components/product-quick-view";
import { ProductGridSkeleton } from "@/components/product-grid-skeleton";
import { SortSelect } from "@/components/sort-select";
import { FeaturedSection } from "@/components/featured-section";
import { useProducts } from "@/hooks/use-products";
import type { Product } from "@shared/schema";

export default function Home() {
  const [location] = useLocation();
  const searchParams = new URLSearchParams(location.split("?")[1] || "");
  const searchFromUrl = searchParams.get("search") || "";

  const [filters, setFilters] = useState<{
    category?: string;
    brand?: string;
    minPrice?: number;
    maxPrice?: number;
    minRating?: number;
    inStock?: boolean;
  }>({});
  const [sortBy, setSortBy] = useState("featured");
  const [quickViewProduct, setQuickViewProduct] = useState<Product | null>(null);
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);

  const queryFilters = useMemo(
    () => ({
      ...filters,
      sortBy: sortBy !== "featured" ? sortBy : undefined,
      search: searchFromUrl || undefined,
    }),
    [filters, sortBy, searchFromUrl]
  );

  const { data: products, isLoading } = useProducts(queryFilters);

  const activeFilterCount = Object.values(filters).filter(
    (v) => v !== undefined
  ).length;

  const showFeatured = !searchFromUrl && !activeFilterCount && sortBy === "featured";

  return (
    <div className="min-h-screen bg-background">
      {showFeatured && <FeaturedSection onQuickView={setQuickViewProduct} />}

      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <div className="flex flex-col gap-6 lg:flex-row">
          <aside className="hidden w-60 shrink-0 lg:block">
            <div className="sticky top-24">
              <ProductFilters filters={filters} onFiltersChange={setFilters} />
            </div>
          </aside>

          <main className="flex-1 min-w-0">
            <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                {searchFromUrl && (
                  <div>
                    <h2 className="text-lg font-semibold" data-testid="text-search-results">
                      Results for "{searchFromUrl}"
                    </h2>
                    <p className="text-sm text-muted-foreground">
                      {products?.length || 0} products found
                    </p>
                  </div>
                )}
                {!searchFromUrl && (
                  <div>
                    <h2 className="text-lg font-semibold">All Products</h2>
                    <p className="text-sm text-muted-foreground">
                      {products?.length || 0} products
                    </p>
                  </div>
                )}
              </div>

              <div className="flex items-center gap-2">
                <Sheet open={mobileFiltersOpen} onOpenChange={setMobileFiltersOpen}>
                  <SheetTrigger asChild>
                    <Button variant="outline" size="sm" className="lg:hidden" data-testid="button-mobile-filters">
                      <SlidersHorizontal className="mr-2 h-4 w-4" />
                      Filters
                      {activeFilterCount > 0 && (
                        <Badge variant="secondary" className="ml-1 text-xs">
                          {activeFilterCount}
                        </Badge>
                      )}
                    </Button>
                  </SheetTrigger>
                  <SheetContent side="left" className="w-80 p-6">
                    <SheetTitle className="mb-4">Filters</SheetTitle>
                    <ProductFilters
                      filters={filters}
                      onFiltersChange={(newFilters) => {
                        setFilters(newFilters);
                      }}
                    />
                  </SheetContent>
                </Sheet>

                <SortSelect value={sortBy} onChange={setSortBy} />
              </div>
            </div>

            {isLoading ? (
              <ProductGridSkeleton />
            ) : products && products.length > 0 ? (
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                {products.map((product) => (
                  <ProductCard
                    key={product.id}
                    product={product}
                    onQuickView={setQuickViewProduct}
                  />
                ))}
              </div>
            ) : (
              <div className="flex flex-col items-center justify-center py-20 text-center">
                <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-muted">
                  <Package className="h-8 w-8 text-muted-foreground" />
                </div>
                <h3 className="text-lg font-semibold">No products found</h3>
                <p className="mt-1 max-w-sm text-sm text-muted-foreground">
                  Try adjusting your filters or search terms to find what you're looking for.
                </p>
                <Button
                  variant="outline"
                  className="mt-4"
                  onClick={() => {
                    setFilters({});
                    setSortBy("featured");
                  }}
                  data-testid="button-reset-filters"
                >
                  Reset Filters
                </Button>
              </div>
            )}
          </main>
        </div>
      </div>

      <ProductQuickView
        product={quickViewProduct}
        open={!!quickViewProduct}
        onOpenChange={(open) => !open && setQuickViewProduct(null)}
      />
    </div>
  );
}
