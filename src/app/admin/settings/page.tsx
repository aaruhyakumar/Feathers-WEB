"use client";

import React, { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Activity,
  Building2,
  CreditCard,
  Info,
  Plus,
  Save,
  Shield,
  Truck,
  Users,
  Webhook,
} from "lucide-react";
import { getAdminApiClient } from "@/lib/api/client";
import { ROLE_PERMISSIONS, type AdminRole } from "@/config/admin";
import type { StoreSettings, User } from "@/lib/api/types";
import { formatInr, formatInrWhole } from "@/lib/format";
import { useAdminAuth } from "@/components/admin/AdminProviders";
import { AdminModal } from "@/components/admin/AdminModal";
import { AdminShell } from "@/components/admin/AdminShell";
import { EmptyState } from "@/components/admin/EmptyState";
import { ErrorState } from "@/components/admin/ErrorState";
import { SideDrawer } from "@/components/admin/SideDrawer";
import { StatusBadge } from "@/components/admin/StatusBadge";
import { useAdminToast } from "@/components/admin/ToastProvider";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";

type SettingsSection =
  | "store"
  | "payments"
  | "shipping"
  | "integrations"
  | "staff"
  | "security";

const SETTINGS_NAV: Array<{
  key: SettingsSection;
  label: string;
  description: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  {
    key: "store",
    label: "Business & HSN Tax",
    description: "GSTIN, store address & tax slabs",
    icon: Building2,
  },
  {
    key: "payments",
    label: "Payments & COD",
    description: "Checkout rails & COD rules",
    icon: CreditCard,
  },
  {
    key: "shipping",
    label: "Shipping & Alerts",
    description: "Delivery fees & templates",
    icon: Truck,
  },
  {
    key: "integrations",
    label: "Integrations",
    description: "Gateway, courier & billing sync",
    icon: Webhook,
  },
  {
    key: "staff",
    label: "Staff & Permissions",
    description: "Team directory & role scopes",
    icon: Users,
  },
  {
    key: "security",
    label: "Account Security",
    description: "Two-factor TOTP & password rotation",
    icon: Shield,
  },
];

function getInitials(name: string): string {
  const cleaned = name.replace(/\([^)]*\)/g, "").trim();
  const parts = cleaned.split(/\s+/).filter((p) => /[a-zA-Z0-9]/.test(p));
  if (parts.length === 0) return "ST";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export default function AdminSettingsPage() {
  const { user, permissions } = useAdminAuth();
  const { pushToast } = useAdminToast();
  const queryClient = useQueryClient();
  const api = useMemo(() => getAdminApiClient(), []);

  const [tab, setTab] = useState<SettingsSection>("store");
  const [draft, setDraft] = useState<StoreSettings | null>(null);
  const [testingTarget, setTestingTarget] = useState<string | null>(null);
  const [inspectMember, setInspectMember] = useState<User | null>(null);

  const [staffModalOpen, setStaffModalOpen] = useState(false);
  const [staffForm, setStaffForm] = useState({
    id: undefined as string | undefined,
    name: "",
    email: "",
    phone: "",
    role: "staff" as AdminRole,
    isActive: true,
    twoFactorEnabled: false,
  });

  const [totpEnroll, setTotpEnroll] = useState<{ secret: string; otpauthUrl: string } | null>(null);
  const [totpCode, setTotpCode] = useState("");
  const [disablePassword, setDisablePassword] = useState("");
  const [disableCode, setDisableCode] = useState("");
  const [pwdForm, setPwdForm] = useState({ currentPassword: "", newPassword: "", confirmPassword: "" });
  const [secBusy, setSecBusy] = useState(false);

  const canEdit = Boolean(permissions?.canEditSettings);
  const canManageStaff = Boolean(permissions?.canManageStaff);

  const { data: twoFactorStatus, refetch: refetch2fa } = useQuery({
    queryKey: ["admin-2fa-status"],
    queryFn: async () => {
      const res = await fetch("/api/auth/2fa", { credentials: "same-origin" });
      if (!res.ok) throw new Error("Failed to load 2FA state");
      return res.json() as Promise<{ twoFactorEnabled: boolean; hasSecret: boolean }>;
    },
    enabled: Boolean(user),
  });

  const {
    data: settingsData,
    isLoading,
    error: settingsError,
    refetch: refetchSettings,
  } = useQuery({
    queryKey: ["admin-settings"],
    queryFn: () => api.settings.get(),
    enabled: Boolean(user && canEdit),
  });

  const {
    data: staff = [],
    isLoading: staffLoading,
    error: staffError,
    refetch: refetchStaff,
  } = useQuery({
    queryKey: ["admin-staff"],
    queryFn: () => api.settings.listStaff(),
    enabled: Boolean(user && canManageStaff),
  });

  const current = draft ?? settingsData;
  const hasUnsavedChanges = Boolean(draft);

  const saveMutation = useMutation({
    mutationFn: (next: StoreSettings) => api.settings.update(next),
    onSuccess: () => {
      setDraft(null);
      pushToast({
        tone: "success",
        title: "Settings saved",
        description: "Store configuration saved and audit-logged.",
      });
      queryClient.invalidateQueries({ queryKey: ["admin-settings"] });
      queryClient.invalidateQueries({ queryKey: ["admin-shell-status"] });
    },
    onError: (err: Error) => {
      pushToast({
        tone: "error",
        title: "Failed to save settings",
        description: err.message,
      });
    },
  });

  const staffMutation = useMutation({
    mutationFn: () => api.settings.upsertStaff(staffForm),
    onSuccess: (u) => {
      setStaffModalOpen(false);
      pushToast({
        tone: "success",
        title: "Staff account saved",
        description: `${u.name} (${u.role}) updated in team directory.`,
      });
      queryClient.invalidateQueries({ queryKey: ["admin-staff"] });
    },
    onError: (err: Error) => {
      pushToast({
        tone: "error",
        title: "Could not save staff account",
        description: err.message,
      });
    },
  });

  const testInt = async (target: "gateway" | "courier" | "billing") => {
    setTestingTarget(target);
    try {
      const res = await api.settings.testIntegration(target);
      pushToast({
        tone: "success",
        title: `${target.toUpperCase()} diagnostic passed`,
        description: `${res.message} (${res.latencyMs}ms)`,
      });
    } catch (err) {
      pushToast({
        tone: "error",
        title: `${target.toUpperCase()} check failed`,
        description: (err as Error).message,
      });
    } finally {
      setTestingTarget(null);
    }
  };

  if (user && !canEdit) {
    return (
      <AdminShell
        title="Settings & Team"
        subtitle="Owner access is required for tax, payments, and staff settings."
      >
        <EmptyState
          title="Permission denied"
          description="Settings and team roles are restricted to Owner accounts under current RBAC policy."
        />
      </AdminShell>
    );
  }

  return (
    <AdminShell
      title="Settings & Team"
      subtitle="Configure store GST rules, checkout methods, courier integrations, and staff permissions."
      actions={
        current && !["staff", "security"].includes(tab) ? (
          <div className="flex flex-wrap items-center gap-2">
            {hasUnsavedChanges && (
              <>
                <span className="px-2.5 py-1 rounded-lg bg-[var(--admin-surface-apricot-bg)] text-[var(--admin-surface-apricot-fg)] border border-[var(--admin-surface-apricot-border)] text-xs font-medium">
                  Unsaved changes
                </span>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={saveMutation.isPending}
                  onClick={() => setDraft(null)}
                >
                  Discard
                </Button>
                {tab === "security" && (
                <div className="space-y-4">
                  <Card>
                    <CardHeader>
                      <CardTitle className="flex items-center justify-between gap-2">
                        <span>Two-Factor Authentication (TOTP)</span>
                        <StatusBadge
                          status={twoFactorStatus?.twoFactorEnabled ? "paid" : "draft"}
                          labelOverride={twoFactorStatus?.twoFactorEnabled ? "Enabled" : "Not Enrolled"}
                        />
                      </CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-4 text-xs">
                      {!twoFactorStatus?.twoFactorEnabled ? (
                        <>
                          {!totpEnroll ? (
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              disabled={secBusy}
                              onClick={async () => {
                                setSecBusy(true);
                                try {
                                  const res = await fetch("/api/auth/2fa", {
                                    method: "POST",
                                    credentials: "same-origin",
                                    headers: { "Content-Type": "application/json" },
                                    body: JSON.stringify({ action: "begin" }),
                                  });
                                  const json = await res.json();
                                  if (!res.ok) throw new Error(json.error || "Failed to generate 2FA secret");
                                  setTotpEnroll(json);
                                } catch (err) {
                                  pushToast({ tone: "error", title: "2FA enrollment error", description: (err as Error).message });
                                } finally {
                                  setSecBusy(false);
                                }
                              }}
                            >
                              Begin TOTP Enrollment
                            </Button>
                          ) : (
                            <div className="space-y-3 rounded-xl border border-[var(--admin-border)] p-4 bg-[var(--admin-card-subtle)]">
                              <div className="font-semibold">Authenticator Secret (Base32)</div>
                              <div className="font-mono break-all select-all p-2 rounded bg-[var(--admin-card)] border border-[var(--admin-border)]">
                                {totpEnroll.secret}
                              </div>
                              <div className="flex items-center gap-2">
                                <Input
                                  placeholder="Enter 6-digit TOTP code"
                                  value={totpCode}
                                  onChange={(e) => setTotpCode(e.target.value)}
                                />
                                <Button
                                  type="button"
                                  variant="accent"
                                  size="sm"
                                  disabled={secBusy}
                                  onClick={async () => {
                                    setSecBusy(true);
                                    try {
                                      const res = await fetch("/api/auth/2fa", {
                                        method: "POST",
                                        credentials: "same-origin",
                                        headers: { "Content-Type": "application/json" },
                                        body: JSON.stringify({
                                          action: "enable",
                                          secret: totpEnroll.secret,
                                          code: totpCode.trim(),
                                        }),
                                      });
                                      const json = await res.json();
                                      if (!res.ok) throw new Error(json.error || "Verification failed");
                                      setTotpEnroll(null);
                                      setTotpCode("");
                                      await refetch2fa();
                                      pushToast({ tone: "success", title: "Two-factor authentication enabled" });
                                    } catch (err) {
                                      pushToast({ tone: "error", title: "Verification failed", description: (err as Error).message });
                                    } finally {
                                      setSecBusy(false);
                                    }
                                  }}
                                >
                                  Verify &amp; Enable
                                </Button>
                              </div>
                            </div>
                          )}
                        </>
                      ) : (
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
                          <Input
                            type="password"
                            placeholder="Current password"
                            value={disablePassword}
                            onChange={(e) => setDisablePassword(e.target.value)}
                          />
                          <Input
                            placeholder="6-digit authenticator code"
                            value={disableCode}
                            onChange={(e) => setDisableCode(e.target.value)}
                          />
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            disabled={secBusy}
                            onClick={async () => {
                              setSecBusy(true);
                              try {
                                const res = await fetch("/api/auth/2fa", {
                                  method: "POST",
                                  credentials: "same-origin",
                                  headers: { "Content-Type": "application/json" },
                                  body: JSON.stringify({
                                    action: "disable",
                                    currentPassword: disablePassword,
                                    code: disableCode.trim(),
                                  }),
                                });
                                const json = await res.json();
                                if (!res.ok) throw new Error(json.error || "Disable failed");
                                setDisablePassword("");
                                setDisableCode("");
                                await refetch2fa();
                                pushToast({ tone: "success", title: "Two-factor authentication disabled" });
                              } catch (err) {
                                pushToast({ tone: "error", title: "Disable failed", description: (err as Error).message });
                              } finally {
                                setSecBusy(false);
                              }
                            }}
                          >
                            Disable 2FA
                          </Button>
                        </div>
                      )}
                    </CardContent>
                  </Card>

                  <Card>
                    <CardHeader>
                      <CardTitle>Password Rotation</CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-3 text-xs">
                      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                        <Input
                          type="password"
                          placeholder="Current password"
                          value={pwdForm.currentPassword}
                          onChange={(e) => setPwdForm((p) => ({ ...p, currentPassword: e.target.value }))}
                        />
                        <Input
                          type="password"
                          placeholder="New password (min 8 chars)"
                          value={pwdForm.newPassword}
                          onChange={(e) => setPwdForm((p) => ({ ...p, newPassword: e.target.value }))}
                        />
                        <Input
                          type="password"
                          placeholder="Confirm new password"
                          value={pwdForm.confirmPassword}
                          onChange={(e) => setPwdForm((p) => ({ ...p, confirmPassword: e.target.value }))}
                        />
                      </div>
                      <Button
                        type="button"
                        variant="accent"
                        size="sm"
                        disabled={secBusy}
                        onClick={async () => {
                          if (pwdForm.newPassword !== pwdForm.confirmPassword) {
                            pushToast({ tone: "error", title: "Passwords do not match" });
                            return;
                          }
                          setSecBusy(true);
                          try {
                            const res = await fetch("/api/auth/password", {
                              method: "POST",
                              credentials: "same-origin",
                              headers: { "Content-Type": "application/json" },
                              body: JSON.stringify({
                                currentPassword: pwdForm.currentPassword,
                                newPassword: pwdForm.newPassword,
                              }),
                            });
                            const json = await res.json();
                            if (!res.ok) throw new Error(json.error || "Password update failed");
                            setPwdForm({ currentPassword: "", newPassword: "", confirmPassword: "" });
                            pushToast({
                              tone: "success",
                              title: "Password updated",
                              description: "Other active sessions were revoked and your session was rotated.",
                            });
                          } catch (err) {
                            pushToast({ tone: "error", title: "Password update failed", description: (err as Error).message });
                          } finally {
                            setSecBusy(false);
                          }
                        }}
                      >
                        Rotate Password
                      </Button>
                    </CardContent>
                  </Card>
                </div>
              )}
            </>
            )}
            <Button
              type="button"
              variant="accent"
              size="sm"
              disabled={saveMutation.isPending}
              onClick={() => saveMutation.mutate(current)}
            >
              <Save className="w-4 h-4" />
              {saveMutation.isPending ? "Saving..." : "Save Settings"}
            </Button>
          </div>
        ) : tab === "staff" && canManageStaff ? (
          <Button
            type="button"
            variant="accent"
            size="sm"
            onClick={() => {
              setStaffForm({
                id: undefined,
                name: "",
                email: "",
                phone: "",
                role: "staff",
                isActive: true,
                twoFactorEnabled: false,
              });
              setStaffModalOpen(true);
            }}
          >
            <Plus className="w-4 h-4" />
            Add Staff Member
          </Button>
        ) : undefined
      }
    >
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start admin-fade-in">
        {/* Categorized Secondary Navigation */}
        <aside className="lg:col-span-3 admin-card p-2.5 space-y-1">
          {SETTINGS_NAV.map((item) => {
            const Icon = item.icon;
            const active = tab === item.key;
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => setTab(item.key)}
                className={`w-full text-left rounded-xl px-3 py-2.5 flex items-start gap-2.5 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4ED91] ${
                  active
                    ? "bg-[#D4ED91] text-[#161B19]"
                    : "text-[var(--admin-text)] hover:bg-[var(--admin-hover)]"
                }`}
              >
                <Icon className="w-4 h-4 shrink-0 mt-0.5" />
                <div className="min-w-0">
                  <div className="text-xs font-semibold truncate">{item.label}</div>
                  <div
                    className={`text-[11px] truncate ${
                      active ? "text-[#161B19]/75" : "text-[var(--admin-muted)]"
                    }`}
                  >
                    {item.description}
                  </div>
                </div>
              </button>
            );
          })}
        </aside>

        {/* Active Settings Content */}
        <div className="lg:col-span-9 space-y-5">
          {isLoading ? (
            <Skeleton className="h-80 w-full rounded-2xl" />
          ) : settingsError ? (
            <ErrorState
              message={(settingsError as Error).message}
              onRetry={() => refetchSettings()}
            />
          ) : !current ? (
            <EmptyState title="Settings unavailable" />
          ) : (
            <>
              {tab === "store" && (
                <div className="space-y-5">
                  <Card>
                    <CardHeader>
                      <CardTitle>Legal Entity &amp; GSTIN</CardTitle>
                    </CardHeader>
                    <CardContent className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                      <div>
                        <label className="block font-semibold mb-1.5">Store Name</label>
                        <Input
                          value={current.storeName}
                          onChange={(e) =>
                            setDraft({ ...current, storeName: e.target.value })
                          }
                        />
                      </div>
                      <div>
                        <label className="block font-semibold mb-1.5">GSTIN</label>
                        <Input
                          className="font-mono"
                          value={current.gstin}
                          onChange={(e) =>
                            setDraft({ ...current, gstin: e.target.value })
                          }
                        />
                      </div>
                      <div>
                        <label className="block font-semibold mb-1.5">
                          Home State (Place of Supply)
                        </label>
                        <Input
                          value={current.state}
                          onChange={(e) =>
                            setDraft({ ...current, state: e.target.value })
                          }
                        />
                      </div>
                      <div>
                        <label className="block font-semibold mb-1.5">
                          Support Phone
                        </label>
                        <Input
                          value={current.supportPhone}
                          onChange={(e) =>
                            setDraft({ ...current, supportPhone: e.target.value })
                          }
                        />
                      </div>
                      <div className="md:col-span-2">
                        <label className="block font-semibold mb-1.5">
                          Registered Business Address
                        </label>
                        <Input
                          value={current.address}
                          onChange={(e) =>
                            setDraft({ ...current, address: e.target.value })
                          }
                        />
                      </div>
                    </CardContent>
                  </Card>

                  <Card>
                    <CardHeader>
                      <CardTitle>Tax &amp; HSN Rate Table</CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-2.5 text-xs">
                      {current.hsnRates.map((h, idx) => (
                        <div
                          key={h.hsnCode}
                          className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-center"
                        >
                          <Input
                            aria-label="HSN code"
                            className="sm:col-span-3 font-mono"
                            value={h.hsnCode}
                            onChange={(e) =>
                              setDraft({
                                ...current,
                                hsnRates: current.hsnRates.map((r, i) =>
                                  i === idx ? { ...r, hsnCode: e.target.value } : r
                                ),
                              })
                            }
                          />
                          <Input
                            aria-label="HSN description"
                            className="sm:col-span-6"
                            value={h.description}
                            onChange={(e) =>
                              setDraft({
                                ...current,
                                hsnRates: current.hsnRates.map((r, i) =>
                                  i === idx ? { ...r, description: e.target.value } : r
                                ),
                              })
                            }
                          />
                          <Select
                            aria-label="GST rate"
                            className="sm:col-span-3"
                            value={String(h.gstRateBps)}
                            onChange={(e) =>
                              setDraft({
                                ...current,
                                hsnRates: current.hsnRates.map((r, i) =>
                                  i === idx
                                    ? { ...r, gstRateBps: Number(e.target.value) }
                                    : r
                                ),
                              })
                            }
                          >
                            <option value="0">0%</option>
                            <option value="500">5%</option>
                            <option value="1200">12%</option>
                            <option value="1800">18%</option>
                            <option value="2800">28%</option>
                          </Select>
                        </div>
                      ))}
                    </CardContent>
                  </Card>
                </div>
              )}

              {tab === "payments" && (
                <Card>
                  <CardHeader>
                    <CardTitle>
                      Payment Methods &amp; Cash on Delivery Rules
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-5 text-xs">
                    <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3">
                      {(
                        [
                          ["upiEnabled", "UPI Payments"],
                          ["netbankingEnabled", "Net Banking"],
                          ["cardEnabled", "Cards"],
                          ["codEnabled", "Cash on Delivery"],
                        ] as const
                      ).map(([key, label]) => (
                        <label
                          key={key}
                          className="flex items-center gap-2.5 rounded-xl border border-[var(--admin-border)] bg-[var(--admin-card-subtle)] p-3 cursor-pointer font-semibold"
                        >
                          <input
                            type="checkbox"
                            checked={current.payments[key]}
                            onChange={(e) =>
                              setDraft({
                                ...current,
                                payments: {
                                  ...current.payments,
                                  [key]: e.target.checked,
                                },
                              })
                            }
                            className="accent-[#161B19]"
                          />
                          <span>{label}</span>
                        </label>
                      ))}
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div>
                        <label className="block font-semibold mb-1.5">
                          COD Max Order Value (Paise ·{" "}
                          {formatInr(current.payments.codMaxOrderPaise)})
                        </label>
                        <Input
                          type="number"
                          min={0}
                          value={current.payments.codMaxOrderPaise}
                          onChange={(e) =>
                            setDraft({
                              ...current,
                              payments: {
                                ...current.payments,
                                codMaxOrderPaise: Number(e.target.value) || 0,
                              },
                            })
                          }
                        />
                      </div>
                      <div>
                        <label className="block font-semibold mb-1.5">
                          COD Eligible PIN Prefixes
                        </label>
                        <Input
                          value={current.payments.codAllowedPinPrefixes}
                          onChange={(e) =>
                            setDraft({
                              ...current,
                              payments: {
                                ...current.payments,
                                codAllowedPinPrefixes: e.target.value,
                              },
                            })
                          }
                        />
                      </div>
                    </div>
                  </CardContent>
                </Card>
              )}

              {tab === "shipping" && (
                <Card>
                  <CardHeader>
                    <CardTitle>Shipping Rules &amp; Notification Templates</CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-4 text-xs">
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                      <div>
                        <label className="block font-semibold mb-1.5">
                          Free Shipping Over (Paise ·{" "}
                          {formatInrWhole(current.shipping.freeShippingThresholdPaise)})
                        </label>
                        <Input
                          type="number"
                          min={0}
                          value={current.shipping.freeShippingThresholdPaise}
                          onChange={(e) =>
                            setDraft({
                              ...current,
                              shipping: {
                                ...current.shipping,
                                freeShippingThresholdPaise:
                                  Number(e.target.value) || 0,
                              },
                            })
                          }
                        />
                      </div>
                      <div>
                        <label className="block font-semibold mb-1.5">
                          Flat Shipping Fee (Paise ·{" "}
                          {formatInrWhole(current.shipping.standardFeePaise)})
                        </label>
                        <Input
                          type="number"
                          min={0}
                          value={current.shipping.standardFeePaise}
                          onChange={(e) =>
                            setDraft({
                              ...current,
                              shipping: {
                                ...current.shipping,
                                standardFeePaise: Number(e.target.value) || 0,
                              },
                            })
                          }
                        />
                      </div>
                      <div>
                        <label className="block font-semibold mb-1.5">
                          Local Same-Day PIN Range
                        </label>
                        <Input
                          value={current.shipping.localDeliveryPincodes}
                          onChange={(e) =>
                            setDraft({
                              ...current,
                              shipping: {
                                ...current.shipping,
                                localDeliveryPincodes: e.target.value,
                              },
                            })
                          }
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block font-semibold mb-1.5">
                        Order Placed SMS Template
                      </label>
                      <Input
                        value={current.templates.orderPlacedSms}
                        onChange={(e) =>
                          setDraft({
                            ...current,
                            templates: {
                              ...current.templates,
                              orderPlacedSms: e.target.value,
                            },
                          })
                        }
                      />
                    </div>
                    <div>
                      <label className="block font-semibold mb-1.5">
                        Shipped WhatsApp Template
                      </label>
                      <Input
                        value={current.templates.shippedWhatsapp}
                        onChange={(e) =>
                          setDraft({
                            ...current,
                            templates: {
                              ...current.templates,
                              shippedWhatsapp: e.target.value,
                            },
                          })
                        }
                      />
                    </div>
                  </CardContent>
                </Card>
              )}

              {tab === "integrations" && (
                <Card>
                  <CardHeader>
                    <CardTitle>
                      Connected Services &amp; Connection Diagnostics
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-4 text-xs">
                    <div className="rounded-xl border border-[var(--admin-border)] bg-[var(--admin-card-subtle)] px-3.5 py-2.5 flex items-start gap-2 text-[var(--admin-secondary)]">
                      <Info className="w-4 h-4 shrink-0 mt-0.5 text-[var(--admin-muted)]" />
                      <span>
                        API secrets and webhook signing keys remain server-side in
                        environment variables and are never exposed in plaintext here.
                      </span>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                      <div className="rounded-xl border border-[var(--admin-border)] p-4 space-y-3">
                        <div className="font-semibold">Payment Gateway</div>
                        <Select
                          value={current.integrations.gatewayProvider}
                          onChange={(e) =>
                            setDraft({
                              ...current,
                              integrations: {
                                ...current.integrations,
                                gatewayProvider: e.target
                                  .value as StoreSettings["integrations"]["gatewayProvider"],
                              },
                            })
                          }
                        >
                          <option value="Razorpay">Razorpay</option>
                          <option value="Cashfree">Cashfree</option>
                          <option value="PayU">PayU</option>
                        </Select>
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          disabled={testingTarget === "gateway"}
                          onClick={() => testInt("gateway")}
                        >
                          <Activity className="w-3.5 h-3.5" />
                          {testingTarget === "gateway" ? "Testing..." : "Test Webhook"}
                        </Button>
                      </div>

                      <div className="rounded-xl border border-[var(--admin-border)] p-4 space-y-3">
                        <div className="font-semibold">Courier Aggregator</div>
                        <Select
                          value={current.integrations.courierProvider}
                          onChange={(e) =>
                            setDraft({
                              ...current,
                              integrations: {
                                ...current.integrations,
                                courierProvider: e.target
                                  .value as StoreSettings["integrations"]["courierProvider"],
                              },
                            })
                          }
                        >
                          <option value="Delhivery">Delhivery</option>
                          <option value="Shiprocket">Shiprocket</option>
                        </Select>
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          disabled={testingTarget === "courier"}
                          onClick={() => testInt("courier")}
                        >
                          <Activity className="w-3.5 h-3.5" />
                          {testingTarget === "courier"
                            ? "Checking..."
                            : "Test Serviceability"}
                        </Button>
                      </div>

                      <div className="rounded-xl border border-[var(--admin-border)] p-4 space-y-3">
                        <div className="font-semibold">Billing Sync Architecture</div>
                        <Select
                          value={current.integrations.billingMode}
                          onChange={(e) =>
                            setDraft({
                              ...current,
                              integrations: {
                                ...current.integrations,
                                billingMode: e.target
                                  .value as StoreSettings["integrations"]["billingMode"],
                              },
                            })
                          }
                        >
                          <option value="Case A · Live API">Case A · Live API</option>
                          <option value="Case B1 · Allocated Online Stock">
                            Case B1 · Allocated Online Stock
                          </option>
                          <option value="Case C · In-House POS & GST">
                            Case C · In-House POS & GST
                          </option>
                        </Select>
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          disabled={testingTarget === "billing"}
                          onClick={() => testInt("billing")}
                        >
                          <Activity className="w-3.5 h-3.5" />
                          {testingTarget === "billing"
                            ? "Testing..."
                            : "Test Connector"}
                        </Button>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              )}

              {tab === "staff" && canManageStaff && (
                <div className="space-y-4">
                  <div className="rounded-xl border border-[var(--admin-border)] bg-[var(--admin-card-subtle)] px-4 py-2.5 flex items-start gap-2.5 text-xs text-[var(--admin-secondary)]">
                    <Shield className="w-4 h-4 shrink-0 mt-0.5 text-[var(--admin-muted)]" />
                    <span>
                      Staff directory entries below use PostgreSQL identities, signed
                      HTTP-only sessions, and TOTP two-factor enforcement where enabled.
                    </span>
                  </div>

                  <Card>
                    <CardHeader className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <CardTitle>Team Directory ({staff.length})</CardTitle>
                        <p className="text-xs text-[var(--admin-muted)] mt-0.5">
                          Click any member to inspect full role permissions in a drawer.
                        </p>
                      </div>
                    </CardHeader>
                    {staffLoading ? (
                      <CardContent>
                        <Skeleton className="h-44 w-full" />
                      </CardContent>
                    ) : staffError ? (
                      <CardContent>
                        <ErrorState
                          message={(staffError as Error).message}
                          onRetry={() => refetchStaff()}
                        />
                      </CardContent>
                    ) : staff.length === 0 ? (
                      <CardContent>
                        <EmptyState title="No staff accounts listed" />
                      </CardContent>
                    ) : (
                      <div className="overflow-x-auto">
                        <table className="w-full text-left text-xs border-collapse">
                          <thead className="bg-[var(--admin-card-subtle)] border-y border-[var(--admin-border)]">
                            <tr>
                              <th className="py-2.5 px-4 font-semibold">Member</th>
                              <th className="py-2.5 px-4 font-semibold">Role</th>
                              <th className="py-2.5 px-4 font-semibold">
                                Account Status
                              </th>
                              <th className="py-2.5 px-4 font-semibold">Actions</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-[var(--admin-border)]">
                            {staff.map((m) => (
                              <tr
                                key={m.id}
                                onClick={() => setInspectMember(m)}
                                className="hover:bg-[var(--admin-hover)] cursor-pointer"
                              >
                                <td className="py-3 px-4">
                                  <div className="flex items-center gap-2.5">
                                    <span className="w-8 h-8 rounded-xl bg-[#D4ED91] text-[#161B19] flex items-center justify-center text-[11px] font-bold shrink-0">
                                      {getInitials(m.name)}
                                    </span>
                                    <div>
                                      <div className="font-semibold text-[var(--admin-text)]">
                                        {m.name}
                                      </div>
                                      <div className="text-[11px] text-[var(--admin-muted)]">
                                        {m.email}
                                      </div>
                                    </div>
                                  </div>
                                </td>
                                <td className="py-3 px-4 uppercase font-semibold">
                                  {ROLE_PERMISSIONS[m.role].label}
                                </td>
                                <td className="py-3 px-4">
                                  <StatusBadge
                                    status={m.isActive ? "paid" : "archived"}
                                    labelOverride={m.isActive ? "Active" : "Locked"}
                                  />
                                </td>
                                <td
                                  className="py-3 px-4"
                                  onClick={(e) => e.stopPropagation()}
                                >
                                  <div className="flex items-center gap-1.5">
                                    <Button
                                      type="button"
                                      size="sm"
                                      variant="outline"
                                      onClick={() => setInspectMember(m)}
                                    >
                                      Permissions
                                    </Button>
                                    <Button
                                      type="button"
                                      size="sm"
                                      variant="outline"
                                      onClick={() => {
                                        setStaffForm({
                                          id: m.id,
                                          name: m.name,
                                          email: m.email,
                                          phone: m.phone,
                                          role: m.role,
                                          isActive: m.isActive,
                                          twoFactorEnabled: m.twoFactorEnabled,
                                        });
                                        setStaffModalOpen(true);
                                      }}
                                    >
                                      Edit
                                    </Button>
                                  </div>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </Card>
                </div>
              )}
              {tab === "security" && (
                <div className="space-y-4">
                  <Card>
                    <CardHeader>
                      <CardTitle className="flex items-center justify-between gap-2">
                        <span>Two-Factor Authentication (TOTP)</span>
                        <StatusBadge
                          status={twoFactorStatus?.twoFactorEnabled ? "paid" : "draft"}
                          labelOverride={twoFactorStatus?.twoFactorEnabled ? "Enabled" : "Not Enrolled"}
                        />
                      </CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-4 text-xs">
                      {!twoFactorStatus?.twoFactorEnabled ? (
                        <>
                          {!totpEnroll ? (
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              disabled={secBusy}
                              onClick={async () => {
                                setSecBusy(true);
                                try {
                                  const res = await fetch("/api/auth/2fa", {
                                    method: "POST",
                                    credentials: "same-origin",
                                    headers: { "Content-Type": "application/json" },
                                    body: JSON.stringify({ action: "begin" }),
                                  });
                                  const json = await res.json();
                                  if (!res.ok) throw new Error(json.error || "Failed to generate 2FA secret");
                                  setTotpEnroll(json);
                                } catch (err) {
                                  pushToast({ tone: "error", title: "2FA enrollment error", description: (err as Error).message });
                                } finally {
                                  setSecBusy(false);
                                }
                              }}
                            >
                              Begin TOTP Enrollment
                            </Button>
                          ) : (
                            <div className="space-y-3 rounded-xl border border-[var(--admin-border)] p-4 bg-[var(--admin-card-subtle)]">
                              <div className="font-semibold">Authenticator Secret (Base32)</div>
                              <div className="font-mono break-all select-all p-2 rounded bg-[var(--admin-card)] border border-[var(--admin-border)]">
                                {totpEnroll.secret}
                              </div>
                              <div className="flex items-center gap-2">
                                <Input
                                  placeholder="Enter 6-digit TOTP code"
                                  value={totpCode}
                                  onChange={(e) => setTotpCode(e.target.value)}
                                />
                                <Button
                                  type="button"
                                  variant="accent"
                                  size="sm"
                                  disabled={secBusy}
                                  onClick={async () => {
                                    setSecBusy(true);
                                    try {
                                      const res = await fetch("/api/auth/2fa", {
                                        method: "POST",
                                        credentials: "same-origin",
                                        headers: { "Content-Type": "application/json" },
                                        body: JSON.stringify({
                                          action: "enable",
                                          secret: totpEnroll.secret,
                                          code: totpCode.trim(),
                                        }),
                                      });
                                      const json = await res.json();
                                      if (!res.ok) throw new Error(json.error || "Verification failed");
                                      setTotpEnroll(null);
                                      setTotpCode("");
                                      await refetch2fa();
                                      pushToast({ tone: "success", title: "Two-factor authentication enabled" });
                                    } catch (err) {
                                      pushToast({ tone: "error", title: "Verification failed", description: (err as Error).message });
                                    } finally {
                                      setSecBusy(false);
                                    }
                                  }}
                                >
                                  Verify &amp; Enable
                                </Button>
                              </div>
                            </div>
                          )}
                        </>
                      ) : (
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
                          <Input
                            type="password"
                            placeholder="Current password"
                            value={disablePassword}
                            onChange={(e) => setDisablePassword(e.target.value)}
                          />
                          <Input
                            placeholder="6-digit authenticator code"
                            value={disableCode}
                            onChange={(e) => setDisableCode(e.target.value)}
                          />
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            disabled={secBusy}
                            onClick={async () => {
                              setSecBusy(true);
                              try {
                                const res = await fetch("/api/auth/2fa", {
                                  method: "POST",
                                  credentials: "same-origin",
                                  headers: { "Content-Type": "application/json" },
                                  body: JSON.stringify({
                                    action: "disable",
                                    currentPassword: disablePassword,
                                    code: disableCode.trim(),
                                  }),
                                });
                                const json = await res.json();
                                if (!res.ok) throw new Error(json.error || "Disable failed");
                                setDisablePassword("");
                                setDisableCode("");
                                await refetch2fa();
                                pushToast({ tone: "success", title: "Two-factor authentication disabled" });
                              } catch (err) {
                                pushToast({ tone: "error", title: "Disable failed", description: (err as Error).message });
                              } finally {
                                setSecBusy(false);
                              }
                            }}
                          >
                            Disable 2FA
                          </Button>
                        </div>
                      )}
                    </CardContent>
                  </Card>

                  <Card>
                    <CardHeader>
                      <CardTitle>Password Rotation</CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-3 text-xs">
                      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                        <Input
                          type="password"
                          placeholder="Current password"
                          value={pwdForm.currentPassword}
                          onChange={(e) => setPwdForm((p) => ({ ...p, currentPassword: e.target.value }))}
                        />
                        <Input
                          type="password"
                          placeholder="New password (min 8 chars)"
                          value={pwdForm.newPassword}
                          onChange={(e) => setPwdForm((p) => ({ ...p, newPassword: e.target.value }))}
                        />
                        <Input
                          type="password"
                          placeholder="Confirm new password"
                          value={pwdForm.confirmPassword}
                          onChange={(e) => setPwdForm((p) => ({ ...p, confirmPassword: e.target.value }))}
                        />
                      </div>
                      <Button
                        type="button"
                        variant="accent"
                        size="sm"
                        disabled={secBusy}
                        onClick={async () => {
                          if (pwdForm.newPassword !== pwdForm.confirmPassword) {
                            pushToast({ tone: "error", title: "Passwords do not match" });
                            return;
                          }
                          setSecBusy(true);
                          try {
                            const res = await fetch("/api/auth/password", {
                              method: "POST",
                              credentials: "same-origin",
                              headers: { "Content-Type": "application/json" },
                              body: JSON.stringify({
                                currentPassword: pwdForm.currentPassword,
                                newPassword: pwdForm.newPassword,
                              }),
                            });
                            const json = await res.json();
                            if (!res.ok) throw new Error(json.error || "Password update failed");
                            setPwdForm({ currentPassword: "", newPassword: "", confirmPassword: "" });
                            pushToast({
                              tone: "success",
                              title: "Password updated",
                              description: "Other active sessions were revoked and your session was rotated.",
                            });
                          } catch (err) {
                            pushToast({ tone: "error", title: "Password update failed", description: (err as Error).message });
                          } finally {
                            setSecBusy(false);
                          }
                        }}
                      >
                        Rotate Password
                      </Button>
                    </CardContent>
                  </Card>
                </div>
              )}
            </>
          )}
        </div>
      </div>

      {/* Role & Permissions Drawer */}
      <SideDrawer
        open={Boolean(inspectMember)}
        onClose={() => setInspectMember(null)}
        title={inspectMember?.name ?? "Staff Member"}
        subtitle={
          inspectMember
            ? `${ROLE_PERMISSIONS[inspectMember.role].label} · ${inspectMember.email}`
            : undefined
        }
        widthClass="max-w-md"
      >
        {inspectMember && (
          <div className="space-y-4 text-xs">
            <div className="rounded-xl border border-[var(--admin-border)] bg-[var(--admin-card-subtle)] p-4 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[var(--admin-secondary)]">Role</span>
                <span className="font-semibold uppercase">
                  {ROLE_PERMISSIONS[inspectMember.role].label}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[var(--admin-secondary)]">Status</span>
                <StatusBadge
                  status={inspectMember.isActive ? "paid" : "archived"}
                  labelOverride={inspectMember.isActive ? "Active" : "Locked"}
                />
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[var(--admin-secondary)]">Phone</span>
                <span className="tabular-nums">{inspectMember.phone}</span>
              </div>
            </div>

            <div className="space-y-2">
              <div className="font-semibold text-[var(--admin-text)]">
                Assigned Role Capabilities
              </div>
              <div className="rounded-xl border border-[var(--admin-border)] divide-y divide-[var(--admin-border)]">
                {(
                  [
                    ["Manage Orders", ROLE_PERMISSIONS[inspectMember.role].canManageOrders],
                    ["Pack & Dispatch", ROLE_PERMISSIONS[inspectMember.role].canPackOrders],
                    ["Issue Refunds", ROLE_PERMISSIONS[inspectMember.role].canRefund],
                    ["Manage Products", ROLE_PERMISSIONS[inspectMember.role].canManageProducts],
                    ["Edit Prices", ROLE_PERMISSIONS[inspectMember.role].canEditPrices],
                    ["View Cost & Profit", ROLE_PERMISSIONS[inspectMember.role].canViewCostAndProfit],
                    ["Adjust Stock", ROLE_PERMISSIONS[inspectMember.role].canAdjustStock],
                    ["Manage Invoices", ROLE_PERMISSIONS[inspectMember.role].canManageInvoices],
                    ["Purchasing & POs", ROLE_PERMISSIONS[inspectMember.role].canManagePurchasing],
                    ["View Reports", ROLE_PERMISSIONS[inspectMember.role].canViewReports],
                    ["Edit Settings & Team", ROLE_PERMISSIONS[inspectMember.role].canEditSettings],
                  ] as const
                ).map(([label, allowed]) => (
                  <div
                    key={label}
                    className="px-3.5 py-2 flex items-center justify-between"
                  >
                    <span className="text-[var(--admin-secondary)]">{label}</span>
                    <StatusBadge
                      status={allowed ? "paid" : "draft"}
                      labelOverride={allowed ? "Allowed" : "Restricted"}
                    />
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </SideDrawer>

      {/* Staff Editor Modal */}
      <AdminModal
        open={staffModalOpen}
        onClose={() => setStaffModalOpen(false)}
        title={staffForm.id ? "Edit Staff Member" : "Add Staff Member"}
      >
        <form
          className="space-y-3.5 text-xs"
          onSubmit={(e) => {
            e.preventDefault();
            staffMutation.mutate();
          }}
        >
          <div>
            <label className="block font-semibold mb-1">Full Name</label>
            <Input
              required
              placeholder="Full Name"
              value={staffForm.name}
              onChange={(e) =>
                setStaffForm((p) => ({ ...p, name: e.target.value }))
              }
            />
          </div>
          <div>
            <label className="block font-semibold mb-1">Work Email</label>
            <Input
              required
              type="email"
              placeholder="Work Email"
              value={staffForm.email}
              onChange={(e) =>
                setStaffForm((p) => ({ ...p, email: e.target.value }))
              }
            />
          </div>
          <div>
            <label className="block font-semibold mb-1">Mobile</label>
            <Input
              required
              placeholder="Mobile"
              value={staffForm.phone}
              onChange={(e) =>
                setStaffForm((p) => ({ ...p, phone: e.target.value }))
              }
            />
          </div>
          <div>
            <label className="block font-semibold mb-1">Assigned Role</label>
            <Select
              value={staffForm.role}
              onChange={(e) =>
                setStaffForm((p) => ({ ...p, role: e.target.value as AdminRole }))
              }
            >
              <option value="owner">Owner (Full Access)</option>
              <option value="manager">Manager</option>
              <option value="staff">Staff (Orders, Packing, Stock)</option>
              <option value="viewer">Viewer (Reports Only)</option>
            </Select>
          </div>
          <label className="flex items-center gap-2 font-semibold cursor-pointer">
            <input
              type="checkbox"
              checked={staffForm.isActive}
              onChange={(e) =>
                setStaffForm((p) => ({ ...p, isActive: e.target.checked }))
              }
              className="accent-[#161B19]"
            />
            Account Active
          </label>
          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              disabled={staffMutation.isPending}
              onClick={() => setStaffModalOpen(false)}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              variant="accent"
              disabled={staffMutation.isPending}
            >
              {staffMutation.isPending ? "Saving..." : "Save Staff Account"}
            </Button>
          </div>
        </form>
      </AdminModal>
    </AdminShell>
  );
}
