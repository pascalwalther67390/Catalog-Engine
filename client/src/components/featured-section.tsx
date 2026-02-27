import { ArrowRight, Sparkles } from "lucide-react";
import { Link } from "wouter";
import { Button } from "@/components/ui/button";
import { ProductCard } from "@/components/product-card";
import { Skeleton } from "@/components/ui/skeleton";
import { Card } from "@/components/ui/card";
import { useFeaturedProducts } from "@/hooks/use-products";
import type { Product } from "@shared/schema";

interface FeaturedSectionProps {
  onQuickView: (product: Product) => void;
}

export function FeaturedSection({ onQuickView }: FeaturedSectionProps) {
  const { data: featured, isLoading } = useFeaturedProducts();

  return (
    <section className="border-b bg-gradient-to-b from-primary/5 to-background">
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="mb-8 flex items-end justify-between gap-4">
          <div>
            <div className="mb-2 flex items-center gap-2">
              <Sparkles className="h-5 w-5 text-primary" />
              <span className="text-sm font-medium text-primary">Curated for You</span>
            </div>
            <h2 className="text-2xl font-bold tracking-tight sm:text-3xl" data-testid="text-featured-heading">
              Featured Products
            </h2>
            <p className="mt-1 text-muted-foreground">
              Handpicked selections from our best collections
            </p>
          </div>
        </div>

        {isLoading ? (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 3 }).map((_, i) => (
              <Card key={i} className="flex flex-col">
                <Skeleton className="aspect-square rounded-t-lg rounded-b-none" />
                <div className="flex flex-col gap-2 p-4">
                  <Skeleton className="h-3 w-20" />
                  <Skeleton className="h-4 w-full" />
                  <Skeleton className="h-3 w-24" />
                  <Skeleton className="h-5 w-16 mt-2" />
                </div>
              </Card>
            ))}
          </div>
        ) : featured && featured.length > 0 ? (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {featured.slice(0, 6).map((product) => (
              <ProductCard
                key={product.id}
                product={product}
                onQuickView={onQuickView}
              />
            ))}
          </div>
        ) : null}
      </div>
    </section>
  );
}
