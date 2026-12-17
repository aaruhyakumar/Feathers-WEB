"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { usePathname, useRouter } from "next/navigation";
import { QueryClient, QueryClientProvider, useQuery } from "@tanstack/react-query";
import {
  ADMIN_SESSION_CONFIG,
  ROLE_PERMISSIONS,
  type RolePermissionSet,
} from "@/config/admin";
import { getAdminApiClient } from "@/lib/api/client";
import type { User } from "@/lib/api/types";
import { Button } from "@/components/ui/button";
import { ToastProvider } from "./ToastProvider";

interface AdminAuthContextValue {
  user: User | null;
  permissions: RolePermissionSet | null;
  isLoading: boolean;
  refetchSession: () => Promise<void>;
  logout: () => Promise<void>;
}

const AdminAuthContext = createContext<AdminAuthContextValue | null>(null);

export function useAdminAuth() {
  const ctx = useContext(AdminAuthContext);
  if (!ctx) {
    throw new Error("useAdminAuth must be used inside AdminProviders");
  }
  return ctx;
}

function AdminSessionManager({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const api = useMemo(() => getAdminApiClient(), []);

  const [timeoutWarning, setTimeoutWarning] = useState(false);
  const lastActivityRef = useRef<number>(0);

  const isLoginPage =
    pathname === "/admin/login" || pathname === "/admin/login/";

  const { data: session, isLoading, refetch } = useQuery({
    queryKey: ["admin-session"],
    queryFn: () => api.auth.me(),
    staleTime: 30_000,
    retry: false,
  });

  const user = session?.user ?? null;
  const permissions = user ? ROLE_PERMISSIONS[user.role] : null;

  const logout = useCallback(async () => {
    setTimeoutWarning(false);
    await api.auth.logout();
    await refetch();
    router.replace("/admin/login");
  }, [api, refetch, router]);

  useEffect(() => {
    if (!isLoading && !user && !isLoginPage) {
      router.replace(`/admin/login?next=${encodeURIComponent(pathname || "/admin")}`);
    }
  }, [isLoading, isLoginPage, pathname, router, user]);

  // Inactivity timer + 2-minute warning
  useEffect(() => {
    if (!user || isLoginPage) return;

    lastActivityRef.current = Date.now();
    const bump = () => {
      lastActivityRef.current = Date.now();
      setTimeoutWarning(false);
    };

    const events = ["mousedown", "keydown", "scroll", "touchstart"] as const;
    events.forEach((ev) => window.addEventListener(ev, bump, { passive: true }));

    const interval = window.setInterval(() => {
      const idleMs = Date.now() - lastActivityRef.current;
      if (idleMs >= ADMIN_SESSION_CONFIG.inactivityTimeoutMs) {
        logout();
      } else if (idleMs >= ADMIN_SESSION_CONFIG.inactivityWarningMs) {
        setTimeoutWarning(true);
      }
    }, 15_000);

    return () => {
      events.forEach((ev) => window.removeEventListener(ev, bump));
      window.clearInterval(interval);
    };
  }, [isLoginPage, logout, user]);

  const value = useMemo<AdminAuthContextValue>(
    () => ({
      user,
      permissions,
      isLoading,
      refetchSession: async () => {
        await refetch();
      },
      logout,
    }),
    [isLoading, logout, permissions, refetch, user]
  );

  return (
    <AdminAuthContext.Provider value={value}>
      <div className="admin-root min-h-screen">
        {timeoutWarning && user && !isLoginPage && (
          <div
            role="alertdialog"
            aria-label="Session timeout warning"
            className="fixed bottom-5 right-5 z-50 max-w-sm rounded-2xl border border-[var(--admin-amber-border)] bg-[var(--admin-card)] p-4 shadow-lg space-y-3"
          >
            <div className="text-sm font-semibold text-[var(--admin-text)]">
              Session Expiring Soon
            </div>
            <p className="text-xs text-[var(--admin-muted)]">
              You have been inactive. Your admin session will sign out in less
              than 2 minutes for security.
            </p>
            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="accent"
                size="sm"
                onClick={() => {
                  lastActivityRef.current = Date.now();
                  setTimeoutWarning(false);
                }}
              >
                Stay Signed In
              </Button>
              <Button type="button" variant="outline" size="sm" onClick={logout}>
                Sign Out
              </Button>
            </div>
          </div>
        )}
        {children}
      </div>
    </AdminAuthContext.Provider>
  );
}

export function AdminProviders({ children }: { children: React.ReactNode }) {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            refetchOnWindowFocus: false,
            staleTime: 15_000,
          },
        },
      })
  );

  return (
    <QueryClientProvider client={queryClient}>
      <ToastProvider>
        <AdminSessionManager>{children}</AdminSessionManager>
      </ToastProvider>
    </QueryClientProvider>
  );
}
