import type { Metadata } from "next";
import { Plus_Jakarta_Sans } from "next/font/google";
import React, { Suspense } from "react";
import "./admin.css";
import { AdminProviders } from "@/components/admin/AdminProviders";
import { getNoIndexMetadata } from "@/lib/seo";

const plusJakartaSans = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-plus-jakarta",
  display: "swap",
});

export const metadata: Metadata = getNoIndexMetadata(
  "Admin Operations",
  "Internal administration portal for Feathers Badminton."
);

export default function AdminRootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className={`${plusJakartaSans.variable} font-sans`}>
      <Suspense
        fallback={
          <div className="min-h-screen bg-[#161B19] md:py-3 md:pr-3 flex">
            <div className="flex-1 bg-[#F8F9F5] md:rounded-[24px] flex items-center justify-center text-sm font-medium text-[#5B645F]">
              Loading Feathers Workspace...
            </div>
          </div>
        }
      >
        <AdminProviders>{children}</AdminProviders>
      </Suspense>
    </div>
  );
}
