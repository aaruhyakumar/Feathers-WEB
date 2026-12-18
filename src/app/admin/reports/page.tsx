"use client";

import React, { useMemo, useState } from "react";
import dynamic from "next/dynamic";
import { useQuery } from "@tanstack/react-query";
import {
  AlertTriangle,
  Download,
  FileSpreadsheet,
  IndianRupee,
  Layers,
  ShoppingBag,
  TrendingUp,
} from "lucide-react";
import { getAdminApiClient } from "@/lib/api/client";
import { formatInr, formatInrWhole, formatRs } from "@/lib/format";
import { csvCell, escapeXml } from "@/lib/security/sanitize";
import { useAdminAuth } from "@/components/admin/AdminProviders";
import { AdminShell } from "@/components/admin/AdminShell";
import { EmptyState } from "@/components/admin/EmptyState";
import { ErrorState } from "@/components/admin/ErrorState";
import { KpiCard } from "@/components/admin/KpiCard";
import { StatusBadge } from "@/components/admin/StatusBadge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { Skeleton } from "@/components/ui/skeleton";

const ReportsCharts = dynamic(
  () => import("@/components/admin/ReportsCharts"),
  {
    ssr: false,
    loading: () => <Skeleton className="h-[260px] w-full rounded-2xl" />,
  }
);

function downloadFile(filename: string, content: string, mime: string) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export default function AdminReportsPage() {
  const { user, permissions } = useAdminAuth();
  const api = useMemo(() => getAdminApiClient(), []);

  const [fromDate, setFromDate] = useState(() =>
    new Date(Date.now() - 30 * 86_400_000).toISOString().slice(0, 10)
  );
  const [toDate, setToDate] = useState(() =>
    new Date().toISOString().slice(0, 10)
  );
  const [tab, setTab] = useState<
    "sales" | "gst" | "stock" | "profit" | "reconcile"
  >("sales");

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ["admin-reports", fromDate, toDate],
    queryFn: () => api.reports.getSummary(fromDate, toDate),
    enabled: Boolean(user && permissions?.canViewReports),
  });

  const exportCsv = () => {
    if (!data) return;
    const rows = [
      [
        "HSN",
        "Rate%",
        "B2B",
        "B2C",
        "Taxable",
        "CGST",
        "SGST",
        "IGST",
        "CreditNotes",
      ].join(","),
      ...data.gstSummaryByHsn.map((g) =>
        [
          csvCell(g.hsnCode),
          csvCell(g.gstRatePercent),
          csvCell(g.b2bCount),
          csvCell(g.b2cCount),
          csvCell(formatRs(g.taxablePaise)),
          csvCell(formatRs(g.cgstPaise)),
          csvCell(formatRs(g.sgstPaise)),
          csvCell(formatRs(g.igstPaise)),
          csvCell(formatRs(g.creditNotesPaise)),
        ].join(",")
      ),
    ].join("\n");
    downloadFile("feathers-gst-sales-report.csv", rows, "text/csv;charset=utf-8;");
  };

  const exportExcelXml = () => {
    if (!data) return;
    const rowsXml = data.salesByCategory
      .map(
        (c) =>
          `<Row><Cell><Data ss:Type="String">${escapeXml(
            c.category
          )}</Data></Cell><Cell><Data ss:Type="Number">${escapeXml(
            c.units
          )}</Data></Cell><Cell><Data ss:Type="Number">${escapeXml(
            (c.revenuePaise / 100).toFixed(2)
          )}</Data></Cell></Row>`
      )
      .join("");
    const xml = `<?xml version="1.0"?><Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet" xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet"><Worksheet ss:Name="SalesByCategory"><Table><Row><Cell><Data ss:Type="String">Category</Data></Cell><Cell><Data ss:Type="String">Units</Data></Cell><Cell><Data ss:Type="String">Revenue (INR)</Data></Cell></Row>${rowsXml}</Table></Worksheet></Workbook>`;
    downloadFile("feathers-reports.xls", xml, "application/vnd.ms-excel");
  };

  const exportTallyXml = () => {
    if (!data) return;
    const vouchers = data.salesByDay
      .map(
        (d, idx) =>
          `<TALLYMESSAGE><VOUCHER VCHTYPE="Sales" ACTION="Create"><DATE>202612${String(
            (idx % 28) + 1
          ).padStart(2, "0")}</DATE><NARRATION>Feathers Daily Sales ${escapeXml(
            d.date
          )} (${escapeXml(d.orders)} orders)</NARRATION><AMOUNT>${escapeXml(
            (d.revenuePaise / 100).toFixed(2)
          )}</AMOUNT></VOUCHER></TALLYMESSAGE>`
      )
      .join("");
    const tally = `<ENVELOPE><HEADER><TALLYREQUEST>Import Data</TALLYREQUEST></HEADER><BODY><IMPORTDATA><REQUESTDESC><REPORTNAME>Vouchers</REPORTNAME></REQUESTDESC><REQUESTDATA>${vouchers}</REQUESTDATA></IMPORTDATA></BODY></ENVELOPE>`;
    downloadFile("feathers-tally-vouchers.xml", tally, "application/xml");
  };

  if (user && !permissions?.canViewReports) {
    return (
      <AdminShell
        title="Reports & Analytics"
        subtitle="Reports are not enabled for Staff accounts."
      >
        <EmptyState
          title="Permission required"
          description="Reports and GST HSN registers are restricted to Viewer, Manager, and Owner roles."
        />
      </AdminShell>
    );
  }

  return (
    <AdminShell
      title="Reports & Analytics"
      subtitle="Sales performance, GST HSN summary, stock valuation, profitability, and settlement reconciliation."
      actions={
        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={!data}
            onClick={exportCsv}
          >
            <Download className="w-3.5 h-3.5" />
            GST CSV
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={!data}
            onClick={exportExcelXml}
          >
            <FileSpreadsheet className="w-3.5 h-3.5" />
            Excel (.xls)
          </Button>
          <Button
            type="button"
            variant="accent"
            size="sm"
            disabled={!data}
            onClick={exportTallyXml}
          >
            Tally XML
          </Button>
        </div>
      }
    >
      <div className="space-y-5 admin-fade-in">
        {/* Honest Mock Data Source Notice */}
        <div className="rounded-xl border border-[var(--admin-surface-apricot-border)] bg-[var(--admin-surface-apricot-bg)] text-[var(--admin-surface-apricot-fg)] px-4 py-3 flex items-start gap-2.5 text-xs">
          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
          <div>
            <span className="font-semibold">
              Unverified / Mock Reporting Provider Notice:
            </span>{" "}
            Analytics and settlement tables below are currently supplied by{" "}
            <span className="font-mono">mockAdminApi.reports</span> rather than live
            PostgreSQL ledger queries. Do not treat these exports as audited statutory
            filings until database-backed reporting endpoints are connected.
          </div>
        </div>

        {/* Navigation & Date Range Toolbar */}
        <div className="admin-card p-3.5 flex flex-wrap items-center justify-between gap-3">
          <SegmentedControl
            ariaLabel="Reports category"
            value={tab}
            onChange={setTab}
            options={[
              { value: "sales", label: "Sales Overview" },
              { value: "gst", label: "GST Summary" },
              { value: "stock", label: "Stock & Slow Movers" },
              { value: "profit", label: "Profitability" },
              { value: "reconcile", label: "Settlements" },
            ]}
          />

          <div className="flex flex-wrap items-center gap-2 text-xs">
            <Input
              type="date"
              aria-label="From date"
              value={fromDate}
              onChange={(e) => setFromDate(e.target.value)}
              className="w-36"
            />
            <span className="text-[var(--admin-muted)]">to</span>
            <Input
              type="date"
              aria-label="To date"
              value={toDate}
              onChange={(e) => setToDate(e.target.value)}
              className="w-36"
            />
          </div>
        </div>

        {isLoading ? (
          <div className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
              <Skeleton className="h-36 md:col-span-5" />
              <Skeleton className="h-36 md:col-span-7" />
            </div>
            <Skeleton className="h-72 w-full" />
          </div>
        ) : error ? (
          <ErrorState message={(error as Error).message} onRetry={() => refetch()} />
        ) : !data ? (
          <EmptyState title="No reporting summary available" />
        ) : (
          <>
            {/* Asymmetric Bento KPI Overview */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
              <KpiCard
                surface="citrus"
                className="lg:col-span-4 [&_.admin-stat-number]:text-[26px]"
                label="Gross Sales (Selected Window)"
                value={formatInr(data.grossRevenuePaise)}
                icon={<IndianRupee className="w-4 h-4" strokeWidth={1.75} />}
                meta={`${data.ordersCount.toLocaleString("en-IN")} orders recorded`}
              />
              <div className="lg:col-span-8 grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3.5">
                <KpiCard
                  surface="periwinkle"
                  className="[&_.admin-stat-number]:text-[24px]"
                  label="Net Taxable Sales"
                  value={formatInrWhole(data.netRevenuePaise)}
                  icon={<ShoppingBag className="w-4 h-4" strokeWidth={1.75} />}
                  meta={`AOV ${formatInrWhole(data.avgOrderValuePaise)}`}
                />
                <KpiCard
                  surface="white"
                  className="[&_.admin-stat-number]:text-[24px]"
                  label="Inventory Retail Value"
                  value={formatInrWhole(data.stockValuationRetailPaise)}
                  icon={<Layers className="w-4 h-4" strokeWidth={1.75} />}
                  meta="Valued across active catalogue"
                />
                <KpiCard
                  surface="seafoam"
                  className="sm:col-span-2 xl:col-span-1 [&_.admin-stat-number]:text-[24px]"
                  label="Estimated Gross Profit"
                  value={
                    data.estimatedProfitPaise !== null
                      ? formatInrWhole(data.estimatedProfitPaise)
                      : "Redacted"
                  }
                  icon={<TrendingUp className="w-4 h-4" strokeWidth={1.75} />}
                  meta={
                    data.stockValuationCostPaise !== null
                      ? `Cost basis ${formatInrWhole(data.stockValuationCostPaise)}`
                      : "Cost permissions restricted"
                  }
                />
              </div>
            </div>

            {tab === "sales" && (
              <div className="space-y-5">
                <ReportsCharts
                  salesByDay={data.salesByDay}
                  salesByCategory={data.salesByCategory}
                  salesByPaymentMethod={data.salesByPaymentMethod}
                />
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                  <Card>
                    <CardHeader>
                      <CardTitle>Sales by Brand</CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-2 text-xs">
                      {data.salesByBrand.length === 0 ? (
                        <EmptyState title="No brand sales in period" />
                      ) : (
                        data.salesByBrand.map((b) => (
                          <div
                            key={b.brand}
                            className="flex justify-between items-center py-2 border-b border-[var(--admin-border)] last:border-0"
                          >
                            <div>
                              <span className="font-semibold text-[var(--admin-text)]">
                                {b.brand}
                              </span>
                              <span className="text-[var(--admin-muted)] ml-2 tabular-nums">
                                ({b.units} units)
                              </span>
                            </div>
                            <span className="font-semibold tabular-nums">
                              {formatInr(b.revenuePaise)}
                            </span>
                          </div>
                        ))
                      )}
                    </CardContent>
                  </Card>

                  <Card>
                    <CardHeader>
                      <CardTitle>Category Volume Summary</CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-2 text-xs">
                      {data.salesByCategory.length === 0 ? (
                        <EmptyState title="No category sales in period" />
                      ) : (
                        data.salesByCategory.map((c) => (
                          <div
                            key={c.category}
                            className="flex justify-between items-center py-2 border-b border-[var(--admin-border)] last:border-0"
                          >
                            <div>
                              <span className="font-semibold capitalize text-[var(--admin-text)]">
                                {c.category}
                              </span>
                              <span className="text-[var(--admin-muted)] ml-2 tabular-nums">
                                ({c.units} units)
                              </span>
                            </div>
                            <span className="font-semibold tabular-nums">
                              {formatInr(c.revenuePaise)}
                            </span>
                          </div>
                        ))
                      )}
                    </CardContent>
                  </Card>
                </div>
              </div>
            )}

            {tab === "gst" && (
              <Card>
                <CardHeader>
                  <CardTitle>
                    GST Summary by HSN (B2B + B2C, Credit Notes Included)
                  </CardTitle>
                </CardHeader>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs border-collapse">
                    <thead className="bg-[var(--admin-card-subtle)] border-y border-[var(--admin-border)]">
                      <tr>
                        <th className="py-2.5 px-4 font-semibold">HSN</th>
                        <th className="py-2.5 px-4 font-semibold">Rate</th>
                        <th className="py-2.5 px-4 font-semibold">B2B / B2C</th>
                        <th className="py-2.5 px-4 font-semibold text-right">
                          Taxable
                        </th>
                        <th className="py-2.5 px-4 font-semibold text-right">CGST</th>
                        <th className="py-2.5 px-4 font-semibold text-right">SGST</th>
                        <th className="py-2.5 px-4 font-semibold text-right">IGST</th>
                        <th className="py-2.5 px-4 font-semibold text-right">
                          Credit Notes
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--admin-border)] tabular-nums">
                      {data.gstSummaryByHsn.map((row) => (
                        <tr
                          key={row.hsnCode}
                          className="hover:bg-[var(--admin-hover)]"
                        >
                          <td className="py-3 px-4 font-mono font-semibold">
                            {row.hsnCode}
                          </td>
                          <td className="py-3 px-4">{row.gstRatePercent}%</td>
                          <td className="py-3 px-4">
                            {row.b2bCount} / {row.b2cCount}
                          </td>
                          <td className="py-3 px-4 text-right">
                            {formatInr(row.taxablePaise)}
                          </td>
                          <td className="py-3 px-4 text-right">
                            {formatInr(row.cgstPaise)}
                          </td>
                          <td className="py-3 px-4 text-right">
                            {formatInr(row.sgstPaise)}
                          </td>
                          <td className="py-3 px-4 text-right">
                            {formatInr(row.igstPaise)}
                          </td>
                          <td className="py-3 px-4 text-right text-[var(--admin-red)]">
                            -{formatInr(row.creditNotesPaise)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </Card>
            )}

            {tab === "stock" && (
              <Card>
                <CardHeader>
                  <CardTitle>
                    Slow / Dead Stock Inventory (No Sales in Period)
                  </CardTitle>
                </CardHeader>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs border-collapse">
                    <thead className="bg-[var(--admin-card-subtle)] border-y border-[var(--admin-border)]">
                      <tr>
                        <th className="py-2.5 px-4 font-semibold">Product</th>
                        <th className="py-2.5 px-4 font-semibold">Brand</th>
                        <th className="py-2.5 px-4 font-semibold text-right">
                          Stock Units
                        </th>
                        <th className="py-2.5 px-4 font-semibold text-right">
                          Retail Tied Capital
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--admin-border)] tabular-nums">
                      {data.deadStockProducts.length === 0 ? (
                        <tr>
                          <td
                            colSpan={4}
                            className="py-8 text-center text-[var(--admin-muted)]"
                          >
                            All stocked products recorded movement during this period.
                          </td>
                        </tr>
                      ) : (
                        data.deadStockProducts.map((d) => (
                          <tr
                            key={d.productId}
                            className="hover:bg-[var(--admin-hover)]"
                          >
                            <td className="py-2.5 px-4 font-semibold">{d.name}</td>
                            <td className="py-2.5 px-4">{d.brand}</td>
                            <td className="py-2.5 px-4 text-right">{d.stockTotal}</td>
                            <td className="py-2.5 px-4 text-right font-semibold">
                              {formatInr(d.retailValuePaise)}
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </Card>
            )}

            {tab === "profit" && (
              <Card>
                <CardHeader>
                  <CardTitle>Profitability by Item</CardTitle>
                </CardHeader>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs border-collapse">
                    <thead className="bg-[var(--admin-card-subtle)] border-y border-[var(--admin-border)]">
                      <tr>
                        <th className="py-2.5 px-4 font-semibold">Product</th>
                        <th className="py-2.5 px-4 font-semibold text-right">Units</th>
                        <th className="py-2.5 px-4 font-semibold text-right">
                          Revenue
                        </th>
                        <th className="py-2.5 px-4 font-semibold text-right">Cost</th>
                        <th className="py-2.5 px-4 font-semibold text-right">
                          Profit
                        </th>
                        <th className="py-2.5 px-4 font-semibold text-right">
                          Margin
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--admin-border)] tabular-nums">
                      {data.profitabilityByItem.map((p) => (
                        <tr
                          key={p.productId}
                          className="hover:bg-[var(--admin-hover)]"
                        >
                          <td className="py-2.5 px-4 font-semibold">{p.name}</td>
                          <td className="py-2.5 px-4 text-right">{p.unitsSold}</td>
                          <td className="py-2.5 px-4 text-right">
                            {formatInr(p.revenuePaise)}
                          </td>
                          <td className="py-2.5 px-4 text-right">
                            {p.costPaise !== null
                              ? formatInr(p.costPaise)
                              : "Restricted"}
                          </td>
                          <td className="py-2.5 px-4 text-right font-semibold text-[var(--admin-green)]">
                            {p.profitPaise !== null
                              ? formatInr(p.profitPaise)
                              : "Restricted"}
                          </td>
                          <td className="py-2.5 px-4 text-right">
                            {p.marginPercent !== null ? `${p.marginPercent}%` : "—"}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </Card>
            )}

            {tab === "reconcile" && (
              <Card>
                <CardHeader>
                  <CardTitle>Payment Gateway Settlement Reconciliation</CardTitle>
                </CardHeader>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs border-collapse">
                    <thead className="bg-[var(--admin-card-subtle)] border-y border-[var(--admin-border)]">
                      <tr>
                        <th className="py-2.5 px-4 font-semibold">
                          Settlement Date
                        </th>
                        <th className="py-2.5 px-4 font-semibold text-right">
                          Website Paid
                        </th>
                        <th className="py-2.5 px-4 font-semibold text-right">
                          Gateway Settled
                        </th>
                        <th className="py-2.5 px-4 font-semibold text-right">Fee</th>
                        <th className="py-2.5 px-4 font-semibold text-right">
                          Variance
                        </th>
                        <th className="py-2.5 px-4 font-semibold">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--admin-border)] tabular-nums">
                      {data.settlementReconciliation.map((s) => (
                        <tr key={s.date} className="hover:bg-[var(--admin-hover)]">
                          <td className="py-2.5 px-4 font-semibold">{s.date}</td>
                          <td className="py-2.5 px-4 text-right">
                            {formatInr(s.gatewayPaidPaise)}
                          </td>
                          <td className="py-2.5 px-4 text-right">
                            {formatInr(s.settledPaise)}
                          </td>
                          <td className="py-2.5 px-4 text-right">
                            {formatInr(s.gatewayFeePaise)}
                          </td>
                          <td className="py-2.5 px-4 text-right font-semibold">
                            {formatInr(s.variancePaise)}
                          </td>
                          <td className="py-2.5 px-4">
                            <StatusBadge
                              status={s.status === "matched" ? "paid" : "pending"}
                              labelOverride={
                                s.status === "matched" ? "Matched" : "Variance Flagged"
                              }
                            />
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </Card>
            )}
          </>
        )}
      </div>
    </AdminShell>
  );
}
