"use client";

import React, { useEffect } from "react";
import { AnimatePresence, motion } from "motion/react";
import { ArrowRight, Plus, Trash2, X } from "lucide-react";
import { MOTION } from "@/config/site";
import { Product, formatINR } from "@/data/products";
import { useMotionContext } from "@/providers/MotionProvider";
import { TransitionLink } from "@/components/TransitionLink";
import { AccessoryArtwork } from "@/components/AccessoryArtwork";
import { FilterableProduct } from "@/lib/collectionFilter";

interface CollectionCompareModalProps {
  open: boolean;
  items: FilterableProduct[];
  catalogProducts: Product[];
  onClose: () => void;
  onRemove: (slug: string) => void;
  onClear: () => void;
}

export function CollectionCompareModal({
  open,
  items,
  catalogProducts,
  onClose,
  onRemove,
  onClear,
}: CollectionCompareModalProps) {
  const { reducedMotion, addToBag } = useMotionContext();

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  return (
    <AnimatePresence>
      {open && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Compare badminton equipment"
          className="fixed inset-0 z-[92] flex items-center justify-center p-3 sm:p-6"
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

          <motion.div
            initial={
              reducedMotion ? { opacity: 0 } : { opacity: 0, y: 20, scale: 0.97 }
            }
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={
              reducedMotion ? { opacity: 0 } : { opacity: 0, y: 12, scale: 0.97 }
            }
            transition={{
              duration: reducedMotion ? 0.05 : 0.3,
              ease: MOTION.easeMotion,
            }}
            className="relative z-10 w-full max-w-[1140px] max-h-[90vh] bg-white text-black border border-black rounded-[28px] overflow-hidden flex flex-col"
          >
            {/* Header */}
            <div className="px-6 py-5 border-b border-black flex items-center justify-between gap-4">
              <div>
                <span className="type-label text-black/60 block">
                  SIDE-BY-SIDE SPECIFICATION MATRIX
                </span>
                <h3 className="type-heading text-[24px] sm:text-[28px]">
                  Compare Gear ({items.length}/4)
                </h3>
              </div>

              <div className="flex items-center gap-3">
                {items.length > 0 && (
                  <button
                    type="button"
                    onClick={onClear}
                    className="type-label px-4 py-2 rounded-full border border-black/25 hover:border-black transition-colors"
                  >
                    Clear All
                  </button>
                )}
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Close comparison"
                  className="w-10 h-10 rounded-full border border-black flex items-center justify-center hover:bg-black hover:text-white transition-colors"
                >
                  <X size={18} strokeWidth={1.75} />
                </button>
              </div>
            </div>

            {/* Body */}
            <div className="p-6 overflow-auto">
              {items.length === 0 ? (
                <div className="py-16 text-center space-y-3">
                  <p className="type-heading text-[22px]">NO ITEMS SELECTED</p>
                  <p className="type-body text-black/65">
                    Select &ldquo;Compare&rdquo; on up to 4 products to benchmark specs side by side.
                  </p>
                </div>
              ) : (
                <div className="min-w-[640px]">
                  <table className="w-full border-collapse text-left">
                    <thead>
                      <tr className="border-b border-black/15">
                        <th className="w-40 py-3 pr-4 align-top type-label text-black/55">
                          Product
                        </th>
                        {items.map((item) => {
                          const catProd = catalogProducts.find(
                            (p) => p.slug === item.slug
                          );
                          const priceInr = Math.round(item.pricePaise / 100);
                          const compareInr =
                            item.compareAtPricePaise &&
                            item.compareAtPricePaise > item.pricePaise
                              ? Math.round(item.compareAtPricePaise / 100)
                              : null;

                          return (
                            <th
                              key={item.slug}
                              className="p-3 align-top min-w-[200px] border-l border-black/10"
                            >
                              <div className="flex items-start justify-between gap-2 mb-3">
                                <span className="type-label text-black/60">
                                  {item.brand} · {item.series}
                                </span>
                                <button
                                  type="button"
                                  aria-label={`Remove ${item.name} from comparison`}
                                  onClick={() => onRemove(item.slug)}
                                  className="p-1.5 rounded-full border border-black/20 hover:border-black"
                                >
                                  <Trash2 size={12} />
                                </button>
                              </div>

                              <TransitionLink
                                href={`/products/${item.slug}`}
                                onClick={onClose}
                                className="block h-[140px] border border-black/15 rounded-2xl p-3 bg-[#F8F9FB] flex items-center justify-center mb-3"
                              >
                                {catProd ? (
                                  <AccessoryArtwork
                                    product={catProd}
                                    className="max-h-full max-w-full"
                                  />
                                ) : item.images[0] ? (
                                  // eslint-disable-next-line @next/next/no-img-element
                                  <img
                                    src={item.images[0]}
                                    alt={item.name}
                                    className="max-h-full max-w-full object-contain"
                                  />
                                ) : null}
                              </TransitionLink>

                              <TransitionLink
                                href={`/products/${item.slug}`}
                                onClick={onClose}
                                className="font-semibold text-base block hover:underline"
                              >
                                {item.name}
                              </TransitionLink>

                              <div className="flex items-baseline gap-2 mt-1">
                                <span className="font-mono text-sm font-semibold">
                                  {formatINR(priceInr)}
                                </span>
                                {compareInr && (
                                  <span className="font-mono text-xs text-black/45 line-through">
                                    {formatINR(compareInr)}
                                  </span>
                                )}
                              </div>
                            </th>
                          );
                        })}
                      </tr>
                    </thead>

                    <tbody className="divide-y divide-black/10 text-sm">
                      <tr>
                        <td className="py-3 pr-4 type-label text-black/55">
                          Availability
                        </td>
                        {items.map((item) => (
                          <td
                            key={item.slug}
                            className="p-3 border-l border-black/10 font-mono text-xs"
                          >
                            {item.inStock
                              ? `${item.totalAvailable} in stock`
                              : "Sold out"}
                          </td>
                        ))}
                      </tr>

                      <tr>
                        <td className="py-3 pr-4 type-label text-black/55">
                          Weight / Spec
                        </td>
                        {items.map((item) => (
                          <td
                            key={item.slug}
                            className="p-3 border-l border-black/10 font-medium"
                          >
                            {item.specs.weight}
                          </td>
                        ))}
                      </tr>

                      <tr>
                        <td className="py-3 pr-4 type-label text-black/55">
                          Balance / Profile
                        </td>
                        {items.map((item) => (
                          <td
                            key={item.slug}
                            className="p-3 border-l border-black/10 font-medium"
                          >
                            {item.specs.balance}
                          </td>
                        ))}
                      </tr>

                      <tr>
                        <td className="py-3 pr-4 type-label text-black/55">
                          Flex / Construction
                        </td>
                        {items.map((item) => (
                          <td
                            key={item.slug}
                            className="p-3 border-l border-black/10 font-medium"
                          >
                            {item.specs.flex}
                          </td>
                        ))}
                      </tr>

                      <tr>
                        <td className="py-3 pr-4 type-label text-black/55">
                          Player Level
                        </td>
                        {items.map((item) => (
                          <td
                            key={item.slug}
                            className="p-3 border-l border-black/10 font-medium"
                          >
                            {item.specs.level}
                          </td>
                        ))}
                      </tr>

                      {items.some((i) => i.specs.playStyle) && (
                        <tr>
                          <td className="py-3 pr-4 type-label text-black/55">
                            Play Style
                          </td>
                          {items.map((item) => (
                            <td
                              key={item.slug}
                              className="p-3 border-l border-black/10 font-medium"
                            >
                              {item.specs.playStyle || "—"}
                            </td>
                          ))}
                        </tr>
                      )}

                      <tr>
                        <td className="py-3 pr-4 type-label text-black/55">
                          Available Options
                        </td>
                        {items.map((item) => {
                          const sizes = Array.from(
                            new Set(
                              item.variants
                                .filter((v) => v.inStock)
                                .map((v) => v.sizeLabel)
                            )
                          );
                          return (
                            <td
                              key={item.slug}
                              className="p-3 border-l border-black/10 font-mono text-xs text-black/75"
                            >
                              {sizes.length ? sizes.join(", ") : "Out of stock"}
                            </td>
                          );
                        })}
                      </tr>

                      <tr>
                        <td className="py-4 pr-4 type-label text-black/55">
                          Actions
                        </td>
                        {items.map((item) => {
                          const firstAvailable =
                            item.variants.find((v) => v.inStock) ??
                            item.variants[0];
                          const catProd = catalogProducts.find(
                            (p) => p.slug === item.slug
                          );
                          return (
                            <td
                              key={item.slug}
                              className="p-3 border-l border-black/10"
                            >
                              <div className="flex flex-col gap-2">
                                <button
                                  type="button"
                                  disabled={!item.inStock || !firstAvailable}
                                  onClick={() => {
                                    if (!firstAvailable) return;
                                    addToBag({
                                      slug: item.slug,
                                      sku: firstAvailable.sku,
                                      name: item.name,
                                      brand: item.brand,
                                      price: Math.round(
                                        firstAvailable.pricePaise / 100
                                      ),
                                      image:
                                        catProd?.front || item.images[0] || "",
                                      size: firstAvailable.sizeLabel,
                                      colour: firstAvailable.colourName,
                                      quantity: 1,
                                    });
                                  }}
                                  className="btn-solid-black py-2.5 px-4 type-label inline-flex items-center justify-center gap-1.5 disabled:opacity-40"
                                >
                                  <Plus size={13} />
                                  <span>Add to Bag</span>
                                </button>
                                <TransitionLink
                                  href={`/products/${item.slug}`}
                                  onClick={onClose}
                                  className="type-label py-2 inline-flex items-center justify-center gap-1.5 border border-black rounded-full hover:bg-black hover:text-white transition-colors"
                                >
                                  <span>Details</span>
                                  <ArrowRight size={13} />
                                </TransitionLink>
                              </div>
                            </td>
                          );
                        })}
                      </tr>
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
