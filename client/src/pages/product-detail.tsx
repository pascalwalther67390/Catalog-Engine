import { useParams, Link } from "wouter";
import { ArrowLeft, Star, Truck, Shield, RotateCcw, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { Skeleton } from "@/components/ui/skeleton";
import { ProductCard } from "@/components/product-card";
import { useProduct, useRecommendations } from "@/hooks/use-products";
import { useEffect } from "react";

export default function ProductDetail() {
  const params = useParams<{ id: string }>();
  const productId = parseInt(params.id || "0");
  const { data: product, isLoading } = useProduct(productId);
  const { data: recommendations } = useRecommendations(productId);

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [productId]);

  useEffect(() => {
    if (product) {
      const viewed = JSON.parse(localStorage.getItem("viewedProducts") || "[]") as number[];
      const updated = [productId, ...viewed.filter((id) => id !== productId)].slice(0, 20);
      localStorage.setItem("viewedProducts", JSON.stringify(updated));
    }
  }, [product, productId]);

  if (isLoading) {
    return (
      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <Skeleton className="mb-6 h-8 w-32" />
        <div className="grid gap-8 lg:grid-cols-2">
          <Skeleton className="aspect-square rounded-lg" />
          <div className="space-y-4">
            <Skeleton className="h-4 w-24" />
            <Skeleton className="h-8 w-full" />
            <Skeleton className="h-4 w-32" />
            <Skeleton className="h-10 w-40" />
            <Skeleton className="h-24 w-full" />
          </div>
        </div>
      </div>
    );
  }

  if (!product) {
    return (
      <div className="flex flex-col items-center justify-center py-20 text-center">
        <h2 className="text-xl font-semibold">Product not found</h2>
        <p className="mt-2 text-muted-foreground">The product you're looking for doesn't exist.</p>
        <Link href="/">
          <Button className="mt-4" data-testid="button-back-home">Back to Home</Button>
        </Link>
      </div>
    );
  }

  const discount = product.originalPrice
    ? Math.round((1 - Number(product.price) / Number(product.originalPrice)) * 100)
    : 0;

  return (
    <div className="min-h-screen bg-background">
      <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
        <nav className="mb-6 flex items-center gap-2 text-sm text-muted-foreground">
          <Link href="/">
            <span className="hover:underline cursor-pointer" data-testid="link-breadcrumb-home">Home</span>
          </Link>
          <ChevronRight className="h-3 w-3" />
          <span className="hover:underline cursor-pointer">{product.category}</span>
          <ChevronRight className="h-3 w-3" />
          <span className="text-foreground">{product.name}</span>
        </nav>

        <div className="grid gap-8 lg:grid-cols-2">
          <div className="relative aspect-square rounded-lg bg-muted/50 flex items-center justify-center p-8 lg:p-16">
            <img
              src={product.image}
              alt={product.name}
              className="h-full w-full object-contain"
              data-testid="img-product-detail"
            />
            <div className="absolute top-4 left-4 flex flex-col gap-2">
              {discount > 0 && (
                <Badge variant="destructive">-{discount}%</Badge>
              )}
              {product.featured && (
                <Badge>Featured</Badge>
              )}
            </div>
          </div>

          <div className="flex flex-col gap-5">
            <div>
              <div className="flex items-center gap-2 mb-2">
                <span className="text-sm text-muted-foreground">{product.brand}</span>
                <span className="text-sm text-muted-foreground">&middot;</span>
                <span className="text-sm text-muted-foreground">{product.category}</span>
              </div>
              <h1 className="text-2xl font-bold tracking-tight sm:text-3xl" data-testid="text-product-detail-name">
                {product.name}
              </h1>
            </div>

            <div className="flex items-center gap-3">
              <div className="flex items-center gap-1">
                {Array.from({ length: 5 }).map((_, i) => (
                  <Star
                    key={i}
                    className={`h-4 w-4 ${
                      i < Math.floor(Number(product.rating))
                        ? "fill-amber-400 text-amber-400"
                        : i < Number(product.rating)
                        ? "fill-amber-400/50 text-amber-400"
                        : "fill-muted text-muted"
                    }`}
                  />
                ))}
              </div>
              <span className="text-sm font-medium">{product.rating}</span>
              <span className="text-sm text-muted-foreground">
                ({product.reviewCount.toLocaleString()} reviews)
              </span>
            </div>

            <div className="flex items-baseline gap-3">
              <span className="text-3xl font-bold" data-testid="text-product-detail-price">
                ${Number(product.price).toFixed(2)}
              </span>
              {product.originalPrice && (
                <>
                  <span className="text-lg text-muted-foreground line-through">
                    ${Number(product.originalPrice).toFixed(2)}
                  </span>
                  <Badge variant="destructive" className="text-xs">
                    Save ${(Number(product.originalPrice) - Number(product.price)).toFixed(2)}
                  </Badge>
                </>
              )}
            </div>

            <Separator />

            <div>
              <h3 className="mb-2 text-sm font-medium">Description</h3>
              <p className="text-sm leading-relaxed text-muted-foreground" data-testid="text-product-description">
                {product.description}
              </p>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {product.tags.map((tag) => (
                <Badge key={tag} variant="secondary" className="text-xs">
                  {tag}
                </Badge>
              ))}
            </div>

            <Separator />

            <div className="flex items-center gap-2">
              {product.inStock ? (
                <Badge variant="secondary" className="text-emerald-600 dark:text-emerald-400">
                  In Stock
                </Badge>
              ) : (
                <Badge variant="secondary" className="text-destructive">
                  Out of Stock
                </Badge>
              )}
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div className="flex items-center gap-3 rounded-md border p-3">
                <Truck className="h-5 w-5 text-muted-foreground shrink-0" />
                <div>
                  <p className="text-xs font-medium">Free Shipping</p>
                  <p className="text-xs text-muted-foreground">Orders over $50</p>
                </div>
              </div>
              <div className="flex items-center gap-3 rounded-md border p-3">
                <Shield className="h-5 w-5 text-muted-foreground shrink-0" />
                <div>
                  <p className="text-xs font-medium">2 Year Warranty</p>
                  <p className="text-xs text-muted-foreground">Full coverage</p>
                </div>
              </div>
              <div className="flex items-center gap-3 rounded-md border p-3">
                <RotateCcw className="h-5 w-5 text-muted-foreground shrink-0" />
                <div>
                  <p className="text-xs font-medium">30-Day Returns</p>
                  <p className="text-xs text-muted-foreground">Hassle-free</p>
                </div>
              </div>
            </div>
          </div>
        </div>

        {recommendations && recommendations.length > 0 && (
          <section className="mt-16">
            <Separator className="mb-8" />
            <h2 className="mb-6 text-xl font-bold" data-testid="text-recommendations-heading">
              You May Also Like
            </h2>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {recommendations.map((rec) => (
                <ProductCard key={rec.id} product={rec} />
              ))}
            </div>
          </section>
        )}
      </div>
    </div>
  );
}
