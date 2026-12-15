import type { Metadata } from "next";
import { Inter, Inter_Tight } from "next/font/google";
import "./globals.css";
import { MotionProvider } from "@/providers/MotionProvider";
import { StorefrontChrome } from "@/components/StorefrontChrome";
import { StorefrontFooter } from "@/components/StorefrontFooter";
import { JsonLdScript } from "@/components/JsonLdScript";
import {
  buildOrganizationJsonLd,
  buildWebSiteJsonLd,
  getHomeMetadata,
  SITE_URL,
} from "@/lib/seo";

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

const defaultMeta = getHomeMetadata();

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: defaultMeta.title,
  description: defaultMeta.description,
  keywords: defaultMeta.keywords,
  openGraph: defaultMeta.openGraph,
  twitter: defaultMeta.twitter,
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${interTight.variable} ${inter.variable}`}>
      <body className="bg-white text-black min-h-screen">
        <JsonLdScript
          data={[buildOrganizationJsonLd(), buildWebSiteJsonLd()]}
        />
        <MotionProvider>
          <StorefrontChrome />
          <main id="main-content">{children}</main>
          <StorefrontFooter />
        </MotionProvider>
      </body>
    </html>
  );
}
