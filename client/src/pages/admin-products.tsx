import { useState, useRef, lazy, Suspense } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Link } from "wouter";
import { Plus, Pencil, Trash2, Search, ChevronDown, ChevronUp, ExternalLink, X, ImageIcon, Upload, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { Skeleton } from "@/components/ui/skeleton";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { useToast } from "@/hooks/use-toast";
import { apiRequest, queryClient } from "@/lib/queryClient";
import type { Product } from "@shared/schema";
const HtmlEditor = lazy(() => import("@/components/html-editor"));

interface ProductFormData {
  name: string;
  description: string;
  shortDescription: string;
  price: string;
  originalPrice: string;
  category: string;
  brand: string;
  image: string;
  sku: string;
  inStock: boolean;
  featured: boolean;
  tags: string;
  weight: string;
  status: string;
}

const emptyForm: ProductFormData = {
  name: "",
  description: "",
  shortDescription: "",
  price: "",
  originalPrice: "",
  category: "",
  brand: "",
  image: "",
  sku: "",
  inStock: true,
  featured: false,
  tags: "",
  weight: "",
  status: "publish",
};

function productToForm(p: Product): ProductFormData {
  return {
    name: p.name,
    description: p.description,
    shortDescription: p.shortDescription || "",
    price: String(p.price),
    originalPrice: p.originalPrice ? String(p.originalPrice) : "",
    category: p.category,
    brand: p.brand,
    image: p.image,
    sku: p.sku || "",
    inStock: p.inStock,
    featured: p.featured,
    tags: (p.tags || []).join(", "),
    weight: p.weight || "",
    status: p.status || "publish",
  };
}

function formToPayload(form: ProductFormData) {
  return {
    name: form.name,
    description: form.description,
    shortDescription: form.shortDescription,
    price: form.price,
    originalPrice: form.originalPrice || null,
    category: form.category,
    brand: form.brand,
    image: form.image || "/images/placeholder.png",
    sku: form.sku || null,
    inStock: form.inStock,
    featured: form.featured,
    tags: form.tags ? form.tags.split(",").map((t) => t.trim()).filter(Boolean) : [],
    weight: form.weight || null,
    status: form.status,
    rating: "0",
    reviewCount: 0,
  };
}

export default function AdminProducts() {
  const { toast } = useToast();
  const [search, setSearch] = useState("");
  const [formOpen, setFormOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [deletingProduct, setDeletingProduct] = useState<Product | null>(null);
  const [form, setForm] = useState<ProductFormData>(emptyForm);
  const [uploading, setUploading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const { data: products, isLoading } = useQuery<Product[]>({
    queryKey: ["/api/products"],
  });

  const createMutation = useMutation({
    mutationFn: async (data: ReturnType<typeof formToPayload>) => {
      const res = await apiRequest("POST", "/api/products", data);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/products"] });
      queryClient.invalidateQueries({ queryKey: ["/api/categories"] });
      queryClient.invalidateQueries({ queryKey: ["/api/brands"] });
      setFormOpen(false);
      toast({ title: "Produit créé", description: "Le produit a été ajouté au catalogue." });
    },
    onError: (err: Error) => {
      toast({ title: "Erreur", description: err.message, variant: "destructive" });
    },
  });

  const updateMutation = useMutation({
    mutationFn: async ({ id, data }: { id: number; data: ReturnType<typeof formToPayload> }) => {
      const res = await apiRequest("PUT", `/api/products/${id}`, data);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/products"] });
      queryClient.invalidateQueries({ queryKey: ["/api/categories"] });
      queryClient.invalidateQueries({ queryKey: ["/api/brands"] });
      setFormOpen(false);
      setEditingProduct(null);
      toast({ title: "Produit modifié", description: "Les modifications ont été enregistrées." });
    },
    onError: (err: Error) => {
      toast({ title: "Erreur", description: err.message, variant: "destructive" });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: number) => {
      await apiRequest("DELETE", `/api/products/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/products"] });
      queryClient.invalidateQueries({ queryKey: ["/api/categories"] });
      queryClient.invalidateQueries({ queryKey: ["/api/brands"] });
      setDeleteOpen(false);
      setDeletingProduct(null);
      toast({ title: "Produit supprimé", description: "Le produit a été retiré du catalogue." });
    },
    onError: (err: Error) => {
      toast({ title: "Erreur", description: err.message, variant: "destructive" });
    },
  });

  const openCreate = () => {
    setEditingProduct(null);
    setForm(emptyForm);
    setFormOpen(true);
  };

  const openEdit = (product: Product) => {
    setEditingProduct(product);
    setForm(productToForm(product));
    setFormOpen(true);
  };

  const openDelete = (product: Product) => {
    setDeletingProduct(product);
    setDeleteOpen(true);
  };

  const handleSubmit = () => {
    if (!form.name || !form.price || !form.category || !form.brand) {
      toast({ title: "Champs requis", description: "Nom, prix, catégorie et marque sont obligatoires.", variant: "destructive" });
      return;
    }
    const payload = formToPayload(form);
    if (editingProduct) {
      updateMutation.mutate({ id: editingProduct.id, data: payload });
    } else {
      createMutation.mutate(payload);
    }
  };

  const filtered = (products || []).filter((p) => {
    if (!search) return true;
    const q = search.toLowerCase();
    return (
      p.name.toLowerCase().includes(q) ||
      p.category.toLowerCase().includes(q) ||
      p.brand.toLowerCase().includes(q) ||
      (p.sku || "").toLowerCase().includes(q)
    );
  });

  const updateField = (field: keyof ProductFormData, value: string | boolean) => {
    setForm((prev) => ({ ...prev, [field]: value }));
  };

  const handleImageUpload = async (file: File) => {
    setUploading(true);
    try {
      if (editingProduct) {
        const fd = new FormData();
        fd.append("image", file);
        const res = await fetch(`/api/products/${editingProduct.id}/upload-image`, { method: "POST", body: fd });
        if (!res.ok) {
          const err = await res.json();
          throw new Error(err.message);
        }
        const data = await res.json();
        updateField("image", data.image);
        queryClient.invalidateQueries({ queryKey: ["/api/products"] });
        toast({ title: "Image mise à jour", description: "La nouvelle image a été enregistrée." });
      } else {
        const fd = new FormData();
        fd.append("image", file);
        const res = await fetch("/api/upload-image", { method: "POST", body: fd });
        if (!res.ok) {
          const err = await res.json();
          throw new Error(err.message);
        }
        const data = await res.json();
        updateField("image", data.image);
        toast({ title: "Image chargée", description: "L'image sera associée au produit à la création." });
      }
    } catch (err: any) {
      toast({ title: "Erreur d'upload", description: err.message, variant: "destructive" });
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
      <div className="flex items-center justify-between gap-4 mb-6">
        <div>
          <h1 className="text-2xl font-bold" data-testid="text-admin-title">Gestion des produits</h1>
          <p className="text-sm text-muted-foreground mt-1">
            {products?.length || 0} produit{(products?.length || 0) > 1 ? "s" : ""} dans le catalogue
          </p>
        </div>
        <Button onClick={openCreate} data-testid="button-create-product">
          <Plus className="mr-2 h-4 w-4" />
          Nouveau produit
        </Button>
      </div>

      <div className="relative mb-4">
        <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          type="search"
          placeholder="Rechercher par nom, catégorie, marque ou SKU..."
          className="pl-10"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          data-testid="input-admin-search"
        />
      </div>

      {isLoading ? (
        <div className="space-y-3">
          {Array.from({ length: 5 }).map((_, i) => (
            <Skeleton key={i} className="h-20 w-full rounded-lg" />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <Card className="p-12 text-center">
          <p className="text-muted-foreground" data-testid="text-no-products">Aucun produit trouvé.</p>
        </Card>
      ) : (
        <div className="space-y-2">
          {filtered.map((product) => (
            <Card key={product.id} className="flex items-center gap-4 p-4" data-testid={`row-product-${product.id}`}>
              <div className="h-14 w-14 shrink-0 rounded-md bg-muted/50 overflow-hidden">
                {product.image ? (
                  <img src={product.image} alt={product.name} className="h-full w-full object-cover" />
                ) : (
                  <div className="h-full w-full flex items-center justify-center">
                    <ImageIcon className="h-6 w-6 text-muted-foreground" />
                  </div>
                )}
              </div>

              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2">
                  <p className="text-sm font-medium truncate" data-testid={`text-product-name-${product.id}`}>{product.name}</p>
                  {product.status === "draft" && <Badge variant="secondary" className="text-xs">Brouillon</Badge>}
                  {product.featured && <Badge className="text-xs">Vedette</Badge>}
                </div>
                <p className="text-xs text-muted-foreground mt-0.5">
                  {product.category} &middot; {product.brand}
                  {product.sku && <> &middot; SKU: {product.sku}</>}
                  {product.wcProductId && <> &middot; WC #{product.wcProductId}</>}
                </p>
              </div>

              <div className="text-right shrink-0">
                <p className="text-sm font-bold" data-testid={`text-price-${product.id}`}>{Number(product.price).toFixed(2)} &euro;</p>
                {!product.inStock && <Badge variant="secondary" className="text-xs text-destructive mt-1">Rupture</Badge>}
              </div>

              <div className="flex items-center gap-1 shrink-0">
                <Link href={`/product/${product.id}`}>
                  <Button size="icon" variant="ghost" data-testid={`button-view-${product.id}`}>
                    <ExternalLink className="h-4 w-4" />
                  </Button>
                </Link>
                <Button size="icon" variant="ghost" onClick={() => openEdit(product)} data-testid={`button-edit-${product.id}`}>
                  <Pencil className="h-4 w-4" />
                </Button>
                <Button size="icon" variant="ghost" className="text-destructive" onClick={() => openDelete(product)} data-testid={`button-delete-${product.id}`}>
                  <Trash2 className="h-4 w-4" />
                </Button>
              </div>
            </Card>
          ))}
        </div>
      )}

      <Dialog open={formOpen} onOpenChange={setFormOpen}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle data-testid="text-form-title">{editingProduct ? "Modifier le produit" : "Nouveau produit"}</DialogTitle>
            <DialogDescription>
              {editingProduct ? "Modifiez les informations du produit ci-dessous." : "Renseignez les informations du nouveau produit."}
            </DialogDescription>
          </DialogHeader>

          <div className="grid gap-4 py-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="name">Nom *</Label>
                <Input id="name" value={form.name} onChange={(e) => updateField("name", e.target.value)} data-testid="input-name" />
              </div>
              <div className="space-y-2">
                <Label htmlFor="sku">SKU</Label>
                <Input id="sku" value={form.sku} onChange={(e) => updateField("sku", e.target.value)} data-testid="input-sku" />
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="price">Prix *</Label>
                <Input id="price" type="number" step="0.01" min="0" value={form.price} onChange={(e) => updateField("price", e.target.value)} data-testid="input-price" />
              </div>
              <div className="space-y-2">
                <Label htmlFor="originalPrice">Prix barré</Label>
                <Input id="originalPrice" type="number" step="0.01" min="0" value={form.originalPrice} onChange={(e) => updateField("originalPrice", e.target.value)} data-testid="input-original-price" />
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="category">Catégorie *</Label>
                <Input id="category" value={form.category} onChange={(e) => updateField("category", e.target.value)} data-testid="input-category" />
              </div>
              <div className="space-y-2">
                <Label htmlFor="brand">Marque *</Label>
                <Input id="brand" value={form.brand} onChange={(e) => updateField("brand", e.target.value)} data-testid="input-brand" />
              </div>
            </div>

            <div className="space-y-2">
              <Label>Description</Label>
              <Suspense fallback={<Skeleton className="h-40 w-full rounded-md" />}>
                <HtmlEditor
                  value={form.description}
                  onChange={(val) => updateField("description", val)}
                  placeholder="Description du produit..."
                  data-testid="input-description"
                />
              </Suspense>
            </div>

            <div className="space-y-2">
              <Label>Description courte (résumé)</Label>
              <Suspense fallback={<Skeleton className="h-24 w-full rounded-md" />}>
                <HtmlEditor
                  value={form.shortDescription}
                  onChange={(val) => updateField("shortDescription", val)}
                  placeholder="Résumé du produit..."
                  data-testid="input-short-description"
                />
              </Suspense>
            </div>

            <div className="space-y-2">
              <Label>Image du produit</Label>
              <div className="flex items-start gap-4">
                <div className="relative h-28 w-28 shrink-0 rounded-lg border bg-muted/50 overflow-hidden flex items-center justify-center">
                  {form.image ? (
                    <img src={form.image} alt="Aperçu" className="h-full w-full object-cover" data-testid="img-preview" />
                  ) : (
                    <ImageIcon className="h-8 w-8 text-muted-foreground" />
                  )}
                  {uploading && (
                    <div className="absolute inset-0 bg-background/70 flex items-center justify-center">
                      <Loader2 className="h-6 w-6 animate-spin text-primary" />
                    </div>
                  )}
                </div>
                <div className="flex flex-col gap-2">
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (file) handleImageUpload(file);
                    }}
                    data-testid="input-file-image"
                  />
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={uploading}
                    onClick={() => fileInputRef.current?.click()}
                    data-testid="button-upload-image"
                  >
                    <Upload className="mr-2 h-4 w-4" />
                    {form.image ? "Remplacer l'image" : "Choisir une image"}
                  </Button>
                  {form.image && (
                    <p className="text-xs text-muted-foreground truncate max-w-[200px]" data-testid="text-image-path">{form.image}</p>
                  )}
                </div>
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="weight">Poids (kg)</Label>
              <Input id="weight" value={form.weight} onChange={(e) => updateField("weight", e.target.value)} data-testid="input-weight" />
            </div>

            <div className="space-y-2">
              <Label htmlFor="tags">Tags (séparés par des virgules)</Label>
              <Input id="tags" value={form.tags} onChange={(e) => updateField("tags", e.target.value)} placeholder="nougat, artisanal, alsace" data-testid="input-tags" />
            </div>

            <div className="grid gap-4 sm:grid-cols-3">
              <div className="space-y-2">
                <Label htmlFor="status">Statut</Label>
                <Select value={form.status} onValueChange={(v) => updateField("status", v)}>
                  <SelectTrigger data-testid="select-status">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="publish">Publié</SelectItem>
                    <SelectItem value="draft">Brouillon</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="flex items-center gap-3 pt-6">
                <Switch id="inStock" checked={form.inStock} onCheckedChange={(v) => updateField("inStock", v)} data-testid="switch-in-stock" />
                <Label htmlFor="inStock">En stock</Label>
              </div>
              <div className="flex items-center gap-3 pt-6">
                <Switch id="featured" checked={form.featured} onCheckedChange={(v) => updateField("featured", v)} data-testid="switch-featured" />
                <Label htmlFor="featured">Vedette</Label>
              </div>
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setFormOpen(false)} data-testid="button-cancel">Annuler</Button>
            <Button
              onClick={handleSubmit}
              disabled={createMutation.isPending || updateMutation.isPending}
              data-testid="button-save"
            >
              {(createMutation.isPending || updateMutation.isPending) ? "Enregistrement..." : editingProduct ? "Enregistrer" : "Créer"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={deleteOpen} onOpenChange={setDeleteOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle data-testid="text-delete-title">Supprimer le produit</DialogTitle>
            <DialogDescription>
              Voulez-vous vraiment supprimer <strong>{deletingProduct?.name}</strong> ? Cette action est irréversible.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleteOpen(false)} data-testid="button-cancel-delete">Annuler</Button>
            <Button
              variant="destructive"
              onClick={() => deletingProduct && deleteMutation.mutate(deletingProduct.id)}
              disabled={deleteMutation.isPending}
              data-testid="button-confirm-delete"
            >
              {deleteMutation.isPending ? "Suppression..." : "Supprimer"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
