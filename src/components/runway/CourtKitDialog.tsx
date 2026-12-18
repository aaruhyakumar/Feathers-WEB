"use client";

import React, { useEffect, useMemo } from "react";
import Image from "next/image";
import { AnimatePresence, motion } from "motion/react";
import { ArrowRight, Minus, Plus, ShoppingBag, Trash2, X } from "lucide-react";
import { MOTION } from "@/config/site";
import { formatINR } from "@/data/products";
import { getBagItemSignature, useMotionContext } from "@/providers/MotionProvider";
import { TransitionLink } from "@/components/TransitionLink";

interface CourtKitDialogProps {
  open: boolean;
  onClose: () => void;
  onNotify: (message: string) => void;
}

export function CourtKitDialog({ open, onClose, onNotify }: CourtKitDialogProps) {
  const {
    reducedMotion,
    bagItems,
    cartCount,
    updateBagQuantity,
    removeFromBag,
    acquireScrollLock,
  } = useMotionContext();
  const onCloseRef = React.useRef(onClose);

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    if (!open) return;
    const prevFocused = document.activeElement as HTMLElement | null;
    const prevHtmlOverflow = document.documentElement.style.overflow;
    const prevBodyOverflow = document.body.style.overflow;
    document.documentElement.style.overflow = "hidden";
    document.body.style.overflow = "hidden";
    const releaseScrollLock = acquireScrollLock();

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onCloseRef.current();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      releaseScrollLock();
      document.documentElement.style.overflow = prevHtmlOverflow;
      document.body.style.overflow = prevBodyOverflow;
      prevFocused?.focus?.();
    };
  }, [open, acquireScrollLock]);

  const subtotal = useMemo(
    () => bagItems.reduce((sum, item) => sum + item.price * item.quantity, 0),
    [bagItems]
  );

  return (
    <AnimatePresence>
      {open && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Your Court Kit"
          className="fixed inset-0 z-[95] flex justify-end"
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 0.78 }}
            exit={{ opacity: 0 }}
            transition={{
              duration: reducedMotion ? 0.05 : MOTION.durations.micro,
              ease: MOTION.easeMotion,
            }}
            onClick={onClose}
            className="fixed inset-0 bg-black"
          />

          <motion.aside
            initial={reducedMotion ? { opacity: 0 } : { x: "100%" }}
            animate={reducedMotion ? { opacity: 1 } : { x: "0%" }}
            exit={reducedMotion ? { opacity: 0 } : { x: "100%" }}
            transition={{
              duration: reducedMotion ? 0.05 : MOTION.durations.cartDrawer,
              ease: MOTION.easeMotion,
            }}
            className="relative z-10 w-full max-w-[460px] h-full bg-[#090A0D] text-white border-l border-white/20 p-6 sm:p-8 flex flex-col justify-between overflow-y-auto"
          >
            <div>
              {/* Header */}
              <div className="flex items-center justify-between border-b border-white/15 pb-5">
                <div>
                  <span className="type-label text-white/55 block mb-1">
                    {cartCount} {cartCount === 1 ? "ITEM" : "ITEMS"} SELECTED
                  </span>
                  <h3 className="type-heading text-[28px] text-white">
                    Your Court Kit
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Close Your Court Kit"
                  className="w-10 h-10 rounded-full border border-white/25 flex items-center justify-center text-white hover:bg-white hover:text-black transition-colors"
                >
                  <X size={18} strokeWidth={1.75} />
                </button>
              </div>

              {/* Items List or Empty State */}
              {bagItems.length === 0 ? (
                <div className="py-16 text-center flex flex-col items-center gap-4">
                  <div className="w-14 h-14 rounded-full border border-white/20 bg-white/5 flex items-center justify-center">
                    <ShoppingBag size={22} className="text-white/60" />
                  </div>
                  <p className="type-body text-white/80">
                    Your court kit is currently empty.
                  </p>
                  <p className="text-xs text-white/50 max-w-[260px]">
                    Select a racket, court shoe, or essential from the 3D runway
                    to assemble your kit.
                  </p>
                </div>
              ) : (
                <ul className="divide-y divide-white/10 mt-2">
                  {bagItems.map((item, index) => (
                    <li
                      key={getBagItemSignature(item)}
                      className="py-5 flex gap-4 items-center"
                    >
                      <div className="w-12 h-14 rounded-lg bg-white/[0.04] border border-white/15 flex items-center justify-center p-1.5 shrink-0 overflow-hidden">
                        {item.image ? (
                          <Image
                            src={item.image}
                            alt={item.name}
                            width={56}
                            height={56}
                            sizes="56px"
                            quality={75}
                            className="max-h-[84%] max-w-[84%] w-auto h-auto object-contain"
                          />
                        ) : (
                          <ShoppingBag size={18} className="text-white/40" />
                        )}
                      </div>

                      <div className="flex-1 min-w-0">
                        <span className="font-mono text-[10px] tracking-[0.16em] uppercase text-white/50 block">
                          {item.brand}
                        </span>
                        <h4 className="font-semibold text-sm text-white truncate mt-0.5">
                          {item.name}
                        </h4>
                        <p className="font-mono text-[11px] text-white/65 mt-1">
                          {item.colour} · {item.size}
                        </p>
                        {item.stringing && item.stringing.mode === "custom" && (
                          <p className="font-mono text-[10px] text-white/75 mt-1">
                            {item.stringing.stringName}
                            {item.stringing.tensionLbs
                              ? ` · ${item.stringing.tensionLbs} lbs`
                              : ""}
                          </p>
                        )}

                        <div className="flex items-center justify-between mt-3">
                          <div className="inline-flex items-center border border-white/20 rounded-full">
                            <button
                              type="button"
                              aria-label={`Decrease quantity of ${item.name}`}
                              onClick={() =>
                                updateBagQuantity(index, item.quantity - 1)
                              }
                              className="w-7 h-7 flex items-center justify-center text-white/80 hover:text-white"
                            >
                              <Minus size={12} />
                            </button>
                            <span className="font-mono text-xs px-2.5">
                              {item.quantity}
                            </span>
                            <button
                              type="button"
                              aria-label={`Increase quantity of ${item.name}`}
                              onClick={() =>
                                updateBagQuantity(index, item.quantity + 1)
                              }
                              className="w-7 h-7 flex items-center justify-center text-white/80 hover:text-white"
                            >
                              <Plus size={12} />
                            </button>
                          </div>

                          <div className="flex items-center gap-3">
                            <span className="font-mono text-xs text-white">
                              {formatINR(item.price * item.quantity)}
                            </span>
                            <button
                              type="button"
                              aria-label={`Remove ${item.name}`}
                              onClick={() => {
                                removeFromBag(index);
                                onNotify(`Removed ${item.name} from Your Court Kit`);
                              }}
                              className="p-1.5 text-white/45 hover:text-white transition-colors"
                            >
                              <Trash2 size={14} />
                            </button>
                          </div>
                        </div>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            {/* Footer Subtotal & Actions */}
            <div className="border-t border-white/15 pt-5 mt-6 flex flex-col gap-4">
              <div className="flex items-center justify-between">
                <span className="type-label text-white/60">Subtotal</span>
                <span className="font-mono text-lg font-semibold text-white">
                  {formatINR(subtotal)}
                </span>
              </div>

              {bagItems.length > 0 && (
                <TransitionLink
                  href="/cart"
                  onClick={onClose}
                  className="btn-solid-white w-full py-3.5 px-6 flex items-center justify-center gap-2 type-label"
                >
                  <span>Proceed to Checkout</span>
                  <ArrowRight size={15} />
                </TransitionLink>
              )}
            </div>
          </motion.aside>
        </div>
      )}
    </AnimatePresence>
  );
}
