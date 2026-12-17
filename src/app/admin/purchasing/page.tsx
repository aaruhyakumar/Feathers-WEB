"use client";

import React, { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { ColumnDef } from "@tanstack/react-table";
import {
  Building2,
  Info,
  Kanban,
  List,
  PackagePlus,
  Plus,
} from "lucide-react";
import { getAdminApiClient } from "@/lib/api/client";
import type { PurchaseOrder, Supplier } from "@/lib/api/types";
import { formatAdminDate, formatInr } from "@/lib/format";
import { useAdminAuth } from "@/components/admin/AdminProviders";
import { AdminModal } from "@/components/admin/AdminModal";
import { AdminShell } from "@/components/admin/AdminShell";
import { DataTable } from "@/components/admin/DataTable";
import { EmptyState } from "@/components/admin/EmptyState";
import { KanbanCard } from "@/components/admin/KanbanCard";
import type { PastelSurface } from "@/components/admin/KpiCard";
import { SideDrawer } from "@/components/admin/SideDrawer";
import { StatusBadge } from "@/components/admin/StatusBadge";
import { useAdminToast } from "@/components/admin/ToastProvider";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { SegmentedControl } from "@/components/ui/segmented-control";

const PO_COLUMNS: ReadonlyArray<{
  status: PurchaseOrder["status"];
  title: string;
  tone: PastelSurface;
  dotColor: string;
}> = [
  { status: "draft", title: "Draft", tone: "lavender", dotColor: "#442B7C" },
  { status: "ordered", title: "Ordered / In Transit", tone: "apricot", dotColor: "#75420E" },
  { status: "received", title: "Received", tone: "seafoam", dotColor: "#125641" },
];

export default function AdminPurchasingPage() {
  const { user, permissions } = useAdminAuth();
  const queryClient = useQueryClient();
  const { pushToast } = useAdminToast();
  const api = useMemo(() => getAdminApiClient(), []);

  const [tab, setTab] = useState<"pos" | "suppliers">("pos");
  const [poView, setPoView] = useState<"board" | "table">("board");
  const [queryState, setQueryState] = useState({
    page: 1,
    pageSize: 20,
    sort: "createdAt:desc",
    search: "",
  });

  const [poModalOpen, setPoModalOpen] = useState(false);
  const [poSupplierId, setPoSupplierId] = useState("sup-1");
  const [poQty, setPoQty] = useState("20");
  const [poCostRs, setPoCostRs] = useState("6500");

  const [supModalOpen, setSupModalOpen] = useState(false);
  const [supForm, setSupForm] = useState({
    name: "",
    gstin: "",
    phone: "",
    email: "",
    city: "Bengaluru",
  });
  const [selectedSupplier, setSelectedSupplier] = useState<Supplier | null>(null);

  const [receiveTarget, setReceiveTarget] = useState<PurchaseOrder | null>(null);
  const [supInvNo, setSupInvNo] = useState("");
  const [supGstin, setSupGstin] = useState("");

  const { data: poData, isLoading, refetch } = useQuery({
    queryKey: ["admin-pos", queryState],
    queryFn: () => api.purchasing.listPurchaseOrders(queryState),
    enabled: Boolean(user && permissions?.canManagePurchasing),
  });

  const { data: suppliers = [] } = useQuery({
    queryKey: ["admin-suppliers"],
    queryFn: () => api.purchasing.listSuppliers(),
    enabled: Boolean(user && permissions?.canManagePurchasing),
  });

  const createPoMutation = useMutation({
    mutationFn: () =>
      api.purchasing.createPurchaseOrder({
        supplierId: poSupplierId,
        items: [
          {
            variantId: "var-1-1",
            quantity: Math.max(1, Number(poQty) || 1),
            unitCostPaise: Math.round((Number(poCostRs) || 0) * 100),
          },
        ],
      }),
    onSuccess: (po) => {
      setPoModalOpen(false);
      pushToast({
        tone: "success",
        title: `Created ${po.poNumber}`,
        description: `Issued for ${po.supplierName}.`,
      });
      queryClient.invalidateQueries({ queryKey: ["admin-pos"] });
    },
    onError: (err: Error) => {
      pushToast({
        tone: "error",
        title: "PO creation failed",
        description: err.message,
      });
    },
  });

  const receiveMutation = useMutation({
    mutationFn: () =>
      api.purchasing.receiveGoods(receiveTarget!.id, supInvNo, supGstin),
    onSuccess: (po) => {
      setReceiveTarget(null);
      setSupInvNo("");
      pushToast({
        tone: "success",
        title: `Goods received · ${po.poNumber}`,
        description: "Primary variant stock & ledger updated.",
      });
      queryClient.invalidateQueries({ queryKey: ["admin-pos"] });
      queryClient.invalidateQueries({ queryKey: ["admin-inventory"] });
    },
    onError: (err: Error) => {
      pushToast({
        tone: "error",
        title: "Goods receipt failed",
        description: err.message,
      });
    },
  });

  const createSupMutation = useMutation({
    mutationFn: () => api.purchasing.createSupplier(supForm),
    onSuccess: (s) => {
      setSupModalOpen(false);
      setSupForm({ name: "", gstin: "", phone: "", email: "", city: "Bengaluru" });
      pushToast({ tone: "success", title: `Added supplier ${s.name}` });
      queryClient.invalidateQueries({ queryKey: ["admin-suppliers"] });
    },
    onError: (err: Error) => {
      pushToast({
        tone: "error",
        title: "Supplier creation failed",
        description: err.message,
      });
    },
  });

  const openReceiveModal = (po: PurchaseOrder) => {
    const sup = suppliers.find((s) => s.id === po.supplierId);
    const suffix = po.poNumber.replace(/[^A-Z0-9]/gi, "").slice(-6) || "0001";
    setReceiveTarget(po);
    setSupInvNo(`SUP-${suffix}`);
    setSupGstin(sup?.gstin ?? "");
  };

  const columns = useMemo<ColumnDef<PurchaseOrder, unknown>[]>(
    () => [
      {
        accessorKey: "poNumber",
        header: "PO #",
        cell: ({ row }) => (
          <div>
            <div className="font-semibold tabular-nums">{row.original.poNumber}</div>
            <div className="text-[11px] text-[var(--admin-muted)]">
              {formatAdminDate(row.original.createdAt)}
            </div>
          </div>
        ),
      },
      { accessorKey: "supplierName", header: "Supplier" },
      {
        id: "itemsCount",
        header: "Units",
        enableSorting: false,
        cell: ({ row }) => (
          <span className="tabular-nums">{row.original.itemsCount}</span>
        ),
      },
      {
        id: "totalPaise",
        header: "PO Total",
        enableSorting: false,
        cell: ({ row }) => (
          <span className="font-semibold tabular-nums">
            {formatInr(row.original.totalPaise)}
          </span>
        ),
      },
      {
        id: "status",
        header: "Status",
        enableSorting: false,
        cell: ({ row }) => (
          <StatusBadge
            status={row.original.status === "received" ? "paid" : "pending"}
            labelOverride={row.original.status}
          />
        ),
      },
      {
        id: "actions",
        header: "Goods Receipt",
        enableSorting: false,
        cell: ({ row }) =>
          row.original.status === "ordered" ? (
            <Button
              type="button"
              size="sm"
              variant="accent"
              onClick={() => openReceiveModal(row.original)}
            >
              <PackagePlus className="w-3.5 h-3.5" strokeWidth={1.75} />
              Receive Goods
            </Button>
          ) : (
            <span className="text-xs text-[var(--admin-muted)]">Stock posted</span>
          ),
      },
    ],
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [suppliers]
  );

  if (user && !permissions?.canManagePurchasing) {
    return (
      <AdminShell title="Purchasing" subtitle="Access restricted for this role.">
        <div className="admin-card p-8 text-center text-sm text-[var(--admin-secondary)]">
          Manager or Owner access required.
        </div>
      </AdminShell>
    );
  }

  const posList = poData?.items ?? [];

  return (
    <AdminShell
      title="Purchasing & Suppliers"
      subtitle="Purchase orders, supplier directory, and incoming GST purchase receipts."
      actions={
        <div className="flex flex-wrap items-center gap-2">
          <SegmentedControl<"pos" | "suppliers">
            ariaLabel="Purchasing section"
            value={tab}
            onChange={setTab}
            options={[
              { value: "pos", label: "Purchase Orders", badge: poData?.total ?? 0 },
              {
                value: "suppliers",
                label: "Suppliers",
                badge: suppliers.length,
              },
            ]}
          />
          {tab === "pos" && (
            <SegmentedControl<"board" | "table">
              ariaLabel="PO view mode"
              size="sm"
              value={poView}
              onChange={setPoView}
              options={[
                {
                  value: "board",
                  label: "Board",
                  icon: <Kanban className="w-3.5 h-3.5" strokeWidth={1.75} />,
                },
                {
                  value: "table",
                  label: "Table",
                  icon: <List className="w-3.5 h-3.5" strokeWidth={1.75} />,
                },
              ]}
            />
          )}
          <Button
            type="button"
            variant="accent"
            size="sm"
            onClick={() =>
              tab === "pos" ? setPoModalOpen(true) : setSupModalOpen(true)
            }
          >
            <Plus className="w-4 h-4" strokeWidth={1.75} />
            {tab === "pos" ? "New PO" : "New Supplier"}
          </Button>
        </div>
      }
    >
      <div className="space-y-4">
        {/* Honest Backend Limitation Notice */}
        <div className="rounded-xl border border-[var(--admin-blue-border)] bg-[var(--admin-blue-bg)] px-4 py-2.5 text-xs text-[var(--admin-blue)] flex items-start gap-2.5">
          <Info className="w-4 h-4 shrink-0 mt-0.5" strokeWidth={1.75} />
          <span>
            Purchasing currently binds new POs to a single SKU entry and logs goods receipts against the primary inventory item in the store provider; PostgreSQL purchasing tables are pending backend migration.
          </span>
        </div>

        {tab === "pos" ? (
          poView === "board" ? (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {PO_COLUMNS.map((col) => {
                const colPos = posList.filter((p) => p.status === col.status);
                return (
                  <section
                    key={col.status}
                    className="admin-card flex flex-col max-h-[600px]"
                  >
                    <div className="px-4 py-3 border-b border-[var(--admin-border)] flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <span
                          className="w-2 h-2 rounded-full"
                          style={{ backgroundColor: col.dotColor }}
                        />
                        <h3 className="text-xs font-semibold text-[var(--admin-text)]">
                          {col.title}
                        </h3>
                      </div>
                      <span className="px-2 py-0.5 rounded-lg bg-[var(--admin-card-subtle)] text-[11px] font-semibold tabular-nums">
                        {colPos.length}
                      </span>
                    </div>

                    <div className="p-3 space-y-2.5 overflow-y-auto flex-1">
                      {colPos.length === 0 ? (
                        <EmptyState
                          title={`No ${col.status} POs`}
                          description="No loaded purchase orders in this stage."
                          className="py-6"
                        />
                      ) : (
                        colPos.map((po) => (
                          <KanbanCard
                            key={po.id}
                            tone={col.tone}
                            title={po.poNumber}
                            subtitle={po.supplierName}
                            meta={`${po.itemsCount} unit(s) · ${formatAdminDate(po.createdAt)}`}
                            footerLeft={
                              <span className="font-bold tabular-nums">
                                {formatInr(po.totalPaise)}
                              </span>
                            }
                            footerRight={
                              po.status === "ordered" ? (
                                <Button
                                  type="button"
                                  size="sm"
                                  variant="accent"
                                  onClick={() => openReceiveModal(po)}
                                >
                                  Receive Goods
                                </Button>
                              ) : (
                                <StatusBadge
                                  status={po.status === "received" ? "paid" : "draft"}
                                  labelOverride={po.status}
                                />
                              )
                            }
                          />
                        ))
                      )}
                    </div>
                  </section>
                );
              })}
            </div>
          ) : (
            <DataTable<PurchaseOrder>
              data={posList}
              total={poData?.total ?? 0}
              columns={columns}
              page={queryState.page}
              pageSize={queryState.pageSize}
              sort={queryState.sort}
              search={queryState.search}
              isLoading={isLoading}
              onRetry={() => refetch()}
              onQueryChange={(q) =>
                setQueryState({
                  page: q.page,
                  pageSize: q.pageSize,
                  sort: q.sort || "createdAt:desc",
                  search: q.search || "",
                })
              }
              searchPlaceholder="Search PO # or supplier name..."
              csvFilename="feathers-purchase-orders.csv"
            />
          )
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {suppliers.map((s) => (
              <Card
                key={s.id}
                onClick={() => setSelectedSupplier(s)}
                className="cursor-pointer hover:border-[var(--admin-text)]/40 transition-colors"
              >
                <CardHeader className="flex items-center justify-between gap-2">
                  <CardTitle className="flex items-center gap-2 truncate">
                    <Building2 className="w-4 h-4 text-[var(--admin-secondary)] shrink-0" strokeWidth={1.75} />
                    <span className="truncate">{s.name}</span>
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-1.5 text-xs">
                  <div className="font-mono text-[var(--admin-text)]">
                    GSTIN: {s.gstin}
                  </div>
                  <div className="text-[var(--admin-secondary)]">
                    {s.phone} · {s.email}
                  </div>
                  <div className="text-[var(--admin-muted)]">{s.city}</div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </div>

      {/* Supplier Profile Drawer */}
      <SideDrawer
        open={Boolean(selectedSupplier)}
        onClose={() => setSelectedSupplier(null)}
        title={selectedSupplier?.name ?? "Supplier"}
        subtitle={selectedSupplier ? `${selectedSupplier.city} · GSTIN ${selectedSupplier.gstin}` : undefined}
      >
        {selectedSupplier && (
          <div className="space-y-4 text-xs">
            <div className="rounded-xl border border-[var(--admin-border)] p-4 space-y-1.5">
              <div className="font-semibold text-[var(--admin-text)]">
                Contact Information
              </div>
              <div className="text-[var(--admin-secondary)]">
                Phone: {selectedSupplier.phone}
              </div>
              <div className="text-[var(--admin-secondary)]">
                Email: {selectedSupplier.email}
              </div>
              <div className="font-mono text-[var(--admin-secondary)]">
                GSTIN: {selectedSupplier.gstin}
              </div>
            </div>

            <div className="space-y-2">
              <div className="font-semibold text-[var(--admin-text)]">
                Loaded Purchase Orders
              </div>
              {posList
                .filter((p) => p.supplierId === selectedSupplier.id)
                .map((p) => (
                  <div
                    key={p.id}
                    className="rounded-xl border border-[var(--admin-border)] p-3 flex items-center justify-between"
                  >
                    <div>
                      <div className="font-semibold">{p.poNumber}</div>
                      <div className="text-[11px] text-[var(--admin-muted)]">
                        {formatAdminDate(p.createdAt)} · {p.itemsCount} units
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="font-bold tabular-nums">
                        {formatInr(p.totalPaise)}
                      </div>
                      <StatusBadge
                        status={p.status === "received" ? "paid" : "pending"}
                        labelOverride={p.status}
                      />
                    </div>
                  </div>
                ))}
            </div>
          </div>
        )}
      </SideDrawer>

      {/* Modals */}
      <AdminModal
        open={poModalOpen}
        onClose={() => setPoModalOpen(false)}
        title="Create Purchase Order"
      >
        <form
          className="space-y-3 text-xs"
          onSubmit={(e) => {
            e.preventDefault();
            createPoMutation.mutate();
          }}
        >
          <div>
            <label className="block font-semibold mb-1">Supplier</label>
            <select
              value={poSupplierId}
              onChange={(e) => setPoSupplierId(e.target.value)}
              className="h-9 w-full rounded-[10px] border border-[var(--admin-border)] bg-[var(--admin-card)] px-3"
            >
              {suppliers.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold mb-1">Units</label>
              <Input
                type="number"
                min={1}
                value={poQty}
                onChange={(e) => setPoQty(e.target.value)}
              />
            </div>
            <div>
              <label className="block font-semibold mb-1">Unit Cost (₹)</label>
              <Input
                type="number"
                min={1}
                value={poCostRs}
                onChange={(e) => setPoCostRs(e.target.value)}
              />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setPoModalOpen(false)}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              variant="accent"
              disabled={createPoMutation.isPending}
            >
              {createPoMutation.isPending ? "Creating..." : "Issue Purchase Order"}
            </Button>
          </div>
        </form>
      </AdminModal>

      <AdminModal
        open={Boolean(receiveTarget)}
        onClose={() => setReceiveTarget(null)}
        title={`Receive Goods · ${receiveTarget?.poNumber ?? ""}`}
        subtitle="Logs purchase invoice GST details and posts stock."
      >
        <form
          className="space-y-3 text-xs"
          onSubmit={(e) => {
            e.preventDefault();
            receiveMutation.mutate();
          }}
        >
          <div>
            <label className="block font-semibold mb-1">
              Supplier Tax Invoice #
            </label>
            <Input
              required
              value={supInvNo}
              onChange={(e) => setSupInvNo(e.target.value)}
            />
          </div>
          <div>
            <label className="block font-semibold mb-1">Supplier GSTIN</label>
            <Input
              required
              value={supGstin}
              onChange={(e) => setSupGstin(e.target.value)}
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setReceiveTarget(null)}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              variant="accent"
              disabled={receiveMutation.isPending}
            >
              {receiveMutation.isPending ? "Posting..." : "Confirm Goods Received"}
            </Button>
          </div>
        </form>
      </AdminModal>

      <AdminModal
        open={supModalOpen}
        onClose={() => setSupModalOpen(false)}
        title="Add Supplier"
      >
        <form
          className="space-y-3 text-xs"
          onSubmit={(e) => {
            e.preventDefault();
            createSupMutation.mutate();
          }}
        >
          <Input
            required
            placeholder="Supplier Company Name"
            value={supForm.name}
            onChange={(e) => setSupForm((p) => ({ ...p, name: e.target.value }))}
          />
          <Input
            required
            placeholder="GSTIN (15 characters)"
            value={supForm.gstin}
            onChange={(e) =>
              setSupForm((p) => ({ ...p, gstin: e.target.value.toUpperCase() }))
            }
          />
          <Input
            required
            placeholder="Phone"
            value={supForm.phone}
            onChange={(e) => setSupForm((p) => ({ ...p, phone: e.target.value }))}
          />
          <Input
            required
            type="email"
            placeholder="Email"
            value={supForm.email}
            onChange={(e) => setSupForm((p) => ({ ...p, email: e.target.value }))}
          />
          <Input
            required
            placeholder="City"
            value={supForm.city}
            onChange={(e) => setSupForm((p) => ({ ...p, city: e.target.value }))}
          />
          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setSupModalOpen(false)}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              variant="accent"
              disabled={createSupMutation.isPending}
            >
              {createSupMutation.isPending ? "Saving..." : "Save Supplier"}
            </Button>
          </div>
        </form>
      </AdminModal>
    </AdminShell>
  );
}
