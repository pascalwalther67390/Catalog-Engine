import { useQuery } from "@tanstack/react-query";
import type { Product } from "@shared/schema";

interface ProductFilters {
  category?: string;
  brand?: string;
  minPrice?: number;
  maxPrice?: number;
  minRating?: number;
  inStock?: boolean;
  sortBy?: string;
  search?: string;
}

function buildQueryString(filters: ProductFilters): string {
  const params = new URLSearchParams();
  if (filters.category) params.set("category", filters.category);
  if (filters.brand) params.set("brand", filters.brand);
  if (filters.minPrice !== undefined) params.set("minPrice", String(filters.minPrice));
  if (filters.maxPrice !== undefined) params.set("maxPrice", String(filters.maxPrice));
  if (filters.minRating !== undefined) params.set("minRating", String(filters.minRating));
  if (filters.inStock !== undefined) params.set("inStock", String(filters.inStock));
  if (filters.sortBy) params.set("sortBy", filters.sortBy);
  if (filters.search) params.set("search", filters.search);
  const qs = params.toString();
  return qs ? `?${qs}` : "";
}

export function useProducts(filters: ProductFilters = {}) {
  const queryString = buildQueryString(filters);
  return useQuery<Product[]>({
    queryKey: ["/api/products" + queryString],
  });
}

export function useProduct(id: number) {
  return useQuery<Product>({
    queryKey: ["/api/products", String(id)],
    enabled: !!id,
  });
}

export function useFeaturedProducts() {
  return useQuery<Product[]>({
    queryKey: ["/api/products/featured"],
  });
}

export function useSearchProducts(query: string) {
  return useQuery<Product[]>({
    queryKey: ["/api/products/search?q=" + encodeURIComponent(query)],
    enabled: query.length > 1,
  });
}

export function useRecommendations(productId: number) {
  return useQuery<Product[]>({
    queryKey: ["/api/products", String(productId), "recommendations"],
    enabled: !!productId,
  });
}

export function useCategories() {
  return useQuery<string[]>({
    queryKey: ["/api/categories"],
  });
}

export function useBrands() {
  return useQuery<string[]>({
    queryKey: ["/api/brands"],
  });
}
