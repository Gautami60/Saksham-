"use client";

import React from "react";
import { cn } from "@/lib/utils";

interface BrandEmblemProps {
  size?: number;
  animated?: boolean;
  className?: string;
}

/**
 * Minimal terrain-contour identity mark (three elevation horizon arcs).
 * No shields, glowing circles, or military insignia.
 */
export function BrandEmblem({ size = 28, className }: BrandEmblemProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 32 32"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={cn("shrink-0", className)}
      aria-hidden="true"
    >
      <path d="M3 22.5C9.5 14 14.5 11.5 19.5 14.5C23.5 17 26.2 14.2 29 10.5" stroke="#8EC97A" strokeWidth="1.75" strokeLinecap="round" />
      <path d="M3 16.5C8.8 10 14.5 7 20 10C23.8 12.2 26.4 9.6 29 6.5" stroke="#3F7D63" strokeWidth="1.4" strokeLinecap="round" />
      <path d="M3 27.5C10 21.5 15 19 20.5 21.2C24.2 22.7 26.8 20.4 29 17.5" stroke="#929D97" strokeWidth="1.2" strokeLinecap="round" strokeOpacity="0.65" />
    </svg>
  );
}

export function BrandWordmark({
  compact = false,
}: {
  compact?: boolean;
  animated?: boolean;
}) {
  return (
    <div className="flex items-center gap-2.5 select-none">
      <BrandEmblem size={compact ? 22 : 25} />
      <span className="font-display text-[15px] font-semibold tracking-[0.18em] text-[#ECEEE8] leading-none">
        SAKSHAM
      </span>
    </div>
  );
}
