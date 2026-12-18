import { Suspense } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import {
  ArrowRight,
  Clock,
  LifeBuoy,
  Mail,
  MapPin,
  PackageSearch,
  Phone,
  RotateCcw,
  Truck,
} from "lucide-react";
import { JsonLdScript } from "@/components/JsonLdScript";
import { TransitionLink } from "@/components/TransitionLink";
import { SITE } from "@/config/site";
import { buildBreadcrumbJsonLd } from "@/lib/seo";

interface PolicySection {
  id: string;
  heading: string;
  body: string;
}

interface PolicyDoc {
  title: string;
  intro: string;
  updated: string;
  sections: PolicySection[];
}

const POLICY_NAV_ITEMS = [
  { slug: "shipping", label: "Shipping Policy" },
  { slug: "returns", label: "Returns & Refunds" },
  { slug: "privacy", label: "Privacy Policy" },
  { slug: "terms", label: "Terms of Service" },
  { slug: "contact", label: "Contact & Support" },
] as const;

const POLICIES: Record<string, PolicyDoc> = {
  privacy: {
    title: "Privacy Policy",
    intro:
      "How Feathers Badminton handles customer order details, billing records and account requests.",
    updated: "December 2026",
    sections: [
      {
        id: "data-collected",
        heading: "1. Data Collected",
        body: "We collect only the customer contact, shipping, and GST billing information required to process orders, arrange courier delivery, issue GST tax invoices, and support returns.",
      },
      {
        id: "payment-security",
        heading: "2. Payment Security",
        body: "Card, UPI, and net-banking credentials are handled exclusively by our PCI-DSS compliant Indian payment gateway partners. Feathers Badminton never stores card numbers or bank PINs.",
      },
      {
        id: "data-retention",
        heading: "3. Data Retention & Requests",
        body: "Tax invoice records are retained as mandated under Indian GST law. Contact support@feathersbadminton.in to request correction or deletion of account records.",
      },
    ],
  },
  terms: {
    title: "Terms of Service",
    intro:
      "Pricing, GST invoicing and inventory reservation rules governing orders placed on FEATHERS.",
    updated: "December 2026",
    sections: [
      {
        id: "pricing-gst",
        heading: "1. Pricing & GST",
        body: "All prices displayed on Feathers Badminton are in Indian Rupees (INR) inclusive of applicable GST unless noted otherwise. Final order totals and discounts are computed authoritatively on the server.",
      },
      {
        id: "stock-reservations",
        heading: "2. Stock Reservations",
        body: "Checkout initiates a temporary 15-minute stock reservation. Unpaid prepaid orders expire automatically and release inventory back to the store.",
      },
    ],
  },
  shipping: {
    title: "Shipping Policy",
    intro:
      "Dispatch cut-offs, transit delivery coverage, free shipping eligibility and Cash on Delivery rules across India.",
    updated: "December 2026",
    sections: [
      {
        id: "dispatch-transit",
        heading: "1. Dispatch & Transit",
        body: "Orders confirmed before 2:00 PM IST ship the same business day via insured courier partners. Metro cities deliver in 2–3 business days; rest of India in 4–6 business days.",
      },
      {
        id: "free-shipping-cod",
        heading: "2. Free Shipping & COD",
        body: "Orders above ₹4,999 qualify for free shipping. Cash on Delivery is subject to PIN-code serviceability and configured order caps.",
      },
    ],
  },
  returns: {
    title: "Returns & Refunds",
    intro:
      "Return eligibility conditions, inspection workflow and GST credit note refund guidelines.",
    updated: "December 2026",
    sections: [
      {
        id: "return-window",
        heading: "1. 7-Day Court Gear Return Window",
        body: "Unused rackets (with factory grip plastic intact), unworn indoor shoes, and sealed bags may be returned within 7 days of delivery via the Orders portal.",
      },
      {
        id: "refunds",
        heading: "2. Refunds",
        body: "Approved returns are inspected and refunded to the original payment method within 3–5 business days, accompanied by a GST credit note.",
      },
    ],
  },
  contact: {
    title: "Contact & Support",
    intro:
      "Reach our Bengaluru store team for order assistance, shipping questions, stringing advice and returns support.",
    updated: "December 2026",
    sections: [
      {
        id: "customer-support-desk",
        heading: "Customer Support Desk",
        body: "Email support@feathersbadminton.in or call +91 98000 10001 daily between 10:00 AM and 8:30 PM IST.",
      },
      {
        id: "flagship-pro-shop",
        heading: "Flagship Pro Shop",
        body: "Feathers Badminton Pvt. Ltd., 100ft Road, Indiranagar, Bengaluru, Karnataka 560038. Open Daily 10:00 AM – 8:30 PM IST.",
      },
      {
        id: "order-stringing-support",
        heading: "Order & Stringing Support",
        body: "Reach our Bengaluru team for order assistance, shipping updates, racket stringing guidance and return support, or manage active orders directly in your customer portal.",
      },
    ],
  },
};

export function generateStaticParams() {
  return Object.keys(POLICIES).map((slug) => ({ slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const doc = POLICIES[slug];
  if (!doc) {
    return {
      title: `Policy Not Found | ${SITE.fullName}`,
      robots: { index: false, follow: false },
    };
  }
  const canonical = `/policies/${slug}`;
  return {
    title: `${doc.title} | ${SITE.fullName}`,
    description: `${doc.intro} (${doc.updated})`,
    alternates: { canonical },
  };
}

function PolicySkeleton() {
  return (
    <div className="max-w-[1160px] mx-auto px-3.5 sm:px-6 lg:px-10 space-y-6 animate-pulse">
      <div className="h-4 w-48 rounded bg-[#F2F4F7]" />
      <div className="h-10 w-80 rounded bg-[#F2F4F7]" />
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        <div className="lg:col-span-4 h-64 rounded-2xl bg-[#F7F8FA]" />
        <div className="lg:col-span-8 h-80 rounded-2xl bg-[#F7F8FA]" />
      </div>
    </div>
  );
}

async function PolicyContent({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const doc = POLICIES[slug];
  if (!doc) {
    notFound();
  }

  const quickLinks = [
    {
      policySlug: null,
      href: "/account?tab=orders",
      title: "Track order",
      subtitle: "Live status & invoices",
      icon: PackageSearch,
    },
    {
      policySlug: "shipping",
      href: "/policies/shipping",
      title: "Shipping policy",
      subtitle: "Dispatch & COD rules",
      icon: Truck,
    },
    {
      policySlug: "returns",
      href: "/policies/returns",
      title: "Returns & refunds",
      subtitle: "Return eligibility window",
      icon: RotateCcw,
    },
    {
      policySlug: "contact",
      href: "/policies/contact",
      title: "Contact & support",
      subtitle: "Store team & stringing help",
      icon: LifeBuoy,
    },
  ]
    .filter((item) => item.policySlug !== slug)
    .slice(0, 3);

  return (
    <>
      <JsonLdScript
        data={buildBreadcrumbJsonLd([
          { name: "Home", path: "/" },
          { name: doc.title, path: `/policies/${slug}` },
        ])}
      />

      <div className="max-w-[1160px] mx-auto px-3.5 sm:px-6 lg:px-10 space-y-8">
        {/* Breadcrumb & Header */}
        <header className="space-y-3 pb-6 border-b border-[#111C28]/12">
          <nav
            aria-label="Breadcrumb"
            className="text-[12px] text-[#475569] flex flex-wrap items-center gap-1.5"
          >
            <TransitionLink
              href="/"
              className="hover:text-[#111C28] transition-colors"
            >
              Home
            </TransitionLink>
            <span aria-hidden="true">/</span>
            {slug === "contact" ? (
              <span>Customer Care</span>
            ) : (
              <TransitionLink
                href="/policies/contact"
                className="hover:text-[#111C28] transition-colors"
              >
                Customer Care
              </TransitionLink>
            )}
            <span aria-hidden="true">/</span>
            <span className="text-[#111C28] font-medium" aria-current="page">
              {doc.title}
            </span>
          </nav>

          <div className="flex flex-wrap items-end justify-between gap-4">
            <div className="space-y-2 max-w-2xl">
              <h1
                className="text-[28px] sm:text-[36px] lg:text-[42px] font-bold tracking-[-0.025em] leading-[1.1] text-[#111C28]"
                style={{
                  fontFamily:
                    'var(--font-inter-tight), "Inter Tight", sans-serif',
                }}
              >
                {doc.title}
              </h1>
              <p className="text-[14.5px] sm:text-[15.5px] text-[#475569] leading-relaxed">
                {doc.intro}
              </p>
            </div>
            <span className="px-3 py-1 rounded-full bg-[#F7F8FA] border border-[#111C28]/12 text-[12px] font-medium text-[#475569]">
              Last updated: {doc.updated}
            </span>
          </div>
        </header>

        {/* Two-Column Policy & Customer Care Workspace */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-7 lg:gap-10 items-start">
          {/* Left Sticky Sidebar (below main document on mobile/tablet) */}
          <aside className="lg:col-span-4 order-2 lg:order-1 lg:sticky lg:top-[108px] space-y-5">
            {doc.sections.length > 1 && (
              <nav
                aria-label="On this page"
                className="rounded-2xl border border-[#111C28]/10 bg-[#F7F8FA] p-5 space-y-3"
              >
                <p className="text-[12px] font-semibold text-[#475569]">
                  On this page
                </p>
                <ul className="space-y-2 text-[13.5px]">
                  {doc.sections.map((sec) => (
                    <li key={sec.id}>
                      <a
                        href={`#${sec.id}`}
                        className="font-medium text-[#111C28] hover:text-[#162332] hover:underline underline-offset-4"
                      >
                        {sec.heading}
                      </a>
                    </li>
                  ))}
                </ul>
              </nav>
            )}

            <nav
              aria-label="Customer care & store policies"
              className="rounded-2xl border border-[#111C28]/10 bg-white p-5 space-y-2.5"
            >
              <p className="text-[12px] font-semibold text-[#475569]">
                Customer Care &amp; Policies
              </p>
              <ul className="space-y-1.5">
                {POLICY_NAV_ITEMS.map((item) => {
                  const active = item.slug === slug;
                  return (
                    <li key={item.slug}>
                      <TransitionLink
                        href={`/policies/${item.slug}`}
                        aria-current={active ? "page" : undefined}
                        className={`block px-3 py-2 rounded-xl text-[13px] font-semibold transition-colors ${
                          active
                            ? "bg-[#162332] text-white"
                            : "text-[#111C28] hover:bg-[#F7F8FA]"
                        }`}
                      >
                        {item.label}
                      </TransitionLink>
                    </li>
                  );
                })}
              </ul>
            </nav>

            <div className="rounded-2xl border border-[#111C28]/12 bg-[#F7F8FA] p-5 space-y-3">
              <div className="flex items-center gap-2 text-[#111C28]">
                <LifeBuoy size={16} className="text-[#162332]" />
                <span className="text-[14px] font-bold">Need help with an order?</span>
              </div>
              <p className="text-[13px] text-[#475569] leading-relaxed">
                Track deliveries, submit return requests or raise an account
                support ticket anytime.
              </p>
              <div className="flex flex-wrap gap-2">
                <TransitionLink
                  href="/account?tab=orders"
                  className="min-h-[40px] px-4 rounded-xl bg-[#162332] hover:bg-[#111C28] text-white text-[12.5px] font-semibold inline-flex items-center gap-1.5 transition-colors"
                >
                  <span>Order &amp; support portal</span>
                  <ArrowRight size={13} />
                </TransitionLink>
              </div>
            </div>
          </aside>

          {/* Right Readable Document Body (appears first on mobile/tablet) */}
          <main className="lg:col-span-8 order-1 lg:order-2 space-y-6">
            {slug === "contact" ? (
              <div className="rounded-2xl border border-[#111C28]/12 bg-white divide-y divide-[#111C28]/10">
                <section
                  id="customer-support-desk"
                  className="scroll-mt-[148px] sm:scroll-mt-[152px] p-5 sm:p-7 space-y-3.5"
                >
                  <h2
                    className="text-[18px] sm:text-[20px] font-bold text-[#111C28]"
                    style={{
                      fontFamily:
                        'var(--font-inter-tight), "Inter Tight", sans-serif',
                    }}
                  >
                    Customer Support Desk
                  </h2>
                  <div className="space-y-2.5 text-[14.5px] sm:text-[15px] text-[#111C28]">
                    <div>
                      <a
                        href="mailto:support@feathersbadminton.in"
                        className="inline-flex items-center gap-2.5 font-medium hover:underline underline-offset-4 break-all"
                      >
                        <Mail size={16} className="text-[#162332] shrink-0" />
                        <span>support@feathersbadminton.in</span>
                      </a>
                    </div>
                    <div>
                      <a
                        href="tel:+919800010001"
                        className="inline-flex items-center gap-2.5 font-medium hover:underline underline-offset-4 tabular-nums"
                      >
                        <Phone size={16} className="text-[#162332] shrink-0" />
                        <span>+91 98000 10001</span>
                      </a>
                    </div>
                    <div className="flex items-center gap-2.5 text-[#475569]">
                      <Clock size={16} className="text-[#162332] shrink-0" />
                      <span>Support hours: Open Daily · 10:00 AM – 8:30 PM IST</span>
                    </div>
                  </div>
                </section>

                <section
                  id="flagship-pro-shop"
                  className="scroll-mt-[148px] sm:scroll-mt-[152px] p-5 sm:p-7 space-y-3.5"
                >
                  <h2
                    className="text-[18px] sm:text-[20px] font-bold text-[#111C28]"
                    style={{
                      fontFamily:
                        'var(--font-inter-tight), "Inter Tight", sans-serif',
                    }}
                  >
                    Flagship Pro Shop
                  </h2>
                  <div className="space-y-2.5 text-[14.5px] sm:text-[15px] text-[#475569] leading-[1.7] max-w-[68ch]">
                    <p className="flex items-start gap-2.5 text-[#111C28]">
                      <MapPin
                        size={16}
                        className="text-[#162332] shrink-0 mt-1"
                      />
                      <span>
                        Feathers Badminton Pvt. Ltd., 100ft Road, Indiranagar,
                        Bengaluru, Karnataka 560038
                      </span>
                    </p>
                    <p className="flex items-center gap-2.5">
                      <Clock size={16} className="text-[#162332] shrink-0" />
                      <span>Opening hours: Open Daily · 10:00 AM – 8:30 PM IST</span>
                    </p>
                  </div>
                </section>

                <section
                  id="order-stringing-support"
                  className="scroll-mt-[148px] sm:scroll-mt-[152px] p-5 sm:p-7 space-y-4"
                >
                  <h2
                    className="text-[18px] sm:text-[20px] font-bold text-[#111C28]"
                    style={{
                      fontFamily:
                        'var(--font-inter-tight), "Inter Tight", sans-serif',
                    }}
                  >
                    Order &amp; Stringing Support
                  </h2>
                  <p className="text-[14.5px] sm:text-[15.5px] text-[#475569] leading-[1.7] max-w-[68ch]">
                    Reach our Bengaluru store team for order assistance,
                    shipping questions, custom racket stringing advice and
                    returns support, or view your live order status directly.
                  </p>
                  <div className="flex flex-wrap gap-3 pt-1">
                    <TransitionLink
                      href="/account?tab=orders"
                      className="min-h-[42px] px-5 rounded-xl bg-[#162332] hover:bg-[#111C28] text-white text-[13px] font-semibold inline-flex items-center gap-2 transition-colors"
                    >
                      <span>Track Order</span>
                      <ArrowRight size={14} />
                    </TransitionLink>
                    <TransitionLink
                      href="/account"
                      className="min-h-[42px] px-5 rounded-xl border border-[#111C28]/18 bg-[#F7F8FA] hover:border-[#111C28] text-[#111C28] text-[13px] font-semibold inline-flex items-center gap-2 transition-colors"
                    >
                      <span>My Account</span>
                    </TransitionLink>
                  </div>
                </section>
              </div>
            ) : (
              <div className="rounded-2xl border border-[#111C28]/12 bg-white divide-y divide-[#111C28]/10">
                {doc.sections.map((s) => (
                  <section
                    key={s.id}
                    id={s.id}
                    className="scroll-mt-[148px] sm:scroll-mt-[152px] p-5 sm:p-7 space-y-2.5"
                  >
                    <h2
                      className="text-[18px] sm:text-[20px] font-bold text-[#111C28]"
                      style={{
                        fontFamily:
                          'var(--font-inter-tight), "Inter Tight", sans-serif',
                      }}
                    >
                      {s.heading}
                    </h2>
                    {slug === "returns" && s.id === "return-window" ? (
                      <p className="text-[14.5px] sm:text-[15.5px] text-[#475569] leading-[1.7] max-w-[68ch]">
                        Unused rackets (with factory grip plastic intact),
                        unworn indoor shoes, and sealed bags may be returned
                        within 7 days of delivery via the{" "}
                        <TransitionLink
                          href="/account?tab=orders"
                          className="font-semibold text-[#162332] underline underline-offset-4 hover:text-[#111C28]"
                        >
                          Orders portal
                        </TransitionLink>
                        .
                      </p>
                    ) : (
                      <p className="text-[14.5px] sm:text-[15.5px] text-[#475569] leading-[1.7] max-w-[68ch]">
                        {s.body}
                      </p>
                    )}
                  </section>
                ))}
              </div>
            )}

            {/* Related Quick Links */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
              {quickLinks.map((ql) => {
                const Icon = ql.icon;
                return (
                  <TransitionLink
                    key={ql.href + ql.title}
                    href={ql.href}
                    className="rounded-xl border border-[#111C28]/12 bg-[#F7F8FA] hover:border-[#111C28] p-4 flex items-center gap-3 transition-colors"
                  >
                    <Icon size={18} className="text-[#162332] shrink-0" />
                    <div>
                      <span className="text-[13px] font-bold text-[#111C28] block">
                        {ql.title}
                      </span>
                      <span className="text-[11.5px] text-[#475569]">
                        {ql.subtitle}
                      </span>
                    </div>
                  </TransitionLink>
                );
              })}
            </div>
          </main>
        </div>
      </div>
    </>
  );
}

export default function PolicyPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  return (
    <div
      data-theme="light"
      className="min-h-screen bg-white text-[#111C28] pt-[148px] sm:pt-[152px] md:pt-[144px] pb-20"
    >
      <Suspense fallback={<PolicySkeleton />}>
        <PolicyContent params={params} />
      </Suspense>
    </div>
  );
}
