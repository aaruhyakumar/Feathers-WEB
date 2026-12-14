"use client";

import React from "react";
import { ArrowRight, Layers } from "lucide-react";
import { TransitionLink } from "@/components/TransitionLink";

export function CourtKitEntry() {
  return (
    <section
      id="court-kit-builder-entry"
      data-theme="dark"
      className="relative w-full bg-[#060709] text-white border-t border-white/12 py-12 lg:py-16"
    >
      <div className="site-container">
        <div className="rounded-[24px] border border-white/12 bg-[#0B0C10] p-7 sm:p-10 lg:px-12 lg:py-10 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6">
          <div className="max-w-2xl space-y-2.5">
            <div className="inline-flex items-center gap-2 text-white/55">
              <Layers size={14} />
              <span className="type-label">
                SMART COURT KIT BUILDER · LIVE INVENTORY &amp; PRICING
              </span>
            </div>
            <h2 className="type-heading text-white">
              Assemble a Complete Court Kit.
            </h2>
            <p className="type-body text-white/65">
              Choose Beginner, Tournament, or Custom mode to bundle rackets,
              footwear, kit bags, strings, grips, and shuttles with one-click bag
              checkout.
            </p>
          </div>

          <div className="shrink-0">
            <TransitionLink
              href="/court-kit-builder"
              className="btn-solid-white h-11 px-7 type-label inline-flex items-center gap-2.5"
            >
              <span>Build Your Court Kit</span>
              <ArrowRight size={15} />
            </TransitionLink>
          </div>
        </div>
      </div>
    </section>
  );
}
