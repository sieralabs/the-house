"use client";

import { useState } from "react";

export function TokenAvatar({
  symbol,
  logoUrl,
  index = 0,
  size = "md",
}: {
  symbol: string;
  logoUrl?: string | null;
  index?: number;
  size?: "sm" | "md" | "lg";
}) {
  const [failed, setFailed] = useState(false);
  const toneClass = index % 3 === 1 ? " tone-1" : index % 3 === 2 ? " tone-2" : "";
  const sizeClass =
    size === "lg" ? " token-mark-lg" : size === "sm" ? " token-mark-sm" : "";
  const showImage = Boolean(logoUrl && logoUrl.startsWith("https://") && !failed);

  return (
    <div
      className={`token-mark${showImage ? " has-logo" : toneClass}${sizeClass}`}
      aria-hidden="true"
    >
      {showImage ? (
        /* eslint-disable-next-line @next/next/no-img-element */
        <img
          src={logoUrl!}
          alt=""
          loading="lazy"
          decoding="async"
          referrerPolicy="no-referrer"
          onError={() => setFailed(true)}
        />
      ) : (
        symbol.slice(0, 1).toUpperCase()
      )}
    </div>
  );
}
