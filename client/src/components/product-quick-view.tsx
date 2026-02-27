import { Link } from "wouter";
import { Star, ExternalLink, X } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import type { Product } from "@shared/schema";

function stripHtml(html: string): string {
  const doc = new DOMParser().parseFromString(html, "text/html");
  return doc.body.textContent || "";
}

interface ProductQuickViewProps {
  product: Product | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function ProductQuickView({ product, open, onOpenChange }: ProductQuickViewProps) {
  if (!product) return null;

  const discount = product.originalPrice
    ? Math.round((1 - Number(product.price) / Number(product.originalPrice)) * 100)
    : 0;

  const descriptionText = stripHtml(product.shortDescription || product.description);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl p-0 gap-0">
        <DialogHeader className="sr-only">
          <DialogTitle>{product.name}</DialogTitle>
        </DialogHeader>
        <div className="flex flex-col sm:flex-row">
          <div className="relative aspect-square sm:w-1/2 bg-muted/50 flex items-center justify-center p-8 rounded-t-lg sm:rounded-l-lg sm:rounded-tr-none">
            <img
              src={product.image}
              alt={product.name}
              className="h-full w-full object-contain"
              data-testid="img-quickview-product"
            />
            {discount > 0 && (
              <Badge variant="destructive" className="absolute top-4 left-4 text-xs">
                -{discount}%
              </Badge>
            )}
          </div>

          <div className="flex flex-col gap-4 p-6 sm:w-1/2">
            <div>
              <p className="text-xs text-muted-foreground mb-1">{product.brand} &middot; {product.category}</p>
              <h2 className="text-lg font-semibold leading-tight" data-testid="text-quickview-name">
                {product.name}
              </h2>
            </div>

            <div className="flex items-center gap-2">
              <div className="flex items-center">
                {Array.from({ length: 5 }).map((_, i) => (
                  <Star
                    key={i}
                    className={`h-3.5 w-3.5 ${
                      i < Math.floor(Number(product.rating))
                        ? "fill-amber-400 text-amber-400"
                        : "fill-muted text-muted"
                    }`}
                  />
                ))}
              </div>
              <span className="text-sm text-muted-foreground">
                {product.rating} ({product.reviewCount.toLocaleString()} avis)
              </span>
            </div>

            <div className="flex items-baseline gap-2">
              <span className="text-2xl font-bold" data-testid="text-quickview-price">
                {Number(product.price).toFixed(2)} &euro;
              </span>
              {product.originalPrice && (
                <span className="text-sm text-muted-foreground line-through">
                  {Number(product.originalPrice).toFixed(2)} &euro;
                </span>
              )}
            </div>

            <Separator />

            <p className="text-sm text-muted-foreground leading-relaxed line-clamp-4" data-testid="text-quickview-description">
              {descriptionText}
            </p>

            <div className="flex flex-wrap gap-1">
              {product.tags.map((tag) => (
                <Badge key={tag} variant="secondary" className="text-xs">
                  {tag}
                </Badge>
              ))}
            </div>

            <div className="mt-auto flex items-center gap-2">
              {product.inStock ? (
                <Badge variant="secondary" className="text-xs text-emerald-600 dark:text-emerald-400">
                  En stock
                </Badge>
              ) : (
                <Badge variant="secondary" className="text-xs text-destructive">
                  Rupture de stock
                </Badge>
              )}
            </div>

            <Link href={`/product/${product.id}`}>
              <Button className="w-full" onClick={() => onOpenChange(false)} data-testid="button-view-details">
                Voir les détails
                <ExternalLink className="ml-2 h-4 w-4" />
              </Button>
            </Link>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
