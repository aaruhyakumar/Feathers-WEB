"use client";

import React, { Suspense, useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { ColumnDef } from "@tanstack/react-table";
import {
  Building2,
  ExternalLink,
  IndianRupee,
  Mail,
  MapPin,
  Phone,
  Plus,
  Repeat,
  StickyNote,
  Users,
} from "lucide-react";
import { getAdminApiClient } from "@/lib/api/client";
import type { Customer } from "@/lib/api/types";
import {
  formatAdminDate,
  formatIndianPhone,
  formatInr,
  formatInrWhole,
} from "@/lib/format";
import { useAdminAuth } from "@/components/admin/AdminProviders";
import { AdminModal } from "@/components/admin/AdminModal";
import { AdminShell } from "@/components/admin/AdminShell";
import { DataTable, type DataTableFilterConfig } from "@/components/admin/DataTable";
import { EmptyState } from "@/components/admin/EmptyState";
import { ErrorState } from "@/components/admin/ErrorState";
import { KpiCard } from "@/components/admin/KpiCard";
import { SideDrawer } from "@/components/admin/SideDrawer";
import { StatusBadge } from "@/components/admin/StatusBadge";
import { useAdminToast } from "@/components/admin/ToastProvider";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";

const CUSTOMER_FILTERS: DataTableFilterConfig[] = [
  {
    key: "status",
    label: "Account Status",
    options: [
      { value: "all", label: "All Accounts" },
      { value: "active", label: "Active" },
      { value: "inactive", label: "Deactivated" },
    ],
  },
  {
    key: "segment",
    label: "Segment",
    options: [
      { value: "all", label: "All Segments" },
      { value: "new", label: "New" },
      { value: "returning", label: "Returning" },
      { value: "repeat", label: "Repeat (2+)" },
      { value: "high_value", label: "High Value" },
      { value: "inactive", label: "Inactive" },
      { value: "b2b", label: "B2B / GSTIN" },
    ],
  },
];

function getInitials(name: string): string {
  const cleaned = name.replace(/\([^)]*\)/g, "").trim();
  const parts = cleaned.split(/\s+/).filter((p) => /[a-zA-Z0-9]/.test(p));
  if (parts.length === 0) return "CU";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

function CustomersWorkspace() {
  const queryClient = useQueryClient();
  const searchParams = useSearchParams();
  const initialSearch = searchParams.get("search") ?? "";
  const { user, permissions } = useAdminAuth();
  const { pushToast } = useAdminToast();
  const api = useMemo(() => getAdminApiClient(), []);

  const [syncedParamSearch, setSyncedParamSearch] = useState(initialSearch);
  const [queryState, setQueryState] = useState<{
    page: number;
    pageSize: number;
    sort?: string;
    search?: string;
    filters?: Record<string, string | undefined>;
  }>({
    page: 1,
    pageSize: 20,
    sort: "name:asc",
    search: initialSearch,
  });

  if (initialSearch !== syncedParamSearch) {
    setSyncedParamSearch(initialSearch);
    setQueryState((prev) => ({ ...prev, page: 1, search: initialSearch }));
  }

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [notesDraft, setNotesDraft] = useState("");
  const [createOpen, setCreateOpen] = useState(false);
  const [newForm, setNewForm] = useState({
    name: "",
    phone: "",
    email: "",
    city: "Bengaluru",
    state: "Karnataka",
    pincode: "560038",
    gstin: "",
  });

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ["admin-customers", queryState],
    queryFn: () => api.customers.list(queryState),
    enabled: Boolean(user && permissions?.canManageCustomers),
  });

  const {
    data: detail,
    isLoading: detailLoading,
    error: detailError,
    refetch: refetchDetail,
  } = useQuery({
    queryKey: ["admin-customer-detail", selectedId],
    queryFn: async () => {
      if (!selectedId) return null;
      const d = await api.customers.getById(selectedId);
      setNotesDraft(d?.customer.notes ?? "");
      return d;
    },
    enabled: Boolean(selectedId && user && permissions?.canManageCustomers),
  });

  const saveNoteMutation = useMutation({
    mutationFn: () => api.customers.updateNotes(selectedId!, notesDraft),
    onSuccess: () => {
      pushToast({
        tone: "success",
        title: "Player notes saved",
        description: "Updated customer profile notes.",
      });
      queryClient.invalidateQueries({ queryKey: ["admin-customer-detail", selectedId] });
      queryClient.invalidateQueries({ queryKey: ["admin-customers"] });
    },
    onError: (err: Error) => {
      pushToast({
        tone: "error",
        title: "Failed to save notes",
        description: err.message,
      });
    },
  });

  const toggleActiveMutation = useMutation({
    mutationFn: ({ id, nextActive }: { id: string; nextActive: boolean }) =>
      api.customers.setActive!(id, nextActive),
    onSuccess: (res) => {
      pushToast({
        tone: "success",
        title: res.customer.isActive ? "Customer activated" : "Customer deactivated",
        description: res.customer.isActive
          ? "Account re-enabled."
          : `Account deactivated (${res.revokedSessionsCount} session(s) revoked).`,
      });
      queryClient.invalidateQueries({ queryKey: ["admin-customer-detail", selectedId] });
      queryClient.invalidateQueries({ queryKey: ["admin-customers"] });
    },
    onError: (err: Error) => {
      pushToast({ tone: "error", title: "Account update failed", description: err.message });
    },
  });

  const revokeSessionsMutation = useMutation({
    mutationFn: (id: string) => api.customers.revokeSessions!(id),
    onSuccess: (res) => {
      pushToast({
        tone: "success",
        title: "Sessions revoked",
        description: `Revoked ${res.revokedCount} active session(s).`,
      });
      queryClient.invalidateQueries({ queryKey: ["admin-customer-detail", selectedId] });
    },
    onError: (err: Error) => {
      pushToast({ tone: "error", title: "Revocation failed", description: err.message });
    },
  });

  const resetPasswordMutation = useMutation({
    mutationFn: (id: string) => api.customers.initiatePasswordReset!(id),
    onSuccess: (res) => {
      pushToast({ tone: "success", title: "Password reset issued", description: res.message });
    },
    onError: (err: Error) => {
      pushToast({ tone: "error", title: "Password reset failed", description: err.message });
    },
  });

  const createMutation = useMutation({
    mutationFn: () =>
      api.customers.create({
        ...newForm,
        gstin: newForm.gstin.trim() || null,
      }),
    onSuccess: (created) => {
      setCreateOpen(false);
      setNewForm({
        name: "",
        phone: "",
        email: "",
        city: "Bengaluru",
        state: "Karnataka",
        pincode: "560038",
        gstin: "",
      });
      pushToast({
        tone: "success",
        title: "Customer added",
        description: `${created.name} is now in your directory.`,
      });
      queryClient.invalidateQueries({ queryKey: ["admin-customers"] });
    },
    onError: (err: Error) => {
      pushToast({
        tone: "error",
        title: "Could not create customer",
        description: err.message,
      });
    },
  });

  const summary = useMemo(() => {
    const items = data?.items ?? [];
    const total = data?.total ?? items.length;
    const repeatCount = items.filter((c) => c.ordersCount > 1).length;
    const b2bCount = items.filter((c) => Boolean(c.gstin)).length;
    const totalSpendPaise = items.reduce((acc, c) => acc + c.totalSpentPaise, 0);
    return {
      total,
      loadedCount: items.length,
      repeatCount,
      b2bCount,
      totalSpendPaise,
      isPartial: total > items.length,
    };
  }, [data]);

  const columns = useMemo<ColumnDef<Customer, unknown>[]>(
    () => [
      {
        accessorKey: "name",
        header: "Customer",
        cell: ({ row }) => {
          const c = row.original;
          return (
            <div className="flex items-center gap-3">
              <span
                className={`w-9 h-9 rounded-xl flex items-center justify-center text-xs font-bold shrink-0 ${
                  c.gstin
                    ? "bg-[#D4ED91] text-[#161B19]"
                    : "bg-[var(--admin-card-subtle)] border border-[var(--admin-border)] text-[var(--admin-text)]"
                }`}
              >
                {getInitials(c.name)}
              </span>
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <span className="font-semibold text-[var(--admin-text)] truncate">
                    {c.name}
                  </span>
                  {c.gstin && (
                    <span className="inline-flex items-center px-1.5 py-0.5 rounded-md text-[10px] font-semibold bg-[var(--admin-surface-citrus-bg)] text-[var(--admin-surface-citrus-fg)] border border-[var(--admin-surface-citrus-border)]">
                      B2B
                    </span>
                  )}
                </div>
                <div className="text-[11px] text-[var(--admin-secondary)] truncate">
                  {c.email}
                </div>
              </div>
            </div>
          );
        },
      },
      {
        id: "phone",
        header: "Contact",
        enableSorting: false,
        cell: ({ row }) => (
          <span className="tabular-nums text-[var(--admin-secondary)]">
            {formatIndianPhone(row.original.phone)}
          </span>
        ),
      },
      {
        id: "city",
        header: "Location",
        enableSorting: false,
        cell: ({ row }) => (
          <div>
            <div className="font-medium text-[var(--admin-text)]">
              {row.original.city}, {row.original.state}
            </div>
            <div className="text-[11px] text-[var(--admin-muted)] tabular-nums">
              PIN {row.original.pincode}
            </div>
          </div>
        ),
      },
      {
        accessorKey: "ordersCount",
        header: "Orders",
        cell: ({ row }) => (
          <span className="font-semibold tabular-nums">
            {row.original.ordersCount}
          </span>
        ),
      },
      {
        accessorKey: "totalSpentPaise",
        header: "Lifetime Spend",
        cell: ({ row }) => (
          <span className="font-semibold tabular-nums">
            {formatInrWhole(row.original.totalSpentPaise)}
          </span>
        ),
      },
      {
        accessorKey: "lastOrderAt",
        header: "Last Order",
        cell: ({ row }) => (
          <span className="text-[var(--admin-secondary)]">
            {formatAdminDate(row.original.lastOrderAt)}
          </span>
        ),
      },
    ],
    []
  );

  if (user && !permissions?.canManageCustomers) {
    return (
      <AdminShell title="Customers" subtitle="Access restricted for this role.">
        <EmptyState
          title="Permission required"
          description="Your role does not have access to customer directory records or profiles."
        />
      </AdminShell>
    );
  }

  return (
    <AdminShell
      title="Customers"
      subtitle="Customer directory, B2B GSTIN accounts, order history, and court stringing notes."
      actions={
        <Button
          type="button"
          variant="accent"
          size="sm"
          onClick={() => setCreateOpen(true)}
        >
          <Plus className="w-4 h-4" strokeWidth={1.75} />
          Add Customer
        </Button>
      }
    >
      <div className="space-y-5 admin-fade-in">
        {/* Customer Overview KPI Strip */}
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3.5">
          <KpiCard
            surface="periwinkle"
            label="Total Customers"
            value={summary.total.toLocaleString("en-IN")}
            loading={isLoading}
            icon={<Users className="w-4 h-4" strokeWidth={1.75} />}
            meta={queryState.search ? "Matching current filter" : "Active customer directory"}
          />
          <KpiCard
            surface="seafoam"
            label="Repeat Players"
            value={summary.repeatCount.toLocaleString("en-IN")}
            loading={isLoading}
            icon={<Repeat className="w-4 h-4" strokeWidth={1.75} />}
            meta={
              summary.isPartial
                ? `Across ${summary.loadedCount} shown rows`
                : "2+ completed orders"
            }
          />
          <KpiCard
            surface="citrus"
            label="B2B / GSTIN Accounts"
            value={summary.b2bCount.toLocaleString("en-IN")}
            loading={isLoading}
            icon={<Building2 className="w-4 h-4" strokeWidth={1.75} />}
            meta={
              summary.isPartial
                ? `Across ${summary.loadedCount} shown rows`
                : "Registered tax entities"
            }
          />
          <KpiCard
            surface="white"
            label="Directory Spend"
            value={formatInrWhole(summary.totalSpendPaise)}
            loading={isLoading}
            icon={<IndianRupee className="w-4 h-4" strokeWidth={1.75} />}
            meta={
              summary.isPartial
                ? `Sum of ${summary.loadedCount} visible customers`
                : "Cumulative directory value"
            }
          />
        </div>

        {/* Customer Directory */}
        <DataTable<Customer>
          data={data?.items ?? []}
          total={data?.total ?? 0}
          columns={columns}
          page={queryState.page}
          pageSize={queryState.pageSize}
          sort={queryState.sort}
          search={queryState.search}
          filters={queryState.filters}
          filterConfigs={CUSTOMER_FILTERS}
          isLoading={isLoading}
          error={error ? (error as Error).message : null}
          onRetry={() => refetch()}
          onQueryChange={setQueryState}
          onRowClick={(c) => setSelectedId(c.id)}
          searchPlaceholder="Search customer name, phone, email, ID, or city..."
          csvFilename="feathers-customers.csv"
        />
      </div>

      {/* Customer Profile Drawer */}
      <SideDrawer
        open={Boolean(selectedId)}
        onClose={() => setSelectedId(null)}
        title={detail?.customer.name ?? "Customer Profile"}
        subtitle={
          detail
            ? `${detail.customer.city}, ${detail.customer.state} · ${formatIndianPhone(
                detail.customer.phone
              )}`
            : "Loading customer details..."
        }
        widthClass="max-w-xl"
      >
        {detailLoading ? (
          <div className="space-y-4">
            <Skeleton className="h-20 w-full" />
            <Skeleton className="h-28 w-full" />
            <Skeleton className="h-44 w-full" />
          </div>
        ) : detailError ? (
          <ErrorState
            message={(detailError as Error).message}
            onRetry={() => refetchDetail()}
          />
        ) : detail ? (
          <div className="space-y-5 text-xs">
            {/* Key Metrics */}
            <div className="grid grid-cols-3 gap-2.5">
              <div className="rounded-xl border border-[var(--admin-surface-periwinkle-border)] bg-[var(--admin-surface-periwinkle-bg)] p-3">
                <div className="text-[11px] opacity-80">Total Orders</div>
                <div className="text-lg font-semibold tabular-nums mt-0.5">
                  {detail.customer.ordersCount}
                </div>
              </div>
              <div className="rounded-xl border border-[var(--admin-surface-seafoam-border)] bg-[var(--admin-surface-seafoam-bg)] p-3">
                <div className="text-[11px] opacity-80">Lifetime Spend</div>
                <div className="text-lg font-semibold tabular-nums mt-0.5">
                  {formatInrWhole(detail.customer.totalSpentPaise)}
                </div>
              </div>
              <div className="rounded-xl border border-[var(--admin-border)] bg-[var(--admin-card-subtle)] p-3">
                <div className="text-[11px] text-[var(--admin-secondary)]">
                  Last Activity
                </div>
                <div className="text-xs font-semibold mt-1.5">
                  {formatAdminDate(detail.customer.lastOrderAt)}
                </div>
              </div>
            </div>

            {/* Contact & Tax Details */}
            <div className="rounded-xl border border-[var(--admin-border)] bg-[var(--admin-card-subtle)] p-4 space-y-2.5">
              <div className="font-semibold text-[var(--admin-text)] flex items-center justify-between">
                <span>Contact & Billing Details</span>
                {detail.customer.gstin ? (
                  <span className="px-2 py-0.5 rounded-md font-mono text-[11px] bg-[var(--admin-surface-citrus-bg)] text-[var(--admin-surface-citrus-fg)] border border-[var(--admin-surface-citrus-border)]">
                    GSTIN: {detail.customer.gstin}
                  </span>
                ) : (
                  <span className="text-[11px] text-[var(--admin-muted)]">
                    B2C Individual
                  </span>
                )}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[var(--admin-secondary)]">
                <div className="flex items-center gap-2">
                  <Mail className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">{detail.customer.email}</span>
                </div>
                <div className="flex items-center gap-2 tabular-nums">
                  <Phone className="w-3.5 h-3.5 shrink-0" />
                  <span>{formatIndianPhone(detail.customer.phone)}</span>
                </div>
                <div className="flex items-center gap-2 sm:col-span-2">
                  <MapPin className="w-3.5 h-3.5 shrink-0" />
                  <span>
                    {detail.customer.city}, {detail.customer.state} —{" "}
                    <span className="tabular-nums">{detail.customer.pincode}</span>
                  </span>
                </div>
              </div>
            </div>

            {/* Internal Notes */}
            <div className="space-y-2">
              <label className="flex items-center gap-1.5 font-semibold text-[var(--admin-text)]">
                <StickyNote className="w-3.5 h-3.5" />
                Internal Player &amp; Stringing Notes
              </label>
              <div className="flex gap-2">
                <Input
                  value={notesDraft}
                  onChange={(e) => setNotesDraft(e.target.value)}
                  placeholder="Preferred tension, grip size, B2B billing notes..."
                />
                <Button
                  type="button"
                  variant="accent"
                  disabled={saveNoteMutation.isPending}
                  onClick={() => saveNoteMutation.mutate()}
                >
                  {saveNoteMutation.isPending ? "Saving..." : "Save"}
                </Button>
              </div>
            </div>

            {/* Account Security Controls */}
            {api.customers.setActive && (
              <div className="rounded-xl border border-[var(--admin-border)] p-3.5 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-[var(--admin-text)]">
                    Account Controls &amp; Segment ({detail.customer.segment ?? "new"})
                  </span>
                  <StatusBadge
                    status={detail.customer.isActive === false ? "cancelled" : "paid"}
                    labelOverride={detail.customer.isActive === false ? "Deactivated" : "Active"}
                  />
                </div>
                <div className="flex flex-wrap gap-2">
                  <Button
                    type="button"
                    size="sm"
                    variant={detail.customer.isActive === false ? "accent" : "outline"}
                    disabled={toggleActiveMutation.isPending}
                    onClick={() =>
                      toggleActiveMutation.mutate({
                        id: detail.customer.id,
                        nextActive: detail.customer.isActive === false,
                      })
                    }
                  >
                    {detail.customer.isActive === false ? "Activate Account" : "Deactivate Account"}
                  </Button>
                  {api.customers.revokeSessions && (
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      disabled={revokeSessionsMutation.isPending}
                      onClick={() => revokeSessionsMutation.mutate(detail.customer.id)}
                    >
                      Revoke Sessions
                    </Button>
                  )}
                  {api.customers.initiatePasswordReset && (
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      disabled={resetPasswordMutation.isPending || detail.customer.isActive === false}
                      onClick={() => resetPasswordMutation.mutate(detail.customer.id)}
                    >
                      Send Reset Link
                    </Button>
                  )}
                </div>
              </div>
            )}

            {/* Order History */}
            <div className="space-y-2.5">
              <div className="font-semibold text-[var(--admin-text)] flex items-center justify-between">
                <span>Order History ({detail.orders.length})</span>
              </div>
              {detail.orders.length === 0 ? (
                <EmptyState
                  title="No orders recorded yet"
                  description="Completed or pending orders for this customer will appear here."
                />
              ) : (
                <div className="space-y-2">
                  {detail.orders.map((o) => (
                    <Link
                      key={o.id}
                      href={`/admin/orders/${o.id}`}
                      className="flex items-center justify-between gap-3 rounded-xl border border-[var(--admin-border)] bg-[var(--admin-card)] p-3 hover:bg-[var(--admin-hover)] transition-colors"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 font-semibold text-[var(--admin-text)] tabular-nums">
                          <span>{o.orderNumber}</span>
                          <ExternalLink className="w-3 h-3 text-[var(--admin-muted)]" />
                        </div>
                        <div className="text-[11px] text-[var(--admin-secondary)] mt-0.5">
                          {formatAdminDate(o.createdAt)} · {o.itemsCount} item(s)
                        </div>
                      </div>
                      <div className="flex items-center gap-2.5 shrink-0">
                        <StatusBadge status={o.status} />
                        <span className="font-semibold tabular-nums text-[var(--admin-text)]">
                          {formatInr(o.totalPaise)}
                        </span>
                      </div>
                    </Link>
                  ))}
                </div>
              )}
            </div>
          </div>
        ) : (
          <EmptyState title="Customer not found" />
        )}
      </SideDrawer>

      {/* Add Customer Modal */}
      <AdminModal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Add Customer"
        subtitle="Create a customer or B2B academy record."
      >
        <form
          className="space-y-3.5 text-xs"
          onSubmit={(e) => {
            e.preventDefault();
            createMutation.mutate();
          }}
        >
          <div>
            <label className="block font-medium mb-1">Full Name</label>
            <Input
              required
              placeholder="e.g. Rohan Kulkarni"
              value={newForm.name}
              onChange={(e) => setNewForm((p) => ({ ...p, name: e.target.value }))}
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-medium mb-1">Mobile</label>
              <Input
                required
                placeholder="+91 98..."
                value={newForm.phone}
                onChange={(e) => setNewForm((p) => ({ ...p, phone: e.target.value }))}
              />
            </div>
            <div>
              <label className="block font-medium mb-1">Email</label>
              <Input
                type="email"
                required
                placeholder="player@example.com"
                value={newForm.email}
                onChange={(e) => setNewForm((p) => ({ ...p, email: e.target.value }))}
              />
            </div>
          </div>
          <div className="grid grid-cols-3 gap-2.5">
            <div>
              <label className="block font-medium mb-1">City</label>
              <Input
                value={newForm.city}
                onChange={(e) => setNewForm((p) => ({ ...p, city: e.target.value }))}
              />
            </div>
            <div>
              <label className="block font-medium mb-1">State</label>
              <Input
                value={newForm.state}
                onChange={(e) => setNewForm((p) => ({ ...p, state: e.target.value }))}
              />
            </div>
            <div>
              <label className="block font-medium mb-1">PIN Code</label>
              <Input
                value={newForm.pincode}
                onChange={(e) => setNewForm((p) => ({ ...p, pincode: e.target.value }))}
              />
            </div>
          </div>
          <div>
            <label className="block font-medium mb-1">Business GSTIN (optional)</label>
            <Input
              placeholder="29AAACF4412M1Z9"
              value={newForm.gstin}
              onChange={(e) => setNewForm((p) => ({ ...p, gstin: e.target.value }))}
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setCreateOpen(false)}
              disabled={createMutation.isPending}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              variant="accent"
              disabled={createMutation.isPending}
            >
              {createMutation.isPending ? "Creating..." : "Create Customer"}
            </Button>
          </div>
        </form>
      </AdminModal>
    </AdminShell>
  );
}

export default function AdminCustomersPage() {
  return (
    <Suspense
      fallback={
        <AdminShell title="Customers" subtitle="Loading customer workspace...">
          <div className="space-y-4">
            <Skeleton className="h-28 w-full" />
            <Skeleton className="h-96 w-full" />
          </div>
        </AdminShell>
      }
    >
      <CustomersWorkspace />
    </Suspense>
  );
}
