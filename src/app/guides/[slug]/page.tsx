import { Suspense } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { GuideArticleView } from "@/components/GuideArticleView";
import { JsonLdScript } from "@/components/JsonLdScript";
import { BUYING_GUIDES, getGuideBySlug } from "@/data/guides";
import {
  buildBreadcrumbJsonLd,
  buildFaqJsonLd,
  buildGuideArticleJsonLd,
  getGuideArticleMetadata,
} from "@/lib/seo";

export function generateStaticParams() {
  return BUYING_GUIDES.map((g) => ({ slug: g.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const guide = getGuideBySlug(slug);
  if (!guide) {
    return {
      title: "Buying Guide Not Found | FEATHERS",
      description:
        "Browse Feathers Badminton equipment buying guides for rackets, court shoes, bags, and accessories.",
      robots: { index: false, follow: false },
    };
  }
  return getGuideArticleMetadata(guide);
}

async function GuideContent({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const guide = getGuideBySlug(slug);
  if (!guide) {
    notFound();
  }

  return (
    <>
      <JsonLdScript
        data={[
          buildBreadcrumbJsonLd([
            { name: "Home", path: "/" },
            { name: "Buying Guides", path: "/guides" },
            { name: guide.title, path: `/guides/${guide.slug}` },
          ]),
          buildGuideArticleJsonLd(guide),
          ...(guide.faqs.length > 0 ? [buildFaqJsonLd(guide.faqs)] : []),
        ]}
      />
      <GuideArticleView guide={guide} />
    </>
  );
}

export default function GuideArticlePage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  return (
    <div
      data-theme="light"
      className="min-h-screen bg-white text-[#111C28] pt-[148px] sm:pt-[152px] md:pt-[144px] pb-20"
    >
      <Suspense
        fallback={
          <div className="site-container max-w-[1120px] py-10 text-[13px] font-medium text-[#475569]">
            Loading buying guide...
          </div>
        }
      >
        <GuideContent params={params} />
      </Suspense>
    </div>
  );
}
