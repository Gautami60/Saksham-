import React, { Suspense } from "react";
import { AppShell } from "@/components/layout/AppShell";
import { ModuleRouter } from "@/components/modules/ModuleRouter";
import type { ModuleSlug } from "@/types/saksham";

export default async function ModulePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;

  return (
    <AppShell>
      <Suspense fallback={<div className="h-48 rounded-xl bg-[#101510] animate-pulse" />}>
        <ModuleRouter slug={slug as ModuleSlug} />
      </Suspense>
    </AppShell>
  );
}

