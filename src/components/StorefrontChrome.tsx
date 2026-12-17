"use client";

import React, { Suspense, useEffect } from "react";
import dynamic from "next/dynamic";
import { usePathname } from "next/navigation";
import { Header } from "@/components/Header";
import { PageTransition } from "@/components/PageTransition";
import { ScrollProgress } from "@/components/ScrollProgress";
import { useMotionContext } from "@/providers/MotionProvider";

const GrainOverlay = dynamic(
  () => import("@/components/GrainOverlay").then((m) => m.GrainOverlay),
  { ssr: false }
);
const ClickSpark = dynamic(
  () =>
    import("@/components/reactbits/ClickSpark").then((m) => m.ClickSpark),
  { ssr: false }
);

function ChromeInner() {
  const pathname = usePathname();
  const isAdminRoute = pathname?.startsWith("/admin") ?? false;
  const { setPreloaderDone } = useMotionContext();

  useEffect(() => {
    document.documentElement.classList.remove("has-custom-cursor");
    if (isAdminRoute) {
      setPreloaderDone(true);
    }
  }, [isAdminRoute, setPreloaderDone]);

  if (isAdminRoute) {
    return null;
  }

  return (
    <>
      <PageTransition />
      <ScrollProgress />
      <GrainOverlay />
      <ClickSpark />
      <Header />
    </>
  );
}

export function StorefrontChrome() {
  return (
    <Suspense fallback={null}>
      <ChromeInner />
    </Suspense>
  );
}
