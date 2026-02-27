import { useState, useEffect, useRef } from "react";
import { Link, useLocation } from "wouter";
import { Search, Sun, Moon, ShoppingBag, X, RefreshCw, Package } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useTheme } from "@/components/theme-provider";
import { useSearchProducts } from "@/hooks/use-products";
import type { Product } from "@shared/schema";

export function Header() {
  const { theme, toggleTheme } = useTheme();
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [location, setLocation] = useLocation();
  const { data: searchResults } = useSearchProducts(searchQuery);
  const searchRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (searchRef.current && !searchRef.current.contains(event.target as Node)) {
        setSearchOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  useEffect(() => {
    if (searchOpen && inputRef.current) {
      inputRef.current.focus();
    }
  }, [searchOpen]);

  const handleProductClick = (product: Product) => {
    setSearchOpen(false);
    setSearchQuery("");
    setLocation(`/product/${product.id}`);
  };

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (searchQuery.trim()) {
      setSearchOpen(false);
      setLocation(`/?search=${encodeURIComponent(searchQuery.trim())}`);
      setSearchQuery("");
    }
  };

  const isSync = location.startsWith("/admin/sync");
  const isAdminProducts = location.startsWith("/admin/products");

  return (
    <header className="sticky top-0 z-[9999] border-b bg-background/80 backdrop-blur-xl">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
        <Link href="/" data-testid="link-home">
          <div className="flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-md bg-primary">
              <ShoppingBag className="h-4 w-4 text-primary-foreground" />
            </div>
            <span className="text-lg font-semibold tracking-tight">Catalogue</span>
          </div>
        </Link>

        <div className="relative hidden flex-1 max-w-lg md:block" ref={searchRef}>
          <form onSubmit={handleSearchSubmit}>
            <div className="relative">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                ref={inputRef}
                type="search"
                placeholder="Search products, brands, categories..."
                className="pl-10 pr-4"
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setSearchOpen(true);
                }}
                onFocus={() => setSearchOpen(true)}
                data-testid="input-search"
              />
            </div>
          </form>

          {searchOpen && searchQuery.length > 1 && searchResults && searchResults.length > 0 && (
            <div className="absolute top-full left-0 right-0 mt-2 rounded-md border bg-popover p-2 shadow-lg">
              <div className="max-h-80 overflow-y-auto">
                {searchResults.slice(0, 6).map((product) => (
                  <button
                    key={product.id}
                    className="flex w-full items-center gap-3 rounded-md p-2 text-left hover-elevate active-elevate-2"
                    onClick={() => handleProductClick(product)}
                    data-testid={`search-result-${product.id}`}
                  >
                    <img
                      src={product.image}
                      alt={product.name}
                      className="h-10 w-10 rounded-md bg-muted object-cover"
                    />
                    <div className="flex-1 min-w-0">
                      <p className="truncate text-sm font-medium">{product.name}</p>
                      <p className="text-xs text-muted-foreground">{product.brand} &middot; {product.category}</p>
                    </div>
                    <span className="text-sm font-semibold">{Number(product.price).toFixed(2)} &euro;</span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {searchOpen && searchQuery.length > 1 && searchResults && searchResults.length === 0 && (
            <div className="absolute top-full left-0 right-0 mt-2 rounded-md border bg-popover p-6 shadow-lg text-center">
              <p className="text-sm text-muted-foreground">No products found for "{searchQuery}"</p>
            </div>
          )}
        </div>

        <div className="flex items-center gap-1">
          <Link href="/admin/products">
            <Button
              size="sm"
              variant={isAdminProducts ? "secondary" : "ghost"}
              data-testid="link-admin-products"
            >
              <Package className="mr-2 h-4 w-4" />
              <span className="hidden sm:inline">Produits</span>
            </Button>
          </Link>

          <Link href="/admin/sync">
            <Button
              size="sm"
              variant={isSync ? "secondary" : "ghost"}
              data-testid="link-admin-sync"
            >
              <RefreshCw className="mr-2 h-4 w-4" />
              <span className="hidden sm:inline">Sync WC</span>
            </Button>
          </Link>

          <Button
            size="icon"
            variant="ghost"
            className="md:hidden"
            onClick={() => setSearchOpen(!searchOpen)}
            data-testid="button-search-mobile"
          >
            {searchOpen ? <X className="h-4 w-4" /> : <Search className="h-4 w-4" />}
          </Button>

          <Button
            size="icon"
            variant="ghost"
            onClick={toggleTheme}
            data-testid="button-theme-toggle"
          >
            {theme === "dark" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </Button>
        </div>
      </div>

      {searchOpen && (
        <div className="border-t p-3 md:hidden" ref={searchRef}>
          <form onSubmit={handleSearchSubmit}>
            <div className="relative">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                type="search"
                placeholder="Search products..."
                className="pl-10"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                autoFocus
                data-testid="input-search-mobile"
              />
            </div>
          </form>
          {searchQuery.length > 1 && searchResults && searchResults.length > 0 && (
            <div className="mt-2 max-h-60 overflow-y-auto rounded-md border bg-popover p-2">
              {searchResults.slice(0, 5).map((product) => (
                <button
                  key={product.id}
                  className="flex w-full items-center gap-3 rounded-md p-2 text-left hover-elevate"
                  onClick={() => handleProductClick(product)}
                  data-testid={`search-result-mobile-${product.id}`}
                >
                  <img src={product.image} alt={product.name} className="h-8 w-8 rounded-md bg-muted object-cover" />
                  <div className="flex-1 min-w-0">
                    <p className="truncate text-sm font-medium">{product.name}</p>
                    <p className="text-xs text-muted-foreground">{Number(product.price).toFixed(2)} &euro;</p>
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </header>
  );
}
