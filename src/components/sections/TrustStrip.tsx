import React from "react";
import { Compass, RotateCcw, ShieldCheck, Truck } from "lucide-react";
import { TransitionLink } from "@/components/TransitionLink";

interface TrustHighlight {
  id: string;
  label: string;
  href: string;
  Icon: React.ComponentType<{ size?: number; strokeWidth?: number; className?: string }>;
}

const TRUST_HIGHLIGHTS: TrustHighlight[] = [
  {
    id: "genuine",
    label: "100% Genuine Products",
    href: "/collections/racquets",
    Icon: ShieldCheck,
  },
  {
    id: "delivery",
    label: "Fast Delivery",
    href: "/policies/shipping",
    Icon: Truck,
  },
  {
    id: "returns",
    label: "7-Day Easy Returns",
    href: "/policies/returns",
    Icon: RotateCcw,
  },
  {
    id: "guidance",
    label: "Expert Equipment Guidance",
    href: "/racket-finder",
    Icon: Compass,
  },
];

export function TrustStrip() {
  return (
    <section
      id="trust-strip"
      data-theme="light"
      aria-label="Service highlights"
      className="w-full bg-[var(--brand-surface-white)] text-[var(--brand-ink)] pt-4 sm:pt-5 lg:pt-6 pb-3 sm:pb-4 lg:pb-5"
    >
      <div className="site-container">
        <div className="grid grid-cols-2 lg:flex lg:items-center lg:justify-between gap-x-3 sm:gap-x-6 gap-y-1 sm:gap-y-2 lg:gap-4 py-1">
          {TRUST_HIGHLIGHTS.map((item, idx) => {
            const Icon = item.Icon;
            return (
              <React.Fragment key={item.id}>
                <TransitionLink
                  href={item.href}
                  className="group min-h-[44px] inline-flex items-center gap-2 sm:gap-2.5 text-[var(--brand-ink)]/85 hover:text-[var(--brand-ink)] transition-colors duration-200"
                >
                  <Icon
                    size={16}
                    strokeWidth={1.65}
                    className="shrink-0 text-[var(--brand-ink-muted)] group-hover:text-[var(--brand-ink)] transition-colors duration-200 sm:w-[17px] sm:h-[17px]"
                  />
                  <span className="text-[12px] min-[375px]:text-[12.5px] sm:text-[13.5px] font-medium tracking-[0.005em] leading-snug">
                    {item.label}
                  </span>
                </TransitionLink>
                {idx < TRUST_HIGHLIGHTS.length - 1 && (
                  <span
                    aria-hidden="true"
                    className="hidden lg:block w-px h-4 bg-black/12 shrink-0"
                  />
                )}
              </React.Fragment>
            );
          })}
        </div>
      </div>
    </section>
  );
}
