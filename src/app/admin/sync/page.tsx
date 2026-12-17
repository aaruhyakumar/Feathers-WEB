"use client";

import React, { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { ColumnDef } from "@tanstack/react-table";
import {
  Activity,
  AlertCircle,
  Clock,
  Info,
  Layers,
  RefreshCw,
} from "lucide-react";
import { getAdminApiClient } from "@/lib/api/client";
import type { AuditEntry, SyncJob } from "@/lib/api/types";
import { formatAdminDateTime } from "@/lib/format";
import { useAdminAuth } from "@/components/admin/AdminProviders";
import { AdminShell } from "@/components/admin/AdminShell";
import { DataTable, type DataTableFilterConfig } from "@/components/admin/DataTable";
import { EmptyState } from "@/components/admin/EmptyState";
import { ErrorState } from "@/components/admin/ErrorState";
import { KpiCard } from "@/components/admin/KpiCard";
import { SideDrawer } from "@/components/admin/SideDrawer";
import { StatusBadge } from "@/components/admin/StatusBadge";
import { useAdminToast } from "@/components/admin/ToastProvider";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { Skeleton } from "@/components/ui/skeleton";

const AUDIT_FILTERS: DataTableFilterConfig[] = [
  {
    key: "actorRole",
    label: "Role",
    options: [
      { value: "all", label: "All Roles" },
      { value: "owner", label: "Owner" },
      { value: "manager", label: "Manager" },
      { value: "staff", label: "Staff" },
    ],
  },
  {
    key: "entityType",
    label: "Entity",
    options: [
      { value: "all", label: "All Entities" },
      { value: "Order", label: "Order" },
      { value: "Product", label: "Product" },
      { value: "Variant", label: "Inventory" },
      { value: "Settings", label: "Settings" },
      { value: "PurchaseOrder", label: "Purchase Order" },
    ],
  },
];

export default function AdminSyncAndLogsPage() {
  const { user, permissions } = useAdminAuth();
  const { pushToast } = useAdminToast();
  const queryClient = useQueryClient();
  const api = useMemo(() => getAdminApiClient(), []);

  const [jobFilter, setJobFilter] = useState<"all" | "failed" | "pending" | "completed">(
    "all"
  );
  const [selectedAudit, setSelectedAudit] = useState<AuditEntry | null>(null);
  const [queryState, setQueryState] = useState<{
    page: number;
    pageSize: number;
    sort?: string;
    search?: string;
    filters?: Record<string, string | undefined>;
  }>({
    page: 1,
    pageSize: 20,
    sort: "createdAt:desc",
    search: "",
    filters: { actorRole: "all", entityType: "all" },
  });

  const { data: shellStatus, isLoading: shellLoading } = useQuery({
    queryKey: ["admin-shell-status"],
    queryFn: () => api.shell.getStatus(),
    enabled: Boolean(user && permissions?.canViewSyncLogs),
  });

  const {
    data: jobs = [],
    isLoading: jobsLoading,
    error: jobsError,
    refetch: refetchJobs,
  } = useQuery({
    queryKey: ["admin-sync-jobs"],
    queryFn: () => api.sync.listJobs(),
    enabled: Boolean(user && permissions?.canViewSyncLogs),
  });

  const {
    data: auditData,
    isLoading: auditLoading,
    error: auditError,
    refetch,
  } = useQuery({
    queryKey: ["admin-audit-logs", queryState],
    queryFn: () => api.auditLogs.list(queryState),
    enabled: Boolean(user && permissions?.canViewSyncLogs),
  });

  const retryMutation = useMutation({
    mutationFn: (jobId: string) => api.sync.retryJob(jobId),
    onSuccess: (job) => {
      pushToast({
        tone: "success",
        title: `Retried ${job.reference}`,
        description: `Job status is now "${job.status}".`,
      });
      queryClient.invalidateQueries({ queryKey: ["admin-sync-jobs"] });
      queryClient.invalidateQueries({ queryKey: ["admin-shell-status"] });
      queryClient.invalidateQueries({ queryKey: ["admin-audit-logs"] });
    },
    onError: (err: Error) => {
      pushToast({
        tone: "error",
        title: "Retry failed",
        description: err.message,
      });
    },
  });

  const retryAllMutation = useMutation({
    mutationFn: () => api.sync.retryAllFailed(),
    onSuccess: (r) => {
      pushToast({
        tone: "success",
        title: "Queue retry completed",
        description: `Retried ${r.retriedCount} failed sync job(s).`,
      });
      queryClient.invalidateQueries({ queryKey: ["admin-sync-jobs"] });
      queryClient.invalidateQueries({ queryKey: ["admin-shell-status"] });
      queryClient.invalidateQueries({ queryKey: ["admin-audit-logs"] });
    },
    onError: (err: Error) => {
      pushToast({
        tone: "error",
        title: "Bulk retry failed",
        description: err.message,
      });
    },
  });

  const filteredJobs = useMemo<SyncJob[]>(() => {
    if (jobFilter === "all") return jobs;
    if (jobFilter === "failed") return jobs.filter((j) => j.status === "failed");
    if (jobFilter === "completed") return jobs.filter((j) => j.status === "completed");
    return jobs.filter((j) => j.status === "queued");
  }, [jobs, jobFilter]);

  const auditColumns = useMemo<ColumnDef<AuditEntry, unknown>[]>(
    () => [
      {
        accessorKey: "createdAt",
        header: "Timestamp",
        cell: ({ row }) => (
          <span className="text-xs tabular-nums whitespace-nowrap text-[var(--admin-secondary)]">
            {formatAdminDateTime(row.original.createdAt)}
          </span>
        ),
      },
      {
        id: "actor",
        header: "Actor",
        enableSorting: false,
        cell: ({ row }) => (
          <div>
            <div className="font-semibold text-xs text-[var(--admin-text)]">
              {row.original.actorName}
            </div>
            <div className="text-[11px] uppercase text-[var(--admin-muted)]">
              {row.original.actorRole}
            </div>
          </div>
        ),
      },
      {
        accessorKey: "action",
        header: "Action",
        cell: ({ row }) => (
          <span className="font-mono text-xs text-[var(--admin-text)]">
            {row.original.action}
          </span>
        ),
      },
      {
        id: "entity",
        header: "Entity",
        enableSorting: false,
        cell: ({ row }) => (
          <span className="text-xs">
            {row.original.entityType} ·{" "}
            <strong className="font-mono">{row.original.entityId}</strong>
          </span>
        ),
      },
      {
        id: "change",
        header: "Change Summary",
        enableSorting: false,
        cell: ({ row }) => (
          <div className="text-xs max-w-[320px]">
            {(row.original.beforeSummary || row.original.afterSummary) && (
              <div className="truncate font-medium">
                {row.original.beforeSummary ?? "—"} →{" "}
                {row.original.afterSummary ?? "—"}
              </div>
            )}
            {row.original.reason && (
              <div className="text-[11px] text-[var(--admin-muted)] truncate">
                {row.original.reason}
              </div>
            )}
          </div>
        ),
      },
    ],
    []
  );

  if (user && !permissions?.canViewSyncLogs) {
    return (
      <AdminShell title="Sync & Audit Logs" subtitle="Access restricted for this role.">
        <EmptyState
          title="Permission required"
          description="Manager or Owner access is required to inspect sync queues and audit logs."
        />
      </AdminShell>
    );
  }

  const failedCount = shellStatus?.syncHealth.failedJobsCount ?? 0;

  return (
    <AdminShell
      title="Sync & Audit Logs"
      subtitle="Monitor billing and courier background jobs, retry failures safely, and inspect immutable operational events."
      actions={
        <Button
          type="button"
          variant="accent"
          size="sm"
          disabled={retryAllMutation.isPending || failedCount === 0}
          onClick={() => retryAllMutation.mutate()}
        >
          <RefreshCw className="w-3.5 h-3.5" />
          {retryAllMutation.isPending ? "Retrying..." : "Retry All Failed"}
        </Button>
      }
    >
      <div className="space-y-6 admin-fade-in">
        {/* Honest Telemetry Notice */}
        <div className="rounded-xl border border-[var(--admin-border)] bg-[var(--admin-card-subtle)] px-4 py-2.5 flex items-start gap-2.5 text-xs text-[var(--admin-secondary)]">
          <Info className="w-4 h-4 shrink-0 mt-0.5 text-[var(--admin-muted)]" />
          <span>
            Sync queue and audit log inspector redact secrets, credentials, and raw
            gateway tokens. Click any audit entry row to inspect full change metadata.
          </span>
        </div>

        {/* System Health KPIs */}
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3.5">
          <KpiCard
            surface={
              shellStatus?.syncHealth.status === "sync_error" ? "apricot" : "seafoam"
            }
            label="Billing Connector"
            value={
              shellStatus?.syncHealth.status === "sync_error"
                ? "Attention"
                : "Healthy"
            }
            loading={shellLoading}
            icon={<Activity className="w-4 h-4" strokeWidth={1.75} />}
            meta={shellStatus?.syncHealth.billingMode ?? "Connecting..."}
          />
          <KpiCard
            surface="periwinkle"
            label="Last Successful Sync"
            value={
              <span className="block text-[17px] leading-snug font-semibold tracking-normal">
                {shellStatus?.syncHealth.lastSuccessfulSyncAt
                  ? formatAdminDateTime(shellStatus.syncHealth.lastSuccessfulSyncAt)
                  : "—"}
              </span>
            }
            loading={shellLoading}
            icon={<Clock className="w-4 h-4" strokeWidth={1.75} />}
            meta="Billing & order webhook state"
          />
          <KpiCard
            surface="white"
            label="Pending / Queued Jobs"
            value={(shellStatus?.syncHealth.queueSize ?? 0).toLocaleString("en-IN")}
            loading={shellLoading}
            icon={<Layers className="w-4 h-4" strokeWidth={1.75} />}
            meta="Awaiting worker completion"
          />
          <KpiCard
            surface={failedCount > 0 ? "coral" : "white"}
            label="Failed Operations"
            value={failedCount.toLocaleString("en-IN")}
            loading={shellLoading}
            icon={<AlertCircle className="w-4 h-4" strokeWidth={1.75} />}
            meta={failedCount > 0 ? "Retryable via queue" : "Zero failed operations"}
          />
        </div>

        {/* Sync Job Queue */}
        <Card>
          <CardHeader className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <CardTitle>Synchronization Queue ({filteredJobs.length})</CardTitle>
              <p className="text-xs text-[var(--admin-muted)] mt-0.5">
                Track GST invoice sync, courier tracking pulls, and webhook retries.
              </p>
            </div>
            <SegmentedControl
              ariaLabel="Sync queue status filter"
              value={jobFilter}
              onChange={setJobFilter}
              options={[
                { value: "all", label: `All (${jobs.length})` },
                {
                  value: "failed",
                  label: `Failed (${jobs.filter((j) => j.status === "failed").length})`,
                },
                {
                  value: "pending",
                  label: `Pending (${jobs.filter((j) => j.status === "queued").length})`,
                },
                {
                  value: "completed",
                  label: `Completed (${
                    jobs.filter((j) => j.status === "completed").length
                  })`,
                },
              ]}
            />
          </CardHeader>
          <CardContent className="pt-0">
            {jobsLoading ? (
              <Skeleton className="h-44 w-full" />
            ) : jobsError ? (
              <ErrorState
                message={(jobsError as Error).message}
                onRetry={() => refetchJobs()}
              />
            ) : filteredJobs.length === 0 ? (
              <EmptyState
                title="No jobs in this filter"
                description="All sync operations for this filter have cleared."
              />
            ) : (
              <div className="overflow-x-auto border border-[var(--admin-border)] rounded-xl">
                <table className="w-full text-left text-xs border-collapse">
                  <thead className="bg-[var(--admin-card-subtle)] border-b border-[var(--admin-border)]">
                    <tr>
                      <th className="py-2.5 px-4 font-semibold">Job Type</th>
                      <th className="py-2.5 px-4 font-semibold">Reference</th>
                      <th className="py-2.5 px-4 font-semibold">Attempts</th>
                      <th className="py-2.5 px-4 font-semibold">Severity / Status</th>
                      <th className="py-2.5 px-4 font-semibold">Error Detail</th>
                      <th className="py-2.5 px-4 font-semibold">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--admin-border)]">
                    {filteredJobs.map((job) => (
                      <tr key={job.id} className="hover:bg-[var(--admin-hover)]">
                        <td className="py-2.5 px-4 font-mono">{job.jobType}</td>
                        <td className="py-2.5 px-4 font-semibold tabular-nums">
                          {job.reference}
                        </td>
                        <td className="py-2.5 px-4 tabular-nums">{job.attempts}</td>
                        <td className="py-2.5 px-4">
                          <StatusBadge
                            status={
                              job.status === "completed"
                                ? "paid"
                                : job.status === "failed"
                                ? "failed"
                                : "pending"
                            }
                            labelOverride={job.status}
                          />
                        </td>
                        <td className="py-2.5 px-4 text-[var(--admin-red)]">
                          {job.lastError ?? "—"}
                        </td>
                        <td className="py-2.5 px-4">
                          {job.status === "failed" ? (
                            <Button
                              type="button"
                              size="sm"
                              variant="accent"
                              disabled={retryMutation.isPending}
                              onClick={() => retryMutation.mutate(job.id)}
                            >
                              Retry
                            </Button>
                          ) : (
                            <span className="text-[11px] text-[var(--admin-muted)]">
                              —
                            </span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Audit Log Table */}
        <div className="space-y-3">
          <div>
            <h2 className="admin-h2">Audit Log</h2>
            <p className="text-xs text-[var(--admin-secondary)]">
              Click any entry to inspect detailed state changes and actor attribution.
            </p>
          </div>
          <DataTable<AuditEntry>
            data={auditData?.items ?? []}
            total={auditData?.total ?? 0}
            columns={auditColumns}
            page={queryState.page}
            pageSize={queryState.pageSize}
            sort={queryState.sort}
            search={queryState.search}
            filters={queryState.filters}
            filterConfigs={AUDIT_FILTERS}
            isLoading={auditLoading}
            error={auditError ? (auditError as Error).message : null}
            onRetry={() => refetch()}
            onQueryChange={setQueryState}
            onRowClick={(entry) => setSelectedAudit(entry)}
            searchPlaceholder="Search action, actor, entity, or reason..."
            csvFilename="feathers-audit-log.csv"
          />
        </div>
      </div>

      {/* Audit Log Detail Drawer */}
      <SideDrawer
        open={Boolean(selectedAudit)}
        onClose={() => setSelectedAudit(null)}
        title={selectedAudit ? `Audit Event · ${selectedAudit.action}` : "Audit Event"}
        subtitle={
          selectedAudit
            ? `${formatAdminDateTime(selectedAudit.createdAt)} · ${
                selectedAudit.actorName
              } (${selectedAudit.actorRole})`
            : undefined
        }
        widthClass="max-w-lg"
      >
        {selectedAudit && (
          <div className="space-y-4 text-xs">
            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-xl border border-[var(--admin-border)] bg-[var(--admin-card-subtle)] p-3.5">
                <div className="text-[11px] text-[var(--admin-muted)]">Actor</div>
                <div className="font-semibold text-[var(--admin-text)] mt-0.5">
                  {selectedAudit.actorName}
                </div>
                <div className="text-[11px] uppercase text-[var(--admin-secondary)]">
                  {selectedAudit.actorRole} · ID {selectedAudit.actorId}
                </div>
              </div>
              <div className="rounded-xl border border-[var(--admin-border)] bg-[var(--admin-card-subtle)] p-3.5">
                <div className="text-[11px] text-[var(--admin-muted)]">
                  Target Entity
                </div>
                <div className="font-semibold text-[var(--admin-text)] mt-0.5">
                  {selectedAudit.entityType}
                </div>
                <div className="font-mono text-[11px] text-[var(--admin-secondary)]">
                  {selectedAudit.entityId}
                </div>
              </div>
            </div>

            <div className="rounded-xl border border-[var(--admin-border)] p-4 space-y-3">
              <div className="font-semibold text-[var(--admin-text)]">
                State Transition
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="rounded-lg border border-[var(--admin-border)] bg-[var(--admin-card-subtle)] p-3">
                  <div className="text-[10px] uppercase tracking-wider text-[var(--admin-muted)] mb-1">
                    Before
                  </div>
                  <div className="font-mono text-[var(--admin-secondary)] break-words">
                    {selectedAudit.beforeSummary ?? "None recorded"}
                  </div>
                </div>
                <div className="rounded-lg border border-[var(--admin-surface-citrus-border)] bg-[var(--admin-surface-citrus-bg)] p-3 text-[var(--admin-surface-citrus-fg)]">
                  <div className="text-[10px] uppercase tracking-wider opacity-75 mb-1">
                    After
                  </div>
                  <div className="font-mono font-semibold break-words">
                    {selectedAudit.afterSummary ?? "None recorded"}
                  </div>
                </div>
              </div>
            </div>

            <div className="rounded-xl border border-[var(--admin-border)] p-4 space-y-1.5">
              <div className="font-semibold text-[var(--admin-text)]">
                Recorded Reason
              </div>
              <p className="text-[var(--admin-secondary)] leading-relaxed">
                {selectedAudit.reason || "No manual note recorded for this operation."}
              </p>
            </div>
          </div>
        )}
      </SideDrawer>
    </AdminShell>
  );
}
