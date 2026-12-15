import React from "react";

export function JsonLdScript({
  data,
}: {
  data: Record<string, unknown> | Array<Record<string, unknown>>;
}) {
  const items = Array.isArray(data) ? data : [data];
  return (
    <>
      {items.map((item, idx) => {
        const serialized = JSON.stringify(item).replace(/</g, "\\u003c");
        return (
          <script
            key={idx}
            type="application/ld+json"
            dangerouslySetInnerHTML={{ __html: serialized }}
          />
        );
      })}
    </>
  );
}

