import { formatINR } from "@/data/products";
import { FilterableProduct } from "@/lib/collectionFilter";

export type PlayingLevelAnswer =
  | "Beginner"
  | "Intermediate"
  | "Advanced"
  | "Professional";

export type PlayingStyleAnswer = "Attacking" | "Defensive" | "All-round";

export type BalanceAnswer =
  | "Head Heavy"
  | "Head Light"
  | "Even Balance"
  | "Not Sure";

export type FlexAnswer = "Flexible" | "Medium" | "Stiff" | "Not Sure";

export type BudgetId =
  | "under_3000"
  | "3000_6000"
  | "6000_10000"
  | "10000_15000"
  | "above_15000";

export interface FinderAnswers {
  level?: PlayingLevelAnswer;
  style?: PlayingStyleAnswer;
  balance?: BalanceAnswer;
  flex?: FlexAnswer;
  budget?: BudgetId;
}

export interface BudgetBracket {
  id: BudgetId;
  label: string;
  min?: number;
  max?: number;
}

export const BUDGET_BRACKETS: BudgetBracket[] = [
  { id: "under_3000", label: "Under ₹3,000", max: 2999 },
  { id: "3000_6000", label: "₹3,000–₹6,000", min: 3000, max: 6000 },
  { id: "6000_10000", label: "₹6,000–₹10,000", min: 6000, max: 10000 },
  { id: "10000_15000", label: "₹10,000–₹15,000", min: 10000, max: 15000 },
  { id: "above_15000", label: "Above ₹15,000", min: 15001 },
];

export interface FinderQuestionOption<T extends string = string> {
  value: T;
  label: string;
  hint: string;
}

export const FINDER_QUESTIONS = {
  level: {
    step: 1,
    key: "level" as const,
    prompt: "What is your playing level?",
    subtitle: "Helps calibrate shaft stiffness tolerance and overall frame control.",
    options: [
      {
        value: "Beginner" as PlayingLevelAnswer,
        label: "Beginner",
        hint: "New to badminton or learning foundational footwork and clears.",
      },
      {
        value: "Intermediate" as PlayingLevelAnswer,
        label: "Intermediate",
        hint: "Regular club play with consistent clears, drops, and net rallies.",
      },
      {
        value: "Advanced" as PlayingLevelAnswer,
        label: "Advanced",
        hint: "Fast tempo, strong wrist snap, and tactical shot placement.",
      },
      {
        value: "Professional" as PlayingLevelAnswer,
        label: "Professional",
        hint: "Tournament pace demanding maximum precision and energy transfer.",
      },
    ],
  },
  style: {
    step: 2,
    key: "style" as const,
    prompt: "What is your playing style?",
    subtitle: "Shapes weight distribution and aerodynamic swing characteristics.",
    options: [
      {
        value: "Attacking" as PlayingStyleAnswer,
        label: "Attacking",
        hint: "Rear-court smashes, steep angles, and finishing pressure.",
      },
      {
        value: "Defensive" as PlayingStyleAnswer,
        label: "Defensive",
        hint: "Quick blocks, flat counter-drives, and rapid racquet recovery.",
      },
      {
        value: "All-round" as PlayingStyleAnswer,
        label: "All-round",
        hint: "Seamless transition between net control, lifts, and attacks.",
      },
    ],
  },
  balance: {
    step: 3,
    key: "balance" as const,
    prompt: "What type of racket balance do you prefer?",
    subtitle: "Selecting 'Not Sure' focuses matching purely on your playing profile with zero penalty.",
    options: [
      {
        value: "Head Heavy" as BalanceAnswer,
        label: "Head Heavy",
        hint: "Added head momentum for heavier smashes and deep clears.",
      },
      {
        value: "Head Light" as BalanceAnswer,
        label: "Head Light",
        hint: "Fastest swing speed for quick defence and flat rallies.",
      },
      {
        value: "Even Balance" as BalanceAnswer,
        label: "Even Balance",
        hint: "Neutral swing weight across singles and doubles versatility.",
      },
      {
        value: "Not Sure" as BalanceAnswer,
        label: "Not Sure",
        hint: "Let your playing style guide the optimal balance profile.",
      },
    ],
  },
  flex: {
    step: 4,
    key: "flex" as const,
    prompt: "What is your preferred racket feel?",
    subtitle: "Flexible shafts assist power generation; stiffer shafts maximize snap accuracy.",
    options: [
      {
        value: "Flexible" as FlexAnswer,
        label: "Flexible",
        hint: "Forgiving whip that helps generate easy length without peak swing speed.",
      },
      {
        value: "Medium" as FlexAnswer,
        label: "Medium",
        hint: "Balanced blend of repulsion, control, and arm comfort.",
      },
      {
        value: "Stiff" as FlexAnswer,
        label: "Stiff",
        hint: "Crisp feedback and minimal torque for fast swing speeds.",
      },
      {
        value: "Not Sure" as FlexAnswer,
        label: "Not Sure",
        hint: "Recommend the shaft flex suited to your level and style.",
      },
    ],
  },
  budget: {
    step: 5,
    key: "budget" as const,
    prompt: "What is your budget?",
    subtitle: "Matches strictly against live Feathers store pricing.",
    options: BUDGET_BRACKETS.map((b) => ({
      value: b.id,
      label: b.label,
      hint:
        b.max && !b.min
          ? `Racquets priced up to ${formatINR(b.max)}`
          : b.min && !b.max
          ? `Tour flagship frames from ${formatINR(b.min)}`
          : `Racquets between ${formatINR(b.min!)} and ${formatINR(b.max!)}`,
    })),
  },
};

export interface RacketRecommendation {
  product: FilterableProduct;
  matchScore: number;
  matchLabel: "Top Match" | "Strong Match" | "Good Fit";
  reasons: string[];
  tradeoffNote?: string;
}

export interface RacketFinderResult {
  recommendations: RacketRecommendation[];
  totalBudgetMatches: number;
  inStockBudgetMatches: number;
  budgetBracket: BudgetBracket;
  lowestPricedInStock?: {
    name: string;
    slug: string;
    priceInr: number;
  };
  suggestedAvailableBrackets: BudgetBracket[];
}

function normalizeLevelValue(level: string): PlayingLevelAnswer {
  const l = level.toLowerCase();
  if (l === "pro" || l === "professional") return "Professional";
  if (l === "advanced") return "Advanced";
  if (l === "intermediate") return "Intermediate";
  return "Beginner";
}

function levelIndex(level: PlayingLevelAnswer): number {
  switch (level) {
    case "Beginner":
      return 0;
    case "Intermediate":
      return 1;
    case "Advanced":
      return 2;
    case "Professional":
      return 3;
  }
}

function normalizeBalance(balance: string): Exclude<BalanceAnswer, "Not Sure"> | null {
  const b = balance.toLowerCase();
  if (b.includes("head heavy")) return "Head Heavy";
  if (b.includes("head light")) return "Head Light";
  if (b.includes("even")) return "Even Balance";
  return null;
}

function normalizeFlex(flex: string): "Flexible" | "Medium" | "Stiff" | "Extra Stiff" | null {
  const f = flex.toLowerCase();
  if (f.includes("extra stiff")) return "Extra Stiff";
  if (f.includes("stiff")) return "Stiff";
  if (f.includes("medium")) return "Medium";
  if (f.includes("flex")) return "Flexible";
  return null;
}

export function scoreRacketForAnswers(
  product: FilterableProduct,
  answers: FinderAnswers
): RacketRecommendation {
  const reasons: string[] = [];
  let tradeoffNote: string | undefined;

  let earned = 0;
  let possible = 0;

  const prodLevel = normalizeLevelValue(product.specs.level || "Intermediate");
  const prodBalance = normalizeBalance(product.specs.balance || "");
  const prodFlex = normalizeFlex(product.specs.flex || "");
  const prodPlayStyle = (product.specs.playStyle || "").toLowerCase();

  // 1. Playing Level (30 pts)
  if (answers.level) {
    possible += 30;
    const diff = Math.abs(levelIndex(answers.level) - levelIndex(prodLevel));
    if (diff === 0) {
      earned += 30;
      reasons.push(`Calibrated for ${answers.level} players (${product.specs.level} spec).`);
    } else if (diff === 1) {
      earned += 18;
      reasons.push(
        `Compatible ${product.specs.level}-tier frame for your ${answers.level} progression.`
      );
    } else {
      earned += 6;
      tradeoffNote = `Spec'd for ${product.specs.level} play, which demands faster technique than ${answers.level} frames.`;
    }
  }

  // 2. Playing Style (30 pts)
  if (answers.style) {
    possible += 30;

    if (answers.style === "Attacking") {
      if (prodPlayStyle === "attacking" || prodBalance === "Head Heavy") {
        earned += 30;
        reasons.push(
          `${product.specs.balance} (${product.specs.weight}) geometry supports your Attacking style.`
        );
      } else if (prodBalance === "Even Balance" || prodPlayStyle === "balanced") {
        earned += 16;
        reasons.push("Balanced all-court frame still offers solid rear-court punch.");
      } else {
        earned += 6;
      }
    } else if (answers.style === "Defensive") {
      if (prodPlayStyle === "speed" || prodBalance === "Head Light") {
        earned += 30;
        reasons.push(
          `${product.specs.balance} agility enables rapid defensive reactions and flat counter-drives.`
        );
      } else if (prodBalance === "Even Balance" || prodPlayStyle === "balanced") {
        earned += 18;
        reasons.push("Even balance preserves swift handling during defensive exchanges.");
      } else {
        earned += 6;
      }
    } else {
      // All-round
      if (prodPlayStyle === "balanced" || prodBalance === "Even Balance") {
        earned += 30;
        reasons.push(
          `${product.specs.balance} control profile matches your All-round versatility.`
        );
      } else {
        earned += 16;
        reasons.push(
          `${product.specs.balance} frame adapts across singles & doubles when paired with your pace.`
        );
      }
    }
  }

  // 3. Balance preference (20 pts — excluded from denominator if "Not Sure")
  if (answers.balance && answers.balance !== "Not Sure") {
    possible += 20;
    if (prodBalance === answers.balance) {
      earned += 20;
      const alreadyMentioned = reasons.some((r) => r.includes(answers.balance!));
      if (!alreadyMentioned) {
        reasons.push(`Matches your ${answers.balance} balance preference.`);
      }
    } else if (prodBalance === "Even Balance" || answers.balance === "Even Balance") {
      earned += 9;
    } else {
      earned += 2;
      if (!tradeoffNote && prodBalance) {
        tradeoffNote = `Uses ${prodBalance} weighting rather than ${answers.balance}.`;
      }
    }
  }

  // 4. Shaft feel / flexibility (20 pts — excluded from denominator if "Not Sure")
  if (answers.flex && answers.flex !== "Not Sure") {
    possible += 20;
    if (answers.flex === "Stiff") {
      if (prodFlex === "Stiff") {
        earned += 20;
        reasons.push("Stiff shaft matches your preference for crisp shot accuracy.");
      } else if (prodFlex === "Extra Stiff") {
        earned += answers.level === "Professional" ? 20 : 16;
        reasons.push(
          "Extra Stiff shaft delivers direct tour-level energy transfer matching a Stiff feel."
        );
      } else if (prodFlex === "Medium") {
        earned += 9;
      }
    } else if (answers.flex === "Medium") {
      if (prodFlex === "Medium") {
        earned += 20;
        reasons.push("Medium flex provides responsive feel with controlled repulsion.");
      } else if (prodFlex === "Stiff" || prodFlex === "Flexible") {
        earned += 10;
      } else {
        earned += 4;
      }
    } else if (answers.flex === "Flexible") {
      if (prodFlex === "Flexible") {
        earned += 20;
        reasons.push("Flexible shaft assists effortless power and clears.");
      } else if (prodFlex === "Medium") {
        earned += 11;
        reasons.push("Medium shaft offers approachable flex without feeling harsh.");
      } else {
        earned += 3;
      }
    }
  } else if (answers.flex === "Not Sure" && prodFlex) {
    reasons.push(
      `Features a ${product.specs.flex} shaft — selected cleanly with no penalty for "Not Sure".`
    );
  }

  const priceInr = Math.round(product.pricePaise / 100);
  const matchedBracket = BUDGET_BRACKETS.find((b) => b.id === answers.budget);
  if (matchedBracket) {
    reasons.push(
      `Priced at ${formatINR(priceInr)} within your ${matchedBracket.label} budget${
        product.inStock && product.totalAvailable > 0
          ? ` (${product.totalAvailable} available online)`
          : " (currently out of stock)"
      }.`
    );
  }

  const normalizedScore =
    possible > 0 ? Math.max(15, Math.min(100, Math.round((earned / possible) * 100))) : 80;

  const matchLabel: RacketRecommendation["matchLabel"] =
    normalizedScore >= 85
      ? "Top Match"
      : normalizedScore >= 65
      ? "Strong Match"
      : "Good Fit";

  return {
    product,
    matchScore: normalizedScore,
    matchLabel,
    reasons,
    tradeoffNote,
  };
}

export function recommendRackets(
  allRacquets: FilterableProduct[],
  answers: FinderAnswers
): RacketFinderResult {
  const racquets = allRacquets.filter((p) => p.category === "racquets");
  const budgetBracket =
    BUDGET_BRACKETS.find((b) => b.id === answers.budget) ??
    BUDGET_BRACKETS[BUDGET_BRACKETS.length - 1];

  const inBudget = racquets.filter((p) => {
    const priceInr = Math.round(p.pricePaise / 100);
    if (typeof budgetBracket.min === "number" && priceInr < budgetBracket.min) {
      return false;
    }
    if (typeof budgetBracket.max === "number" && priceInr > budgetBracket.max) {
      return false;
    }
    return true;
  });

  const inStockBudgetMatches = inBudget.filter(
    (p) => p.inStock && p.totalAvailable > 0
  ).length;

  const scored = inBudget
    .map((p) => scoreRacketForAnswers(p, answers))
    .sort((a, b) => {
      // Strongly prefer in-stock products first
      const aStock = a.product.inStock && a.product.totalAvailable > 0 ? 1 : 0;
      const bStock = b.product.inStock && b.product.totalAvailable > 0 ? 1 : 0;
      if (aStock !== bStock) return bStock - aStock;

      if (b.matchScore !== a.matchScore) return b.matchScore - a.matchScore;

      // Secondary tie-breaker: more online stock, then closer to lower price in bracket
      if (b.product.totalAvailable !== a.product.totalAvailable) {
        return b.product.totalAvailable - a.product.totalAvailable;
      }
      return a.product.pricePaise - b.product.pricePaise;
    });

  // Compute lowest-priced available racquet & brackets with actual products for helpful empty states
  const inStockRacquets = racquets
    .filter((p) => p.inStock && p.totalAvailable > 0)
    .sort((a, b) => a.pricePaise - b.pricePaise);

  const lowestPricedInStock = inStockRacquets[0]
    ? {
        name: inStockRacquets[0].name,
        slug: inStockRacquets[0].slug,
        priceInr: Math.round(inStockRacquets[0].pricePaise / 100),
      }
    : undefined;

  const suggestedAvailableBrackets = BUDGET_BRACKETS.filter((bracket) =>
    racquets.some((p) => {
      const priceInr = Math.round(p.pricePaise / 100);
      if (typeof bracket.min === "number" && priceInr < bracket.min) return false;
      if (typeof bracket.max === "number" && priceInr > bracket.max) return false;
      return true;
    })
  );

  return {
    recommendations: scored.slice(0, 3),
    totalBudgetMatches: inBudget.length,
    inStockBudgetMatches,
    budgetBracket,
    lowestPricedInStock,
    suggestedAvailableBrackets,
  };
}
