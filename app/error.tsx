"use client";

import React from "react";
import { BrandEmblem } from "@/components/BrandEmblem";

export default function GlobalError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="min-h-screen bg-[#080B08] text-[#F1F2E9] flex flex-col items-center justify-center p-6 text-center space-y-5">
      <BrandEmblem size={44} animated={false} />
      <div className="space-y-2 max-w-md">
        <h1 className="font-display text-2xl font-semibold">Something went wrong</h1>
        <p className="text-sm text-[#92998B]">
          An unexpected error occurred while rendering this view. No sensitive data was displayed.
        </p>
      </div>
      <button
        type="button"
        onClick={() => reset()}
        className="px-4 py-2 rounded-lg bg-[#B4D477] hover:bg-[#c5e28d] text-[#080B08] font-medium text-sm cursor-pointer"
      >
        Try Again
      </button>
    </div>
  );
}
