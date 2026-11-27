"use client";

import React from "react";
import { cn } from "@/lib/utils";

interface BrandEmblemProps {
  size?: number;
  animated?: boolean;
  className?: string;
}

export function BrandEmblem({ size = 36, animated = true, className }: BrandEmblemProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={cn("shrink-0", className)}
      aria-label="SAKSHAM Emblem"
    >
      {/* Outer protective horizon ring */}
      <circle
        cx="32"
        cy="32"
        r="28"
        stroke="rgba(180, 195, 155, 0.24)"
        strokeWidth="1"
        strokeDasharray="4 4"
        className={animated ? "origin-center animate-[spin_28s_linear_infinite]" : ""}
      />
      {/* Tactical octagon contour (institutional resilience) */}
      <polygon
        points="32,8 49,15 56,32 49,49 32,56 15,49 8,32 15,15"
        stroke="#8B9B62"
        strokeWidth="1.25"
        fill="rgba(16, 21, 16, 0.72)"
      />
      {/* Inner human-centric triad / shield geometry */}
      <path
        d="M32 14L46 22V35C46 43.2 39.8 49.6 32 52C24.2 49.6 18 43.2 18 35V22L32 14Z"
        stroke="#B4D477"
        strokeWidth="1.4"
        strokeOpacity="0.85"
        fill="rgba(101, 116, 74, 0.14)"
      />
      {/* Connected intelligence core */}
      <circle cx="32" cy="31" r="6" stroke="#C2B99B" strokeWidth="1.3" />
      <circle cx="32" cy="31" r="2.2" fill="#B4D477" />
      {/* Cardinal precision ticks */}
      <line x1="32" y1="18" x2="32" y2="23" stroke="#B4D477" strokeWidth="1.2" />
      <line x1="32" y1="39" x2="32" y2="44" stroke="#8B9B62" strokeWidth="1.2" />
      <line x1="21" y1="31" x2="25" y2="31" stroke="#8B9B62" strokeWidth="1.2" />
      <line x1="39" y1="31" x2="43" y2="31" stroke="#8B9B62" strokeWidth="1.2" />
    </svg>
  );
}

export function BrandWordmark({
  compact = false,
  animated = true,
}: {
  compact?: boolean;
  animated?: boolean;
}) {
  return (
    <div className="flex items-center gap-3 select-none">
      <BrandEmblem size={compact ? 30 : 38} animated={animated} />
      <div className="flex flex-col leading-none">
        <span className="font-display text-sm sm:text-base font-semibold tracking-[0.22em] text-[#F1F2E9]">
          SAKSHAM
        </span>
        {!compact && (
          <span className="font-mono text-[9px] tracking-[0.16em] text-[#92998B] mt-1 uppercase">
            Personnel Resilience &amp; Welfare Intelligence
          </span>
        )}
      </div>
    </div>
  );
}

