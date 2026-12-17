"use client";

import React, { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import {
  Activity,
  ArrowRight,
  Briefcase,
  Droplets,
  Feather,
  Footprints,
  Gauge,
  Hand,
  Layers,
  Package,
  Ruler,
  Scale,
  Shield,
  ShieldCheck,
  Shirt,
  SlidersHorizontal,
  Target,
  ThermometerSnowflake,
  Weight,
  Zap,
  type LucideIcon,
} from "lucide-react";
import { TransitionLink } from "@/components/TransitionLink";
import type { ProductCategory } from "@/data/products";
import { normalizeCategorySlug } from "@/lib/seo";

type IconKey =
  | "weight"
  | "scale"
  | "activity"
  | "footprints"
  | "ruler"
  | "shield"
  | "briefcase"
  | "shieldCheck"
  | "feather"
  | "gauge"
  | "target"
  | "shirt"
  | "layers"
  | "sliders"
  | "hand"
  | "package"
  | "zap"
  | "droplets"
  | "bottle";

const ICONS: Record<IconKey, LucideIcon> = {
  weight: Weight,
  scale: Scale,
  activity: Activity,
  footprints: Footprints,
  ruler: Ruler,
  shield: Shield,
  briefcase: Briefcase,
  shieldCheck: ShieldCheck,
  feather: Feather,
  gauge: Gauge,
  target: Target,
  shirt: Shirt,
  layers: Layers,
  sliders: SlidersHorizontal,
  hand: Hand,
  package: Package,
  zap: Zap,
  droplets: Droplets,
  bottle: ThermometerSnowflake,
};

export interface BuyingAssistanceCard {
  title: string;
  description: string;
  icon: IconKey;
  link?: {
    label: string;
    href: string;
  };
}

export interface BuyingAssistanceConfig {
  id: string;
  heading: string;
  description: string;
  cards: BuyingAssistanceCard[];
  primaryGuide?: {
    label: string;
    href: string;
  };
  secondaryGuide?: {
    label: string;
    href: string;
  };
}

const RACQUETS_CONFIG: BuyingAssistanceConfig = {
  id: "racquets",
  heading: "Find the right racket for your game",
  description:
    "Understand the weight, balance and flexibility that suit your playing style.",
  primaryGuide: {
    label: "Read Racket Buying Guide",
    href: "/guides/how-to-choose-a-badminton-racket",
  },
  cards: [
    {
      title: "Racket weight",
      icon: "weight",
      description:
        "Choose heavier 3U frames for added clear and smash momentum, 4U frames for balanced all-court handling, or lighter 5U frames for quick net exchanges.",
      link: {
        label: "3U vs 4U Weight Guide",
        href: "/guides/3u-vs-4u-badminton-rackets",
      },
    },
    {
      title: "Balance",
      icon: "scale",
      description:
        "Head-heavy frames carry more mass into rear-court smashes, even-balance builds deliver versatile control, and head-light frames speed up flat defence.",
      link: {
        label: "Head Heavy vs Head Light",
        href: "/guides/head-heavy-vs-head-light-rackets",
      },
    },
    {
      title: "Flexibility",
      icon: "activity",
      description:
        "More flexible shafts help developing swings generate smooth court depth, medium flex suits varied rallies, and stiff shafts reward fast swings with crisp accuracy.",
      link: {
        label: "Beginner Rackets Guide",
        href: "/guides/best-badminton-rackets-for-beginners",
      },
    },
  ],
};

const SHOES_CONFIG: BuyingAssistanceConfig = {
  id: "shoes",
  heading: "Find your perfect court shoes",
  description:
    "Choose the right fit, cushioning and grip for confident movement.",
  primaryGuide: {
    label: "Read Shoe Buying Guide",
    href: "/guides/how-to-choose-badminton-shoes",
  },
  cards: [
    {
      title: "Court grip",
      icon: "footprints",
      description:
        "Non-marking indoor rubber soles traction reliably on wood and synthetic surfaces without scuffing, keeping split-steps and sharp stops stable.",
    },
    {
      title: "Size & fit",
      icon: "ruler",
      description:
        "Match your UK shoe size with measured centimetre foot length so the forefoot locks cleanly over the footbed during lunges without slipping or pinching.",
    },
    {
      title: "Cushioning",
      icon: "shield",
      description:
        "Targeted heel and forefoot shock absorption cushions repeated jump-smash landings while supportive side walls stabilize fast lateral footwork.",
    },
  ],
};

const BAGS_CONFIG: BuyingAssistanceConfig = {
  id: "bags",
  heading: "Carry everything you need",
  description:
    "Find a badminton bag that suits your equipment and playing routine.",
  primaryGuide: {
    label: "Read Bag Buying Guide",
    href: "/guides/how-to-choose-a-badminton-kit-bag",
  },
  cards: [
    {
      title: "Bag capacity",
      icon: "briefcase",
      description:
        "Select a compact 4-racket duffel for regular weekly sessions, a 6-racket bag for extra clothes and shuttle tubes, or a 9-racket tour bag for tournament travel.",
    },
    {
      title: "Equipment protection",
      icon: "shieldCheck",
      description:
        "Thermal-lined compartments help shield strung rackets from temperature swings, while molded exterior panels and separate shoe pockets keep court gear organized.",
    },
  ],
};

const SHUTTLECOCKS_CONFIG: BuyingAssistanceConfig = {
  id: "shuttlecocks",
  heading: "Choose the right shuttlecock",
  description:
    "Find shuttlecocks suited to your practice sessions and competitive matches.",
  cards: [
    {
      title: "Material",
      icon: "feather",
      description:
        "Goose-feather skirts paired with natural cork bases deliver predictable flight arcs, crisp contact feedback, and reliable deceleration on net drops.",
    },
    {
      title: "Shuttle speed",
      icon: "gauge",
      description:
        "Speed 77 suits most standard indoor court conditions, while Speed 78 flies slightly further in cooler halls so clears reach the baseline smoothly.",
    },
    {
      title: "Playing purpose",
      icon: "target",
      description:
        "Pick tournament-grade tubes for strict flight consistency during competitive matches, or club-grade tubes designed to hold steady performance across daily rallies.",
    },
  ],
};

const APPAREL_CONFIG: BuyingAssistanceConfig = {
  id: "apparel",
  heading: "Stay comfortable on court",
  description:
    "Choose breathable clothing and accessories that support your movement.",
  cards: [
    {
      title: "Performance clothing",
      icon: "shirt",
      description:
        "Lightweight, quick-drying stretch fabrics keep sweat off the skin and allow full shoulder rotation through overhead clears and extended rallies.",
    },
    {
      title: "Court socks",
      icon: "layers",
      description:
        "Targeted underfoot cushioning and supportive arch construction reduce friction inside court shoes and keep your footing planted during deep lunges.",
    },
  ],
};

const ACCESSORIES_CONFIG: BuyingAssistanceConfig = {
  id: "accessories",
  heading: "Complete your game",
  description:
    "Discover the essentials that complement your badminton equipment.",
  primaryGuide: {
    label: "Read String Tension Guide",
    href: "/guides/badminton-racket-string-tension-guide",
  },
  secondaryGuide: {
    label: "Beginner Court Checklist",
    href: "/guides/badminton-equipment-checklist-for-beginners",
  },
  cards: [
    {
      title: "Strings",
      icon: "sliders",
      description:
        "Choose thinner high-repulsion gauges for crisp shuttle snap and effortless clears, or thicker durable builds for firmer control on heavy smashes.",
    },
    {
      title: "Grips",
      icon: "hand",
      description:
        "Wrap wet-tack polyurethane overgrips regularly to keep your handle slip-free in warm halls and dial in comfortable grip thickness.",
    },
    {
      title: "Court essentials",
      icon: "package",
      description:
        "Pair match-ready feather shuttlecocks with absorbent sweat bands, soft cotton court towels, and insulated hydration bottles for uninterrupted sessions.",
    },
  ],
};

const STRINGS_CONFIG: BuyingAssistanceConfig = {
  id: "accessories-strings",
  heading: "Choose the right badminton string",
  description:
    "Match string thickness, feel and tension to your swing speed and control.",
  primaryGuide: {
    label: "Read String Tension Guide",
    href: "/guides/badminton-racket-string-tension-guide",
  },
  cards: [
    {
      title: "String gauge",
      icon: "sliders",
      description:
        "Thinner strings emphasize sharp shuttle repulsion and quick touch, while thicker strings provide added durability and a slightly firmer hitting sensation.",
    },
    {
      title: "Play feel & core",
      icon: "zap",
      description:
        "Braided nylon and vectran-core constructions shape how crisp or cushioned the string bed feels on steep smashes, flat drives, and tight net tumbles.",
    },
    {
      title: "String tension",
      icon: "gauge",
      description:
        "Moderate tensions give a larger sweet spot for smoother clears, whereas higher tensions offer advanced swing speeds tighter placement and reduced shuttle bounce.",
    },
  ],
};

const GRIPS_CONFIG: BuyingAssistanceConfig = {
  id: "accessories-grips",
  heading: "Keep control through every rally",
  description:
    "Maintain a confident, slip-free hold across humid court sessions.",
  cards: [
    {
      title: "Tack & sweat control",
      icon: "hand",
      description:
        "Wet-tack polyurethane overgrips wrap over your base grip to absorb moisture quickly, preventing handle twist on off-centre blocks and smashes.",
    },
    {
      title: "Pack size & freshness",
      icon: "layers",
      description:
        "Pick convenient multi-packs for personal kit rotation or bulk team rolls to swap worn overgrips easily whenever tack fades.",
    },
  ],
};

const BANDS_CONFIG: BuyingAssistanceConfig = {
  id: "accessories-bands",
  heading: "Stay dry between points",
  description:
    "Manage perspiration cleanly without breaking rhythm during matches.",
  cards: [
    {
      title: "Terry wristbands",
      icon: "droplets",
      description:
        "High-absorbency cotton knit wristbands stop arm sweat before it runs down onto your racket handle during intense three-game rallies.",
    },
    {
      title: "Cotton court towels",
      icon: "layers",
      description:
        "Soft, 100% cotton court towels pack lightly into side bag pockets for quick wipe-downs at intervals and change-of-ends.",
    },
  ],
};

const BOTTLES_CONFIG: BuyingAssistanceConfig = {
  id: "accessories-bottles",
  heading: "Stay hydrated through long sessions",
  description:
    "Keep water within easy reach between games and court rotations.",
  cards: [
    {
      title: "Insulated steel bottles",
      icon: "bottle",
      description:
        "Double-wall stainless steel keeps water cool across full-day academy training and warm tournament venues without exterior condensation.",
    },
    {
      title: "Match squeeze bottles",
      icon: "droplets",
      description:
        "Lightweight BPA-free squeeze bottles with quick-flow valves make it easy to hydrate cleanly during brief between-point breaks.",
    },
  ],
};

function splitParamTokens(raw: string | null): string[] {
  if (!raw) return [];
  return raw
    .split(",")
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);
}

export function resolveBuyingAssistanceConfig(
  category: ProductCategory,
  params?: URLSearchParams | null
): BuyingAssistanceConfig {
  if (category === "racquets") return RACQUETS_CONFIG;
  if (category === "shoes") return SHOES_CONFIG;

  if (category === "bags") {
    const capacities = splitParamTokens(params?.get("capacity") ?? null);
    const sizes = splitParamTokens(params?.get("size") ?? null);
    const series = splitParamTokens(params?.get("series") ?? null);
    const tokens = [...capacities, ...sizes, ...series];
    const has4 = tokens.some((t) => t === "4" || t === "4-racquet" || t === "duffel");
    const has6 = tokens.some((t) => t === "6" || t === "6-racquet" || t === "tournament");
    const has9 = tokens.some((t) => t === "9" || t === "9-racquet" || t === "pro 9pcs");
    const count = Number(has4) + Number(has6) + Number(has9);

    if (count === 1) {
      if (has4) {
        return {
          ...BAGS_CONFIG,
          id: "bags-4-racket",
          description:
            "Compact 4-racket duffel storage built for streamlined weekly club sessions and easy court carry.",
        };
      }
      if (has6) {
        return {
          ...BAGS_CONFIG,
          id: "bags-6-racket",
          description:
            "Structured 6-racket tournament storage balancing dedicated racket bays with room for shoes and apparel.",
        };
      }
      if (has9) {
        return {
          ...BAGS_CONFIG,
          id: "bags-9-racket",
          description:
            "High-capacity 9-racket tour bags designed for multi-frame protection, thermo lining, and full match-day kits.",
        };
      }
    }
    return BAGS_CONFIG;
  }

  if (category === "apparel") {
    const series = splitParamTokens(params?.get("series") ?? null);
    if (series.length === 1) {
      if (series[0] === "tournament wear") {
        return {
          ...APPAREL_CONFIG,
          id: "apparel-tees",
          cards: [
            APPAREL_CONFIG.cards[0],
            {
              title: "Movement & fit",
              icon: "ruler",
              description:
                "Four-way stretch knit seams follow natural lunge and smash mechanics so fabric stays comfortable without clinging between points.",
            },
          ],
        };
      }
      if (series[0] === "court basics") {
        return {
          ...APPAREL_CONFIG,
          id: "apparel-socks",
          cards: [
            APPAREL_CONFIG.cards[1],
            {
              title: "Foot sizing fit",
              icon: "ruler",
              description:
                "Match your centimetre foot measurement to keep elastic arch bands snug around the midfoot without bunching inside indoor shoes.",
            },
          ],
        };
      }
    }
    return APPAREL_CONFIG;
  }

  // Accessories & Accessories Subcollections (including Shuttlecocks)
  const groupTokens = splitParamTokens(params?.get("group") ?? null);
  const seriesTokens = splitParamTokens(params?.get("series") ?? null);
  const combined = Array.from(new Set([...groupTokens, ...seriesTokens]));

  if (combined.length === 1) {
    const token = combined[0];
    if (token === "shuttles" || token === "shuttlecocks") {
      return SHUTTLECOCKS_CONFIG;
    }
    if (token === "strings") {
      return STRINGS_CONFIG;
    }
    if (token === "grips" || token === "overgrips") {
      return GRIPS_CONFIG;
    }
    if (token === "bands" || token === "bands & towels") {
      return BANDS_CONFIG;
    }
    if (token === "bottles" || token === "hydration") {
      return BOTTLES_CONFIG;
    }
  }

  return ACCESSORIES_CONFIG;
}

export function CollectionBuyingAssistanceView({
  config,
}: {
  config: BuyingAssistanceConfig;
}) {
  const gridColsClass =
    config.cards.length === 2
      ? "grid-cols-1 md:grid-cols-2"
      : "grid-cols-1 md:grid-cols-3";

  const hasHeaderActions = Boolean(config.primaryGuide || config.secondaryGuide);

  return (
    <section
      aria-labelledby={`buying-guide-${config.id}`}
      className="w-full max-w-[1580px] mx-auto px-3.5 sm:px-6 lg:px-10 mt-10 sm:mt-12 pt-8 sm:pt-9 border-t border-[#111C28]/10"
    >
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-6">
        <div className="max-w-2xl">
          <h2
            id={`buying-guide-${config.id}`}
            className="text-[22px] sm:text-[26px] font-bold tracking-[-0.025em] leading-[1.15] text-[#111C28]"
            style={{
              fontFamily: 'var(--font-inter-tight), "Inter Tight", sans-serif',
            }}
          >
            {config.heading}
          </h2>
          <p className="text-[13.5px] sm:text-[14.5px] text-[#475569] mt-1.5 leading-relaxed">
            {config.description}
          </p>
        </div>

        {hasHeaderActions && (
          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            {config.primaryGuide && (
              <TransitionLink
                href={config.primaryGuide.href}
                className="h-10 px-5 rounded-full bg-[#162332] text-white hover:bg-[#1e2f44] text-[13px] font-semibold inline-flex items-center justify-center gap-2 transition-colors"
              >
                <span>{config.primaryGuide.label}</span>
                <ArrowRight size={14} strokeWidth={1.9} aria-hidden="true" />
              </TransitionLink>
            )}
            {config.secondaryGuide && (
              <TransitionLink
                href={config.secondaryGuide.href}
                className="h-10 px-4 rounded-full border border-[#111C28]/15 bg-white text-[#111C28] hover:border-[#111C28] text-[13px] font-semibold inline-flex items-center justify-center gap-1.5 transition-colors"
              >
                <span>{config.secondaryGuide.label}</span>
              </TransitionLink>
            )}
          </div>
        )}
      </div>

      <div className={`grid ${gridColsClass} gap-4 sm:gap-5 items-stretch`}>
        {config.cards.map((card) => {
          const IconComponent = ICONS[card.icon];
          return (
            <article
              key={card.title}
              className="h-full rounded-2xl border border-[#111C28]/10 bg-[#F7F8FA] p-5 sm:p-6 flex flex-col justify-between gap-4"
            >
              <div className="space-y-3">
                <div className="flex items-center gap-2.5">
                  <span className="w-9 h-9 rounded-xl bg-white border border-[#111C28]/10 flex items-center justify-center text-[#111C28] shrink-0">
                    <IconComponent size={17} strokeWidth={1.75} aria-hidden="true" />
                  </span>
                  <h3
                    className="text-[15.5px] sm:text-[16px] font-semibold tracking-[-0.015em] text-[#111C28]"
                    style={{
                      fontFamily:
                        'var(--font-inter-tight), "Inter Tight", sans-serif',
                    }}
                  >
                    {card.title}
                  </h3>
                </div>

                <p className="text-[13px] text-[#475569] leading-[1.55]">
                  {card.description}
                </p>
              </div>

              {card.link && (
                <div className="pt-2.5 border-t border-[#111C28]/[0.08]">
                  <TransitionLink
                    href={card.link.href}
                    className="inline-flex items-center gap-1.5 text-[12px] font-semibold text-[#111C28] hover:underline underline-offset-4"
                  >
                    <span>{card.link.label}</span>
                    <ArrowRight size={13} strokeWidth={1.9} aria-hidden="true" />
                  </TransitionLink>
                </div>
              )}
            </article>
          );
        })}
      </div>
    </section>
  );
}

function CollectionBuyingAssistanceWithParams({
  category,
}: {
  category: ProductCategory;
}) {
  const searchParams = useSearchParams();
  const config = resolveBuyingAssistanceConfig(category, searchParams);
  return <CollectionBuyingAssistanceView config={config} />;
}

export function CollectionBuyingAssistance({ slug }: { slug: string }) {
  const category = normalizeCategorySlug(slug);
  if (!category) return null;

  const fallbackConfig = resolveBuyingAssistanceConfig(category, null);

  return (
    <Suspense
      fallback={<CollectionBuyingAssistanceView config={fallbackConfig} />}
    >
      <CollectionBuyingAssistanceWithParams category={category} />
    </Suspense>
  );
}
