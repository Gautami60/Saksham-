"use client";

import React, { useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { motion } from "framer-motion";
import { BrandEmblem } from "@/components/BrandEmblem";
import { RightInspectorRail } from "@/components/layout/RightInspectorRail";
import { Sidebar } from "@/components/layout/Sidebar";
import { Topbar } from "@/components/layout/Topbar";
import { useSakshamSession } from "@/hooks/useSakshamSession";
import "./dashboard-theme.css";

/**
 * Subtle dusk-mountain / alpine horizon atmospheric backdrop (video_1.mp4 depth)
 * sitting strictly behind floating frosted glass panels (z-0, pointer-events-none).
 */
function DuskMountainBackdrop() {
  return (
    <div className="fixed inset-0 z-0 pointer-events-none overflow-hidden" aria-hidden="true">
      {/* Twilight slate sky gradient + soft lower horizon haze */}
      <div
        className="absolute inset-0"
        style={{
          background:
            "radial-gradient(ellipse 90% 42% at 52% 76%, rgba(92, 68, 52, 0.16) 0%, rgba(30, 44, 56, 0.14) 38%, transparent 72%), radial-gradient(ellipse 75% 50% at 50% -5%, rgba(28, 48, 66, 0.36) 0%, transparent 68%), linear-gradient(180deg, #0d141b 0%, #131c24 56%, #0b1116 100%)",
        }}
      />
      {/* Ultra-faint atmospheric grid/horizon glow */}
      <div
        className="absolute inset-0 opacity-[0.06]"
        style={{
          backgroundImage:
            "linear-gradient(to right, rgba(255,255,255,0.16) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.16) 1px, transparent 1px)",
          backgroundSize: "72px 72px",
        }}
      />
      {/* 3 layered soft mountain-ridge silhouettes */}
      <svg
        viewBox="0 0 1440 360"
        className="absolute bottom-0 inset-x-0 w-full h-[38vh] min-h-[240px]"
        preserveAspectRatio="none"
      >
        <path
          d="M0,210 L110,165 L235,192 L370,130 L520,178 L675,112 L840,168 L995,126 L1155,172 L1310,142 L1440,185 L1440,360 L0,360 Z"
          fill="#0a0f14"
          opacity="0.72"
        />
        <path
          d="M0,250 L150,212 L310,238 L465,176 L620,224 L795,170 L965,218 L1120,184 L1285,228 L1440,204 L1440,360 L0,360 Z"
          fill="#080c10"
          opacity="0.86"
        />
        <path
          d="M0,295 L195,264 L390,282 L585,244 L780,276 L990,248 L1210,280 L1440,260 L1440,360 L0,360 Z"
          fill="#05080b"
          opacity="0.96"
        />
      </svg>
    </div>
  );
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const { authenticated, authLoading } = useSakshamSession();
  const [inspectorOpen, setInspectorOpen] = useState(false);

  useEffect(() => {
    if (!authLoading && !authenticated) {
      const next = pathname && pathname.startsWith("/") ? `?next=${encodeURIComponent(pathname)}` : "";
      router.replace(`/login${next}`);
    }
  }, [authLoading, authenticated, pathname, router]);

  if (authLoading || !authenticated) {
    return (
      <div className="saksham-workspace min-h-screen flex flex-col items-center justify-center gap-3 relative">
        <DuskMountainBackdrop />
        <div className="relative z-10 flex flex-col items-center gap-3">
          <BrandEmblem size={30} />
          <span className="text-[11px] font-medium text-[#7d8a96] tracking-[0.1em] uppercase">
            {authLoading ? "Verifying server session..." : "Redirecting to sign-in..."}
          </span>
        </div>
      </div>
    );
  }

  return (
    <div className="saksham-workspace min-h-screen flex relative">
      <DuskMountainBackdrop />
      <Sidebar />
      <div className="relative z-10 flex-1 flex flex-col min-w-0">
        <Topbar onOpenInspector={() => setInspectorOpen(true)} />
        <main className="flex-1 p-3.5 sm:p-4 lg:p-5 max-w-[1600px] w-full mx-auto">
          <motion.div
            initial={{ opacity: 0, y: 4 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.2 }}
          >
            {children}
          </motion.div>
        </main>
      </div>
      <RightInspectorRail open={inspectorOpen} onClose={() => setInspectorOpen(false)} />
    </div>
  );
}
