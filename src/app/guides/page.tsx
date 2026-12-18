import type { Metadata } from "next";
import { GuidesHubClient } from "@/components/GuidesHubClient";
import { JsonLdScript } from "@/components/JsonLdScript";
import { BUYING_GUIDES } from "@/data/guides";
import {
  buildBreadcrumbJsonLd,
  buildGuidesCollectionJsonLd,
  getGuidesIndexMetadata,
} from "@/lib/seo";

export const metadata: Metadata = getGuidesIndexMetadata();

export default function GuidesPage() {
  return (
    <div
      data-theme="light"
      className="min-h-screen bg-white text-[#111C28] pt-[144px] sm:pt-[140px] pb-20"
    >
      <JsonLdScript
        data={[
          buildBreadcrumbJsonLd([
            { name: "Home", path: "/" },
            { name: "Buying Guides", path: "/guides" },
          ]),
          buildGuidesCollectionJsonLd(BUYING_GUIDES),
        ]}
      />
      <GuidesHubClient />
    </div>
  );
}
