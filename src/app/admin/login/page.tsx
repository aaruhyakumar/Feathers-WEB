"use client";

import React, { Suspense, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { ArrowRight, Eye, EyeOff, KeyRound, Lock } from "lucide-react";
import { getAdminApiClient } from "@/lib/api/client";
import { LoginFormSchema, type LoginFormInput } from "@/lib/api/types";
import { useAdminAuth } from "@/components/admin/AdminProviders";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

function AdminLoginContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const nextPath = searchParams.get("next") || "/admin";
  const initialResetToken = searchParams.get("resetToken") || "";
  const api = useMemo(() => getAdminApiClient(), []);
  const { refetchSession } = useAdminAuth();

  const [serverError, setServerError] = useState<string | null>(null);
  const [needs2fa, setNeeds2fa] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [forgotOpen, setForgotOpen] = useState(false);
  const [forgotEmail, setForgotEmail] = useState("");
  const [forgotMsg, setForgotMsg] = useState<string | null>(null);
  const [forgotBusy, setForgotBusy] = useState(false);
  const [resetToken, setResetToken] = useState(initialResetToken);
  const [resetNewPassword, setResetNewPassword] = useState("");
  const [resetConfirmPassword, setResetConfirmPassword] = useState("");
  const [resetBusy, setResetBusy] = useState(false);
  const [resetSuccessMsg, setResetSuccessMsg] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginFormInput>({
    resolver: zodResolver(LoginFormSchema),
    defaultValues: {
      email: "",
      password: "",
      totpCode: "",
    },
  });

  const onSubmit = async (values: LoginFormInput) => {
    setServerError(null);
    try {
      await api.auth.login(values);
      await refetchSession();
      const safeNext =
        nextPath === "/admin" || nextPath.startsWith("/admin/")
          ? nextPath
          : "/admin";
      router.push(safeNext);
    } catch (err) {
      const e = err as Error & { requiresTwoFactor?: boolean };
      if (e.requiresTwoFactor) setNeeds2fa(true);
      setServerError(e.message || "Sign in failed.");
    }
  };

  return (
    <div className="min-h-screen bg-[#161B19] p-0 md:p-3 flex">
      <div className="flex-1 grid grid-cols-1 lg:grid-cols-12 md:rounded-[24px] overflow-hidden bg-[var(--admin-bg)] text-[var(--admin-text)]">
        {/* Left Midnight Brand Panel */}
        <div className="hidden lg:flex lg:col-span-5 bg-[#161B19] text-[#F8F9F5] p-12 flex-col justify-between relative overflow-hidden">
          {/* Subtle badminton court lines */}
          <svg
            aria-hidden="true"
            viewBox="0 0 420 420"
            className="absolute -right-24 -bottom-24 w-[380px] h-[380px] text-[#D4ED91]/10 pointer-events-none"
            fill="none"
          >
            <rect
              x="24"
              y="24"
              width="372"
              height="372"
              rx="16"
              stroke="currentColor"
              strokeWidth="2"
            />
            <line
              x1="210"
              y1="24"
              x2="210"
              y2="396"
              stroke="currentColor"
              strokeWidth="2"
            />
            <line
              x1="24"
              y1="140"
              x2="396"
              y2="140"
              stroke="currentColor"
              strokeWidth="2"
            />
            <circle cx="210" cy="210" r="56" stroke="currentColor" strokeWidth="2" />
          </svg>

          <div className="flex items-center gap-3 relative z-10">
            <div className="w-9 h-9 rounded-xl bg-[#D4ED91] text-[#161B19] flex items-center justify-center font-bold text-xs tracking-tight">
              FB
            </div>
            <div>
              <div className="text-sm font-semibold tracking-tight">FEATHERS</div>
              <div className="text-[11px] text-[#9AA69F]">Badminton Commerce</div>
            </div>
          </div>

          <div className="space-y-4 relative z-10">
            <span className="inline-flex items-center px-3 py-1 rounded-lg bg-[#232A26] border border-white/10 text-[#D4ED91] text-xs font-semibold">
              FEATHERS Workspace
            </span>
            <h2 className="text-3xl font-semibold tracking-tight leading-snug">
              Orders, catalogue, inventory, and GST billing in one operations hub.
            </h2>
            <p className="text-sm text-[#A5B1AA] leading-relaxed max-w-md">
              Signed-in store staff manage fulfilment pipelines, SKU stock levels,
              returns, and GST adjustments with role-scoped access.
            </p>
          </div>

          <div className="text-xs text-[#879087] relative z-10">
            Feathers Badminton · Internal Operations
          </div>
        </div>

        {/* Right Porcelain Authentication Workspace */}
        <div className="lg:col-span-7 flex flex-col justify-between p-6 sm:p-12 bg-[var(--admin-bg)]">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 lg:hidden">
              <span className="w-7 h-7 rounded-lg bg-[#D4ED91] text-[#161B19] flex items-center justify-center font-bold text-[11px]">
                FB
              </span>
              <span className="font-semibold text-sm">FEATHERS</span>
            </div>
            <Link
              href="/"
              className="ml-auto inline-flex items-center gap-1.5 text-xs font-medium text-[var(--admin-secondary)] hover:text-[var(--admin-text)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4ED91] rounded-lg px-2 py-1"
            >
              Back to Storefront
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          <div className="w-full max-w-md mx-auto my-auto admin-card p-7 sm:p-8">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[var(--admin-muted)] mb-2">
              <Lock className="w-3.5 h-3.5" />
              Staff Sign In
            </div>
            <h1 className="admin-h1 text-[var(--admin-text)] mb-1">
              Welcome back
            </h1>
            <p className="text-[13px] text-[var(--admin-secondary)] mb-6">
              Sign in with your authorized store operator credentials.
            </p>

            {serverError && (
              <div
                role="alert"
                className="mb-4 rounded-xl border border-[var(--admin-red-border)] bg-[var(--admin-red-bg)] text-[var(--admin-red)] px-4 py-3 text-xs font-medium"
              >
                {serverError}
              </div>
            )}

            {resetToken ? (
              <form
                className="space-y-4"
                onSubmit={async (e) => {
                  e.preventDefault();
                  setServerError(null);
                  setResetSuccessMsg(null);
                  if (resetNewPassword !== resetConfirmPassword) {
                    setServerError("Passwords do not match.");
                    return;
                  }
                  setResetBusy(true);
                  try {
                    const res = await fetch("/api/auth/reset-password", {
                      method: "POST",
                      credentials: "same-origin",
                      headers: { "Content-Type": "application/json" },
                      body: JSON.stringify({
                        token: resetToken,
                        newPassword: resetNewPassword,
                      }),
                    });
                    const json = await res.json().catch(() => ({}));
                    if (!res.ok) {
                      setServerError(json.error || "Password reset failed.");
                      return;
                    }
                    setResetNewPassword("");
                    setResetConfirmPassword("");
                    setResetSuccessMsg(
                      json.message || "Password updated. Sign in below."
                    );
                    setResetToken("");
                  } catch {
                    setServerError("Network error while resetting password.");
                  } finally {
                    setResetBusy(false);
                  }
                }}
              >
                <p className="text-xs text-[var(--admin-secondary)]">
                  Choose a new password (minimum 8 characters) for your admin account.
                </p>
                <Input
                  type="password"
                  required
                  minLength={8}
                  placeholder="New password (8+ chars)"
                  value={resetNewPassword}
                  onChange={(e) => setResetNewPassword(e.target.value)}
                />
                <Input
                  type="password"
                  required
                  minLength={8}
                  placeholder="Confirm new password"
                  value={resetConfirmPassword}
                  onChange={(e) => setResetConfirmPassword(e.target.value)}
                />
                <div className="flex gap-2">
                  <Button
                    type="submit"
                    variant="accent"
                    disabled={resetBusy}
                    className="flex-1"
                  >
                    {resetBusy ? "Updating..." : "Update Password"}
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => {
                      setResetToken("");
                      setServerError(null);
                    }}
                  >
                    Back
                  </Button>
                </div>
              </form>
            ) : !forgotOpen ? (
              <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
                {resetSuccessMsg && (
                  <div className="rounded-xl border border-emerald-200 bg-emerald-50 text-emerald-900 px-4 py-3 text-xs font-medium">
                    {resetSuccessMsg}
                  </div>
                )}
                <div>
                  <label
                    htmlFor="login-email"
                    className="block text-xs font-medium text-[var(--admin-text)] mb-1.5"
                  >
                    Work Email
                  </label>
                  <Input
                    id="login-email"
                    type="email"
                    autoComplete="email"
                    placeholder="name@feathersbadminton.in"
                    {...register("email")}
                  />
                  {errors.email && (
                    <p className="text-xs text-[var(--admin-red)] mt-1">
                      {errors.email.message}
                    </p>
                  )}
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label
                      htmlFor="login-password"
                      className="block text-xs font-medium text-[var(--admin-text)]"
                    >
                      Password
                    </label>
                    <button
                      type="button"
                      onClick={() => setForgotOpen(true)}
                      className="text-xs text-[var(--admin-secondary)] hover:text-[var(--admin-text)] underline"
                    >
                      Forgot password?
                    </button>
                  </div>
                  <div className="relative">
                    <Input
                      id="login-password"
                      type={showPassword ? "text" : "password"}
                      autoComplete="current-password"
                      className="pr-10"
                      {...register("password")}
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      aria-label={showPassword ? "Hide password" : "Show password"}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded-md text-[var(--admin-muted)] hover:text-[var(--admin-text)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4ED91]"
                    >
                      {showPassword ? (
                        <EyeOff className="w-4 h-4" />
                      ) : (
                        <Eye className="w-4 h-4" />
                      )}
                    </button>
                  </div>
                  {errors.password && (
                    <p className="text-xs text-[var(--admin-red)] mt-1">
                      {errors.password.message}
                    </p>
                  )}
                </div>

                {needs2fa && (
                  <div>
                    <label
                      htmlFor="login-totp"
                      className="flex items-center gap-1.5 text-xs font-medium text-[var(--admin-text)] mb-1.5"
                    >
                      <KeyRound className="w-3.5 h-3.5" />
                      Verification Code
                    </label>
                    <Input
                      id="login-totp"
                      type="text"
                      inputMode="numeric"
                      maxLength={6}
                      placeholder="Enter verification code"
                      className="font-mono tracking-[0.2em]"
                      {...register("totpCode")}
                    />
                  </div>
                )}

                <Button
                  type="submit"
                  variant="accent"
                  disabled={isSubmitting}
                  className="w-full h-10 mt-1"
                >
                  {isSubmitting ? "Signing In..." : "Sign In"}
                </Button>
              </form>
            ) : (
              <div className="space-y-4">
                <p className="text-xs text-[var(--admin-secondary)]">
                  Enter your work email and we will submit a password reset request
                  to your store administrator.
                </p>
                <Input
                  type="email"
                  value={forgotEmail}
                  onChange={(e) => setForgotEmail(e.target.value)}
                  placeholder="name@feathersbadminton.in"
                />
                {forgotMsg && (
                  <p className="text-xs text-[var(--admin-green)] font-medium">
                    {forgotMsg}
                  </p>
                )}
                <div className="flex gap-2">
                  <Button
                    type="button"
                    variant="accent"
                    className="flex-1"
                    disabled={forgotBusy || !forgotEmail.trim()}
                    onClick={async () => {
                      setServerError(null);
                      setForgotMsg(null);
                      setForgotBusy(true);
                      try {
                        const res = await api.auth.forgotPassword(forgotEmail.trim());
                        setForgotMsg(res.message);
                      } catch (err) {
                        setServerError(
                          err instanceof Error ? err.message : "Reset request failed."
                        );
                      } finally {
                        setForgotBusy(false);
                      }
                    }}
                  >
                    {forgotBusy ? "Sending..." : "Request Reset"}
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setForgotOpen(false)}
                  >
                    Back
                  </Button>
                </div>
              </div>
            )}
          </div>

          <div className="text-center text-xs text-[var(--admin-muted)]">
            Feathers Badminton · Operations Console
          </div>
        </div>
      </div>
    </div>
  );
}

export default function AdminLoginPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#161B19] flex items-center justify-center text-sm text-[#F8F9F5]">
          Loading sign-in...
        </div>
      }
    >
      <AdminLoginContent />
    </Suspense>
  );
}
