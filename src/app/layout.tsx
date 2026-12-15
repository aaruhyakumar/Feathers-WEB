import type { Metadata } from "next";
import { Inter, Inter_Tight } from "next/font/google";
import "./globals.css";
import { MotionProvider } from "@/providers/MotionProvider";
import { StorefrontChrome } from "@/components/StorefrontChrome";
import { StorefrontFooter } from "@/components/StorefrontFooter";

const interTight = Inter_Tight({
  variable: "--font-inter-tight",
  subsets: ["latin"],
  weight: ["600", "700", "800"],
  style: ["normal", "italic"],
  display: "swap",
});

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  display: "swap",
});

export const metadata: Metadata = {
  title: "FEATHERS BADMINTON — Precision Court Equipment",
  description:
    "Specialist badminton racquets, court shoes, kit bags, apparel, accessories, and tournaments.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${interTight.variable} ${inter.variable}`}>
      <head>
        <link
          rel="preload"
          as="image"
          href="/hero/arena-stadium-bg.jpg"
          fetchPriority="high"
        />
        <link
          rel="preload"
          as="image"
          href="/hero/arena-racket.png"
          fetchPriority="high"
        />
        <link
          rel="preload"
          as="image"
          href="/images/find-your-gear-shuttlecock.png"
          fetchPriority="high"
        />
      </head>
      <body className="bg-white text-black min-h-screen">
        <MotionProvider>
          <StorefrontChrome />
          <main id="main-content">{children}</main>
          <StorefrontFooter />
        </MotionProvider>
      </body>
    </html>
  );
}
