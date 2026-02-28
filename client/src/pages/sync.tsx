import { useState, useEffect } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { queryClient, apiRequest } from "@/lib/queryClient";
import {
  RefreshCw,
  Play,
  Eye,
  AlertCircle,
  CheckCircle2,
  PlusCircle,
  ArrowUpCircle,
  Trash2,
  Clock,
  ChevronDown,
  ChevronUp,
  Upload,
  Download,
  ScrollText,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";

import { Checkbox } from "@/components/ui/checkbox";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useToast } from "@/hooks/use-toast";
import type { ProductSyncPreview, ImportSyncPreview, SyncLog } from "@shared/schema";

function StatusBadge({ status }: { status: string }) {
  switch (status) {
    case "NEW":
    case "DRY_NEW":
    case "CREATED":
    case "CREATED_WITH_WARNINGS":
      return <Badge data-testid={`badge-status-${status}`} className="text-xs bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400 border-0"><PlusCircle className="h-3 w-3 mr-1" />NEW</Badge>;
    case "UPDATE":
    case "DRY_UPDATE":
    case "UPDATED":
      return <Badge data-testid={`badge-status-${status}`} className="text-xs bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400 border-0"><ArrowUpCircle className="h-3 w-3 mr-1" />UPDATE</Badge>;
    case "UPDATED_WITH_WARNINGS":
      return <Badge data-testid={`badge-status-${status}`} className="text-xs bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400 border-0"><AlertCircle className="h-3 w-3 mr-1" />WARNING</Badge>;
    case "DELETE":
      return <Badge data-testid={`badge-status-${status}`} variant="destructive" className="text-xs"><Trash2 className="h-3 w-3 mr-1" />DELETE</Badge>;
    case "OK":
      return <Badge data-testid={`badge-status-${status}`} className="text-xs bg-muted text-muted-foreground border-0"><CheckCircle2 className="h-3 w-3 mr-1" />OK</Badge>;
    case "ERROR":
      return <Badge data-testid={`badge-status-${status}`} variant="destructive" className="text-xs"><AlertCircle className="h-3 w-3 mr-1" />ERROR</Badge>;
    case "SKIPPED":
      return <Badge data-testid={`badge-status-${status}`} variant="secondary" className="text-xs">SKIPPED</Badge>;
    default:
      return <Badge data-testid={`badge-status-${status}`} variant="secondary" className="text-xs">{status}</Badge>;
  }
}

function ChangeIcon({ syncStatus }: { syncStatus: string }) {
  if (syncStatus === "OK") return <CheckCircle2 className="h-3 w-3 text-muted-foreground" />;
  if (syncStatus === "NEW") return <PlusCircle className="h-3 w-3 text-emerald-500" />;
  return <ArrowUpCircle className="h-3 w-3 text-blue-500" />;
}

function ExportPreviewRow({
  item,
  checked,
  onCheck,
  onSyncOne,
  syncing,
}: {
  item: ProductSyncPreview;
  checked: boolean;
  onCheck: (checked: boolean) => void;
  onSyncOne: (id: number) => void;
  syncing: boolean;
}) {
  const [expanded, setExpanded] = useState(false);
  const isActionable = item.syncStatus === "NEW" || item.syncStatus === "UPDATE";

  return (
    <div className="border-b last:border-b-0">
      <div className="flex items-center gap-2 p-4">
        {isActionable && (
          <Checkbox
            checked={checked}
            onCheckedChange={(v) => onCheck(!!v)}
            data-testid={`checkbox-export-${item.product.id}`}
            className="shrink-0"
          />
        )}
        {!isActionable && <div className="w-4 shrink-0" />}
        <button
          className="flex flex-1 items-center gap-4 text-left hover-elevate active-elevate-2 min-w-0"
          onClick={() => setExpanded(!expanded)}
          data-testid={`row-export-product-${item.product.id}`}
        >
          <img
            src={item.product.image}
            alt={item.product.name}
            className="h-10 w-10 rounded-md bg-muted object-cover shrink-0"
            data-testid={`img-export-product-${item.product.id}`}
          />
          <div className="flex-1 min-w-0">
            <p className="text-sm font-medium truncate" data-testid={`text-export-name-${item.product.id}`}>{item.product.name}</p>
            <p className="text-xs text-muted-foreground">
              {item.product.sku ? `SKU: ${item.product.sku}` : `WC#${item.product.wcProductId}`}
              {item.product.wcProductId && item.product.sku && <span> &middot; WC #{item.product.wcProductId}</span>}
            </p>
          </div>
          <StatusBadge status={item.syncStatus} />
          {expanded ? <ChevronUp className="h-4 w-4 text-muted-foreground shrink-0" /> : <ChevronDown className="h-4 w-4 text-muted-foreground shrink-0" />}
        </button>
        {isActionable && (
          <Button
            size="sm"
            variant="outline"
            className="shrink-0"
            disabled={syncing}
            onClick={() => onSyncOne(item.product.id)}
            data-testid={`button-sync-one-${item.product.id}`}
          >
            <Upload className="h-3 w-3 mr-1" />
            Sync
          </Button>
        )}
      </div>
      {expanded && (
        <div className="px-4 pb-4 pl-18">
          <div className="ml-20 rounded-md bg-muted/50 p-3">
            <p className="text-xs font-medium mb-2 text-muted-foreground">Modifications :</p>
            <ul className="space-y-1">
              {item.changes.map((change, i) => (
                <li key={i} className="text-xs text-muted-foreground flex items-start gap-2">
                  <span className="mt-0.5 shrink-0"><ChangeIcon syncStatus={item.syncStatus} /></span>
                  {change}
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}
    </div>
  );
}

function ImportPreviewRow({ item }: { item: ImportSyncPreview }) {
  const [expanded, setExpanded] = useState(false);
  const imgSrc = item.wcProduct.images?.[0]?.src || "";

  return (
    <div className="border-b last:border-b-0">
      <button
        className="flex w-full items-center gap-4 p-4 text-left hover-elevate active-elevate-2"
        onClick={() => setExpanded(!expanded)}
        data-testid={`row-import-product-${item.wcProduct.id}`}
      >
        {imgSrc ? (
          <img
            src={imgSrc}
            alt={item.wcProduct.name}
            className="h-10 w-10 rounded-md bg-muted object-cover shrink-0"
            data-testid={`img-import-product-${item.wcProduct.id}`}
          />
        ) : (
          <div className="h-10 w-10 rounded-md bg-muted shrink-0 flex items-center justify-center">
            <Download className="h-4 w-4 text-muted-foreground" />
          </div>
        )}
        <div className="flex-1 min-w-0">
          <p className="text-sm font-medium truncate" data-testid={`text-import-name-${item.wcProduct.id}`}>{item.wcProduct.name}</p>
          <p className="text-xs text-muted-foreground">
            {item.wcProduct.sku ? `SKU: ${item.wcProduct.sku} · ` : ""}WC #{item.wcProduct.id}
            {item.localProduct && <span> &middot; Local #{item.localProduct.id}</span>}
          </p>
        </div>
        <StatusBadge status={item.syncStatus} />
        {expanded ? <ChevronUp className="h-4 w-4 text-muted-foreground shrink-0" /> : <ChevronDown className="h-4 w-4 text-muted-foreground shrink-0" />}
      </button>
      {expanded && (
        <div className="px-4 pb-4 pl-18">
          <div className="ml-14 rounded-md bg-muted/50 p-3">
            <p className="text-xs font-medium mb-2 text-muted-foreground">Modifications :</p>
            <ul className="space-y-1">
              {item.changes.map((change, i) => (
                <li key={i} className="text-xs text-muted-foreground flex items-start gap-2">
                  <span className="mt-0.5 shrink-0"><ChangeIcon syncStatus={item.syncStatus} /></span>
                  {change}
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}
    </div>
  );
}

function SyncLogRow({ log }: { log: SyncLog }) {
  const statusColor = log.status === "error" ? "text-destructive" : log.status === "success" ? "text-emerald-600 dark:text-emerald-400" : "text-muted-foreground";

  return (
    <div className="flex items-start gap-3 p-3 border-b last:border-b-0" data-testid={`row-log-${log.id}`}>
      <div className="mt-0.5 shrink-0">
        {log.status === "error" ? (
          <AlertCircle className="h-4 w-4 text-destructive" />
        ) : log.status === "success" ? (
          <CheckCircle2 className="h-4 w-4 text-emerald-500" />
        ) : (
          <Clock className="h-4 w-4 text-muted-foreground" />
        )}
      </div>
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2 flex-wrap">
          <Badge variant="secondary" className="text-xs" data-testid={`badge-log-operation-${log.id}`}>{log.operation}</Badge>
          {log.sku && <span className="text-xs text-muted-foreground" data-testid={`text-log-sku-${log.id}`}>SKU: {log.sku}</span>}
          <span className="text-xs text-muted-foreground" data-testid={`text-log-time-${log.id}`}>
            {log.createdAt ? new Date(log.createdAt).toLocaleString() : ""}
          </span>
        </div>
        <p className={`text-sm mt-1 ${statusColor}`} data-testid={`text-log-message-${log.id}`}>{log.message}</p>
      </div>
    </div>
  );
}

function StatCards({ data, type }: { data: Array<{ syncStatus: string }>; type: string }) {
  const newCount = data.filter((p) => p.syncStatus === "NEW").length;
  const updateCount = data.filter((p) => p.syncStatus === "UPDATE").length;
  const okCount = data.filter((p) => p.syncStatus === "OK").length;

  return (
    <div className="mb-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
      <Card className="p-4 text-center">
        <p className="text-2xl font-bold" data-testid={`text-${type}-total`}>{data.length}</p>
        <p className="text-xs text-muted-foreground">Total</p>
      </Card>
      <Card className="p-4 text-center">
        <p className="text-2xl font-bold text-emerald-600 dark:text-emerald-400" data-testid={`text-${type}-new`}>{newCount}</p>
        <p className="text-xs text-muted-foreground">Nouveau</p>
      </Card>
      <Card className="p-4 text-center">
        <p className="text-2xl font-bold text-blue-600 dark:text-blue-400" data-testid={`text-${type}-update`}>{updateCount}</p>
        <p className="text-xs text-muted-foreground">Mise à jour</p>
      </Card>
      <Card className="p-4 text-center">
        <p className="text-2xl font-bold text-muted-foreground" data-testid={`text-${type}-ok`}>{okCount}</p>
        <p className="text-xs text-muted-foreground">OK</p>
      </Card>
    </div>
  );
}

function SyncResultsCard({ data, variables }: { data: any; variables: any }) {
  if (!data) return null;

  return (
    <Card className="mt-4 p-4">
      <h3 className="text-sm font-medium mb-3" data-testid="text-sync-results">
        {variables?.dryRun ? "Dry-run" : "Sync"} — Résultats
      </h3>
      <div className="space-y-2">
        {data.results?.map((r: any, i: number) => (
          <div key={i} className="flex items-center gap-2 text-sm" data-testid={`row-result-${i}`}>
            <StatusBadge status={r.status} />
            <span className="text-xs text-muted-foreground">{r.sku}</span>
            <span className="text-xs">{r.message}</span>
          </div>
        ))}
      </div>
      <Separator className="my-3" />
      <div className="flex items-center gap-4 text-xs text-muted-foreground">
        <span>Nouveau : {data.totalNew}</span>
        <span>Mis à jour : {data.totalUpdated}</span>
        <span>Ignoré : {data.totalSkipped}</span>
        <span>Erreurs : {data.totalErrors}</span>
      </div>
    </Card>
  );
}

function LoadingProgress({ direction }: { direction: "export" | "import" }) {
  const [elapsed, setElapsed] = useState(0);
  const [dotCount, setDotCount] = useState(0);

  useEffect(() => {
    const start = Date.now();
    const timer = setInterval(() => {
      setElapsed(Math.floor((Date.now() - start) / 1000));
      setDotCount((d) => (d + 1) % 4);
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  const steps = direction === "export"
    ? [
        "Récupération des produits locaux",
        "Connexion à WooCommerce",
        "Récupération du catalogue WooCommerce",
        "Comparaison des produits",
        "Calcul des différences",
      ]
    : [
        "Connexion à WooCommerce",
        "Récupération du catalogue WooCommerce",
        "Comparaison avec les produits locaux",
        "Calcul des différences",
      ];

  const activeStep = Math.min(Math.floor(elapsed / 4), steps.length - 1);
  const dots = ".".repeat(dotCount);

  const formatTime = (s: number) => {
    const m = Math.floor(s / 60);
    const sec = s % 60;
    return m > 0 ? `${m}min ${sec.toString().padStart(2, "0")}s` : `${sec}s`;
  };

  return (
    <Card className="p-8" data-testid="loading-sync-preview">
      <div className="flex flex-col items-center gap-6">
        <div className="relative">
          <div className="h-16 w-16 rounded-full border-4 border-muted flex items-center justify-center">
            <RefreshCw className="h-7 w-7 text-primary animate-spin" />
          </div>
        </div>

        <div className="text-center space-y-2">
          <p className="text-sm font-medium" data-testid="text-loading-step">
            {steps[activeStep]}{dots}
          </p>
          <p className="text-xs text-muted-foreground" data-testid="text-loading-elapsed">
            Temps écoulé : {formatTime(elapsed)}
          </p>
        </div>

        <div className="w-full max-w-sm space-y-2">
          {steps.map((step, i) => (
            <div key={i} className="flex items-center gap-3">
              <div className={`h-2 w-2 rounded-full shrink-0 transition-colors duration-300 ${
                i < activeStep
                  ? "bg-emerald-500"
                  : i === activeStep
                    ? "bg-primary animate-pulse"
                    : "bg-muted"
              }`} />
              <span className={`text-xs transition-colors duration-300 ${
                i < activeStep
                  ? "text-emerald-600 dark:text-emerald-400"
                  : i === activeStep
                    ? "text-foreground font-medium"
                    : "text-muted-foreground/60"
              }`}>
                {step}
              </span>
              {i < activeStep && (
                <CheckCircle2 className="h-3 w-3 text-emerald-500 ml-auto shrink-0" />
              )}
            </div>
          ))}
        </div>

        <p className="text-xs text-muted-foreground text-center max-w-xs mt-2">
          Cette opération peut prendre jusqu'à une minute selon le nombre de produits dans votre boutique.
        </p>
      </div>
    </Card>
  );
}

export default function SyncPage() {
  const { toast } = useToast();
  const [direction, setDirection] = useState<"export" | "import">("export");
  const [showLogs, setShowLogs] = useState(false);
  const [selectedIds, setSelectedIds] = useState<Set<number>>(new Set());

  const configQuery = useQuery<{ configured: boolean; missing: string[] }>({
    queryKey: ["/api/sync/config"],
  });

  const exportPreviewQuery = useQuery<ProductSyncPreview[]>({
    queryKey: ["/api/sync/preview"],
    enabled: configQuery.data?.configured === true && direction === "export",
    refetchOnWindowFocus: false,
  });

  const importPreviewQuery = useQuery<ImportSyncPreview[]>({
    queryKey: ["/api/sync/import/preview"],
    enabled: configQuery.data?.configured === true && direction === "import",
    refetchOnWindowFocus: false,
  });

  const logsQuery = useQuery<SyncLog[]>({
    queryKey: ["/api/sync/logs"],
    enabled: showLogs,
  });

  const exportMutation = useMutation({
    mutationFn: async ({ dryRun, productIds }: { dryRun: boolean; productIds?: number[] }) => {
      const res = await apiRequest("POST", "/api/sync/run", { dryRun, productIds });
      return res.json();
    },
    onSuccess: (data, vars) => {
      toast({
        title: vars.dryRun ? "Dry-run export terminé" : "Export terminé",
        description: `${data.totalNew} nouveau, ${data.totalUpdated} mis à jour, ${data.totalSkipped} ignoré, ${data.totalErrors} erreurs`,
      });
      queryClient.invalidateQueries({ queryKey: ["/api/sync/preview"] });
      queryClient.invalidateQueries({ queryKey: ["/api/sync/logs"] });
      queryClient.invalidateQueries({ queryKey: ["/api/products"] });
    },
    onError: (error: Error) => {
      toast({ title: "Export échoué", description: error.message, variant: "destructive" });
    },
  });

  const importMutation = useMutation({
    mutationFn: async ({ dryRun }: { dryRun: boolean }) => {
      const res = await apiRequest("POST", "/api/sync/import/run", { dryRun });
      return res.json();
    },
    onSuccess: (data, vars) => {
      toast({
        title: vars.dryRun ? "Dry-run import terminé" : "Import terminé",
        description: `${data.totalNew} nouveau, ${data.totalUpdated} mis à jour, ${data.totalSkipped} ignoré, ${data.totalErrors} erreurs`,
      });
      queryClient.invalidateQueries({ queryKey: ["/api/sync/import/preview"] });
      queryClient.invalidateQueries({ queryKey: ["/api/sync/logs"] });
      queryClient.invalidateQueries({ queryKey: ["/api/products"] });
    },
    onError: (error: Error) => {
      toast({ title: "Import échoué", description: error.message, variant: "destructive" });
    },
  });

  const notConfigured = configQuery.data && !configQuery.data.configured;
  const isExport = direction === "export";
  const previewData = isExport ? (exportPreviewQuery.data || []) : (importPreviewQuery.data || []);
  const previewLoading = isExport ? exportPreviewQuery.isLoading : importPreviewQuery.isLoading;
  const previewFetching = isExport ? exportPreviewQuery.isFetching : importPreviewQuery.isFetching;
  const mutation = isExport ? exportMutation : importMutation;

  const exportPreview = (exportPreviewQuery.data || []) as ProductSyncPreview[];
  const actionableItems = exportPreview.filter((p) => p.syncStatus === "NEW" || p.syncStatus === "UPDATE");
  const allActionableSelected = actionableItems.length > 0 && actionableItems.every((p) => selectedIds.has(p.product.id));
  const someSelected = actionableItems.some((p) => selectedIds.has(p.product.id));

  const toggleSelectAll = () => {
    if (allActionableSelected) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(actionableItems.map((p) => p.product.id)));
    }
  };

  const toggleOne = (id: number, checked: boolean) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (checked) next.add(id);
      else next.delete(id);
      return next;
    });
  };

  const handleExport = (dryRun: boolean) => {
    const ids = selectedIds.size > 0 ? Array.from(selectedIds) : undefined;
    exportMutation.mutate({ dryRun, productIds: ids });
  };

  const handleSyncOne = (id: number) => {
    exportMutation.mutate({ dryRun: false, productIds: [id] });
  };

  const newCount = previewData.filter((p) => p.syncStatus === "NEW").length;
  const updateCount = previewData.filter((p) => p.syncStatus === "UPDATE").length;

  return (
    <div className="min-h-screen bg-background">
      <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6 lg:px-8">
        <div className="mb-8">
          <h1 className="text-2xl font-bold tracking-tight" data-testid="text-sync-heading">
            Synchronisation WooCommerce
          </h1>
          <p className="mt-1 text-muted-foreground">
            Importez des produits depuis WooCommerce ou exportez votre catalogue vers votre boutique.
          </p>
        </div>

        {notConfigured && (
          <Card className="mb-6 p-6">
            <div className="flex items-start gap-3">
              <AlertCircle className="h-5 w-5 text-destructive shrink-0 mt-0.5" />
              <div>
                <h3 className="text-sm font-medium">Configuration incomplète</h3>
                <p className="text-sm text-muted-foreground mt-1">
                  Variables d'environnement manquantes : {configQuery.data?.missing.join(", ")}
                </p>
                <p className="text-xs text-muted-foreground mt-2">
                  Configurez-les dans les Secrets Replit pour activer la synchronisation WooCommerce.
                </p>
              </div>
            </div>
          </Card>
        )}

        {configQuery.data?.configured && (
          <>
            <div className="mb-6 flex items-center gap-2">
              <Button
                variant={isExport ? "default" : "outline"}
                onClick={() => setDirection("export")}
                data-testid="button-mode-export"
              >
                <Upload className="mr-2 h-4 w-4" />
                Exporter vers WooCommerce
              </Button>
              <Button
                variant={!isExport ? "default" : "outline"}
                onClick={() => setDirection("import")}
                data-testid="button-mode-import"
              >
                <Download className="mr-2 h-4 w-4" />
                Importer depuis WooCommerce
              </Button>
            </div>

            <StatCards data={previewData} type={direction} />

            <div className="mb-6 flex flex-wrap items-center gap-2">
              <Button
                variant="outline"
                onClick={() => {
                  setSelectedIds(new Set());
                  isExport ? exportPreviewQuery.refetch() : importPreviewQuery.refetch();
                }}
                disabled={previewFetching}
                data-testid="button-refresh-preview"
              >
                <RefreshCw className={`mr-2 h-4 w-4 ${previewFetching ? "animate-spin" : ""}`} />
                Actualiser
              </Button>

              {isExport ? (
                <>
                  <Button
                    variant="secondary"
                    onClick={() => handleExport(true)}
                    disabled={exportMutation.isPending}
                    data-testid="button-dry-run"
                  >
                    <Eye className="mr-2 h-4 w-4" />
                    {exportMutation.isPending ? "En cours..." : selectedIds.size > 0 ? `Dry-run (${selectedIds.size})` : "Dry-run (tous)"}
                  </Button>
                  <Button
                    onClick={() => handleExport(false)}
                    disabled={exportMutation.isPending || (selectedIds.size === 0 && newCount === 0 && updateCount === 0)}
                    data-testid="button-export"
                  >
                    <Upload className="mr-2 h-4 w-4" />
                    {exportMutation.isPending ? "Export..." : selectedIds.size > 0 ? `Exporter (${selectedIds.size})` : "Exporter tout"}
                  </Button>
                </>
              ) : (
                <>
                  <Button
                    variant="secondary"
                    onClick={() => importMutation.mutate({ dryRun: true })}
                    disabled={importMutation.isPending}
                    data-testid="button-dry-run"
                  >
                    <Eye className="mr-2 h-4 w-4" />
                    {importMutation.isPending ? "En cours..." : "Dry-run"}
                  </Button>
                  <Button
                    onClick={() => importMutation.mutate({ dryRun: false })}
                    disabled={importMutation.isPending || (newCount === 0 && updateCount === 0)}
                    data-testid="button-import"
                  >
                    <Download className="mr-2 h-4 w-4" />
                    {importMutation.isPending ? "Import..." : "Importer"}
                  </Button>
                </>
              )}

              <div className="ml-auto">
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    setShowLogs(!showLogs);
                    if (!showLogs) logsQuery.refetch();
                  }}
                  data-testid="button-toggle-logs"
                >
                  <ScrollText className="mr-1 h-4 w-4" />
                  {showLogs ? "Masquer les logs" : "Voir les logs"}
                </Button>
              </div>
            </div>

            {previewLoading ? (
              <LoadingProgress direction={direction} />
            ) : previewData.length > 0 ? (
              <Card>
                {isExport && actionableItems.length > 0 && (
                  <div className="flex items-center gap-3 px-4 py-3 border-b bg-muted/30">
                    <Checkbox
                      checked={allActionableSelected}
                      onCheckedChange={toggleSelectAll}
                      data-testid="checkbox-select-all"
                    />
                    <span className="text-xs text-muted-foreground">
                      {selectedIds.size > 0
                        ? `${selectedIds.size} produit${selectedIds.size > 1 ? "s" : ""} sélectionné${selectedIds.size > 1 ? "s" : ""}`
                        : `Tout sélectionner (${actionableItems.length})`}
                    </span>
                    {selectedIds.size > 0 && (
                      <Button
                        variant="ghost"
                        size="sm"
                        className="text-xs h-6 px-2"
                        onClick={() => setSelectedIds(new Set())}
                        data-testid="button-clear-selection"
                      >
                        Effacer
                      </Button>
                    )}
                  </div>
                )}
                {isExport
                  ? [...(previewData as ProductSyncPreview[])]
                      .sort((a, b) => {
                        const order: Record<string, number> = { UPDATE: 0, NEW: 1, OK: 2 };
                        return (order[a.syncStatus] ?? 3) - (order[b.syncStatus] ?? 3);
                      })
                      .map((item) => (
                        <ExportPreviewRow
                          key={item.product.id}
                          item={item}
                          checked={selectedIds.has(item.product.id)}
                          onCheck={(checked) => toggleOne(item.product.id, checked)}
                          onSyncOne={handleSyncOne}
                          syncing={exportMutation.isPending}
                        />
                      ))
                  : [...(previewData as ImportSyncPreview[])]
                      .sort((a, b) => {
                        const order: Record<string, number> = { UPDATE: 0, NEW: 1, OK: 2 };
                        return (order[a.syncStatus] ?? 3) - (order[b.syncStatus] ?? 3);
                      })
                      .map((item) => (
                        <ImportPreviewRow key={item.wcProduct.id} item={item} />
                      ))}
              </Card>
            ) : (
              <Card className="p-8 text-center">
                <p className="text-muted-foreground" data-testid="text-empty-preview">
                  {isExport
                    ? "Aucun produit local à exporter."
                    : "Aucun produit trouvé dans WooCommerce."}
                </p>
              </Card>
            )}

            <SyncResultsCard data={mutation.data} variables={mutation.variables} />

            {showLogs && (
              <div className="mt-6">
                <div className="flex items-center justify-between mb-4">
                  <h2 className="text-sm font-medium">Logs de synchronisation</h2>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => logsQuery.refetch()}
                    data-testid="button-refresh-logs"
                  >
                    <RefreshCw className={`mr-1 h-3 w-3 ${logsQuery.isFetching ? "animate-spin" : ""}`} />
                    Actualiser
                  </Button>
                </div>
                {logsQuery.isLoading ? (
                  <Card className="p-8">
                    <div className="flex flex-col items-center gap-3">
                      <RefreshCw className="h-6 w-6 text-primary animate-spin" />
                      <p className="text-sm text-muted-foreground">Chargement des logs...</p>
                    </div>
                  </Card>
                ) : logsQuery.data && logsQuery.data.length > 0 ? (
                  <Card>
                    <div className="max-h-[600px] overflow-y-auto">
                      {logsQuery.data.map((log) => (
                        <SyncLogRow key={log.id} log={log} />
                      ))}
                    </div>
                  </Card>
                ) : (
                  <Card className="p-8 text-center">
                    <p className="text-muted-foreground">Aucun log de synchronisation. Lancez une sync pour voir l'activité ici.</p>
                  </Card>
                )}
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
