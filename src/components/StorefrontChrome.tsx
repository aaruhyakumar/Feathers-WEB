"use client";

import React, { Suspense, useEffect } from "react";
import dynamic from "next/dynamic";
import { usePathname } from "next/navigation";
import { Header } from "@/components/Header";
import { PageTransition } from "@/components/PageTransition";
import { ScrollProgress } from "@/components/ScrollProgress";
import { useMotionContext } from "@/providers/MotionProvider";

const CustomCursor = dynamic(
  () => import("@/components/CustomCursor").then((m) => m.CustomCursor),
  { ssr: false }
);
const Preloader = dynamic(
  () => import("@/components/Preloader").then((m) => m.Preloader),
  { ssr: false }
);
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
    if (isAdminRoute) {
      setPreloaderDone(true);
      document.documentElement.classList.remove("has-custom-cursor");
    }
  }, [isAdminRoute, setPreloaderDone]);

  if (isAdminRoute) {
    return null;
  }

  return (
    <>
      <Preloader />
      <PageTransition />
      <ScrollProgress />
      <GrainOverlay />
      <ClickSpark />
      <CustomCursor />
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
