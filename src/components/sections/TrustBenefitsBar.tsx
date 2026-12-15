"use client";

import React from "react";
import { RotateCcw, ShieldCheck, Truck, Verified } from "lucide-react";
import { SITE } from "@/config/site";
import { TransitionLink } from "@/components/TransitionLink";

const BENEFITS = [
  {
    icon: ShieldCheck,
    title: "Secure Payments",
    detail: "PCI-DSS compliant Cards, UPI & Net Banking with GST invoice.",
    href: "/policies/privacy",
  },
  {
    icon: Verified,
    title: "Authentic Yonex Gear",
    detail: "Genuine tournament racquets, court shoes, bags & accessories.",
    href: "/collections/racquets",
  },
  {
    icon: Truck,
    title: "Shipping Information",
    detail: `Free shipping on orders ₹${SITE.freeShippingThreshold.toLocaleString(
      "en-IN"
    )}+ · Same-day dispatch before 2 PM IST.`,
    href: "/policies/shipping",
  },
  {
    icon: RotateCcw,
    title: "Returns & Support",
    detail: "7-day unused gear returns & Pro Shop assistance via Orders.",
    href: "/policies/returns",
  },
] as const;

export function TrustBenefitsBar() {
  return (
    <section
      id="trust-benefits"
      data-theme="light"
      className="w-full bg-[#F6F7F9] text-black border-t border-black/10 py-8 sm:py-10"
    >
      <div className="site-container">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5">
          {BENEFITS.map((item) => {
            const Icon = item.icon;
            return (
              <TransitionLink
                key={item.title}
                href={item.href}
                className="group rounded-xl border border-black/10 bg-white p-4 sm:p-5 flex items-start gap-3.5 hover:border-black/30 hover:shadow-sm transition-all"
              >
                <div className="w-9 h-9 rounded-lg bg-[#F4F5F7] text-black flex items-center justify-center shrink-0 group-hover:bg-black group-hover:text-white transition-colors">
                  <Icon size={18} strokeWidth={1.75} />
                </div>
                <div className="min-w-0">
                  <h3 className="text-[13px] font-bold text-black">
                    {item.title}
                  </h3>
                  <p className="text-[12px] text-black/60 leading-snug mt-1">
                    {item.detail}
                  </p>
                </div>
              </TransitionLink>
            );
          })}
        </div>
      </div>
    </section>
  );
}
