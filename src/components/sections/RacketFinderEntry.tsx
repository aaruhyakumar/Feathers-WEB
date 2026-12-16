"use client";

import React from "react";
import { ArrowRight, Sparkles } from "lucide-react";
import { TransitionLink } from "@/components/TransitionLink";

export function RacketFinderEntry() {
  return (
    <section
      id="smart-racket-finder"
      data-theme="dark"
      className="relative w-full bg-[#060709] text-white border-t border-white/12 py-12 lg:py-16"
    >
      <div className="site-container">
        <div className="rounded-[24px] border border-white/12 bg-[#0B0C10] p-7 sm:p-10 lg:px-12 lg:py-10 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6">
          <div className="max-w-2xl space-y-2.5">
            <div className="inline-flex items-center gap-2 text-white/55">
              <Sparkles size={14} />
              <span className="type-label">
                SMART RACKET FINDER · 5-STEP SPEC MATCH
              </span>
            </div>
            <h2 className="type-heading text-white">
              Unsure which frame suits your game?
            </h2>
            <p className="type-body text-white/65">
              Match your playing level, style, balance preference, shaft flex, and
              budget against our multi-brand badminton racket inventory in under
              30 seconds.
            </p>
          </div>

          <div className="shrink-0">
            <TransitionLink
              href="/racket-finder"
              className="btn-solid-white h-11 px-7 type-label inline-flex items-center gap-2.5"
            >
              <span>Find Your Perfect Racket</span>
              <ArrowRight size={15} />
            </TransitionLink>
          </div>
        </div>
      </div>
    </section>
  );
}
