"use client";

import React, { useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";
import { motion } from "framer-motion";
import { BrandEmblem } from "@/components/BrandEmblem";
import { Sidebar } from "@/components/layout/Sidebar";
import { Topbar } from "@/components/layout/Topbar";
import { useSakshamSession } from "@/hooks/useSakshamSession";

export function AppShell({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const { authenticated, authLoading } = useSakshamSession();

  useEffect(() => {
    if (!authLoading && !authenticated) {
      const next = pathname && pathname.startsWith("/") ? `?next=${encodeURIComponent(pathname)}` : "";
      router.replace(`/login${next}`);
    }
  }, [authLoading, authenticated, pathname, router]);

  if (authLoading || !authenticated) {
    return (
      <div className="min-h-screen bg-[#080B08] text-[#F1F2E9] flex flex-col items-center justify-center gap-3">
        <BrandEmblem size={42} animated />
        <span className="font-mono text-xs text-[#92998B] tracking-widest uppercase">
          {authLoading ? "Verifying server session..." : "Redirecting to sign-in..."}
        </span>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex bg-[#080B08] text-[#F1F2E9]">
      <Sidebar />
      <div className="flex-1 flex flex-col min-w-0">
        <Topbar />
        <main className="flex-1 p-4 sm:p-6 lg:p-7 max-w-[1600px] w-full mx-auto">
          <motion.div
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.22 }}
          >
            {children}
          </motion.div>
        </main>
      </div>
    </div>
  );
}
