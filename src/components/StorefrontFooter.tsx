"use client";

import React, { Suspense, useState } from "react";
import { usePathname } from "next/navigation";
import {
  ChevronDown,
  Clock,
  Mail,
  MapPin,
  Phone,
  ShieldCheck,
} from "lucide-react";
import { SITE } from "@/config/site";
import { TransitionLink } from "@/components/TransitionLink";

interface FooterLink {
  label: string;
  href: string;
}

interface FooterGroup {
  id: string;
  title: string;
  links: FooterLink[];
}

const FOOTER_GROUPS: FooterGroup[] = [
  {
    id: "shop",
    title: "Shop",
    links: [
      { label: "Badminton Rackets", href: "/collections/racquets" },
      { label: "Court Shoes", href: "/collections/shoes" },
      { label: "Kit Bags", href: "/collections/bags" },
      { label: "Apparel", href: "/collections/apparel" },
      { label: "Accessories & Shuttles", href: "/collections/accessories" },
    ],
  },
  {
    id: "care",
    title: "Customer Care",
    links: [
      { label: "Track Order", href: "/account" },
      { label: "Shipping Policy", href: "/policies/shipping" },
      { label: "Returns & Refunds", href: "/policies/returns" },
      { label: "Wishlist", href: "/wishlist" },
      { label: "Customer Support", href: "/policies/contact" },
    ],
  },
  {
    id: "explore",
    title: "Explore FEATHERS",
    links: [
      { label: "Smart Racket Finder", href: "/racket-finder" },
      { label: "Court Kit Builder", href: "/court-kit-builder" },
      { label: "Buying Guides", href: "/guides" },
      { label: "Tournaments", href: "/tournaments" },
      { label: "Search Store", href: "/search" },
    ],
  },
];

const PAYMENT_METHODS = [
  "UPI",
  "Cards",
  "Net Banking",
  "Cash on Delivery",
] as const;

function FooterInner() {
  const pathname = usePathname();
  const [openSection, setOpenSection] = useState<string | null>("care");

  if (pathname?.startsWith("/admin")) {
    return null;
  }

  const toggleMobileSection = (id: string) => {
    setOpenSection((prev) => (prev === id ? null : id));
  };

  return (
    <footer
      data-theme="dark"
      className="bg-[var(--brand-dark-bg)] text-white border-t border-white/10 pt-10 pb-7 sm:pt-12 sm:pb-8"
    >
      <div className="site-container">
        {/* Top Main Grid */}
        <div className="grid grid-cols-1 md:grid-cols-12 gap-6 md:gap-8 pb-8">
          {/* Brand Wordmark & Tagline */}
          <div className="md:col-span-3 flex flex-col justify-between gap-4 pb-4 md:pb-0 border-b border-white/10 md:border-b-0">
            <div className="space-y-2">
              <TransitionLink
                href="/"
                className="inline-block text-xl sm:text-2xl font-bold tracking-[-0.04em] text-white hover:opacity-85 transition-opacity"
              >
                {SITE.name}
              </TransitionLink>
              <p className="text-sm text-[#CBD5E1] leading-relaxed max-w-[240px]">
                {SITE.tagline}
              </p>
            </div>

            <div className="text-xs text-[var(--brand-dark-text-subtle)] space-y-1">
              <p>Feathers Badminton Pvt. Ltd.</p>
              <p className="text-[11px] tabular-nums">
                GSTIN: 29AAACF1234K1Z9
              </p>
            </div>
          </div>

          {/* 3 Link Groups: Shop, Customer Care, Explore FEATHERS */}
          {FOOTER_GROUPS.map((group) => {
            const isOpen = openSection === group.id;
            return (
              <div
                key={group.id}
                className="md:col-span-2 border-b border-white/10 md:border-b-0 pb-3 md:pb-0"
              >
                {/* Mobile Accordion Trigger */}
                <button
                  type="button"
                  onClick={() => toggleMobileSection(group.id)}
                  aria-expanded={isOpen}
                  aria-controls={`footer-group-${group.id}`}
                  className="md:hidden w-full min-h-[44px] py-2 flex items-center justify-between text-left text-xs font-semibold uppercase tracking-[0.14em] text-white"
                >
                  <span>{group.title}</span>
                  <ChevronDown
                    size={15}
                    className={`text-white/70 transition-transform duration-200 ${
                      isOpen ? "rotate-180" : ""
                    }`}
                  />
                </button>

                {/* Desktop Static Heading */}
                <h3 className="hidden md:block text-xs font-semibold uppercase tracking-[0.14em] text-white/90 mb-3.5">
                  {group.title}
                </h3>

                <ul
                  id={`footer-group-${group.id}`}
                  className={`${
                    isOpen ? "block pt-2" : "hidden"
                  } md:block space-y-2 text-[13px]`}
                >
                  {group.links.map((link) => (
                    <li key={link.href + link.label}>
                      <TransitionLink
                        href={link.href}
                        prefetch={false}
                        className="text-[var(--brand-dark-text-muted)] hover:text-white transition-colors inline-block"
                      >
                        {link.label}
                      </TransitionLink>
                    </li>
                  ))}
                </ul>
              </div>
            );
          })}

          {/* Contact Us Column */}
          <div className="md:col-span-3">
            <button
              type="button"
              onClick={() => toggleMobileSection("contact")}
              aria-expanded={openSection === "contact"}
              aria-controls="footer-group-contact"
              className="md:hidden w-full min-h-[44px] py-2 flex items-center justify-between text-left text-xs font-semibold uppercase tracking-[0.14em] text-white"
            >
              <span>Contact Us</span>
              <ChevronDown
                size={15}
                className={`text-white/70 transition-transform duration-200 ${
                  openSection === "contact" ? "rotate-180" : ""
                }`}
              />
            </button>

            <h3 className="hidden md:block text-xs font-semibold uppercase tracking-[0.14em] text-white/90 mb-3.5">
              Contact Us
            </h3>

            <div
              id="footer-group-contact"
              className={`${
                openSection === "contact" ? "block pt-2" : "hidden"
              } md:block space-y-2.5 text-xs xl:text-[13px] text-[#CBD5E1]`}
            >
              <a
                href="mailto:support@feathersbadminton.in"
                className="flex items-center gap-2 hover:text-white transition-colors max-[359px]:whitespace-normal max-[359px]:break-all whitespace-nowrap"
              >
                <Mail size={14} className="shrink-0 text-white/60" />
                <span>support@feathersbadminton.in</span>
              </a>
              <a
                href="tel:+919800010001"
                className="flex items-center gap-2 hover:text-white transition-colors"
              >
                <Phone size={14} className="shrink-0 text-white/60" />
                <span>+91 98000 10001</span>
              </a>
              <div className="flex items-start gap-2 text-xs text-[var(--brand-dark-text-subtle)] leading-relaxed">
                <MapPin size={14} className="shrink-0 text-white/60 mt-0.5" />
                <span>100ft Road, Indiranagar, Bengaluru 560038</span>
              </div>
              <div className="flex items-center gap-2 text-xs text-[var(--brand-dark-text-subtle)]">
                <Clock size={14} className="shrink-0 text-white/60" />
                <span>Daily · 10:00 AM – 8:30 PM IST</span>
              </div>
            </div>
          </div>
        </div>

        {/* Supported Payments & Legal Bottom Bar */}
        <div className="border-t border-white/10 pt-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          {/* Payments */}
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-[var(--brand-dark-text-subtle)] mr-1">
              <ShieldCheck size={14} className="text-emerald-400" />
              <span>Supported Payments:</span>
            </span>
            {PAYMENT_METHODS.map((method) => (
              <span
                key={method}
                className="px-2.5 py-1 rounded-md border border-white/15 bg-white/[0.04] text-[11px] font-medium text-white/90"
              >
                {method}
              </span>
            ))}
          </div>

          {/* Copyright & Legal Links */}
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-[var(--brand-dark-text-subtle)]">
            <span>&copy; 2026 Feathers Badminton Pvt. Ltd.</span>
            <TransitionLink
              href="/policies/privacy"
              prefetch={false}
              className="hover:text-white transition-colors"
            >
              Privacy Policy
            </TransitionLink>
            <TransitionLink
              href="/policies/terms"
              prefetch={false}
              className="hover:text-white transition-colors"
            >
              Terms of Service
            </TransitionLink>
            <TransitionLink
              href="/policies/shipping"
              prefetch={false}
              className="hover:text-white transition-colors"
            >
              Shipping
            </TransitionLink>
            <TransitionLink
              href="/policies/returns"
              prefetch={false}
              className="hover:text-white transition-colors"
            >
              Returns &amp; Refunds
            </TransitionLink>
          </div>
        </div>
      </div>
    </footer>
  );
}

export function StorefrontFooter() {
  return (
    <Suspense fallback={null}>
      <FooterInner />
    </Suspense>
  );
}
