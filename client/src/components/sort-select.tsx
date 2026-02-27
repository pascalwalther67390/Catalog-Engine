import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

interface SortSelectProps {
  value: string;
  onChange: (value: string) => void;
}

export function SortSelect({ value, onChange }: SortSelectProps) {
  return (
    <Select value={value} onValueChange={onChange}>
      <SelectTrigger className="w-[180px]" data-testid="select-sort">
        <SelectValue placeholder="Sort by" />
      </SelectTrigger>
      <SelectContent>
        <SelectItem value="featured" data-testid="sort-featured">Featured</SelectItem>
        <SelectItem value="price_asc" data-testid="sort-price-asc">Price: Low to High</SelectItem>
        <SelectItem value="price_desc" data-testid="sort-price-desc">Price: High to Low</SelectItem>
        <SelectItem value="rating" data-testid="sort-rating">Highest Rated</SelectItem>
        <SelectItem value="popular" data-testid="sort-popular">Most Popular</SelectItem>
        <SelectItem value="newest" data-testid="sort-newest">Newest</SelectItem>
      </SelectContent>
    </Select>
  );
}
