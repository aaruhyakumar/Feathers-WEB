"use client";

import React, { useState } from "react";
import { ChevronDown } from "lucide-react";

export interface FaqAccordionItem {
  question: string;
  answer: string;
}

export function GuideFaqAccordion({ items }: { items: FaqAccordionItem[] }) {
  const [openIdx, setOpenIdx] = useState<number | null>(0);

  if (!items.length) return null;

  return (
    <div className="rounded-2xl border border-[#111C28]/12 bg-white divide-y divide-[#111C28]/10 overflow-hidden">
      {items.map((faq, idx) => {
        const isOpen = openIdx === idx;
        const panelId = `faq-panel-${idx}`;
        const buttonId = `faq-trigger-${idx}`;
        return (
          <div key={faq.question}>
            <button
              id={buttonId}
              type="button"
              aria-expanded={isOpen}
              aria-controls={panelId}
              onClick={() => setOpenIdx((curr) => (curr === idx ? null : idx))}
              className="w-full text-left px-5 py-4 flex items-center justify-between gap-4 hover:bg-[#F7F8FA] transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#162332]"
            >
              <span className="text-[15px] sm:text-[15.5px] font-semibold text-[#111C28]">
                {faq.question}
              </span>
              <ChevronDown
                size={16}
                className={`shrink-0 text-[#475569] transition-transform duration-200 ${
                  isOpen ? "rotate-180 text-[#111C28]" : ""
                }`}
                aria-hidden="true"
              />
            </button>
            {isOpen && (
              <div
                id={panelId}
                role="region"
                aria-labelledby={buttonId}
                className="px-5 pb-5 pt-1 text-[14px] text-[#475569] leading-relaxed bg-[#F7F8FA]/50"
              >
                {faq.answer}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
