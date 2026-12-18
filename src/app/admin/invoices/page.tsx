"use client";

import React, { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { ColumnDef } from "@tanstack/react-table";
import {
  CheckCircle2,
  ExternalLink,
  FileMinus2,
  FilePlus2,
  FileSpreadsheet,
  FileText,
  IndianRupee,
  Mail,
  Printer,
  ShieldCheck,
} from "lucide-react";
import { getAdminApiClient } from "@/lib/api/client";
import type { CreditNote, Invoice } from "@/lib/api/types";
import { formatAdminDate, formatInr, formatInrWhole } from "@/lib/format";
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
import { SegmentedControl } from "@/components/ui/segmented-control";
import { Skeleton } from "@/components/ui/skeleton";

const INVOICE_FILTERS: DataTableFilterConfig[] = [
  {
    key: "status",
    label: "Invoice Status",
    options: [
      { value: "all", label: "All Invoices" },
      { value: "issued", label: "Issued" },
      { value: "cancelled_by_credit_note", label: "Cancelled by Credit Note" },
    ],
  },
];

export default function AdminInvoicesPage() {
  const queryClient = useQueryClient();
  const { user, permissions } = useAdminAuth();
  const { pushToast } = useAdminToast();
  const api = useMemo(() => getAdminApiClient(), []);

  const [tab, setTab] = useState<"invoices" | "creditNotes" | "debitNotes">("invoices");
  const [queryState, setQueryState] = useState<{
    page: number;
    pageSize: number;
    sort?: string;
    search?: string;
    filters?: Record<string, string | undefined>;
  }>({
    page: 1,
    pageSize: 20,
    sort: "issuedAt:desc",
    search: "",
    filters: { status: "all" },
  });

  const [viewInvoice, setViewInvoice] = useState<Invoice | null>(null);
  const [pdfBusy, setPdfBusy] = useState(false);
  const [emailBusy, setEmailBusy] = useState(false);
  const [noteTarget, setNoteTarget] = useState<{
    kind: "credit" | "debit";
    invoice: Invoice;
  } | null>(null);
  const [noteAmountRs, setNoteAmountRs] = useState("");
  const [noteReason, setNoteReason] = useState("");

  const {
    data: invData,
    isLoading: invLoading,
    error: invError,
    refetch: refetchInvoices,
  } = useQuery({
    queryKey: ["admin-invoices", queryState],
    queryFn: () => api.invoices.listInvoices(queryState),
    enabled: Boolean(user && permissions?.canManageInvoices),
  });

  const {
    data: cnData,
    isLoading: cnLoading,
    error: cnError,
    refetch: refetchCreditNotes,
  } = useQuery({
    queryKey: ["admin-credit-notes", queryState],
    queryFn: () => api.invoices.listCreditNotes(queryState),
    enabled: Boolean(user && permissions?.canManageInvoices),
  });

  const {
    data: dnData = [],
    isLoading: dnLoading,
    error: dnError,
    refetch: refetchDebitNotes,
  } = useQuery({
    queryKey: ["admin-debit-notes"],
    queryFn: () => api.invoices.listDebitNotes(),
    enabled: Boolean(user && permissions?.canManageInvoices),
  });

  const refresh = () => {
    queryClient.invalidateQueries({ queryKey: ["admin-invoices"] });
    queryClient.invalidateQueries({ queryKey: ["admin-credit-notes"] });
    queryClient.invalidateQueries({ queryKey: ["admin-debit-notes"] });
  };

  const issueNoteMutation = useMutation({
    mutationFn: async () => {
      if (!noteTarget) return;
      const paise = Math.round(Number(noteAmountRs) * 100);
      if (!Number.isFinite(paise) || paise <= 0) {
        throw new Error("Enter a valid positive adjustment amount.");
      }
      if (noteTarget.kind === "credit") {
        return api.invoices.issueCreditNote(noteTarget.invoice.id, paise, noteReason);
      }
      return api.invoices.issueDebitNote(noteTarget.invoice.id, paise, noteReason);
    },
    onSuccess: () => {
      const kindLabel = noteTarget?.kind === "credit" ? "Credit note" : "Debit note";
      setNoteTarget(null);
      setNoteReason("");
      pushToast({
        tone: "success",
        title: `${kindLabel} issued`,
        description: "Original statutory invoice remains immutable.",
      });
      refresh();
    },
    onError: (err: Error) => {
      pushToast({
        tone: "error",
        title: "Adjustment note failed",
        description: err.message,
      });
    },
  });

  const metrics = useMemo(() => {
    const items = invData?.items ?? [];
    const totalInvoices = invData?.total ?? items.length;
    const totalBilledPaise = items.reduce((s, i) => s + i.totalPaise, 0);
    const totalGstPaise = items.reduce(
      (s, i) => s + i.cgstPaise + i.sgstPaise + i.igstPaise,
      0
    );
    const cancelledCount = items.filter(
      (i) => i.status === "cancelled_by_credit_note"
    ).length;
    return {
      totalInvoices,
      totalBilledPaise,
      totalGstPaise,
      cancelledCount,
      creditCount: cnData?.total ?? 0,
      debitCount: dnData.length,
      isPartial: totalInvoices > items.length,
    };
  }, [invData, cnData, dnData.length]);

  const invoiceColumns = useMemo<ColumnDef<Invoice, unknown>[]>(
    () => [
      {
        accessorKey: "invoiceNumber",
        header: "Document",
        cell: ({ row }) => (
          <div>
            <div className="font-semibold tabular-nums text-[var(--admin-text)]">
              {row.original.invoiceNumber}
            </div>
            <div className="text-[11px] text-[var(--admin-secondary)] tabular-nums">
              {row.original.orderNumber} · {formatAdminDate(row.original.issuedAt)}
            </div>
          </div>
        ),
      },
      {
        accessorKey: "customerName",
        header: "Customer & GSTIN",
        cell: ({ row }) => (
          <div>
            <div className="font-medium text-[var(--admin-text)]">
              {row.original.customerName}
            </div>
            <div className="text-[11px] font-mono text-[var(--admin-muted)]">
              {row.original.customerGstin || "B2C Consumer"}
            </div>
          </div>
        ),
      },
      {
        accessorKey: "taxablePaise",
        header: "Taxable",
        cell: ({ row }) => (
          <span className="tabular-nums text-[var(--admin-secondary)]">
            {formatInr(row.original.taxablePaise)}
          </span>
        ),
      },
      {
        id: "tax",
        header: "GST Breakdown",
        enableSorting: false,
        cell: ({ row }) => (
          <div className="text-xs tabular-nums text-[var(--admin-secondary)]">
            {row.original.igstPaise > 0
              ? `IGST ${formatInr(row.original.igstPaise)}`
              : `CGST ${formatInr(row.original.cgstPaise)} + SGST ${formatInr(
                  row.original.sgstPaise
                )}`}
          </div>
        ),
      },
      {
        accessorKey: "totalPaise",
        header: "Total",
        cell: ({ row }) => (
          <span className="font-semibold tabular-nums text-[var(--admin-text)]">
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
            status={row.original.status === "issued" ? "paid" : "cancelled"}
            labelOverride={
              row.original.status === "issued" ? "Issued" : "Cancelled by CN"
            }
          />
        ),
      },
      {
        id: "actions",
        header: "Actions",
        enableSorting: false,
        cell: ({ row }) => (
          <div
            className="flex items-center gap-1"
            onClick={(e) => e.stopPropagation()}
          >
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => setViewInvoice(row.original)}
            >
              <Printer className="w-3.5 h-3.5" />
              Preview
            </Button>
            <Button
              type="button"
              size="icon"
              variant="ghost"
              className="h-8 w-8"
              title="Issue credit note"
              aria-label={`Issue credit note for ${row.original.invoiceNumber}`}
              onClick={() => {
                setNoteAmountRs(String(Math.round(row.original.totalPaise / 100)));
                setNoteReason("");
                setNoteTarget({ kind: "credit", invoice: row.original });
              }}
            >
              <FileMinus2 className="w-3.5 h-3.5" />
            </Button>
            <Button
              type="button"
              size="icon"
              variant="ghost"
              className="h-8 w-8"
              title="Issue debit note"
              aria-label={`Issue debit note for ${row.original.invoiceNumber}`}
              onClick={() => {
                setNoteAmountRs("500");
                setNoteReason("");
                setNoteTarget({ kind: "debit", invoice: row.original });
              }}
            >
              <FilePlus2 className="w-3.5 h-3.5" />
            </Button>
          </div>
        ),
      },
    ],
    []
  );

  const cnColumns = useMemo<ColumnDef<CreditNote, unknown>[]>(
    () => [
      {
        accessorKey: "creditNoteNumber",
        header: "Credit Note #",
        cell: ({ row }) => (
          <span className="font-semibold tabular-nums text-[var(--admin-text)]">
            {row.original.creditNoteNumber}
          </span>
        ),
      },
      {
        accessorKey: "invoiceNumber",
        header: "Original Invoice",
        cell: ({ row }) => (
          <span className="tabular-nums font-medium">{row.original.invoiceNumber}</span>
        ),
      },
      {
        accessorKey: "orderNumber",
        header: "Order #",
        cell: ({ row }) => (
          <span className="tabular-nums text-[var(--admin-secondary)]">
            {row.original.orderNumber}
          </span>
        ),
      },
      {
        accessorKey: "reason",
        header: "Reason",
      },
      {
        accessorKey: "gstPaise",
        header: "GST",
        cell: ({ row }) => (
          <span className="tabular-nums text-[var(--admin-secondary)]">
            {formatInr(row.original.gstPaise)}
          </span>
        ),
      },
      {
        accessorKey: "amountPaise",
        header: "Total Credit",
        cell: ({ row }) => (
          <span className="font-semibold tabular-nums text-[var(--admin-text)]">
            {formatInr(row.original.amountPaise)}
          </span>
        ),
      },
      {
        accessorKey: "issuedAt",
        header: "Issued",
        cell: ({ row }) => (
          <span className="text-[var(--admin-secondary)]">
            {formatAdminDate(row.original.issuedAt)}
          </span>
        ),
      },
    ],
    []
  );

  if (user && !permissions?.canManageInvoices) {
    return (
      <AdminShell title="Invoices & Billing" subtitle="Access restricted for this role.">
        <EmptyState
          title="Permission required"
          description="Your role cannot access GST tax invoices or issue credit/debit adjustments."
        />
      </AdminShell>
    );
  }

  return (
    <AdminShell
      title="Invoices & GST Billing"
      subtitle="Sequential GST tax documents — issued invoices remain immutable; adjustments happen via credit and debit notes."
      actions={
        <SegmentedControl
          ariaLabel="Billing document category"
          value={tab}
          onChange={setTab}
          options={[
            { value: "invoices", label: `Invoices (${metrics.totalInvoices})` },
            { value: "creditNotes", label: `Credit Notes (${metrics.creditCount})` },
            { value: "debitNotes", label: `Debit Notes (${metrics.debitCount})` },
          ]}
        />
      }
    >
      <div className="space-y-5 admin-fade-in">
        {/* Financial Documents KPI Strip */}
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3.5">
          <KpiCard
            surface="periwinkle"
            label="Issued Tax Invoices"
            value={metrics.totalInvoices.toLocaleString("en-IN")}
            loading={invLoading}
            icon={<FileText className="w-4 h-4" strokeWidth={1.75} />}
            meta="Gap-free sequential series"
          />
          <KpiCard
            surface="citrus"
            label="Billed Invoice Value"
            value={formatInrWhole(metrics.totalBilledPaise)}
            loading={invLoading}
            icon={<IndianRupee className="w-4 h-4" strokeWidth={1.75} />}
            meta={metrics.isPartial ? "Across visible rows" : "Gross invoice total"}
          />
          <KpiCard
            surface="seafoam"
            label="Collected GST"
            value={formatInrWhole(metrics.totalGstPaise)}
            loading={invLoading}
            icon={<FileSpreadsheet className="w-4 h-4" strokeWidth={1.75} />}
            meta="CGST + SGST + IGST total"
          />
          <KpiCard
            surface={metrics.cancelledCount > 0 ? "coral" : "white"}
            label="Adjustment Notes"
            value={`${metrics.creditCount + metrics.debitCount}`}
            loading={cnLoading || dnLoading}
            icon={<CheckCircle2 className="w-4 h-4" strokeWidth={1.75} />}
            meta={`${metrics.cancelledCount} invoice(s) cancelled by CN`}
          />
        </div>

        {tab === "invoices" && (
          <DataTable<Invoice>
            data={invData?.items ?? []}
            total={invData?.total ?? 0}
            columns={invoiceColumns}
            page={queryState.page}
            pageSize={queryState.pageSize}
            sort={queryState.sort}
            search={queryState.search}
            filters={queryState.filters}
            filterConfigs={INVOICE_FILTERS}
            isLoading={invLoading}
            error={invError ? (invError as Error).message : null}
            onRetry={() => refetchInvoices()}
            onQueryChange={setQueryState}
            onRowClick={(inv) => setViewInvoice(inv)}
            searchPlaceholder="Search invoice #, order #, customer, or GSTIN..."
            csvFilename="feathers-gst-invoices.csv"
          />
        )}

        {tab === "creditNotes" && (
          <DataTable<CreditNote>
            data={cnData?.items ?? []}
            total={cnData?.total ?? 0}
            columns={cnColumns}
            page={queryState.page}
            pageSize={queryState.pageSize}
            sort={queryState.sort}
            search={queryState.search}
            isLoading={cnLoading}
            error={cnError ? (cnError as Error).message : null}
            onRetry={() => refetchCreditNotes()}
            onQueryChange={setQueryState}
            searchPlaceholder="Search credit note #, invoice #..."
            csvFilename="feathers-credit-notes.csv"
          />
        )}

        {tab === "debitNotes" && (
          <>
            {dnLoading ? (
              <Skeleton className="h-64 w-full" />
            ) : dnError ? (
              <ErrorState
                message={(dnError as Error).message}
                onRetry={() => refetchDebitNotes()}
              />
            ) : dnData.length === 0 ? (
              <EmptyState
                title="No debit notes issued"
                description="Use the Debit Note button on any invoice row to record supplementary GST charges."
              />
            ) : (
              <div className="admin-card overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead className="bg-[var(--admin-card-subtle)] border-b border-[var(--admin-border)]">
                    <tr>
                      <th className="py-3 px-4 font-semibold">Debit Note #</th>
                      <th className="py-3 px-4 font-semibold">Original Invoice</th>
                      <th className="py-3 px-4 font-semibold">Reason</th>
                      <th className="py-3 px-4 font-semibold text-right">Amount</th>
                      <th className="py-3 px-4 font-semibold">Issued</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--admin-border)]">
                    {dnData.map((dn) => (
                      <tr key={dn.id} className="hover:bg-[var(--admin-hover)]">
                        <td className="py-3 px-4 font-semibold tabular-nums">
                          {dn.debitNoteNumber}
                        </td>
                        <td className="py-3 px-4 tabular-nums">{dn.invoiceNumber}</td>
                        <td className="py-3 px-4 text-[var(--admin-secondary)]">
                          {dn.reason}
                        </td>
                        <td className="py-3 px-4 text-right font-semibold tabular-nums">
                          {formatInr(dn.amountPaise)}
                        </td>
                        <td className="py-3 px-4 text-[var(--admin-secondary)]">
                          {formatAdminDate(dn.issuedAt)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </>
        )}
      </div>

      {/* Immutable A4 Invoice Preview Drawer */}
      <SideDrawer
        open={Boolean(viewInvoice)}
        onClose={() => setViewInvoice(null)}
        title={viewInvoice ? `Tax Invoice · ${viewInvoice.invoiceNumber}` : "Invoice"}
        subtitle={
          viewInvoice
            ? `Order ${viewInvoice.orderNumber} · Read-only statutory GST record`
            : undefined
        }
        widthClass="max-w-xl"
        footer={
          viewInvoice && (
            <div className="flex flex-wrap items-center justify-end gap-2 w-full">
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={pdfBusy}
                onClick={async () => {
                  setPdfBusy(true);
                  try {
                    const url = await api.invoices.getSignedPdfUrl(viewInvoice.id);
                    window.open(url, "_blank", "noopener,noreferrer");
                  } catch (err) {
                    pushToast({
                      tone: "error",
                      title: "Signed PDF unavailable",
                      description: (err as Error).message,
                    });
                  } finally {
                    setPdfBusy(false);
                  }
                }}
              >
                <ExternalLink className="w-3.5 h-3.5" />
                {pdfBusy ? "Generating..." : "Signed PDF"}
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={emailBusy}
                onClick={async () => {
                  setEmailBusy(true);
                  try {
                    const res = await api.invoices.resendEmail(viewInvoice.id);
                    pushToast({
                      tone: "success",
                      title: "Invoice email queued",
                      description: res.message,
                    });
                  } catch (err) {
                    pushToast({
                      tone: "error",
                      title: "Email failed",
                      description: (err as Error).message,
                    });
                  } finally {
                    setEmailBusy(false);
                  }
                }}
              >
                <Mail className="w-3.5 h-3.5" />
                {emailBusy ? "Sending..." : "Resend Email"}
              </Button>
              <Button
                type="button"
                variant="accent"
                size="sm"
                onClick={() => window.print()}
              >
                <Printer className="w-3.5 h-3.5" />
                Print A4
              </Button>
            </div>
          )
        }
      >
        {viewInvoice && (
          <div className="space-y-4 text-xs">
            <div className="rounded-xl border border-[var(--admin-surface-seafoam-border)] bg-[var(--admin-surface-seafoam-bg)] px-3.5 py-2.5 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 font-medium">
                <ShieldCheck className="w-4 h-4 shrink-0" />
                <span>Immutable Statutory GST Record</span>
              </div>
              <StatusBadge
                status={viewInvoice.status === "issued" ? "paid" : "cancelled"}
                labelOverride={
                  viewInvoice.status === "issued" ? "Issued" : "Cancelled by CN"
                }
              />
            </div>

            <div className="rounded-xl border border-[var(--admin-border)] p-4 space-y-4 bg-[var(--admin-card-subtle)]">
              <div className="flex justify-between items-start gap-4">
                <div>
                  <div className="font-bold text-sm text-[var(--admin-text)]">
                    {viewInvoice.sellerName || "Feathers Badminton Pvt. Ltd."}
                  </div>
                  <div className="text-[var(--admin-secondary)] mt-0.5">
                    {viewInvoice.sellerAddress || "100ft Road, Indiranagar, Bengaluru 560038"}
                  </div>
                  <div className="font-mono mt-1 text-[var(--admin-text)]">
                    GSTIN: {viewInvoice.sellerGstin || "29AAACF1234K1Z9"}
                  </div>
                </div>
                <div className="text-right shrink-0">
                  <div className="font-bold tabular-nums text-[var(--admin-text)]">
                    {viewInvoice.invoiceNumber}
                  </div>
                  <div className="text-[var(--admin-secondary)] mt-0.5">
                    Date: {formatAdminDate(viewInvoice.issuedAt)}
                  </div>
                  <div className="text-[var(--admin-secondary)]">
                    Order: {viewInvoice.orderNumber}
                  </div>
                </div>
              </div>

              <div className="border-t border-[var(--admin-border)] pt-3">
                <div className="text-[11px] uppercase tracking-wider text-[var(--admin-muted)] mb-1">
                  Billed To
                </div>
                <div className="font-semibold text-[var(--admin-text)]">
                  {viewInvoice.customerName}
                </div>
                <div className="text-[var(--admin-secondary)] font-mono mt-0.5">
                  {viewInvoice.customerGstin || "Consumer (B2C Unregistered)"}
                </div>
              </div>

              <div className="border-t border-[var(--admin-border)] pt-3 space-y-2 tabular-nums">
                <div className="flex justify-between text-[var(--admin-secondary)]">
                  <span>Taxable Value</span>
                  <span>{formatInr(viewInvoice.taxablePaise)}</span>
                </div>
                {viewInvoice.igstPaise > 0 ? (
                  <div className="flex justify-between text-[var(--admin-secondary)]">
                    <span>IGST</span>
                    <span>{formatInr(viewInvoice.igstPaise)}</span>
                  </div>
                ) : (
                  <>
                    <div className="flex justify-between text-[var(--admin-secondary)]">
                      <span>CGST</span>
                      <span>{formatInr(viewInvoice.cgstPaise)}</span>
                    </div>
                    <div className="flex justify-between text-[var(--admin-secondary)]">
                      <span>SGST</span>
                      <span>{formatInr(viewInvoice.sgstPaise)}</span>
                    </div>
                  </>
                )}
                <div className="flex justify-between font-bold text-sm pt-2.5 border-t border-[var(--admin-border)] text-[var(--admin-text)]">
                  <span>Grand Total</span>
                  <span>{formatInr(viewInvoice.totalPaise)}</span>
                </div>
              </div>
            </div>

            <div className="rounded-xl border border-[var(--admin-border)] p-3.5 flex items-center justify-between gap-2">
              <span className="text-[var(--admin-secondary)]">
                Need a post-issuance tax adjustment?
              </span>
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    setNoteAmountRs(String(Math.round(viewInvoice.totalPaise / 100)));
                    setNoteReason("");
                    setNoteTarget({ kind: "credit", invoice: viewInvoice });
                  }}
                >
                  <FileMinus2 className="w-3.5 h-3.5" />
                  Credit Note
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    setNoteAmountRs("500");
                    setNoteReason("");
                    setNoteTarget({ kind: "debit", invoice: viewInvoice });
                  }}
                >
                  <FilePlus2 className="w-3.5 h-3.5" />
                  Debit Note
                </Button>
              </div>
            </div>
          </div>
        )}
      </SideDrawer>

      {/* Credit / Debit Note Modal */}
      <AdminModal
        open={Boolean(noteTarget)}
        onClose={() => setNoteTarget(null)}
        title={
          noteTarget?.kind === "credit"
            ? `Issue Credit Note · ${noteTarget.invoice.invoiceNumber}`
            : `Issue Debit Note · ${noteTarget?.invoice.invoiceNumber ?? ""}`
        }
        subtitle="Creates a linked GST adjustment note while preserving the issued invoice."
      >
        <form
          className="space-y-4 text-xs"
          onSubmit={(e) => {
            e.preventDefault();
            issueNoteMutation.mutate();
          }}
        >
          <div>
            <label className="block font-semibold mb-1.5">Amount (₹)</label>
            <Input
              type="number"
              min={1}
              step={1}
              required
              value={noteAmountRs}
              onChange={(e) => setNoteAmountRs(e.target.value)}
            />
          </div>
          <div>
            <label className="block font-semibold mb-1.5">Required Reason</label>
            <Input
              required
              placeholder="Return refund / supplementary stringing charge..."
              value={noteReason}
              onChange={(e) => setNoteReason(e.target.value)}
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              disabled={issueNoteMutation.isPending}
              onClick={() => setNoteTarget(null)}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              variant="accent"
              disabled={issueNoteMutation.isPending}
            >
              {issueNoteMutation.isPending ? "Issuing..." : "Issue Adjustment Note"}
            </Button>
          </div>
        </form>
      </AdminModal>
    </AdminShell>
  );
}
