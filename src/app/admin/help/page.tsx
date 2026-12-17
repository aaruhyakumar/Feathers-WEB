"use client";

import React, { useMemo, useState } from "react";
import {
  BarChart3,
  BookOpen,
  Boxes,
  Keyboard,
  Shield,
  ShoppingCart,
} from "lucide-react";
import { ROLE_PERMISSIONS } from "@/config/admin";
import { formatInrWhole } from "@/lib/format";
import { AdminShell } from "@/components/admin/AdminShell";
import { EmptyState } from "@/components/admin/EmptyState";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { SearchInput } from "@/components/ui/search-input";

const GUIDE_TOPICS = [
  {
    id: "getting-started",
    category: "Getting Started",
    icon: BookOpen,
    summary:
      "Navigate between Overview, Commerce, Catalogue, Customers, Growth, Business, and Administration using the collapsible Midnight sidebar or Command Palette.",
    bullets: [
      "Use the Overview Dashboard for period revenue, order fulfilment stages, and active operational alerts.",
      "Switch between Light and Dark workspaces anytime using the theme control at the bottom of the sidebar.",
    ],
  },
  {
    id: "orders-returns",
    category: "Orders & Returns",
    icon: ShoppingCart,
    summary:
      "Inspect customer orders across Kanban Board, List Table, and Calendar views, then print GST invoices or packing slips.",
    bullets: [
      "Board columns group orders visually while enforcing backend payment and status rules.",
      "Returns follow Requested → Approved → Received → Refunded with optional auto-restock upon refund confirmation.",
    ],
  },
  {
    id: "products-inventory",
    category: "Products & Inventory",
    icon: Boxes,
    summary:
      "Manage badminton frames, shoes, strings, and shuttles across Table/Grid catalogues, variant matrices, and SKU stock ledgers.",
    bullets: [
      "Stock adjustments and Stock Take counts update sellable inventory by SKU and record movement reasons.",
      "Product editor previews calculate variant pricing in Indian Rupees (₹) before saving.",
    ],
  },
  {
    id: "reports-gst",
    category: "GST Invoices & Reports",
    icon: BarChart3,
    summary:
      "Issued tax invoices remain read-only; post-issuance adjustments are recorded using linked Credit or Debit Notes.",
    bullets: [
      "Export GST HSN registers to CSV, Excel (.xls), or Tally XML from Reports.",
      "Confirm whether a module uses SQL-backed data or mock providers via the banner notes on each page.",
    ],
  },
];

export default function AdminHelpPage() {
  const [query, setQuery] = useState("");
  const needle = query.trim().toLowerCase();

  const visibleTopics = useMemo(() => {
    if (!needle) return GUIDE_TOPICS;
    return GUIDE_TOPICS.filter(
      (t) =>
        t.category.toLowerCase().includes(needle) ||
        t.summary.toLowerCase().includes(needle) ||
        t.bullets.some((b) => b.toLowerCase().includes(needle))
    );
  }, [needle]);

  const roleEntries = useMemo(() => {
    const all = Object.entries(ROLE_PERMISSIONS);
    if (!needle) return all;
    return all.filter(
      ([role, perm]) =>
        role.toLowerCase().includes(needle) ||
        perm.label.toLowerCase().includes(needle)
    );
  }, [needle]);

  return (
    <AdminShell
      title="Help & Operations Guide"
      subtitle="Search workspace workflows, keyboard shortcuts, and configured role permission boundaries."
    >
      <div className="space-y-5 admin-fade-in">
        {/* Search Header */}
        <div className="admin-card p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="admin-h3">Support Centre</h2>
            <p className="text-xs text-[var(--admin-secondary)]">
              Filter operational documentation and permission policies.
            </p>
          </div>
          <SearchInput
            value={query}
            onChange={setQuery}
            placeholder="Search workflows, shortcuts, or roles..."
            className="sm:w-80"
          />
        </div>

        {/* Workflow Cards */}
        {visibleTopics.length === 0 && roleEntries.length === 0 ? (
          <EmptyState
            title="No help topics matched"
            description="Try searching for orders, inventory, GST, shortcuts, or owner."
          />
        ) : (
          <>
            {visibleTopics.length > 0 && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {visibleTopics.map((topic) => {
                  const Icon = topic.icon;
                  return (
                    <Card key={topic.id}>
                      <CardHeader>
                        <CardTitle className="flex items-center gap-2">
                          <span className="w-7 h-7 rounded-lg bg-[var(--admin-surface-citrus-bg)] text-[var(--admin-surface-citrus-fg)] flex items-center justify-center">
                            <Icon className="w-4 h-4" />
                          </span>
                          {topic.category}
                        </CardTitle>
                      </CardHeader>
                      <CardContent className="space-y-2.5 text-xs">
                        <p className="text-[var(--admin-secondary)] leading-relaxed">
                          {topic.summary}
                        </p>
                        <ul className="space-y-1.5 text-[var(--admin-secondary)] list-disc pl-4">
                          {topic.bullets.map((b) => (
                            <li key={b}>{b}</li>
                          ))}
                        </ul>
                      </CardContent>
                    </Card>
                  );
                })}
              </div>
            )}

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
              {/* Keyboard Shortcuts */}
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Keyboard className="w-4 h-4" />
                    Keyboard Shortcuts
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-2.5 text-xs">
                  <div className="flex justify-between items-center py-2 border-b border-[var(--admin-border)]">
                    <span className="text-[var(--admin-secondary)]">
                      Global Command Palette &amp; Quick Search
                    </span>
                    <kbd className="px-2 py-0.5 rounded-lg border border-[var(--admin-border)] bg-[var(--admin-card-subtle)] font-mono font-medium">
                      Ctrl / Cmd + K
                    </kbd>
                  </div>
                  <div className="flex justify-between items-center py-2 border-b border-[var(--admin-border)]">
                    <span className="text-[var(--admin-secondary)]">
                      Collapse / Expand Navigation Sidebar
                    </span>
                    <kbd className="px-2 py-0.5 rounded-lg border border-[var(--admin-border)] bg-[var(--admin-card-subtle)] font-mono font-medium">
                      Ctrl / Cmd + B
                    </kbd>
                  </div>
                  <div className="flex justify-between items-center py-2">
                    <span className="text-[var(--admin-secondary)]">
                      Close Open Drawer or Modal
                    </span>
                    <kbd className="px-2 py-0.5 rounded-lg border border-[var(--admin-border)] bg-[var(--admin-card-subtle)] font-mono font-medium">
                      Esc
                    </kbd>
                  </div>
                </CardContent>
              </Card>

              {/* RBAC Permission Matrix */}
              {roleEntries.length > 0 && (
                <Card>
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                      <Shield className="w-4 h-4" />
                      Role-Based Access Matrix
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-2.5 text-xs">
                    {roleEntries.map(([role, perm]) => (
                      <div
                        key={role}
                        className="rounded-xl border border-[var(--admin-border)] bg-[var(--admin-card-subtle)] p-3 flex justify-between items-center gap-3"
                      >
                        <div>
                          <div className="font-semibold text-[var(--admin-text)]">
                            {perm.label}
                          </div>
                          <div className="text-[11px] text-[var(--admin-secondary)] mt-0.5 tabular-nums">
                            Edit Prices: {perm.canEditPrices ? "Yes" : "No"} · Cost /
                            Profit: {perm.canViewCostAndProfit ? "Yes" : "Hidden"} ·
                            Refund Cap:{" "}
                            {perm.maxRefundPaise === null
                              ? "Unlimited"
                              : perm.maxRefundPaise === 0
                              ? "None"
                              : formatInrWhole(perm.maxRefundPaise)}
                          </div>
                        </div>
                      </div>
                    ))}
                  </CardContent>
                </Card>
              )}
            </div>
          </>
        )}
      </div>
    </AdminShell>
  );
}
