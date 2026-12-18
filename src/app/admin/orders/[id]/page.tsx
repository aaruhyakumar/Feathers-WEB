"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  AlertTriangle,
  ArrowLeft,
  Barcode,
  Check,
  CheckCircle2,
  FileText,
  Mail,
  MessageSquare,
  Package,
  PackageCheck,
  Printer,
  RotateCcw,
  Truck,
  XCircle,
} from "lucide-react";
import { ORDER_STATUS_FLOW, type OrderStatus } from "@/config/admin";
import { getAdminApiClient } from "@/lib/api/client";
import {
  formatAdminDateTime,
  formatIndianPhone,
  formatInr,
} from "@/lib/format";
import { useAdminAuth } from "@/components/admin/AdminProviders";
import { AdminModal } from "@/components/admin/AdminModal";
import { AdminShell } from "@/components/admin/AdminShell";
import { EmptyState } from "@/components/admin/EmptyState";
import { StatusBadge } from "@/components/admin/StatusBadge";
import { useAdminToast } from "@/components/admin/ToastProvider";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";

const LIFECYCLE_STEPS: ReadonlyArray<{ key: OrderStatus; label: string }> = [
  { key: "placed", label: "Placed / Paid" },
  { key: "confirmed", label: "Confirmed" },
  { key: "processing", label: "Processing" },
  { key: "packed", label: "Packed" },
  { key: "shipped", label: "Shipped" },
  { key: "delivered", label: "Delivered" },
];

function getLifecycleStepIndex(status: OrderStatus): number {
  switch (status) {
    case "placed":
    case "paid":
      return 0;
    case "confirmed":
      return 1;
    case "processing":
    case "invoiced":
      return 2;
    case "packed":
    case "ready_for_dispatch":
      return 3;
    case "shipped":
    case "out_for_delivery":
      return 4;
    case "delivered":
      return 5;
    default:
      return -1;
  }
}

export default function AdminOrderDetailPage() {
  const params = useParams<{ id: string }>();
  const queryClient = useQueryClient();
  const { permissions } = useAdminAuth();
  const { pushToast } = useAdminToast();
  const api = useMemo(() => getAdminApiClient(), []);

  const [packModalOpen, setPackModalOpen] = useState(false);
  const [scanInput, setScanInput] = useState("");
  const [scannedSkus, setScannedSkus] = useState<string[]>([]);

  const [shipModalOpen, setShipModalOpen] = useState(false);
  const [courier, setCourier] = useState("Delhivery Surface");
  const [trackingNo, setTrackingNo] = useState("");
  const [trackingUrlInput, setTrackingUrlInput] = useState("");

  const [cancelModalOpen, setCancelModalOpen] = useState(false);
  const [cancelReason, setCancelReason] = useState("");

  const [refundModalOpen, setRefundModalOpen] = useState(false);
  const [refundAmountRs, setRefundAmountRs] = useState("");
  const [refundReason, setRefundReason] = useState("");

  const [returnModalOpen, setReturnModalOpen] = useState(false);
  const [returnReason, setReturnReason] = useState("");

  const [noteInput, setNoteInput] = useState("");

  const { data: order, isLoading } = useQuery({
    queryKey: ["admin-order-detail", params.id],
    queryFn: () => api.orders.getById(params.id),
    enabled: Boolean(params.id),
  });

  const { data: notifications = [] } = useQuery({
    queryKey: ["admin-order-notifications", params.id],
    queryFn: () => api.orders.getNotifications(params.id),
    enabled: Boolean(params.id),
  });

  const refreshOrder = () => {
    queryClient.invalidateQueries({ queryKey: ["admin-order-detail", params.id] });
    queryClient.invalidateQueries({ queryKey: ["admin-order-notifications", params.id] });
    queryClient.invalidateQueries({ queryKey: ["admin-orders"] });
    queryClient.invalidateQueries({ queryKey: ["admin-dashboard"] });
  };

  const runAction = useMutation({
    mutationFn: async (fn: () => Promise<unknown>) => fn(),
    onSuccess: () => {
      refreshOrder();
    },
    onError: (err: Error) => {
      pushToast({
        tone: "error",
        title: "Order action failed",
        description: err.message,
      });
    },
  });

  const allowedNext = order ? ORDER_STATUS_FLOW[order.status] : [];

  const handleBarcodeScanSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!order || !scanInput.trim()) return;
    const code = scanInput.trim().toUpperCase();
    const matched = order.items.find((i) => i.sku.toUpperCase() === code);
    if (!matched) {
      pushToast({
        tone: "error",
        title: "SKU mismatch",
        description: `SKU "${code}" is not part of this order.`,
      });
      return;
    }
    if (!scannedSkus.includes(matched.sku.toUpperCase())) {
      setScannedSkus((prev) => [...prev, matched.sku.toUpperCase()]);
    }
    setScanInput("");
  };

  const allItemsScanned = order
    ? order.items.every((i) => scannedSkus.includes(i.sku.toUpperCase()))
    : false;

  const activeStepIdx = order ? getLifecycleStepIndex(order.status) : -1;
  const isExceptionState =
    order?.status === "pending_payment" ||
    order?.status === "payment_failed" ||
    order?.status === "cancelled" ||
    order?.status === "return_requested" ||
    order?.status === "returned" ||
    order?.paymentStatus === "failed";

  return (
    <AdminShell
      title={order ? `Order ${order.orderNumber}` : "Order Detail"}
      subtitle={
        order
          ? `Placed ${formatAdminDateTime(order.createdAt)} · ${order.channel.toUpperCase()} channel`
          : "Loading order details..."
      }
      actions={
        <Link href="/admin/orders">
          <Button type="button" variant="outline" size="sm">
            <ArrowLeft className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
            All Orders
          </Button>
        </Link>
      }
    >
      {isLoading ? (
        <Skeleton className="h-96 w-full" />
      ) : !order ? (
        <EmptyState
          title={`Order not found (${params.id})`}
          description="This order ID is not available in the active orders endpoint."
          action={
            <Link href="/admin/orders">
              <Button type="button" variant="accent" size="sm">
                Back to Orders
              </Button>
            </Link>
          }
        />
      ) : (
        <div className="space-y-5">
          {/* Fulfilment Progress Stepper + Primary Action Toolbar */}
          <Card>
            <CardContent className="p-5 space-y-4">
              {isExceptionState ? (
                <div className="rounded-xl border border-[var(--admin-red-border)] bg-[var(--admin-red-bg)] px-4 py-2.5 text-xs text-[var(--admin-red)] flex items-center gap-2 font-medium">
                  <AlertTriangle className="w-4 h-4 shrink-0" strokeWidth={1.75} />
                  <span>
                    Exception state: Order status is <strong>{order.status}</strong> (payment: <strong>{order.paymentStatus}</strong>).
                  </span>
                </div>
              ) : (
                <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
                  {LIFECYCLE_STEPS.map((step, idx) => {
                    const completed = activeStepIdx > idx;
                    const current = activeStepIdx === idx;
                    return (
                      <div
                        key={step.key}
                        className={`rounded-xl border px-3 py-2 flex items-center gap-2 text-xs ${
                          current
                            ? "border-[var(--admin-surface-citrus-border)] bg-[var(--admin-surface-citrus-bg)] text-[var(--admin-surface-citrus-fg)] font-semibold"
                            : completed
                            ? "border-[var(--admin-green-border)] bg-[var(--admin-green-bg)] text-[var(--admin-green)]"
                            : "border-[var(--admin-border)] bg-[var(--admin-card-subtle)] text-[var(--admin-muted)]"
                        }`}
                      >
                        <span
                          className={`w-4 h-4 rounded-full flex items-center justify-center text-[10px] shrink-0 ${
                            current
                              ? "bg-[#161B19] text-[#D4ED91]"
                              : completed
                              ? "bg-[#125641] text-white"
                              : "border border-current"
                          }`}
                        >
                          {completed ? <Check className="w-2.5 h-2.5" strokeWidth={2.5} /> : idx + 1}
                        </span>
                        <span className="truncate">{step.label}</span>
                      </div>
                    );
                  })}
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                <div className="flex flex-wrap items-center gap-2">
                  <StatusBadge status={order.status} />
                  <StatusBadge status={order.paymentStatus} />
                  <span className="text-xs text-[var(--admin-muted)]">
                    Next:{" "}
                    {allowedNext.length > 0 ? allowedNext.join(", ") : "Terminal state"}
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {permissions?.canManageOrders &&
                    (allowedNext.includes("confirmed") ||
                      (order.status === "pending_payment" &&
                        order.paymentMethod === "cod")) && (
                    <Button
                      type="button"
                      variant="accent"
                      size="sm"
                      onClick={() =>
                        runAction.mutate(async () => {
                          await api.orders.confirm(order.id);
                          pushToast({
                            tone: "success",
                            title: "Order confirmed and invoice prepared.",
                          });
                        })
                      }
                    >
                      <CheckCircle2 className="w-4 h-4" strokeWidth={1.75} />
                      Confirm Order
                    </Button>
                  )}

                  {permissions?.canPackOrders &&
                    allowedNext.includes("processing") &&
                    api.orders.beginProcessing && (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() =>
                        runAction.mutate(async () => {
                          await api.orders.beginProcessing?.(order.id);
                          pushToast({
                            tone: "success",
                            title: "Order moved to Processing.",
                          });
                        })
                      }
                    >
                      Start Processing
                    </Button>
                  )}

                  {permissions?.canManageOrders &&
                    allowedNext.includes("invoiced") &&
                    api.orders.markInvoiced && (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() =>
                        runAction.mutate(async () => {
                          await api.orders.markInvoiced?.(order.id);
                          pushToast({
                            tone: "success",
                            title: "Invoice issued for order.",
                          });
                        })
                      }
                    >
                      Mark Invoiced
                    </Button>
                  )}

                  {permissions?.canPackOrders && allowedNext.includes("packed") && (
                    <Button
                      type="button"
                      variant="accent"
                      size="sm"
                      onClick={() => {
                        setScannedSkus([]);
                        setPackModalOpen(true);
                      }}
                    >
                      <PackageCheck className="w-4 h-4" strokeWidth={1.75} />
                      Mark Packed (Scan)
                    </Button>
                  )}

                  {permissions?.canPackOrders &&
                    (order.status === "packed" || allowedNext.includes("ready_for_dispatch")) && (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() =>
                        runAction.mutate(async () => {
                          await api.orders.createLabel(order.id, courier);
                          pushToast({
                            tone: "success",
                            title: "Shipping label generated — Ready for Dispatch.",
                          });
                        })
                      }
                    >
                      <Printer className="w-4 h-4" strokeWidth={1.75} />
                      Create Label / Ready
                    </Button>
                  )}

                  {permissions?.canManageOrders && allowedNext.includes("shipped") && (
                    <Button
                      type="button"
                      variant="accent"
                      size="sm"
                      onClick={() => {
                        setCourier(order.shipment.courier || "Delhivery Surface");
                        setTrackingNo(
                          order.shipment.trackingNumber ||
                            `DLV${Math.floor(100000 + Math.random() * 899999)}IN`
                        );
                        setTrackingUrlInput(order.shipment.trackingUrl ?? "");
                        setShipModalOpen(true);
                      }}
                    >
                      <Truck className="w-4 h-4" strokeWidth={1.75} />
                      Mark Shipped
                    </Button>
                  )}

                  {permissions?.canManageOrders &&
                    (order.status === "shipped" || order.status === "out_for_delivery") &&
                    api.orders.updateTracking && (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        setCourier(order.shipment.courier || "Delhivery Surface");
                        setTrackingNo(order.shipment.trackingNumber || "");
                        setTrackingUrlInput(order.shipment.trackingUrl ?? "");
                        setShipModalOpen(true);
                      }}
                    >
                      Update Tracking
                    </Button>
                  )}

                  {permissions?.canManageOrders &&
                    allowedNext.includes("out_for_delivery") &&
                    api.orders.markOutForDelivery && (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() =>
                        runAction.mutate(async () => {
                          await api.orders.markOutForDelivery?.(order.id);
                          pushToast({
                            tone: "success",
                            title: "Order marked Out for Delivery.",
                          });
                        })
                      }
                    >
                      Out for Delivery
                    </Button>
                  )}

                  {permissions?.canManageOrders && allowedNext.includes("delivered") && (
                    <Button
                      type="button"
                      variant="accent"
                      size="sm"
                      onClick={() =>
                        runAction.mutate(async () => {
                          await api.orders.markDelivered(order.id);
                          pushToast({
                            tone: "success",
                            title: "Order marked delivered.",
                          });
                        })
                      }
                    >
                      Mark Delivered
                    </Button>
                  )}

                  {permissions?.canManageOrders &&
                    order.paymentMethod === "cod" &&
                    order.paymentStatus === "pending" && (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() =>
                          runAction.mutate(async () => {
                            await api.orders.markCodCollected(order.id);
                            pushToast({
                              tone: "success",
                              title: "COD cash collection recorded.",
                            });
                          })
                        }
                      >
                        Mark COD Collected
                      </Button>
                    )}

                  {permissions?.canManageOrders && allowedNext.includes("returned") && (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        setReturnReason("");
                        setReturnModalOpen(true);
                      }}
                    >
                      <RotateCcw className="w-4 h-4" strokeWidth={1.75} />
                      Request Return
                    </Button>
                  )}
                </div>
              </div>
            </CardContent>
          </Card>

          {/* 2-Column Operational Workspace */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            {/* Main Column */}
            <div className="lg:col-span-8 space-y-5">
              <Card>
                <CardHeader>
                  <CardTitle>Order Items ({order.itemsCount})</CardTitle>
                </CardHeader>
                <CardContent className="space-y-3">
                  {order.items.map((item) => (
                    <div
                      key={item.id}
                      className="flex items-center justify-between gap-4 rounded-xl border border-[var(--admin-border)] p-3.5"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-12 h-12 rounded-xl bg-[var(--admin-card-subtle)] border border-[var(--admin-border)] overflow-hidden shrink-0 flex items-center justify-center">
                          {item.thumbnailUrl ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img
                              src={item.thumbnailUrl}
                              alt={item.productName}
                              className="w-full h-full object-contain p-1"
                            />
                          ) : (
                            <Package
                              className="w-4 h-4 text-[var(--admin-muted)]"
                              strokeWidth={1.75}
                            />
                          )}
                        </div>
                        <div className="min-w-0">
                          <div className="font-semibold text-sm text-[var(--admin-text)] truncate">
                            {item.productName}
                          </div>
                          <div className="text-xs text-[var(--admin-secondary)] tabular-nums">
                            {item.sku} · {item.variantLabel} · HSN {item.hsnCode} (
                            {(item.gstRateBps / 100).toFixed(0)}% GST)
                          </div>
                        </div>
                      </div>
                      <div className="text-right shrink-0">
                        <div className="font-semibold text-sm tabular-nums text-[var(--admin-text)]">
                          {formatInr(item.totalPaise)}
                        </div>
                        <div className="text-xs text-[var(--admin-muted)] tabular-nums">
                          {item.quantity} × {formatInr(item.unitPricePaise)}
                        </div>
                      </div>
                    </div>
                  ))}
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle>Order Timeline</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  {order.timeline.map((ev, idx) => (
                    <div key={ev.id} className="flex gap-3">
                      <div className="flex flex-col items-center">
                        <span className="w-2.5 h-2.5 rounded-full bg-[#D4ED91] border border-[#161B19] mt-1.5" />
                        {idx < order.timeline.length - 1 && (
                          <span className="w-px flex-1 bg-[var(--admin-border)] my-1" />
                        )}
                      </div>
                      <div className="pb-2">
                        <div className="text-xs font-semibold text-[var(--admin-text)] capitalize">
                          {ev.status} · {ev.actorName}
                        </div>
                        <div className="text-xs text-[var(--admin-secondary)] mt-0.5">
                          {ev.note}
                        </div>
                        <div className="text-[11px] text-[var(--admin-muted)] mt-0.5 tabular-nums">
                          {formatAdminDateTime(ev.createdAt)}
                        </div>
                      </div>
                    </div>
                  ))}
                </CardContent>
              </Card>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                <Card>
                  <CardHeader>
                    <CardTitle>Internal Staff Notes</CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-3">
                    <div className="text-xs whitespace-pre-wrap rounded-xl border border-[var(--admin-border)] bg-[var(--admin-card-subtle)] p-3 min-h-[72px] text-[var(--admin-text)]">
                      {order.notes || "No internal notes added yet."}
                    </div>
                    {permissions?.canManageOrders && (
                      <form
                        onSubmit={(e) => {
                          e.preventDefault();
                          if (!noteInput.trim()) return;
                          runAction.mutate(async () => {
                            await api.orders.addNote(order.id, noteInput);
                            setNoteInput("");
                            pushToast({ tone: "success", title: "Note saved." });
                          });
                        }}
                        className="flex gap-2"
                      >
                        <Input
                          aria-label="Add internal note"
                          placeholder="Add stringing tension or dispatch note..."
                          value={noteInput}
                          onChange={(e) => setNoteInput(e.target.value)}
                        />
                        <Button type="submit" size="sm" variant="outline">
                          Save
                        </Button>
                      </form>
                    )}
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader>
                    <CardTitle>Customer Notifications</CardTitle>
                    {permissions?.canManageOrders && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() =>
                          runAction.mutate(async () => {
                            await api.orders.resendNotification(order.id, "whatsapp");
                            pushToast({
                              tone: "success",
                              title: "WhatsApp status update sent.",
                            });
                          })
                        }
                      >
                        <MessageSquare className="w-3.5 h-3.5" strokeWidth={1.75} />
                        Resend WA
                      </Button>
                    )}
                  </CardHeader>
                  <CardContent className="space-y-2">
                    {notifications.length === 0 ? (
                      <p className="text-xs text-[var(--admin-muted)] py-3">
                        No messages recorded yet.
                      </p>
                    ) : (
                      notifications.map((n) => (
                        <div
                          key={n.id}
                          className="rounded-xl border border-[var(--admin-border)] px-3 py-2 text-xs flex items-center justify-between gap-2"
                        >
                          <div className="min-w-0">
                            <div className="font-semibold uppercase text-[var(--admin-text)]">
                              {n.channel} · {n.template}
                            </div>
                            <div className="text-[11px] text-[var(--admin-muted)] truncate">
                              {n.recipient}
                            </div>
                          </div>
                          <span className="text-[11px] text-[var(--admin-green)] font-semibold">
                            {n.status}
                          </span>
                        </div>
                      ))
                    )}
                  </CardContent>
                </Card>
              </div>
            </div>

            {/* Secondary Column */}
            <div className="lg:col-span-4 space-y-5">
              <Card>
                <CardHeader>
                  <CardTitle>Customer &amp; Delivery</CardTitle>
                </CardHeader>
                <CardContent className="space-y-2 text-[13px]">
                  <div className="font-semibold text-[var(--admin-text)]">
                    {order.customerName}
                  </div>
                  <div className="text-[var(--admin-secondary)]">
                    {formatIndianPhone(order.customerPhone)} · {order.customerEmail}
                  </div>
                  <div className="text-[var(--admin-secondary)] pt-1">
                    {order.addressLine}
                    <br />
                    {order.city}, {order.state} — {order.pincode}
                  </div>
                  {order.gstin && (
                    <div className="text-xs font-medium pt-1">
                      Customer GSTIN:{" "}
                      <span className="font-mono">{order.gstin}</span>
                    </div>
                  )}
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle>Payment &amp; Totals</CardTitle>
                </CardHeader>
                <CardContent className="space-y-2 text-[13px]">
                  <div className="flex justify-between">
                    <span className="text-[var(--admin-secondary)]">Method</span>
                    <span className="uppercase font-medium">{order.paymentMethod}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[var(--admin-secondary)]">Gateway Ref</span>
                    <span className="font-mono text-xs">
                      {order.payment.gatewayRef ?? "—"}
                    </span>
                  </div>
                  <div className="border-t border-[var(--admin-border)] my-2 pt-2 space-y-1">
                    <div className="flex justify-between">
                      <span className="text-[var(--admin-secondary)]">Taxable Subtotal</span>
                      <span className="tabular-nums">{formatInr(order.subtotalPaise)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-[var(--admin-secondary)]">GST Included</span>
                      <span className="tabular-nums">{formatInr(order.gstPaise)}</span>
                    </div>
                    {order.shippingPaise > 0 && (
                      <div className="flex justify-between">
                        <span className="text-[var(--admin-secondary)]">Shipping</span>
                        <span className="tabular-nums">{formatInr(order.shippingPaise)}</span>
                      </div>
                    )}
                    <div className="flex justify-between font-bold text-sm pt-1">
                      <span>Grand Total</span>
                      <span className="tabular-nums">{formatInr(order.totalPaise)}</span>
                    </div>
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle>Documents &amp; Shipment</CardTitle>
                </CardHeader>
                <CardContent className="space-y-3 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="text-[var(--admin-secondary)]">GST Invoice</span>
                    <span className="font-semibold text-[var(--admin-text)] tabular-nums">
                      {order.invoiceNumber ?? "Not issued"}
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <Link href="/admin/invoices" className="flex-1">
                      <Button type="button" variant="outline" size="sm" className="w-full">
                        <FileText className="w-3.5 h-3.5" strokeWidth={1.75} />
                        Open Invoices
                      </Button>
                    </Link>
                    {permissions?.canManageOrders && (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() =>
                          runAction.mutate(async () => {
                            const r = await api.orders.resendInvoice(order.id);
                            pushToast({ tone: "success", title: r.message });
                          })
                        }
                      >
                        <Mail className="w-3.5 h-3.5" strokeWidth={1.75} />
                        Resend
                      </Button>
                    )}
                  </div>

                  <div className="border-t border-[var(--admin-border)] pt-3 space-y-1.5">
                    <div className="flex justify-between">
                      <span className="text-[var(--admin-secondary)]">Courier</span>
                      <span className="font-medium">
                        {order.shipment.courier ?? "Unassigned"}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-[var(--admin-secondary)]">Tracking #</span>
                      <span className="font-mono">
                        {order.shipment.trackingNumber ?? "—"}
                      </span>
                    </div>
                  </div>
                </CardContent>
              </Card>

              {/* Separated Confirmation-Protected Destructive Controls */}
              {order.cancellation && (
                <Card className="border-[var(--admin-amber-border)] bg-[var(--admin-amber-bg)]">
                  <CardHeader>
                    <CardTitle className="text-[var(--admin-amber)]">
                      Cancellation &amp; Refund Status
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-1.5 text-xs text-[var(--admin-text)]">
                    <div>
                      <strong>Status:</strong> {order.cancellation.status} ({order.cancellation.requestedBy})
                    </div>
                    <div>
                      <strong>Reason:</strong> {order.cancellation.reason}
                    </div>
                    <div>
                      <strong>Inventory:</strong> {order.cancellation.inventoryAction}
                    </div>
                    {order.cancellation.refundRequired && (
                      <div className="pt-1 font-semibold text-[var(--admin-red)]">
                        Refund queued ({order.cancellation.refundStatus}):{" "}
                        {formatInr(order.cancellation.refundAmountPaise)} — handled in Phase 08 financial refunds.
                      </div>
                    )}
                  </CardContent>
                </Card>
              )}

              {((permissions?.canRefund && order.paymentStatus === "paid") ||
                (permissions?.canManageOrders && allowedNext.includes("cancelled"))) && (
                <Card className="border-[var(--admin-red-border)]">
                  <CardHeader>
                    <CardTitle className="text-[var(--admin-red)]">
                      Sensitive Actions
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="flex flex-wrap gap-2">
                    {permissions?.canRefund && order.paymentStatus === "paid" && (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => {
                          setRefundAmountRs(String(Math.round(order.totalPaise / 100)));
                          setRefundReason("");
                          setRefundModalOpen(true);
                        }}
                      >
                        Issue Refund
                      </Button>
                    )}
                    {permissions?.canManageOrders &&
                      allowedNext.includes("cancelled") && (
                        <Button
                          type="button"
                          variant="danger"
                          size="sm"
                          onClick={() => {
                            setCancelReason("");
                            setCancelModalOpen(true);
                          }}
                        >
                          <XCircle className="w-4 h-4" strokeWidth={1.75} />
                          Cancel Order
                        </Button>
                      )}
                  </CardContent>
                </Card>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Modals preserved */}
      <AdminModal
        open={packModalOpen}
        onClose={() => setPackModalOpen(false)}
        title="Scan Items to Pack"
        subtitle="Scan or enter each item SKU before sealing the parcel."
      >
        {order && (
          <div className="space-y-4">
            <form onSubmit={handleBarcodeScanSubmit} className="flex gap-2">
              <div className="relative flex-1">
                <Barcode className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-[var(--admin-muted)]" />
                <Input
                  autoFocus
                  placeholder="Scan or type SKU..."
                  value={scanInput}
                  onChange={(e) => setScanInput(e.target.value)}
                  className="pl-9 min-h-[44px]"
                />
              </div>
              <Button type="submit" variant="outline" className="min-h-[44px]">
                Verify
              </Button>
            </form>

            <div className="space-y-2">
              {order.items.map((item) => {
                const verified = scannedSkus.includes(item.sku.toUpperCase());
                return (
                  <div
                    key={item.id}
                    className={`flex items-center justify-between gap-3 rounded-xl border p-3 ${
                      verified
                        ? "border-[var(--admin-green-border)] bg-[var(--admin-green-bg)]"
                        : "border-[var(--admin-border)]"
                    }`}
                  >
                    <div>
                      <div className="text-sm font-semibold text-[var(--admin-text)]">
                        {item.productName} (×{item.quantity})
                      </div>
                      <div className="text-xs font-mono text-[var(--admin-muted)]">
                        {item.sku}
                      </div>
                    </div>
                    <Button
                      type="button"
                      size="sm"
                      variant={verified ? "accent" : "outline"}
                      className="min-h-[44px]"
                      onClick={() => {
                        if (!verified) {
                          setScannedSkus((p) => [...p, item.sku.toUpperCase()]);
                        }
                      }}
                    >
                      {verified ? "Scanned ✓" : "Tap Scan"}
                    </Button>
                  </div>
                );
              })}
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <Button
                type="button"
                variant="outline"
                className="min-h-[44px]"
                onClick={() => setPackModalOpen(false)}
              >
                Cancel
              </Button>
              <Button
                type="button"
                variant="accent"
                className="min-h-[44px]"
                disabled={!allItemsScanned || runAction.isPending}
                onClick={() => {
                  runAction.mutate(async () => {
                    await api.orders.pack(order.id, scannedSkus);
                    setPackModalOpen(false);
                    pushToast({
                      tone: "success",
                      title: "Order verified and marked Packed.",
                    });
                  });
                }}
              >
                Confirm Pack Complete
              </Button>
            </div>
          </div>
        )}
      </AdminModal>

      <AdminModal
        open={shipModalOpen}
        onClose={() => setShipModalOpen(false)}
        title="Dispatch & Tracking"
      >
        {order && (
          <form
            className="space-y-4"
            onSubmit={(e) => {
              e.preventDefault();
              runAction.mutate(async () => {
                if (
                  (order.status === "shipped" || order.status === "out_for_delivery") &&
                  api.orders.updateTracking
                ) {
                  await api.orders.updateTracking(order.id, {
                    courier,
                    trackingNumber: trackingNo,
                    trackingUrl: trackingUrlInput.trim() || undefined,
                  });
                  setShipModalOpen(false);
                  pushToast({
                    tone: "success",
                    title: "Shipment tracking updated.",
                  });
                } else {
                  await api.orders.markShipped(
                    order.id,
                    courier,
                    trackingNo,
                    trackingUrlInput.trim() || undefined
                  );
                  setShipModalOpen(false);
                  pushToast({
                    tone: "success",
                    title: "Shipment marked dispatched with tracking.",
                  });
                }
              });
            }}
          >
            <div>
              <label className="block text-xs font-semibold mb-1.5">Courier Partner</label>
              <select
                value={courier}
                onChange={(e) => setCourier(e.target.value)}
                className="h-10 w-full rounded-[10px] border border-[var(--admin-border)] bg-[var(--admin-card)] px-3 text-sm"
              >
                <option value="Delhivery Surface">Delhivery Surface</option>
                <option value="Delhivery Air">Delhivery Air</option>
                <option value="Shiprocket BlueDart">Shiprocket BlueDart</option>
                <option value="Local Store Delivery">Local Store Delivery</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1.5">AWB / Tracking Number</label>
              <Input
                required
                value={trackingNo}
                onChange={(e) => setTrackingNo(e.target.value)}
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1.5">Tracking URL (Optional)</label>
              <Input
                type="url"
                placeholder="https://tracking.courier.example/..."
                value={trackingUrlInput}
                onChange={(e) => setTrackingUrlInput(e.target.value)}
              />
            </div>
            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => setShipModalOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" variant="accent">
                {order.status === "shipped" || order.status === "out_for_delivery"
                  ? "Save Tracking"
                  : "Confirm Shipped"}
              </Button>
            </div>
          </form>
        )}
      </AdminModal>

      <AdminModal
        open={refundModalOpen}
        onClose={() => setRefundModalOpen(false)}
        title="Issue Payment Refund"
        subtitle="Creates a GST credit note automatically if an invoice was issued."
      >
        {order && (
          <form
            className="space-y-4"
            onSubmit={(e) => {
              e.preventDefault();
              const paise = Math.round(Number(refundAmountRs) * 100);
              runAction.mutate(async () => {
                await api.orders.refund(order.id, paise, refundReason);
                setRefundModalOpen(false);
                pushToast({
                  tone: "success",
                  title: "Refund recorded and credit note issued.",
                });
              });
            }}
          >
            <div>
              <label className="block text-xs font-semibold mb-1.5">
                Refund Amount (₹, max {formatInr(order.totalPaise)})
              </label>
              <Input
                type="number"
                min={1}
                step="1"
                required
                value={refundAmountRs}
                onChange={(e) => setRefundAmountRs(e.target.value)}
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1.5">Required Reason</label>
              <Input
                required
                placeholder="Customer cancelled before dispatch / damaged item..."
                value={refundReason}
                onChange={(e) => setRefundReason(e.target.value)}
              />
            </div>
            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => setRefundModalOpen(false)}>
                Close
              </Button>
              <Button type="submit" variant="danger">
                Confirm Refund
              </Button>
            </div>
          </form>
        )}
      </AdminModal>

      <AdminModal
        open={cancelModalOpen}
        onClose={() => setCancelModalOpen(false)}
        title="Cancel Order"
        subtitle="Releases reserved stock back into inventory and writes an audit entry."
      >
        {order && (
          <form
            className="space-y-4"
            onSubmit={(e) => {
              e.preventDefault();
              runAction.mutate(async () => {
                await api.orders.cancel(order.id, cancelReason);
                setCancelModalOpen(false);
                pushToast({
                  tone: "success",
                  title: "Order cancelled and stock released.",
                });
              });
            }}
          >
            <div>
              <label className="block text-xs font-semibold mb-1.5">Cancellation Reason</label>
              <Input
                required
                placeholder="Customer requested cancellation..."
                value={cancelReason}
                onChange={(e) => setCancelReason(e.target.value)}
              />
            </div>
            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => setCancelModalOpen(false)}>
                Keep Order
              </Button>
              <Button type="submit" variant="danger">
                Cancel Order
              </Button>
            </div>
          </form>
        )}
      </AdminModal>

      <AdminModal
        open={returnModalOpen}
        onClose={() => setReturnModalOpen(false)}
        title="Request Customer Return"
      >
        {order && (
          <form
            className="space-y-4"
            onSubmit={(e) => {
              e.preventDefault();
              runAction.mutate(async () => {
                await api.orders.requestReturn(order.id, returnReason);
                setReturnModalOpen(false);
                pushToast({
                  tone: "success",
                  title: "Return created and queued in Returns.",
                });
              });
            }}
          >
            <div>
              <label className="block text-xs font-semibold mb-1.5">Return Reason</label>
              <Input
                required
                placeholder="Shoe size mismatch / grip defect..."
                value={returnReason}
                onChange={(e) => setReturnReason(e.target.value)}
              />
            </div>
            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => setReturnModalOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" variant="accent">
                Create Return
              </Button>
            </div>
          </form>
        )}
      </AdminModal>
    </AdminShell>
  );
}
