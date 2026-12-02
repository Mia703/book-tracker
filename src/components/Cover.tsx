"use client";

import { useState } from "react";
import { cn } from "@/lib/utils";

/** Placeholder cover colours. White text is at least 5.4:1 on each. */
const COVER_COLOURS = [
  "#3a0a1e",
  "#9a3412",
  "#1e40af",
  "#3f6212",
  "#0f766e",
  "#9d174d",
  "#1e3a8a",
  "#374151",
  "#854d0e",
  "#57534e",
];

function colourFor(title: string) {
  let hash = 0;
  for (const char of title) hash = (hash * 31 + char.charCodeAt(0)) >>> 0;
  return COVER_COLOURS[hash % COVER_COLOURS.length];
}

type CoverProps = {
  title: string;
  image: string | null;
  className?: string;
  /** Show the title on the placeholder (for larger covers). */
  showTitle?: boolean;
};

/**
 * A book cover: the real image when there is one, otherwise a coloured
 * placeholder. Decorative, because the title is always shown next to it.
 */
export default function Cover({ title, image, className, showTitle = false }: CoverProps) {
  const [failed, setFailed] = useState<string | null>(null);
  const useImage = image && failed !== image;

  return (
    <div
      aria-hidden="true"
      className={cn(
        "relative aspect-[2/3] shrink-0 overflow-hidden rounded-[2px_4px_4px_2px] border-l-4 border-black/30 shadow-sm",
        className,
      )}
      style={{ backgroundColor: colourFor(title) }}
    >
      {useImage ? (
        // Covers come from any website, so a plain <img> is used rather than next/image.
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={image}
          alt=""
          loading="lazy"
          referrerPolicy="no-referrer"
          className="absolute inset-0 h-full w-full object-cover"
          onError={() => setFailed(image)}
        />
      ) : (
        showTitle && (
          <span className="absolute inset-x-2 bottom-2 line-clamp-4 text-xs leading-tight font-medium text-white">
            {title}
          </span>
        )
      )}
    </div>
  );
}
