import { useParams, Link } from "wouter";
import { ArrowLeft, Star, Truck, Shield, RotateCcw, ChevronRight, ExternalLink, Package, Eye, Weight, Ruler, BarChart3, Box, ShoppingCart, Tag, Calendar, Layers, Settings, Info, ImageIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ProductCard } from "@/components/product-card";
import { useProduct, useRecommendations } from "@/hooks/use-products";
import { useEffect } from "react";

function InfoRow({ label, value, testId }: { label: string; value: string | number | null | undefined; testId?: string }) {
  if (value === null || value === undefined || value === "") return null;
  return (
    <div className="flex items-start justify-between gap-4 py-2 border-b border-border/50 last:border-0">
      <span className="text-sm text-muted-foreground shrink-0">{label}</span>
      <span className="text-sm font-medium text-right" data-testid={testId}>{String(value)}</span>
    </div>
  );
}

function BoolRow({ label, value, testId }: { label: string; value: boolean | null | undefined; testId?: string }) {
  if (value === null || value === undefined) return null;
  return (
    <div className="flex items-center justify-between gap-4 py-2 border-b border-border/50 last:border-0">
      <span className="text-sm text-muted-foreground">{label}</span>
      <Badge variant={value ? "default" : "secondary"} className="text-xs" data-testid={testId}>
        {value ? "Oui" : "Non"}
      </Badge>
    </div>
  );
}

function SectionCard({ title, icon: Icon, children }: { title: string; icon: any; children: React.ReactNode }) {
  return (
    <Card className="p-4">
      <div className="flex items-center gap-2 mb-3">
        <Icon className="h-4 w-4 text-primary" />
        <h3 className="text-sm font-semibold">{title}</h3>
      </div>
      {children}
    </Card>
  );
}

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
        <h2 className="text-xl font-semibold">Produit introuvable</h2>
        <p className="mt-2 text-muted-foreground">Le produit recherché n'existe pas.</p>
        <Link href="/">
          <Button className="mt-4" data-testid="button-back-home">Retour à l'accueil</Button>
        </Link>
      </div>
    );
  }

  const discount = product.originalPrice
    ? Math.round((1 - Number(product.price) / Number(product.originalPrice)) * 100)
    : 0;

  const wcCategories = (product.wcCategories as Array<{ id: number; name: string; slug: string }>) || [];
  const attributes = (product.attributes as Array<{ id: number; name: string; slug: string; options: string[] }>) || [];
  const defaultAttributes = (product.defaultAttributes as Array<{ id: number; name: string; option: string }>) || [];
  const galleryImages = (product.galleryImages as Array<{ id: number; src: string; name: string; alt: string }>) || [];
  const variations = product.variations || [];
  const relatedIds = product.relatedIds || [];
  const upsellIds = product.upsellIds || [];
  const crossSellIds = product.crossSellIds || [];

  const hasDimensions = product.dimensionLength || product.dimensionWidth || product.dimensionHeight;
  const hasShippingInfo = product.weight || hasDimensions || product.shippingClass;
  const hasTaxInfo = product.taxStatus || product.taxClass;
  const hasWcMeta = product.wcProductId || product.slug || product.permalink;

  return (
    <div className="min-h-screen bg-background">
      <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
        <nav className="mb-6 flex items-center gap-2 text-sm text-muted-foreground">
          <Link href="/">
            <span className="hover:underline cursor-pointer" data-testid="link-breadcrumb-home">Accueil</span>
          </Link>
          <ChevronRight className="h-3 w-3" />
          <span className="hover:underline cursor-pointer">{product.category}</span>
          <ChevronRight className="h-3 w-3" />
          <span className="text-foreground">{product.name}</span>
        </nav>

        <div className="grid gap-8 lg:grid-cols-2">
          <div>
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
                  <Badge data-testid="badge-featured">Vedette</Badge>
                )}
                {product.onSale && (
                  <Badge variant="destructive" data-testid="badge-on-sale">En promo</Badge>
                )}
                {product.status === "draft" && (
                  <Badge variant="secondary" data-testid="badge-draft">Brouillon</Badge>
                )}
              </div>
            </div>

            {galleryImages.length > 0 && (
              <div className="mt-4 grid grid-cols-4 gap-2">
                {galleryImages.map((img) => (
                  <div key={img.id} className="aspect-square rounded-md bg-muted/50 overflow-hidden">
                    <img
                      src={img.src}
                      alt={img.alt || img.name}
                      className="h-full w-full object-cover"
                      data-testid={`img-gallery-${img.id}`}
                    />
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="flex flex-col gap-5">
            <div>
              <div className="flex items-center gap-2 mb-2 flex-wrap">
                <span className="text-sm text-muted-foreground" data-testid="text-product-brand">{product.brand}</span>
                {product.brand !== "Unknown" && <span className="text-sm text-muted-foreground">&middot;</span>}
                <span className="text-sm text-muted-foreground">{product.category}</span>
                {product.productType && (
                  <>
                    <span className="text-sm text-muted-foreground">&middot;</span>
                    <Badge variant="outline" className="text-xs capitalize" data-testid="badge-product-type">{product.productType}</Badge>
                  </>
                )}
              </div>
              <h1 className="text-2xl font-bold tracking-tight sm:text-3xl" data-testid="text-product-detail-name">
                {product.name}
              </h1>
              {product.sku && (
                <p className="text-xs text-muted-foreground mt-1" data-testid="text-sku">SKU: {product.sku}</p>
              )}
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
                ({product.reviewCount.toLocaleString()} avis)
              </span>
              {product.totalSales !== null && product.totalSales !== undefined && product.totalSales > 0 && (
                <>
                  <span className="text-sm text-muted-foreground">&middot;</span>
                  <span className="text-sm text-muted-foreground" data-testid="text-total-sales">
                    {product.totalSales} ventes
                  </span>
                </>
              )}
            </div>

            <div className="flex items-baseline gap-3">
              <span className="text-3xl font-bold" data-testid="text-product-detail-price">
                {Number(product.price).toFixed(2)} &euro;
              </span>
              {product.originalPrice && (
                <>
                  <span className="text-lg text-muted-foreground line-through">
                    {Number(product.originalPrice).toFixed(2)} &euro;
                  </span>
                  <Badge variant="destructive" className="text-xs">
                    -{(Number(product.originalPrice) - Number(product.price)).toFixed(2)} &euro;
                  </Badge>
                </>
              )}
            </div>

            <Separator />

            <div className="flex items-center gap-2 flex-wrap">
              {product.inStock ? (
                <Badge variant="secondary" className="text-emerald-600 dark:text-emerald-400" data-testid="badge-stock">
                  En stock
                </Badge>
              ) : (
                <Badge variant="secondary" className="text-destructive" data-testid="badge-stock">
                  Rupture de stock
                </Badge>
              )}
              {product.stockQuantity !== null && product.stockQuantity !== undefined && (
                <span className="text-sm text-muted-foreground" data-testid="text-stock-qty">
                  ({product.stockQuantity} disponible{product.stockQuantity > 1 ? "s" : ""})
                </span>
              )}
              {!product.purchasable && (
                <Badge variant="secondary" className="text-amber-600" data-testid="badge-not-purchasable">Non achetable</Badge>
              )}
            </div>

            {wcCategories.length > 0 && (
              <div>
                <h3 className="mb-2 text-sm font-medium">Catégories</h3>
                <div className="flex flex-wrap gap-1.5">
                  {wcCategories.map((cat) => (
                    <Badge key={cat.id} variant="outline" className="text-xs" data-testid={`badge-category-${cat.id}`}>
                      {cat.name}
                    </Badge>
                  ))}
                </div>
              </div>
            )}

            {product.tags.length > 0 && (
              <div>
                <h3 className="mb-2 text-sm font-medium">Tags</h3>
                <div className="flex flex-wrap gap-1.5">
                  {product.tags.map((tag) => (
                    <Badge key={tag} variant="secondary" className="text-xs" data-testid={`badge-tag-${tag}`}>
                      {tag}
                    </Badge>
                  ))}
                </div>
              </div>
            )}

            {attributes.length > 0 && (
              <div>
                <h3 className="mb-2 text-sm font-medium">Attributs / Variantes</h3>
                <div className="space-y-3">
                  {attributes.map((attr) => (
                    <div key={attr.id} className="rounded-md border p-3">
                      <p className="text-sm font-medium mb-1.5" data-testid={`text-attr-name-${attr.id}`}>{attr.name}</p>
                      <div className="flex flex-wrap gap-1.5">
                        {attr.options.map((opt) => {
                          const isDefault = defaultAttributes.some(
                            (da) => da.id === attr.id && da.option === opt
                          );
                          return (
                            <Badge
                              key={opt}
                              variant={isDefault ? "default" : "outline"}
                              className="text-xs"
                              data-testid={`badge-attr-option-${attr.id}-${opt}`}
                            >
                              {opt}
                            </Badge>
                          );
                        })}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {product.permalink && (
              <a
                href={product.permalink}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 text-sm text-primary hover:underline"
                data-testid="link-wc-permalink"
              >
                <ExternalLink className="h-3.5 w-3.5" />
                Voir sur WooCommerce
              </a>
            )}
          </div>
        </div>

        <div className="mt-10">
          <Tabs defaultValue="description" className="w-full">
            <TabsList className="w-full justify-start" data-testid="tabs-product-info">
              <TabsTrigger value="description" data-testid="tab-description">Description</TabsTrigger>
              {product.shortDescription && (
                <TabsTrigger value="short-description" data-testid="tab-short-desc">Résumé</TabsTrigger>
              )}
              <TabsTrigger value="details" data-testid="tab-details">Détails</TabsTrigger>
              {(hasShippingInfo || hasTaxInfo) && (
                <TabsTrigger value="shipping" data-testid="tab-shipping">Livraison & Taxes</TabsTrigger>
              )}
              {hasWcMeta && (
                <TabsTrigger value="wc-meta" data-testid="tab-wc-meta">WooCommerce</TabsTrigger>
              )}
            </TabsList>

            <TabsContent value="description" className="mt-6">
              <Card className="p-6">
                <div
                  className="prose prose-sm dark:prose-invert max-w-none text-sm leading-relaxed text-muted-foreground"
                  dangerouslySetInnerHTML={{ __html: product.description }}
                  data-testid="text-product-description"
                />
              </Card>
            </TabsContent>

            {product.shortDescription && (
              <TabsContent value="short-description" className="mt-6">
                <Card className="p-6">
                  <div
                    className="prose prose-sm dark:prose-invert max-w-none text-sm leading-relaxed text-muted-foreground"
                    dangerouslySetInnerHTML={{ __html: product.shortDescription }}
                    data-testid="text-product-short-description"
                  />
                </Card>
              </TabsContent>
            )}

            <TabsContent value="details" className="mt-6">
              <div className="grid gap-4 md:grid-cols-2">
                <SectionCard title="Informations produit" icon={Info}>
                  <InfoRow label="Nom" value={product.name} testId="detail-name" />
                  <InfoRow label="SKU" value={product.sku} testId="detail-sku" />
                  <InfoRow label="Type" value={product.productType} testId="detail-type" />
                  <InfoRow label="Statut" value={product.status} testId="detail-status" />
                  <InfoRow label="Visibilité" value={product.catalogVisibility} testId="detail-visibility" />
                  <InfoRow label="Slug" value={product.slug} testId="detail-slug" />
                  <InfoRow label="Ordre du menu" value={product.menuOrder} testId="detail-menu-order" />
                  {product.parentId ? <InfoRow label="Produit parent (ID)" value={product.parentId} testId="detail-parent" /> : null}
                </SectionCard>

                <SectionCard title="Prix & Stock" icon={ShoppingCart}>
                  <InfoRow label="Prix" value={product.price ? `${Number(product.price).toFixed(2)} €` : null} testId="detail-price" />
                  <InfoRow label="Prix barré" value={product.originalPrice ? `${Number(product.originalPrice).toFixed(2)} €` : null} testId="detail-original-price" />
                  <BoolRow label="En promo" value={product.onSale} testId="detail-on-sale" />
                  <BoolRow label="En stock" value={product.inStock} testId="detail-in-stock" />
                  <BoolRow label="Gestion de stock" value={product.manageStock} testId="detail-manage-stock" />
                  <InfoRow label="Quantité en stock" value={product.stockQuantity} testId="detail-stock-qty" />
                  <InfoRow label="Réapprovisionnement" value={product.backorders === "no" ? "Non" : product.backorders === "yes" ? "Oui" : product.backorders} testId="detail-backorders" />
                  <BoolRow label="Vente individuelle" value={product.soldIndividually} testId="detail-sold-individually" />
                  <BoolRow label="Achetable" value={product.purchasable} testId="detail-purchasable" />
                  <InfoRow label="Total des ventes" value={product.totalSales} testId="detail-total-sales" />
                </SectionCard>

                <SectionCard title="Statistiques" icon={BarChart3}>
                  <InfoRow label="Note moyenne" value={product.rating ? `${product.rating} / 5` : null} testId="detail-rating" />
                  <InfoRow label="Nombre d'avis" value={product.reviewCount} testId="detail-review-count" />
                  <InfoRow label="Ventes totales" value={product.totalSales} testId="detail-sales" />
                  <BoolRow label="Produit vedette" value={product.featured} testId="detail-featured" />
                  <BoolRow label="Virtuel" value={product.virtual} testId="detail-virtual" />
                  <BoolRow label="Téléchargeable" value={product.downloadable} testId="detail-downloadable" />
                </SectionCard>

                {variations.length > 0 && (
                  <SectionCard title={`Variations (${variations.length})`} icon={Layers}>
                    <div className="flex flex-wrap gap-1.5">
                      {variations.map((vId: number) => (
                        <Badge key={vId} variant="outline" className="text-xs" data-testid={`badge-variation-${vId}`}>
                          #{vId}
                        </Badge>
                      ))}
                    </div>
                  </SectionCard>
                )}

                {(relatedIds.length > 0 || upsellIds.length > 0 || crossSellIds.length > 0) && (
                  <SectionCard title="Liens produits" icon={Tag}>
                    {relatedIds.length > 0 && (
                      <div className="mb-3">
                        <p className="text-xs text-muted-foreground mb-1">Produits liés</p>
                        <div className="flex flex-wrap gap-1">
                          {relatedIds.map((rid: number) => (
                            <Badge key={rid} variant="outline" className="text-xs" data-testid={`badge-related-${rid}`}>WC #{rid}</Badge>
                          ))}
                        </div>
                      </div>
                    )}
                    {upsellIds.length > 0 && (
                      <div className="mb-3">
                        <p className="text-xs text-muted-foreground mb-1">Ventes incitatives</p>
                        <div className="flex flex-wrap gap-1">
                          {upsellIds.map((uid: number) => (
                            <Badge key={uid} variant="outline" className="text-xs" data-testid={`badge-upsell-${uid}`}>WC #{uid}</Badge>
                          ))}
                        </div>
                      </div>
                    )}
                    {crossSellIds.length > 0 && (
                      <div>
                        <p className="text-xs text-muted-foreground mb-1">Ventes croisées</p>
                        <div className="flex flex-wrap gap-1">
                          {crossSellIds.map((cid: number) => (
                            <Badge key={cid} variant="outline" className="text-xs" data-testid={`badge-cross-sell-${cid}`}>WC #{cid}</Badge>
                          ))}
                        </div>
                      </div>
                    )}
                  </SectionCard>
                )}
              </div>
            </TabsContent>

            {(hasShippingInfo || hasTaxInfo) && (
              <TabsContent value="shipping" className="mt-6">
                <div className="grid gap-4 md:grid-cols-2">
                  {hasShippingInfo && (
                    <SectionCard title="Livraison" icon={Truck}>
                      <InfoRow label="Poids" value={product.weight ? `${product.weight} kg` : null} testId="detail-weight" />
                      {hasDimensions && (
                        <>
                          <InfoRow label="Longueur" value={product.dimensionLength ? `${product.dimensionLength} cm` : null} testId="detail-length" />
                          <InfoRow label="Largeur" value={product.dimensionWidth ? `${product.dimensionWidth} cm` : null} testId="detail-width" />
                          <InfoRow label="Hauteur" value={product.dimensionHeight ? `${product.dimensionHeight} cm` : null} testId="detail-height" />
                        </>
                      )}
                      <InfoRow label="Classe d'expédition" value={product.shippingClass || null} testId="detail-shipping-class" />
                    </SectionCard>
                  )}
                  {hasTaxInfo && (
                    <SectionCard title="Taxes" icon={Settings}>
                      <InfoRow label="Statut fiscal" value={product.taxStatus === "taxable" ? "Taxable" : product.taxStatus === "none" ? "Non taxable" : product.taxStatus} testId="detail-tax-status" />
                      <InfoRow label="Classe de taxe" value={product.taxClass || "Standard"} testId="detail-tax-class" />
                    </SectionCard>
                  )}
                </div>
              </TabsContent>
            )}

            {hasWcMeta && (
              <TabsContent value="wc-meta" className="mt-6">
                <div className="grid gap-4 md:grid-cols-2">
                  <SectionCard title="Identifiants WooCommerce" icon={Box}>
                    <InfoRow label="ID WooCommerce" value={product.wcProductId} testId="detail-wc-id" />
                    <InfoRow label="ID média image" value={product.wcImageMediaId} testId="detail-wc-media-id" />
                    <InfoRow label="Hash image" value={product.imageHash} testId="detail-image-hash" />
                    <InfoRow label="Slug" value={product.slug} testId="detail-wc-slug" />
                    {product.permalink && (
                      <div className="flex items-start justify-between gap-4 py-2 border-b border-border/50 last:border-0">
                        <span className="text-sm text-muted-foreground shrink-0">Lien permanent</span>
                        <a
                          href={product.permalink}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-sm font-medium text-primary hover:underline truncate max-w-[200px]"
                          data-testid="detail-wc-permalink"
                        >
                          {product.permalink.replace(/^https?:\/\//, "")}
                        </a>
                      </div>
                    )}
                  </SectionCard>

                  <SectionCard title="Dates" icon={Calendar}>
                    <InfoRow
                      label="Créé dans WC"
                      value={product.wcDateCreated ? new Date(product.wcDateCreated).toLocaleDateString("fr-FR", { year: "numeric", month: "long", day: "numeric", hour: "2-digit", minute: "2-digit" }) : null}
                      testId="detail-wc-created"
                    />
                    <InfoRow
                      label="Modifié dans WC"
                      value={product.wcDateModified ? new Date(product.wcDateModified).toLocaleDateString("fr-FR", { year: "numeric", month: "long", day: "numeric", hour: "2-digit", minute: "2-digit" }) : null}
                      testId="detail-wc-modified"
                    />
                    <InfoRow
                      label="Dernière synchro"
                      value={product.lastSyncedAt ? new Date(product.lastSyncedAt).toLocaleDateString("fr-FR", { year: "numeric", month: "long", day: "numeric", hour: "2-digit", minute: "2-digit" }) : null}
                      testId="detail-last-synced"
                    />
                  </SectionCard>

                  {product.purchaseNote && (
                    <SectionCard title="Note d'achat" icon={Info}>
                      <p className="text-sm text-muted-foreground" data-testid="detail-purchase-note">{product.purchaseNote}</p>
                    </SectionCard>
                  )}
                </div>
              </TabsContent>
            )}
          </Tabs>
        </div>

        {recommendations && recommendations.length > 0 && (
          <section className="mt-16">
            <Separator className="mb-8" />
            <h2 className="mb-6 text-xl font-bold" data-testid="text-recommendations-heading">
              Vous aimerez aussi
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
