"use client";

import React, { useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";
import { motion } from "framer-motion";
import { BrandEmblem } from "@/components/BrandEmblem";
import { Sidebar } from "@/components/layout/Sidebar";
import { Topbar } from "@/components/layout/Topbar";
import { useSakshamSession } from "@/hooks/useSakshamSession";
import "./dashboard-theme.css";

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
      <div className="saksham-workspace min-h-screen flex flex-col items-center justify-center gap-3">
        <BrandEmblem size={34} />
        <span className="font-mono text-xs text-[#7f8b96] tracking-wider uppercase">
          {authLoading ? "Verifying server session..." : "Redirecting to sign-in..."}
        </span>
      </div>
    );
  }

  return (
    <div className="saksham-workspace min-h-screen flex">
      <Sidebar />
      <div className="flex-1 flex flex-col min-w-0">
        <Topbar />
        <main className="flex-1 p-4 sm:p-6 lg:p-7 max-w-[1600px] w-full mx-auto">
          <motion.div
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.2 }}
          >
            {children}
          </motion.div>
        </main>
      </div>
    </div>
  );
}
