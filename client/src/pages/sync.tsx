import { useState } from "react";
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
  Settings,
  ScrollText,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useToast } from "@/hooks/use-toast";
import type { ProductSyncPreview, SyncLog } from "@shared/schema";

function StatusBadge({ status }: { status: string }) {
  switch (status) {
    case "NEW":
    case "DRY_NEW":
    case "CREATED":
      return <Badge data-testid={`badge-status-${status}`} className="text-xs bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400 border-0"><PlusCircle className="h-3 w-3 mr-1" />NEW</Badge>;
    case "UPDATE":
    case "DRY_UPDATE":
    case "UPDATED":
      return <Badge data-testid={`badge-status-${status}`} className="text-xs bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400 border-0"><ArrowUpCircle className="h-3 w-3 mr-1" />UPDATE</Badge>;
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

function PreviewRow({ item }: { item: ProductSyncPreview }) {
  const [expanded, setExpanded] = useState(false);

  return (
    <div className="border-b last:border-b-0">
      <button
        className="flex w-full items-center gap-4 p-4 text-left hover-elevate active-elevate-2"
        onClick={() => setExpanded(!expanded)}
        data-testid={`row-sync-product-${item.product.id}`}
      >
        <img
          src={item.product.image}
          alt={item.product.name}
          className="h-10 w-10 rounded-md bg-muted object-cover shrink-0"
          data-testid={`img-sync-product-${item.product.id}`}
        />
        <div className="flex-1 min-w-0">
          <p className="text-sm font-medium truncate" data-testid={`text-sync-name-${item.product.id}`}>{item.product.name}</p>
          <p className="text-xs text-muted-foreground">
            SKU: {item.product.sku || "N/A"}
            {item.product.wcProductId && <span> &middot; WC #{item.product.wcProductId}</span>}
          </p>
        </div>
        <StatusBadge status={item.syncStatus} />
        {expanded ? <ChevronUp className="h-4 w-4 text-muted-foreground shrink-0" /> : <ChevronDown className="h-4 w-4 text-muted-foreground shrink-0" />}
      </button>
      {expanded && (
        <div className="px-4 pb-4 pl-18">
          <div className="ml-14 rounded-md bg-muted/50 p-3">
            <p className="text-xs font-medium mb-2 text-muted-foreground">Changes:</p>
            <ul className="space-y-1">
              {item.changes.map((change, i) => (
                <li key={i} className="text-xs text-muted-foreground flex items-start gap-2">
                  <span className="mt-0.5 shrink-0">
                    {item.syncStatus === "OK" ? (
                      <CheckCircle2 className="h-3 w-3 text-muted-foreground" />
                    ) : item.syncStatus === "NEW" ? (
                      <PlusCircle className="h-3 w-3 text-emerald-500" />
                    ) : (
                      <ArrowUpCircle className="h-3 w-3 text-blue-500" />
                    )}
                  </span>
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

export default function SyncPage() {
  const { toast } = useToast();
  const [activeTab, setActiveTab] = useState("preview");

  const configQuery = useQuery<{ configured: boolean; missing: string[] }>({
    queryKey: ["/api/sync/config"],
  });

  const previewQuery = useQuery<ProductSyncPreview[]>({
    queryKey: ["/api/sync/preview"],
    enabled: configQuery.data?.configured === true,
    refetchOnWindowFocus: false,
  });

  const logsQuery = useQuery<SyncLog[]>({
    queryKey: ["/api/sync/logs"],
  });

  const syncMutation = useMutation({
    mutationFn: async (dryRun: boolean) => {
      const res = await apiRequest("POST", "/api/sync/run", { dryRun });
      return res.json();
    },
    onSuccess: (data, dryRun) => {
      toast({
        title: dryRun ? "Dry-run completed" : "Sync completed",
        description: `${data.totalNew} new, ${data.totalUpdated} updated, ${data.totalErrors} errors`,
      });
      queryClient.invalidateQueries({ queryKey: ["/api/sync/preview"] });
      queryClient.invalidateQueries({ queryKey: ["/api/sync/logs"] });
      queryClient.invalidateQueries({ queryKey: ["/api/products"] });
      if (!dryRun) {
        setActiveTab("logs");
      }
    },
    onError: (error: Error) => {
      toast({
        title: "Sync failed",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  const previewData = previewQuery.data || [];
  const newCount = previewData.filter((p) => p.syncStatus === "NEW").length;
  const updateCount = previewData.filter((p) => p.syncStatus === "UPDATE").length;
  const okCount = previewData.filter((p) => p.syncStatus === "OK").length;

  const notConfigured = configQuery.data && !configQuery.data.configured;

  return (
    <div className="min-h-screen bg-background">
      <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6 lg:px-8">
        <div className="mb-8">
          <h1 className="text-2xl font-bold tracking-tight" data-testid="text-sync-heading">
            Sync WooCommerce
          </h1>
          <p className="mt-1 text-muted-foreground">
            Preview differences and synchronize products with your WooCommerce store.
          </p>
        </div>

        {notConfigured && (
          <Card className="mb-6 p-6">
            <div className="flex items-start gap-3">
              <AlertCircle className="h-5 w-5 text-destructive shrink-0 mt-0.5" />
              <div>
                <h3 className="text-sm font-medium">Configuration Incomplete</h3>
                <p className="text-sm text-muted-foreground mt-1">
                  Missing environment variables: {configQuery.data?.missing.join(", ")}
                </p>
                <p className="text-xs text-muted-foreground mt-2">
                  Set these in your Replit Secrets to enable WooCommerce sync.
                </p>
              </div>
            </div>
          </Card>
        )}

        {configQuery.data?.configured && (
          <>
            <div className="mb-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
              <Card className="p-4 text-center">
                <p className="text-2xl font-bold" data-testid="text-sync-total">{previewData.length}</p>
                <p className="text-xs text-muted-foreground">Total</p>
              </Card>
              <Card className="p-4 text-center">
                <p className="text-2xl font-bold text-emerald-600 dark:text-emerald-400" data-testid="text-sync-new">{newCount}</p>
                <p className="text-xs text-muted-foreground">New</p>
              </Card>
              <Card className="p-4 text-center">
                <p className="text-2xl font-bold text-blue-600 dark:text-blue-400" data-testid="text-sync-update">{updateCount}</p>
                <p className="text-xs text-muted-foreground">Update</p>
              </Card>
              <Card className="p-4 text-center">
                <p className="text-2xl font-bold text-muted-foreground" data-testid="text-sync-ok">{okCount}</p>
                <p className="text-xs text-muted-foreground">OK</p>
              </Card>
            </div>

            <div className="mb-6 flex flex-wrap items-center gap-2">
              <Button
                variant="outline"
                onClick={() => previewQuery.refetch()}
                disabled={previewQuery.isFetching}
                data-testid="button-refresh-preview"
              >
                <RefreshCw className={`mr-2 h-4 w-4 ${previewQuery.isFetching ? "animate-spin" : ""}`} />
                Refresh Preview
              </Button>
              <Button
                variant="secondary"
                onClick={() => syncMutation.mutate(true)}
                disabled={syncMutation.isPending}
                data-testid="button-dry-run"
              >
                <Eye className="mr-2 h-4 w-4" />
                {syncMutation.isPending ? "Running..." : "Dry-run"}
              </Button>
              <Button
                onClick={() => syncMutation.mutate(false)}
                disabled={syncMutation.isPending || (newCount === 0 && updateCount === 0)}
                data-testid="button-sync"
              >
                <Play className="mr-2 h-4 w-4" />
                {syncMutation.isPending ? "Syncing..." : "Sync"}
              </Button>
            </div>

            <Tabs value={activeTab} onValueChange={setActiveTab}>
              <TabsList>
                <TabsTrigger value="preview" data-testid="tab-preview">
                  <Settings className="mr-2 h-4 w-4" />
                  Preview ({previewData.length})
                </TabsTrigger>
                <TabsTrigger value="logs" data-testid="tab-logs">
                  <ScrollText className="mr-2 h-4 w-4" />
                  Logs ({logsQuery.data?.length || 0})
                </TabsTrigger>
              </TabsList>

              <TabsContent value="preview" className="mt-4">
                {previewQuery.isLoading ? (
                  <Card>
                    <div className="space-y-2 p-4">
                      {Array.from({ length: 5 }).map((_, i) => (
                        <div key={i} className="flex items-center gap-4">
                          <Skeleton className="h-10 w-10 rounded-md" />
                          <div className="flex-1">
                            <Skeleton className="h-4 w-48 mb-1" />
                            <Skeleton className="h-3 w-32" />
                          </div>
                          <Skeleton className="h-5 w-16" />
                        </div>
                      ))}
                    </div>
                  </Card>
                ) : previewData.length > 0 ? (
                  <Card>
                    {previewData.map((item) => (
                      <PreviewRow key={item.product.id} item={item} />
                    ))}
                  </Card>
                ) : (
                  <Card className="p-8 text-center">
                    <p className="text-muted-foreground">No products to preview. Add products with SKUs to enable sync.</p>
                  </Card>
                )}

                {syncMutation.data && (
                  <Card className="mt-4 p-4">
                    <h3 className="text-sm font-medium mb-3" data-testid="text-sync-results">
                      {syncMutation.variables ? "Dry-run" : "Sync"} Results
                    </h3>
                    <div className="space-y-2">
                      {syncMutation.data.results?.map((r: any, i: number) => (
                        <div key={i} className="flex items-center gap-2 text-sm">
                          <StatusBadge status={r.status} />
                          <span className="text-xs text-muted-foreground">{r.sku}</span>
                          <span className="text-xs">{r.message}</span>
                        </div>
                      ))}
                    </div>
                    <Separator className="my-3" />
                    <div className="flex items-center gap-4 text-xs text-muted-foreground">
                      <span>New: {syncMutation.data.totalNew}</span>
                      <span>Updated: {syncMutation.data.totalUpdated}</span>
                      <span>Errors: {syncMutation.data.totalErrors}</span>
                    </div>
                  </Card>
                )}
              </TabsContent>

              <TabsContent value="logs" className="mt-4">
                <div className="flex items-center justify-between mb-4">
                  <p className="text-sm text-muted-foreground">Recent sync operations</p>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => logsQuery.refetch()}
                    data-testid="button-refresh-logs"
                  >
                    <RefreshCw className={`mr-1 h-3 w-3 ${logsQuery.isFetching ? "animate-spin" : ""}`} />
                    Refresh
                  </Button>
                </div>
                {logsQuery.isLoading ? (
                  <Card>
                    <div className="space-y-2 p-4">
                      {Array.from({ length: 5 }).map((_, i) => (
                        <div key={i} className="flex items-center gap-3">
                          <Skeleton className="h-4 w-4 rounded-full" />
                          <div className="flex-1">
                            <Skeleton className="h-4 w-full mb-1" />
                            <Skeleton className="h-3 w-48" />
                          </div>
                        </div>
                      ))}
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
                    <p className="text-muted-foreground">No sync logs yet. Run a sync to see activity here.</p>
                  </Card>
                )}
              </TabsContent>
            </Tabs>
          </>
        )}
      </div>
    </div>
  );
}
