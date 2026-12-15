import { Suspense } from "react";
import { CollectionClient } from "@/components/CollectionClient";

export function generateStaticParams() {
  return [
    { slug: "racquets" },
    { slug: "shoes" },
    { slug: "bags" },
    { slug: "apparel" },
    { slug: "accessories" },
  ];
}

async function CollectionContent({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  return <CollectionClient slug={slug} />;
}

export default function CollectionPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  return (
    <div
      data-theme="light"
      className="min-h-screen bg-white text-black pt-[96px] pb-16"
    >
      <Suspense
        fallback={
          <div className="site-container type-label">LOADING COLLECTION...</div>
        }
      >
        <CollectionContent params={params} />
      </Suspense>
    </div>
  );
}
