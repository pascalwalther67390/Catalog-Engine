import { Link } from "wouter";
import { Star, Eye } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type { Product } from "@shared/schema";

interface ProductCardProps {
  product: Product;
  onQuickView?: (product: Product) => void;
}

export function ProductCard({ product, onQuickView }: ProductCardProps) {
  const discount = product.originalPrice
    ? Math.round((1 - Number(product.price) / Number(product.originalPrice)) * 100)
    : 0;

  return (
    <Card className="group relative flex flex-col" data-testid={`card-product-${product.id}`}>
      <Link href={`/product/${product.id}`}>
        <div className="relative aspect-square bg-muted/50 rounded-t-lg flex items-center justify-center p-6">
          <img
            src={product.image}
            alt={product.name}
            className="h-full w-full object-contain"
            data-testid={`img-product-${product.id}`}
          />

          <div className="absolute top-3 left-3 flex flex-col gap-1">
            {discount > 0 && (
              <Badge variant="destructive" className="text-xs">
                -{discount}%
              </Badge>
            )}
            {product.featured && (
              <Badge className="text-xs">Vedette</Badge>
            )}
          </div>

          {!product.inStock && (
            <div className="absolute inset-0 flex items-center justify-center rounded-t-lg bg-background/60 backdrop-blur-sm">
              <Badge variant="secondary" className="text-sm">Rupture de stock</Badge>
            </div>
          )}

          <div className="absolute top-3 right-3 invisible group-hover:visible">
            <Button
              size="icon"
              variant="secondary"
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                onQuickView?.(product);
              }}
              data-testid={`button-quickview-${product.id}`}
            >
              <Eye className="h-4 w-4" />
            </Button>
          </div>
        </div>
      </Link>

      <div className="flex flex-1 flex-col gap-2 p-4">
        <div className="flex items-center gap-1">
          <p className="text-xs text-muted-foreground">{product.brand}</p>
          <span className="text-xs text-muted-foreground">&middot;</span>
          <p className="text-xs text-muted-foreground">{product.category}</p>
        </div>

        <Link href={`/product/${product.id}`}>
          <h3 className="text-sm font-medium leading-tight line-clamp-2 hover:underline" data-testid={`text-product-name-${product.id}`}>
            {product.name}
          </h3>
        </Link>

        <div className="flex items-center gap-1">
          <div className="flex items-center">
            {Array.from({ length: 5 }).map((_, i) => (
              <Star
                key={i}
                className={`h-3 w-3 ${
                  i < Math.floor(Number(product.rating))
                    ? "fill-amber-400 text-amber-400"
                    : i < Number(product.rating)
                    ? "fill-amber-400/50 text-amber-400"
                    : "fill-muted text-muted"
                }`}
              />
            ))}
          </div>
          <span className="text-xs text-muted-foreground">({product.reviewCount.toLocaleString()})</span>
        </div>

        <div className="mt-auto flex items-baseline gap-2 pt-1">
          <span className="text-lg font-bold" data-testid={`text-price-${product.id}`}>
            {Number(product.price).toFixed(2)} &euro;
          </span>
          {product.originalPrice && (
            <span className="text-sm text-muted-foreground line-through">
              {Number(product.originalPrice).toFixed(2)} &euro;
            </span>
          )}
        </div>
      </div>
    </Card>
  );
}
