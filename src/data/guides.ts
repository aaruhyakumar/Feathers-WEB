export type GuideCategory =
  | "Rackets"
  | "Footwear"
  | "Bags"
  | "Accessories"
  | "Beginner Guides";

export const GUIDE_CATEGORIES: GuideCategory[] = [
  "Rackets",
  "Footwear",
  "Bags",
  "Accessories",
  "Beginner Guides",
];

export interface GuideTable {
  caption: string;
  headers: string[];
  rows: string[][];
}

export interface GuideSubsection {
  heading: string;
  body: string;
}

export interface GuideSection {
  id: string;
  heading: string;
  paragraphs: string[];
  bullets?: string[];
  subsections?: GuideSubsection[];
  table?: GuideTable;
}

export interface GuideFaqItem {
  question: string;
  answer: string;
}

export interface BuyingGuideArticle {
  slug: string;
  title: string;
  seoTitle: string;
  metaDescription: string;
  primaryKeyword: string;
  secondaryKeywords: string[];
  category: GuideCategory;
  featured?: boolean;
  readingTime: string;
  excerpt: string;
  coverImage: string;
  coverImageAlt: string;
  author: string;
  intro: string;
  sections: GuideSection[];
  faqs: GuideFaqItem[];
  relatedGuideSlugs: string[];
  recommendedProductSlugs: string[];
  categoryLinks: Array<{ label: string; href: string }>;
}

export const BUYING_GUIDES: BuyingGuideArticle[] = [
  {
    slug: "how-to-choose-a-badminton-racket",
    title: "How to Choose a Badminton Racket: Weight, Balance & Flex Explained",
    seoTitle: "How to Choose a Badminton Racket — Weight, Balance & Flex Guide",
    metaDescription:
      "Learn how to choose a badminton racket by 3U, 4U, and 5U frame weight, Head Heavy vs Head Light balance, shaft stiffness, construction, and skill level.",
    primaryKeyword: "how to choose a badminton racket",
    secondaryKeywords: [
      "badminton racket buying guide",
      "badminton racket weight and balance",
      "racket shaft stiffness guide",
      "select badminton racket by skill level",
    ],
    category: "Rackets",
    featured: true,
    readingTime: "7 min read",
    excerpt:
      "A clear, spec-first framework connecting frame weight, balance point, shaft flex, and frame construction directly to how you play on court.",
    coverImage: "/hero/arena-racket.png",
    coverImageAlt:
      "Performance carbon badminton racket under court lighting illustrating frame geometry and string bed",
    author: "Feathers Equipment Editorial Team",
    intro:
      "Picking the right badminton racket starts with understanding four mechanical variables rather than chasing pro-player signatures: frame weight, balance point, shaft flexibility, and construction stability. Match those four variables to your swing speed and playing discipline and every clear, drive, and net drop becomes far more repeatable.",
    sections: [
      {
        id: "racket-weight",
        heading: "1. Frame Weight Classes (3U, 4U, and 5U)",
        paragraphs: [
          "Badminton frame weights are stamped on the cone using standard U-grades for unstrung weight. A lower U number indicates a heavier frame.",
          "In the Feathers catalogue, frames span 3U (88g), 4U (83g), and 5U (78g). Moving up or down 5 grams changes how quickly you reset between fast doubles exchanges versus how much inertia drives deep rear-court clears.",
        ],
        table: {
          caption: "Catalog Weight Grades Compared",
          headers: ["Grade", "Typical Weight", "Swing Feel", "Catalog Examples"],
          rows: [
            [
              "3U",
              "~88g",
              "Solid plow-through and heavy rear-court impact",
              "Duora Z-Strike (3U / G5), 3U variants of Astrox Tour frames",
            ],
            [
              "4U",
              "~83g",
              "Modern standard balancing quick recovery with attacking mass",
              "Astrox 100 ZZ Kurenai, Arcsaber 11 Pro, Arcsaber 7 Pro",
            ],
            [
              "5U",
              "~78g",
              "Fastest net handling and shoulder-friendly late-game speed",
              "Nanoflare 700 Pro (5U / G5 option)",
            ],
          ],
        },
      },
      {
        id: "balance-point",
        heading: "2. Balance Point: Head Heavy, Even Balance, or Head Light",
        paragraphs: [
          "Weight tells you total mass; balance tells you where that mass sits along the 675mm length of the frame.",
        ],
        subsections: [
          {
            heading: "Head Heavy Frames for Attacking Singles & Rear Doubles",
            body: "Additional mass toward the head increases downward momentum on overhead smashes and effortless depth on high clears. Attacking models such as Astrox 100 ZZ Kurenai and Astrox 77 Pro use Head Heavy geometry.",
          },
          {
            heading: "Even Balance Frames for All-Court Control",
            body: "Even Balance rackets distribute mass neutrally between handle and head, supporting crisp net flicks, cross-court drops, and steady defence. Examples include Arcsaber 7 Pro and Arcsaber 11 Pro.",
          },
          {
            heading: "Head Light Frames for Flat Drives & Net Interceptions",
            body: "Keeping mass closer to the handle reduces rotational inertia so you can flick wrists fast during flat doubles exchanges—the signature trait of Nanoflare 1000 Z and Nanoflare 700 Pro.",
          },
        ],
      },
      {
        id: "shaft-flexibility",
        heading: "3. Shaft Flexibility & Swing Speed Matching",
        paragraphs: [
          "A shaft acts like a whip during your stroke. Medium flex shafts bend easily on compact swings, giving developing players a helpful slingshot rebound without straining timing.",
          "Stiff and Extra Stiff shafts resist twisting during explosive strokes, rewarding faster racquet-head speed with surgical placement. Matching flex honestly to your natural swing speed prevents short clears and sore forearms.",
        ],
        bullets: [
          "Medium Flex (e.g., Arcsaber 7 Pro, Nanoflare 700 Pro): Forgiving timing window and easier length on backhand clears.",
          "Stiff Flex (e.g., Astrox 88D Pro Tour, Arcsaber 11 Pro, Nanoflare 800 Pro): Minimal torque distortion under fast doubles drives.",
          "Extra Stiff Flex (e.g., Astrox 100 ZZ Kurenai, Nanoflare 1000 Z, Duora Z-Strike): Built for advanced and pro swing acceleration with sharp directional control.",
        ],
      },
      {
        id: "materials-construction",
        heading: "4. Frame Materials & Construction Principles",
        paragraphs: [
          "Modern performance rackets replace heavy aluminum heads with carbon-graphite composite layups paired with isometric head shapes that expand the effective hitting area compared with traditional oval heads.",
          "Frame profile also influences swing speed: aero-box contours cut air resistance on drives while solid box sections prioritize torsional face stability on heavy blocks. Stringing tension must always remain within the frame's verified maximum tension specification.",
        ],
      },
    ],
    faqs: [
      {
        question: "What weight and balance is safest if I play both singles and doubles?",
        answer:
          "A 4U (83g) Even Balance racket—such as an Arcsaber-series frame—transitions comfortably between singles rear-court rallies and front-court doubles interceptions.",
      },
      {
        question: "Should a developing player buy an Extra Stiff pro racket right away?",
        answer:
          "Usually no. If your swing speed cannot flex an Extra Stiff shaft properly, the shuttle tends to drop short. Starting with Medium or Stiff flex builds clean biomechanics first.",
      },
      {
        question: "Does grip size change how a racket feels?",
        answer:
          "Yes. All Feathers rackets specify grip codes such as G5 or G6. G6 is slightly slimmer, making quick bevel changes easier at the net, and overgrips let you fine-tune thickness.",
      },
    ],
    relatedGuideSlugs: [
      "3u-vs-4u-badminton-rackets",
      "head-heavy-vs-head-light-rackets",
      "best-badminton-rackets-for-beginners",
      "badminton-racket-string-tension-guide",
    ],
    recommendedProductSlugs: [
      "arcsaber-7-pro-tour",
      "astrox-77-pro-blaze",
      "astrox-100-zz-kurenai",
      "nanoflare-1000-z-volt",
    ],
    categoryLinks: [
      { label: "Browse All Badminton Rackets", href: "/collections/racquets" },
      { label: "Use the 5-Step Smart Racket Finder", href: "/racket-finder" },
      { label: "Shop Badminton Strings & Grips", href: "/collections/accessories" },
    ],
  },
  {
    slug: "best-badminton-rackets-for-beginners",
    title: "Best Badminton Rackets for Beginners: What Specs Actually Help You Improve",
    seoTitle: "Best Badminton Rackets for Beginners — Specs & Buying Criteria",
    metaDescription:
      "Discover what makes the best badminton racket for beginners: forgiving 4U/5U weights, Medium or Flexible shafts, Even Balance geometry, and honest upgrade picks.",
    primaryKeyword: "best badminton racket for beginners",
    secondaryKeywords: [
      "beginner badminton racket specs",
      "lightweight racket for beginners",
      "forgiving badminton racket India",
      "step up badminton racket",
    ],
    category: "Beginner Guides",
    readingTime: "6 min read",
    excerpt:
      "Why beginners progress fastest with lighter 4U–5U weights and medium-flex shafts—plus a transparent look at the step-up frames currently stocked at Feathers.",
    coverImage: "/products/arcsaber-7-pro-tour/front.png",
    coverImageAlt:
      "Yonex Arcsaber 7 Pro badminton racket showing forgiving Even Balance and Medium shaft profile",
    author: "Feathers Equipment Editorial Team",
    intro:
      "The best badminton racket for a beginner is rarely the stiffest tournament model on tour. Early sessions are all about learning clean pronation, footwork timing, and effortless baseline clears—which means a forgiving shaft, comfortable balance point, and joint-friendly weight matter far more than aggressive stiffness.",
    sections: [
      {
        id: "ideal-beginner-specs",
        heading: "1. The Ideal Spec Profile for New & Developing Players",
        paragraphs: [
          "When evaluating any first or second badminton racket, filter out marketing jargon and look directly at weight, balance, and flex.",
        ],
        table: {
          caption: "Recommended Starter & Step-Up Specifications",
          headers: ["Specification", "Why It Helps Beginners", "What to Avoid Initially"],
          rows: [
            [
              "Weight: 4U (83g) or 5U (78g)",
              "Reduces wrist and shoulder fatigue during 60–90 minute coaching drills",
              "Heavy 3U frames if footwork and forearm conditioning are still developing",
            ],
            [
              "Balance: Even Balance or Head Light",
              "Helps you defend body smashes and swap grips cleanly between forehand and backhand",
              "Extreme Head Heavy frames paired with stiff shafts",
            ],
            [
              "Shaft Flex: Flexible or Medium",
              "Helps generate baseline clear distance even when contact timing is slightly off-center",
              "Extra Stiff tournament shafts designed strictly for pro acceleration",
            ],
          ],
        },
      },
      {
        id: "feathers-step-up-options",
        heading: "2. Step-Up Frames Available in the Feathers Catalogue",
        paragraphs: [
          "Feathers currently focuses on Intermediate, Advanced, and Pro performance frames spanning ₹14,790 to ₹18,990 rather than budget recreational metal rackets. If you are an ambitious beginner investing in coaching or stepping directly into a long-term graphite-grade frame, focus strictly on our Medium-flex Intermediate models.",
        ],
        bullets: [
          "Arcsaber 7 Pro (₹14,990 — 4U 83g, Even Balance, Medium Flex, Intermediate): Balanced shuttle-hold control for building consistent net drops, lifts, and rear-court clears.",
          "Nanoflare 700 Pro (₹14,790 — 5U 78g option, Head Light, Medium Flex, Intermediate): Ultralight swing agility ideal if you want quick doubles defense and low arm strain.",
        ],
      },
      {
        id: "strings-and-grip-for-starters",
        heading: "3. String Tension & Overgrip Setup for Beginners",
        paragraphs: [
          "Avoid stringing your first serious frame at pro-level 28+ lbs tensions. Moderate tensions preserve a wider, livelier sweet spot while reducing shock transmitted to your elbow.",
          "Wrapping a fresh Super Grap AC102EX wet-tack overgrip over the factory grip keeps sweat from slipping during drills and helps lock the handle comfortably without squeezing too tightly.",
        ],
      },
    ],
    faqs: [
      {
        question: "Does Feathers stock entry-level beginner rackets under ₹5,000?",
        answer:
          "Not currently. At present our catalogue carries Intermediate, Advanced, and Pro Yonex rackets priced between ₹14,790 and ₹18,990. For beginners seeking a long-term step-up frame, the Medium-flex Intermediate options (Nanoflare 700 Pro and Arcsaber 7 Pro) are the closest matches.",
      },
      {
        question: "Is 5U better than 4U for a complete beginner?",
        answer:
          "Both work well: 5U (78g) feels lighter on quick defensive reactions and doubles rallies, while 4U (83g) offers slightly steadier depth on deep clears.",
      },
      {
        question: "What else should a beginner buy alongside a racket?",
        answer:
          "Prioritize non-marking indoor badminton court shoes first to protect your ankles, followed by shuttlecocks and a comfortable tacky overgrip.",
      },
    ],
    relatedGuideSlugs: [
      "how-to-choose-a-badminton-racket",
      "badminton-equipment-checklist-for-beginners",
      "3u-vs-4u-badminton-rackets",
      "badminton-racket-string-tension-guide",
    ],
    recommendedProductSlugs: ["nanoflare-700-pro-cyan", "arcsaber-7-pro-tour"],
    categoryLinks: [
      {
        label: "Shop Intermediate Badminton Rackets",
        href: "/collections/racquets?level=Intermediate",
      },
      {
        label: "Compare Rackets Under ₹15,000",
        href: "/collections/racquets?maxPrice=15000",
      },
      { label: "Take the Smart Racket Finder Quiz", href: "/racket-finder" },
    ],
  },
  {
    slug: "3u-vs-4u-badminton-rackets",
    title: "3U vs 4U Badminton Rackets: Which Frame Weight Fits Your Game?",
    seoTitle: "3U vs 4U Badminton Rackets — Weight, Speed & Power Comparison",
    metaDescription:
      "Compare 3U (88g), 4U (83g), and 5U (78g) badminton rackets. Learn how 5 grams affects smash momentum, doubles defence speed, and arm endurance.",
    primaryKeyword: "3U vs 4U badminton racket",
    secondaryKeywords: [
      "4U badminton racket weight",
      "3U badminton racket singles",
      "5U lightweight badminton racket",
      "badminton racket weight guide",
    ],
    category: "Rackets",
    readingTime: "5 min read",
    excerpt:
      "Five grams separates 3U from 4U—yet that difference reshapes flat-drive recovery, smash weight, and third-set shoulder endurance.",
    coverImage: "/images/runway-racket-white.png",
    coverImageAlt:
      "Duora Z-Strike 3U badminton racket illustrating tournament frame profile",
    author: "Feathers Equipment Editorial Team",
    intro:
      "Most performance badminton rackets are produced in 3U and 4U weight grades, with lighter 5U variants gaining ground among fast-paced doubles players. Understanding how a few grams translate to court speed and shuttle momentum saves you from buying a frame that either tires your arm or lacks punch from the baseline.",
    sections: [
      {
        id: "weight-breakdown",
        heading: "1. What 3U, 4U, and 5U Actually Mean",
        paragraphs: [
          "Weight grades measure the unstrung racket frame before strings and overgrip are added (strings and an overgrip typically add roughly 8–10 grams altogether).",
        ],
        table: {
          caption: "3U vs 4U vs 5U Performance Comparison",
          headers: ["Factor", "3U (~88g)", "4U (~83g)", "5U (~78g)"],
          rows: [
            [
              "Primary Strength",
              "Heavy drive weight and rear-court stability",
              "All-round balance of power and rapid recovery",
              "Ultra-quick net flicks and late-match maneuverability",
            ],
            [
              "Best Format Fit",
              "Singles and strong rear-court smashers",
              "Singles, doubles, and mixed doubles",
              "Fast front-court doubles and Intermediate control",
            ],
            [
              "Arm Fatigue Risk",
              "Higher over 3 long sets if technique relies on arm force",
              "Low to moderate across club & tournament play",
              "Lowest demand on shoulder and wrist",
            ],
            [
              "Verified Feathers Picks",
              "Duora Z-Strike (3U default) + 3U Tour variants",
              "Astrox 100 ZZ Kurenai, Arcsaber 11 Pro, Astrox 88D Pro Tour",
              "Nanoflare 700 Pro (5U / G5 variant)",
            ],
          ],
        },
      },
      {
        id: "when-3u-wins",
        heading: "2. When a 3U Badminton Racket Makes Sense",
        paragraphs: [
          "If your footwork puts you behind the shuttle comfortably and you favour heavy singles clearances or sharp stick-smashes, 3U mass helps absorb counter-pace on fast blocks.",
          "Frames like the Duora Z-Strike (3U 88g, Even Balance, Extra Stiff) and 3U variants of the Astrox 88D Pro Tour give trained players added solidity on impact.",
        ],
      },
      {
        id: "why-4u-leads-doubles",
        heading: "3. Why 4U Became the Modern Tournament Standard",
        paragraphs: [
          "As modern doubles rallies grew flatter and faster, 4U (83g) took over professional and club courts alike. Paired with a Head Heavy balance—like Astrox 100 ZZ Kurenai or Astrox 77 Pro—a 4U frame still generates steep smashes while letting you reset faster after every drive.",
        ],
      },
    ],
    faqs: [
      {
        question: "Do 3U rackets always smash harder than 4U rackets?",
        answer:
          "Only if you can swing the heavier 3U frame at comparable head speed. Many players actually hit faster smashes with a 4U racket because higher acceleration outweighs the extra 5 grams of static mass.",
      },
      {
        question: "Are 3U variants stocked on Feathers rackets?",
        answer:
          "Yes. Duora Z-Strike is stocked in 3U (88g) with a 4U option, and models like Astrox 100 ZZ Kurenai, Astrox 88D Pro Tour, Arcsaber 11 Pro, and Astrox 99 Pro Cherry carry both 4U / G5 and 3U / G5 size selections.",
      },
    ],
    relatedGuideSlugs: [
      "how-to-choose-a-badminton-racket",
      "head-heavy-vs-head-light-rackets",
      "best-badminton-rackets-for-beginners",
    ],
    recommendedProductSlugs: [
      "duora-z-strike-pearl",
      "astrox-88d-pro-silver",
      "nanoflare-700-pro-cyan",
    ],
    categoryLinks: [
      { label: "Filter 4U Badminton Rackets", href: "/collections/racquets?weight=4U" },
      { label: "Filter 3U Badminton Rackets", href: "/collections/racquets?weight=3U" },
      { label: "Filter 5U Lightweight Rackets", href: "/collections/racquets?weight=5U" },
    ],
  },
  {
    slug: "head-heavy-vs-head-light-rackets",
    title: "Head Heavy vs Head Light Badminton Rackets (Plus Even Balance)",
    seoTitle: "Head Heavy vs Head Light Badminton Rackets — Which Should You Buy?",
    metaDescription:
      "Compare Head Heavy, Head Light, and Even Balance badminton rackets. Find the balance profile that matches attacking smashes, speed drives, or all-court rallies.",
    primaryKeyword: "head heavy vs head light badminton racket",
    secondaryKeywords: [
      "head heavy badminton racket",
      "head light badminton racket",
      "even balance badminton racket",
      "attacking vs defensive badminton racket",
    ],
    category: "Rackets",
    readingTime: "6 min read",
    excerpt:
      "Balance determines where a racket carries its weight—shaping whether it shines in rear-court attacks, flat net battles, or balanced singles play.",
    coverImage: "/images/runway-racket-crimson.png",
    coverImageAlt:
      "Head Heavy attacking badminton racket in crimson finish built for rear-court smashes",
    author: "Feathers Equipment Editorial Team",
    intro:
      "Two rackets can weigh an identical 83 grams (4U) on a scale yet feel completely different once you swing them. The reason is balance: Head Heavy frames carry extra weight near the hoop for smash leverage, Head Light frames pull weight toward the grip for flick speed, and Even Balance frames split the difference.",
    sections: [
      {
        id: "balance-comparison",
        heading: "1. Side-by-Side Comparison of the Three Balance Profiles",
        paragraphs: [
          "Selecting balance starts with identifying where you win the majority of your points.",
        ],
        table: {
          caption: "Head Heavy vs Even Balance vs Head Light",
          headers: ["Profile", "Where Weight Sits", "Court Role", "Feathers Catalogue Models"],
          rows: [
            [
              "Head Heavy",
              "Concentrated toward frame top",
              "Attacking singles & rear-court doubles smashes",
              "Astrox 100 ZZ Kurenai, Astrox 99 Pro Cherry, Astrox 88D Pro Tour, Astrox 77 Pro",
            ],
            [
              "Even Balance",
              "Centered along shaft/T-joint",
              "Balanced all-court placement & rallies",
              "Arcsaber 11 Pro, Arcsaber 7 Pro, Duora Z-Strike",
            ],
            [
              "Head Light",
              "Pulled toward cone and handle",
              "Speed drives, defence blocks & net interceptions",
              "Nanoflare 1000 Z, Nanoflare 800 Pro, Nanoflare 700 Pro",
            ],
          ],
        },
      },
      {
        id: "head-heavy-breakdown",
        heading: "2. Head Heavy Rackets: Maximum Follow-Through Momentum",
        paragraphs: [
          "Head Heavy models naturally drop the racket head steeper on full overhead swings, transferring crisp energy down the line on jump smashes and punch clears.",
          "The trade-off appears during rapid defensive exchanges near your chest: reversing swing direction takes slightly more forearm work than with a Head Light frame.",
        ],
      },
      {
        id: "head-light-breakdown",
        heading: "3. Head Light & Even Balance: Precision Under Pressure",
        paragraphs: [
          "Head Light speed rackets such as Nanoflare 1000 Z and Nanoflare 800 Pro let doubles front-court players stay early on mid-court drives and turn defensive blocks into quick counter-punches.",
          "Even Balance frames like Arcsaber 11 Pro excel when you value consistent shuttle hold on cross-court drops alongside dependable baseline power.",
        ],
      },
    ],
    faqs: [
      {
        question: "Can I hit hard smashes with a Head Light racket?",
        answer:
          "Yes—especially steep tap smashes and fast flat drives where racket head speed generates velocity. However, pure baseline heavy smashers usually prefer Head Heavy leverage.",
      },
      {
        question: "What balance should an all-round intermediate player choose?",
        answer:
          "Even Balance (like Arcsaber 7 Pro) or a mild 4U Head Heavy frame (like Astrox 77 Pro) avoids extreme trade-offs while helping your footwork and shot variety mature.",
      },
    ],
    relatedGuideSlugs: [
      "how-to-choose-a-badminton-racket",
      "3u-vs-4u-badminton-rackets",
      "best-badminton-rackets-for-beginners",
    ],
    recommendedProductSlugs: [
      "astrox-99-pro-cherry",
      "arcsaber-11-pro-emerald",
      "nanoflare-800-pro",
    ],
    categoryLinks: [
      {
        label: "Shop Head Heavy Smash Rackets",
        href: "/collections/racquets?balance=Head+Heavy",
      },
      {
        label: "Shop Even Balance Control Rackets",
        href: "/collections/racquets?balance=Even+Balance",
      },
      {
        label: "Shop Head Light Speed Rackets",
        href: "/collections/racquets?balance=Head+Light",
      },
    ],
  },
  {
    slug: "how-to-choose-badminton-shoes",
    title: "How to Choose Badminton Court Shoes: Non-Marking Grip, Cushioning & Size",
    seoTitle: "How to Choose Badminton Shoes — Grip, Cushioning & CM Size Guide",
    metaDescription:
      "Learn why non-marking indoor badminton shoes prevent court injury, how cushioning vs featherweight chassis work, and how to convert foot CM length to UK sizes.",
    primaryKeyword: "how to choose badminton shoes",
    secondaryKeywords: [
      "non marking badminton shoes",
      "badminton court footwear India",
      "badminton shoe size chart cm",
      "Power Cushion badminton shoes",
    ],
    category: "Footwear",
    readingTime: "6 min read",
    excerpt:
      "Why indoor court footwear uses totally different geometry from running shoes—covering non-marking gum soles, lateral bracing, cushioning weights, and UK/CM sizing.",
    coverImage: "/products/power-cushion-65z3-sand/front.png",
    coverImageAlt:
      "Yonex Power Cushion 65Z3 non-marking badminton court shoes designed for multi-directional lunges",
    author: "Feathers Equipment Editorial Team",
    intro:
      "If you only upgrade one piece of equipment before increasing weekly court hours, make it dedicated badminton shoes. Running shoes sit too high with soft forward-rolling foam, leaving ankles exposed during sharp sideways lunges. Purpose-built indoor court shoes keep you low to the floor with non-marking traction and lateral forefoot support.",
    sections: [
      {
        id: "non-marking-outsole",
        heading: "1. Non-Marking Indoor Rubber & Low-Profile Court Stance",
        paragraphs: [
          "Indoor wood and synthetic PVC courts require non-marking rubber outsoles that grip instantly without scuffing court surfaces. More importantly, court shoes feature flatter heel-to-toe drops and reinforced side walls along the outer forefoot so your foot stays locked over the footbed during split-steps and deep lunges.",
        ],
      },
      {
        id: "cushion-vs-speed-models",
        heading: "2. Matching Shoe Weight & Stability to Your Movement",
        paragraphs: [
          "Inside Feathers' Power Cushion lineup, weights range from featherweight 240g agility models to 330g high-stability tour chassis.",
        ],
        table: {
          caption: "Feathers Badminton Shoe Profiles Compared",
          headers: ["Profile", "Weight", "Key Strength", "Feathers Models"],
          rows: [
            [
              "Value & Club All-Round",
              "295g–305g",
              "Reliable Radial Blade traction and flexible forefoot comfort for club sessions",
              "Power Cushion Strider Flow (₹7,490), Cascade Drive (₹8,990)",
            ],
            [
              "All-Round Tour Balance",
              "310g",
              "Balanced court feel, shock absorption, and multi-surface durability",
              "Power Cushion 65Z3 (₹11,490)",
            ],
            [
              "Featherweight Speed",
              "240g",
              "Minimal shoe weight for rapid first-step push-off",
              "Power Cushion Aerus Z2 (₹12,990)",
            ],
            [
              "Max Cushion & Lateral Lock",
              "318g–330g",
              "Plush heel landing absorption or rigid lateral / BOA lockdown for aggressive lunges",
              "Comfort Z3 (₹11,990), Eclipsion Z3 (₹12,490), 88 Dial 3 (₹13,490), Infinity 2 (₹14,990)",
            ],
          ],
        },
      },
      {
        id: "cm-sizing-accuracy",
        heading: "3. Measuring Foot Length in Centimetres (CM) Correctly",
        paragraphs: [
          "Always measure your standing foot length from heel wall to longest toe late in the afternoon while wearing badminton crew socks. Add minimal wiggle room rather than buying overly long shoes, because sliding inside the toe box causes black toenails on hard brake lunges.",
          "Every Feathers shoe PDP displays exact UK-to-CM conversions (UK 7 = 25.5 cm, UK 8 = 26.5 cm, UK 9 = 27.5 cm, UK 10 = 28.5 cm, UK 11 = 29.5 cm) alongside the interactive Find My Size assistant.",
        ],
      },
    ],
    faqs: [
      {
        question: "Can I wear badminton shoes outdoors on concrete?",
        answer:
          "Avoid wearing indoor court gum soles outdoors. Concrete rapidly abrades soft non-marking rubber compounds, reducing grip when you return indoors.",
      },
      {
        question: "Which badminton shoes under ₹10,000 does Feathers recommend for regular club play?",
        answer:
          "Power Cushion Strider Flow (₹7,490) and Power Cushion Cascade Drive (₹8,990) are both calibrated for Intermediate indoor court sessions with reliable non-marking grip.",
      },
      {
        question: "What is the benefit of BOA Dial court shoes like 88 Dial 3 or Infinity 2?",
        answer:
          "Micro-adjustable dial cables tighten evenly across the midfoot arch without loose lace loops, locking the heel firmly during sudden direction changes.",
      },
    ],
    relatedGuideSlugs: [
      "badminton-equipment-checklist-for-beginners",
      "how-to-choose-a-badminton-kit-bag",
      "how-to-choose-a-badminton-racket",
    ],
    recommendedProductSlugs: [
      "power-cushion-strider-flow",
      "power-cushion-65z3-sand",
      "power-cushion-aerus-z-ice",
      "power-cushion-eclipsion-z3-slate",
    ],
    categoryLinks: [
      { label: "Shop All Badminton Court Shoes", href: "/collections/shoes" },
      { label: "Filter Court Shoes Under ₹10,000", href: "/collections/shoes?maxPrice=10000" },
      { label: "Browse Cushioned Court Socks", href: "/collections/apparel" },
    ],
  },
  {
    slug: "badminton-racket-string-tension-guide",
    title: "Badminton Racket String Tension Guide: Gauge, Tension & Control",
    seoTitle: "Badminton Racket String Tension Guide — Lbs & String Gauge",
    metaDescription:
      "Understand how string tension (lbs) and string thickness (0.63mm vs 0.68mm) affect power, sweet spot size, and durability on your badminton racket.",
    primaryKeyword: "badminton racket string tension guide",
    secondaryKeywords: [
      "badminton string tension lbs",
      "0.63mm vs 0.68mm badminton string",
      "BG80 vs Exbolt 63 string",
      "best tension for badminton racket",
    ],
    category: "Accessories",
    readingTime: "6 min read",
    excerpt:
      "Higher lbs isn't automatically better—learn how tension alters sweet-spot forgiveness, how 0.63mm vs 0.68mm gauges behave, and why frame limits matter.",
    coverImage: "/images/find-your-gear-racquet.png",
    coverImageAlt:
      "Strung badminton racket string bed highlighting cross and main string intersection",
    author: "Feathers Equipment Editorial Team",
    intro:
      "Strings are the engine of your badminton racket. Changing tension by just 2 lbs or swapping from a 0.68mm durability string to a 0.63mm repulsion gauge noticeably transforms repulsion sound, net touch, and mishit forgiveness.",
    sections: [
      {
        id: "how-tension-works",
        heading: "1. Lower vs Higher String Tension: The Trampoline Effect",
        paragraphs: [
          "Think of a lower-tension string bed (around 20–24 lbs) as a supportive trampoline: the strings deflect easily on moderate swings, helping beginners and club players push clears deep with a generous sweet spot.",
          "Higher tensions (25–28+ lbs) firm up the string bed, shrinking the sweet spot slightly while giving high swing-speed players crisp shuttle feedback, tighter net spin control, and zero lingering dwell time.",
        ],
        table: {
          caption: "General String Tension Ranges by Player Stage",
          headers: ["Tension Zone", "Typical Player Fit", "On-Court Feel", "Trade-Off"],
          rows: [
            [
              "20–23 lbs",
              "Beginners & recreational club players",
              "Forgiving sweet spot and easy clear rebound",
              "Less pinpoint feedback on crisp net tumbles",
            ],
            [
              "24–26 lbs",
              "Intermediate & all-round tournament players",
              "Balanced blend of solid repulsion and net accuracy",
              "Requires consistent sweet-spot contact",
            ],
            [
              "27 lbs and above",
              "Advanced & Pro tournament players",
              "Immediate crisp snap and laser flat-drive control",
              "Smaller sweet spot, harsher mishits, shorter string life",
            ],
          ],
        },
      },
      {
        id: "string-thickness-comparison",
        heading: "2. Comparing Verified String Gauges in Our Store",
        paragraphs: [
          "Besides lbs tension, string diameter in millimetres directly influences repulsion versus wear resistance.",
        ],
        bullets: [
          "BG80 Power String (0.68mm × 10m, Hard Feeling / Vectran Core — ₹890): Thicker 0.68mm gauge resists notching from frequent heavy smashes while preserving crisp, hard impact feedback.",
          "Exbolt 63 Repulsion String (0.63mm × 10m, High Repulsion / Forged Fiber — ₹990): Thinner 0.63mm profile bites the shuttle cleanly and snaps quickly for effortless drives and crisp acoustic pop.",
        ],
      },
      {
        id: "check-max-tension",
        heading: "3. Always Verify Maximum Frame Tension First",
        paragraphs: [
          "Every racket frame has an upper tension rating beyond which hairline frame cracks or warranty voids can occur—especially under extreme ambient temperatures. Always verify the exact maximum tension limit stamped on your frame's cone or product specification sheet before requesting custom high-tension stringing.",
        ],
      },
    ],
    faqs: [
      {
        question: "Why does Feathers disable custom string tension when max frame tension isn't verified?",
        answer:
          "Feathers' Stringing Configurator enforces strict frame-safety checks: if a product record does not yet carry a verified maxTensionLbs limit, custom tension checkout is disabled so frames are never over-strung past safe tolerances.",
      },
      {
        question: "How often should a regular player restring?",
        answer:
          "Strings naturally lose crispness and tension over weeks of play even before snapping. Many regular 2–3x weekly players restring every 2–3 months to restore clean feedback.",
      },
    ],
    relatedGuideSlugs: [
      "how-to-choose-a-badminton-racket",
      "best-badminton-rackets-for-beginners",
      "how-to-choose-a-badminton-kit-bag",
    ],
    recommendedProductSlugs: [
      "bg80-power-string",
      "exbolt-63-string",
      "super-grap-ac102ex",
    ],
    categoryLinks: [
      {
        label: "Shop Badminton Strings",
        href: "/collections/accessories?group=Strings",
      },
      {
        label: "Shop Super Grap Overgrips",
        href: "/collections/accessories?group=Grips",
      },
      { label: "Browse All Badminton Rackets", href: "/collections/racquets" },
    ],
  },
  {
    slug: "how-to-choose-a-badminton-kit-bag",
    title: "How to Choose a Badminton Kit Bag: Capacity, Thermo Guard & Compartments",
    seoTitle: "How to Choose a Badminton Kit Bag — 4, 6 & 9-Racquet Guide",
    metaDescription:
      "Compare 4-racquet duffels, 6-racquet tournament bags, and 9-racquet thermo-lined hard-shell badminton kit bags with shoe tunnels and smart storage.",
    primaryKeyword: "how to choose a badminton kit bag",
    secondaryKeywords: [
      "6 racquet vs 9 racquet badminton bag",
      "thermo lined badminton bag benefits",
      "badminton tournament bag compartments",
    ],
    category: "Bags",
    readingTime: "5 min read",
    excerpt:
      "Protect strung carbon frames from travel impacts and heat swings while keeping court shoes, sweat towels, and shuttle tubes organized.",
    coverImage: "/products/pro-racquet-bag-92429-obsidian/front.png",
    coverImageAlt:
      "Yonex Pro Hard-Shell 92429 9-racquet thermo-lined badminton kit bag",
    author: "Feathers Equipment Editorial Team",
    intro:
      "A quality badminton kit bag does much more than carry frames from home to court. Separating dusty court shoes from clean jerseys, buffering string tension against parked-car heat, and bracing rackets inside structured panels prevents avoidable damage between sessions.",
    sections: [
      {
        id: "bag-capacities",
        heading: "1. Choosing Between 4, 6, and 9-Racquet Capacities",
        paragraphs: [
          "Bag ratings indicate maximum theoretical racket bays rather than the realistic count once shoes, bottles, and shuttle tubes share space.",
        ],
        table: {
          caption: "Feathers Kit Bag Capacity & Structure Guide",
          headers: ["Bag Type", "Capacity & Weight", "Best Fit For", "Feathers Options"],
          rows: [
            [
              "Soft Matchday Duffel",
              "4-Racquet (0.95 kg)",
              "Streamlined weekly club sessions with light apparel & isolated shoe tunnel",
              "Pro Team Duffel 92421 (₹6,990)",
            ],
            [
              "Tournament Structured / Box",
              "6-Racquet (1.1–1.15 kg)",
              "Regular league players carrying 2–4 rackets, shoes, clothes, and shuttle tubes",
              "Pro Tournament Bag 92431W (₹8,490), Pro Rectangle Tour Bag (₹7,990)",
            ],
            [
              "3-Compartment Pro Tour",
              "9-Racquet (1.35–1.45 kg)",
              "Weekend tournament travel needing Thermo Guard bays and molded hard-shell impact defense",
              "Pro 9-Piece Tour Bag (₹10,490), Pro Hard-Shell 92429 (₹10,990)",
            ],
          ],
        },
      },
      {
        id: "essential-compartments",
        heading: "2. Three Must-Have Compartments to Check",
        paragraphs: [
          "Look closely at internal layout before prioritizing outer graphics.",
        ],
        bullets: [
          "Thermo-Lined Racquet Bay: Reflective thermal foil buffers strung frames from heat buildup that otherwise accelerates string tension loss.",
          "Isolated Shoe Tunnel: Keeps court shoes segregated from extra crew tees, grip packs, and cotton towels.",
          "Hard-Shell or Box Frame Sidewalls: Keeps frames from bending when stacked inside shared trunks or academy lockers.",
        ],
      },
    ],
    faqs: [
      {
        question: "Why buy a 6- or 9-racquet bag if I only own two rackets?",
        answer:
          "Because shoes, a 1L insulated bottle, two shuttle tubes, towels, and change shirts quickly fill one full bay—keeping rackets isolated in their own padded compartment avoids crushing strings.",
      },
      {
        question: "What is the main difference between the Pro Rectangle Tour Bag and Pro Hard-Shell 92429?",
        answer:
          "Pro Rectangle Tour Bag offers a crisp 6-racquet reinforced box silhouette (₹7,990), while Pro Hard-Shell 92429 upgrades to 9-racquet capacity with an outer molded shell and Thermo Guard protection (₹10,990).",
      },
    ],
    relatedGuideSlugs: [
      "badminton-equipment-checklist-for-beginners",
      "how-to-choose-badminton-shoes",
      "badminton-racket-string-tension-guide",
    ],
    recommendedProductSlugs: [
      "team-duffel-92421-crimson",
      "pro-tournament-bag-white",
      "pro-racquet-bag-92429-obsidian",
    ],
    categoryLinks: [
      { label: "Shop All Badminton Kit Bags", href: "/collections/bags" },
      { label: "Filter Thermo-Lined Tour Bags", href: "/collections/bags?feature=thermo" },
      { label: "Open the Court Kit Builder", href: "/court-kit-builder" },
    ],
  },
  {
    slug: "badminton-equipment-checklist-for-beginners",
    title: "Complete Badminton Equipment Checklist Before Your First Court Session",
    seoTitle: "Badminton Equipment Checklist for Beginners — Complete Gear Guide",
    metaDescription:
      "Check off every badminton essential before hitting the court: forgiving racket, non-marking court shoes, kit bag, feather shuttles, grips, apparel, and hydration.",
    primaryKeyword: "badminton equipment checklist for beginners",
    secondaryKeywords: [
      "essential badminton gear list",
      "what to pack in badminton bag",
      "complete badminton kit India",
    ],
    category: "Beginner Guides",
    readingTime: "5 min read",
    excerpt:
      "From non-marking indoor footwear and forgiving Medium-flex frames to feather shuttlecocks, overgrips, and socks—everything needed for injury-free sessions.",
    coverImage: "/images/find-your-gear-shuttlecock.png",
    coverImageAlt:
      "BWF-style tournament feather shuttlecock essential for indoor badminton match play",
    author: "Feathers Equipment Editorial Team",
    intro:
      "Walking onto an indoor court with the right core kit protects your joints and makes every practice rally smoother. Use this structured checklist to cover essentials first—footwear, frame, shuttles, grip—and skip clutter you do not need yet.",
    sections: [
      {
        id: "core-three",
        heading: "1. The Non-Negotiable Core Three",
        paragraphs: [
          "Focus most of your starting budget on footwear and a comfortable frame before adding spare accessories.",
        ],
        bullets: [
          "Non-Marking Indoor Court Shoes: Essential to prevent lateral ankle sprains and pass indoor court sole rules. Look at Power Cushion Strider Flow (₹7,490) or Cascade Drive (₹8,990) for balanced club play.",
          "Match-Appropriate Racket: Prefer 4U/5U weights and forgiving flex; in Feathers' step-up range, Intermediate options like Nanoflare 700 Pro (₹14,790) or Arcsaber 7 Pro (₹14,990) prioritize control.",
          "Feather Shuttlecocks: Reliable flight builds clean timing—Aerosensa 30 Club Tube (₹2,690, Speed 77) fits regular club matches, while Aerosensa 50 (₹3,490) delivers tournament-grade speed stability.",
        ],
      },
      {
        id: "kit-bag-packlist",
        heading: "2. What to Pack Inside Your Kit Bag",
        paragraphs: [
          "Keep grip maintenance, sweat control, and hydration sorted inside a segmented kit bag.",
        ],
        table: {
          caption: "Court Session Pack List Mapped to Feathers Essentials",
          headers: ["Category", "Purpose on Court", "Verified Feathers Item"],
          rows: [
            [
              "Overgrips",
              "Fresh tacky handle feel and blister prevention",
              "Super Grap AC102EX (3-Pack, ₹590)",
            ],
            [
              "Court Apparel & Socks",
              "Sweat management & arch lock inside court shoes",
              "Pro Team Crew Tee (₹2,490) + 3D Ergo Crew Socks (₹790)",
            ],
            [
              "Bands & Towels",
              "Keep sweat off forearm and handle grip between games",
              "Pro Terry Wristband Pair (₹490) + Tour Cotton Towel (₹1,290)",
            ],
            [
              "Hydration",
              "Quick sip or 24-hour chilled water courtside",
              "Match Squeeze Bottle 750ml (₹690) / Insulated Bottle 1L (₹1,490)",
            ],
            [
              "Structured Carry",
              "Keep shoes separated from strung rackets",
              "Pro Team Duffel 92421 (₹6,990) or 6-Racquet Tour Bag",
            ],
          ],
        },
      },
    ],
    faqs: [
      {
        question: "Can I build and price a complete badminton kit together on Feathers?",
        answer:
          "Yes. Use the interactive Court Kit Builder (/court-kit-builder) to pair a racket, court shoes, bag, strings, grips, and shuttlecocks in one guided checklist.",
      },
      {
        question: "Why pack extra overgrips from day one?",
        answer:
          "Humid indoor halls quickly wear down factory grips. Replacing an outer overgrip takes two minutes and keeps your racket from twisting in sweaty hands.",
      },
    ],
    relatedGuideSlugs: [
      "best-badminton-rackets-for-beginners",
      "how-to-choose-badminton-shoes",
      "how-to-choose-a-badminton-kit-bag",
      "badminton-racket-string-tension-guide",
    ],
    recommendedProductSlugs: [
      "arcsaber-7-pro-tour",
      "power-cushion-strider-flow",
      "team-duffel-92421-crimson",
      "aerosensa-30-shuttle-tube",
      "super-grap-ac102ex",
    ],
    categoryLinks: [
      { label: "Launch Smart Court Kit Builder", href: "/court-kit-builder" },
      { label: "Shop Shuttles, Grips & Bottles", href: "/collections/accessories" },
      { label: "Shop Non-Marking Court Shoes", href: "/collections/shoes" },
    ],
  },
];

export function getGuideBySlug(slug: string): BuyingGuideArticle | undefined {
  return BUYING_GUIDES.find((g) => g.slug === slug);
}

export function getFeaturedGuide(): BuyingGuideArticle {
  return BUYING_GUIDES.find((g) => g.featured) ?? BUYING_GUIDES[0];
}
