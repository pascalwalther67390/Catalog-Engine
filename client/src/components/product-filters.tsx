import { useState } from "react";
import { SlidersHorizontal, X, ChevronDown, ChevronUp, Star } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { Slider } from "@/components/ui/slider";
import { Separator } from "@/components/ui/separator";
import { useCategories, useBrands } from "@/hooks/use-products";

interface FilterState {
  category?: string;
  brand?: string;
  minPrice?: number;
  maxPrice?: number;
  minRating?: number;
  inStock?: boolean;
}

interface ProductFiltersProps {
  filters: FilterState;
  onFiltersChange: (filters: FilterState) => void;
}

function FilterSection({
  title,
  defaultOpen = true,
  children,
}: {
  title: string;
  defaultOpen?: boolean;
  children: React.ReactNode;
}) {
  const [open, setOpen] = useState(defaultOpen);

  return (
    <div>
      <button
        className="flex w-full items-center justify-between gap-2 py-2 text-sm font-medium"
        onClick={() => setOpen(!open)}
        data-testid={`button-filter-${title.toLowerCase().replace(/\s/g, "-")}`}
      >
        {title}
        {open ? <ChevronUp className="h-4 w-4 text-muted-foreground" /> : <ChevronDown className="h-4 w-4 text-muted-foreground" />}
      </button>
      {open && <div className="pb-3">{children}</div>}
    </div>
  );
}

export function ProductFilters({ filters, onFiltersChange }: ProductFiltersProps) {
  const { data: categories = [] } = useCategories();
  const { data: brands = [] } = useBrands();
  const [priceRange, setPriceRange] = useState<[number, number]>([
    filters.minPrice || 0,
    filters.maxPrice || 3000,
  ]);

  const activeFilterCount = Object.values(filters).filter(
    (v) => v !== undefined && v !== ""
  ).length;

  const clearFilters = () => {
    onFiltersChange({});
    setPriceRange([0, 3000]);
  };

  const ratingOptions = [4, 3, 2, 1];

  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <SlidersHorizontal className="h-4 w-4" />
          <h2 className="text-sm font-semibold">Filters</h2>
          {activeFilterCount > 0 && (
            <Badge variant="secondary" className="text-xs">
              {activeFilterCount}
            </Badge>
          )}
        </div>
        {activeFilterCount > 0 && (
          <Button variant="ghost" size="sm" onClick={clearFilters} data-testid="button-clear-filters">
            <X className="mr-1 h-3 w-3" />
            Clear
          </Button>
        )}
      </div>

      <Separator />

      <FilterSection title="Category">
        <div className="space-y-2">
          {categories.map((cat) => (
            <label key={cat} className="flex items-center gap-2 cursor-pointer text-sm">
              <Checkbox
                checked={filters.category === cat}
                onCheckedChange={(checked) =>
                  onFiltersChange({
                    ...filters,
                    category: checked ? cat : undefined,
                  })
                }
                data-testid={`checkbox-category-${cat}`}
              />
              <span>{cat}</span>
            </label>
          ))}
        </div>
      </FilterSection>

      <Separator />

      <FilterSection title="Brand">
        <div className="space-y-2">
          {brands.map((brand) => (
            <label key={brand} className="flex items-center gap-2 cursor-pointer text-sm">
              <Checkbox
                checked={filters.brand === brand}
                onCheckedChange={(checked) =>
                  onFiltersChange({
                    ...filters,
                    brand: checked ? brand : undefined,
                  })
                }
                data-testid={`checkbox-brand-${brand}`}
              />
              <span>{brand}</span>
            </label>
          ))}
        </div>
      </FilterSection>

      <Separator />

      <FilterSection title="Price Range">
        <div className="space-y-4 px-1">
          <Slider
            min={0}
            max={3000}
            step={10}
            value={priceRange}
            onValueChange={(value) => setPriceRange(value as [number, number])}
            onValueCommit={(value) =>
              onFiltersChange({
                ...filters,
                minPrice: value[0] > 0 ? value[0] : undefined,
                maxPrice: value[1] < 3000 ? value[1] : undefined,
              })
            }
            data-testid="slider-price-range"
          />
          <div className="flex items-center justify-between text-xs text-muted-foreground">
            <span>${priceRange[0]}</span>
            <span>${priceRange[1]}</span>
          </div>
        </div>
      </FilterSection>

      <Separator />

      <FilterSection title="Rating">
        <div className="space-y-2">
          {ratingOptions.map((rating) => (
            <label key={rating} className="flex items-center gap-2 cursor-pointer text-sm">
              <Checkbox
                checked={filters.minRating === rating}
                onCheckedChange={(checked) =>
                  onFiltersChange({
                    ...filters,
                    minRating: checked ? rating : undefined,
                  })
                }
                data-testid={`checkbox-rating-${rating}`}
              />
              <div className="flex items-center gap-1">
                <span>{rating}+</span>
                <div className="flex items-center">
                  {Array.from({ length: 5 }).map((_, i) => (
                    <Star
                      key={i}
                      className={`h-3 w-3 ${
                        i < rating
                          ? "fill-amber-400 text-amber-400"
                          : "fill-muted text-muted"
                      }`}
                    />
                  ))}
                </div>
              </div>
            </label>
          ))}
        </div>
      </FilterSection>

      <Separator />

      <FilterSection title="Availability">
        <label className="flex items-center gap-2 cursor-pointer text-sm">
          <Checkbox
            checked={filters.inStock === true}
            onCheckedChange={(checked) =>
              onFiltersChange({
                ...filters,
                inStock: checked ? true : undefined,
              })
            }
            data-testid="checkbox-in-stock"
          />
          <span>In Stock Only</span>
        </label>
      </FilterSection>
    </div>
  );
}
