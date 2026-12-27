"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Activity,
  BarChart3,
  Bell,
  Building2,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ClipboardCheck,
  Clock3,
  Cpu,
  DatabaseZap,
  FileCheck2,
  Gauge,
  GitMerge,
  HeartHandshake,
  KeyRound,
  Layers,
  LayoutDashboard,
  Lock,
  PlugZap,
  ScrollText,
  Settings2,
  ShieldCheck,
  TrendingUp,
  UserCheck,
  Users,
  Watch,
  X,
} from "lucide-react";
import { BrandEmblem } from "@/components/BrandEmblem";
import { useSakshamSession } from "@/hooks/useSakshamSession";
import { getItemDisplayLabel, ROLE_METADATA, SIDEBAR_GROUPS } from "@/lib/roles";
import { cn } from "@/lib/utils";
import type { ModuleSlug } from "@/types/saksham";

const ICON_MAP: Record<string, React.ComponentType<{ className?: string }>> = {
  LayoutDashboard,
  ShieldCheck,
  Users,
  UserCheck,
  Activity,
  Clock3,
  Gauge,
  TrendingUp,
  HeartHandshake,
  GitMerge,
  Building2,
  Layers,
  ClipboardCheck,
  DatabaseZap,
  PlugZap,
  CheckCircle2,
  Watch,
  FileCheck2,
  KeyRound,
  ScrollText,
  Lock,
  BarChart3,
  Cpu,
  Bell,
  Settings2,
};

function getModuleHref(slug: ModuleSlug): string {
  if (slug === "command-dashboard") return "/dashboard";
  return `/modules/${slug}`;
}

export function Sidebar() {
  const pathname = usePathname();
  const {
    role,
    sidebarCollapsed,
    setSidebarCollapsed,
    mobileNavOpen,
    setMobileNavOpen,
    cases,
    notifications,
  } = useSakshamSession();

  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>({
    overview: true,
    personnel: true,
    operational: true,
    "ai-welfare": true,
    "data-integrations": true,
    governance: true,
    "reports-system": true,
  });

  const pendingReviewsCount = cases.filter((c) => c.status === "Pending Human Review").length;
  const unreadNotificationsCount = notifications.filter((n) => n.unread && n.visibleTo.includes(role)).length;
  const roleMeta = ROLE_METADATA[role];

  const toggleGroup = (id: string) => {
    setOpenGroups((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const getDynamicBadge = (slug: ModuleSlug, staticBadge?: string): string | undefined => {
    if (slug === "human-review" && pendingReviewsCount > 0) return String(pendingReviewsCount);
    if (slug === "notifications" && unreadNotificationsCount > 0) return String(unreadNotificationsCount);
    return staticBadge;
  };

  const renderContent = (isMobileDrawer: boolean) => {
    const collapsed = !isMobileDrawer && sidebarCollapsed;

    return (
      <div className="flex flex-col h-full bg-[#080d14]/90 backdrop-blur-md border-r border-[rgba(236,234,228,0.12)] select-none">
        {/* Top Brand + Collapse Control */}
        <div className="h-16 px-4 flex items-center justify-between border-b border-[rgba(236,234,228,0.12)] shrink-0">
          <Link href="/" className="flex items-center gap-2.5 overflow-hidden">
            <BrandEmblem size={24} />
            {!collapsed && (
              <div className="flex flex-col leading-none">
                <span className="ws-wordmark text-[15px]">
                  SAK<em>SHAM</em>
                </span>
                <span className="font-mono text-[8.5px] tracking-[0.16em] text-[#7f8b96] mt-1 uppercase">
                  Welfare Intelligence
                </span>
              </div>
            )}
          </Link>

          {isMobileDrawer ? (
            <button
              type="button"
              onClick={() => setMobileNavOpen(false)}
              className="p-1.5 rounded-md text-[#7f8b96] hover:text-[#eceae4] hover:bg-[#0e151d]"
              aria-label="Close navigation menu"
            >
              <X className="w-4 h-4" />
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setSidebarCollapsed(!sidebarCollapsed)}
              className="p-1.5 rounded-md text-[#7f8b96] hover:text-[#eceae4] hover:bg-[#0e151d] transition-colors cursor-pointer"
              title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
              aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            >
              {collapsed ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
            </button>
          )}
        </div>

        {/* Navigation Groups */}
        <nav className="flex-1 overflow-y-auto px-2.5 py-3 space-y-3" aria-label="SAKSHAM Modules">
          {SIDEBAR_GROUPS.map((group) => {
            const visibleItems = group.items.filter((item) => item.allowedRoles.includes(role));
            if (visibleItems.length === 0) return null;

            const isOpen = openGroups[group.id] ?? true;

            return (
              <div key={group.id} className="space-y-1">
                {!collapsed ? (
                  <button
                    type="button"
                    onClick={() => toggleGroup(group.id)}
                    className="w-full flex items-center justify-between px-2 py-1 text-[10px] font-mono uppercase tracking-[0.16em] text-[#7f8b96] hover:text-[#94a3b8] transition-colors cursor-pointer"
                  >
                    <span>
                      {group.code}. {group.title}
                    </span>
                    <ChevronDown
                      className={cn("w-3 h-3 transition-transform duration-200", !isOpen && "-rotate-90")}
                    />
                  </button>
                ) : (
                  <div className="h-px bg-[rgba(236,234,228,0.12)] mx-2 my-2" />
                )}

                {(collapsed || isOpen) && (
                  <div className="space-y-0.5">
                    {visibleItems.map((item) => {
                      const href = getModuleHref(item.slug);
                      const isActive =
                        pathname === href ||
                        (item.slug === "command-dashboard" && pathname === "/dashboard");
                      const Icon = ICON_MAP[item.iconName] || LayoutDashboard;
                      const label = getItemDisplayLabel(item, role);
                      const badge = getDynamicBadge(item.slug, item.badgeText);

                      return (
                        <Link
                          key={item.slug}
                          href={href}
                          onClick={() => isMobileDrawer && setMobileNavOpen(false)}
                          title={collapsed ? label : undefined}
                          className={cn(
                            "group relative flex items-center gap-2.5 rounded-[6px] px-2.5 py-2 text-[12.5px] transition-all",
                            collapsed && "justify-center px-0",
                            isActive
                              ? "ws-nav-active"
                              : "text-[#9aa5b1] hover:text-[#eceae4] hover:bg-[rgba(20,30,41,0.72)] border border-transparent"
                          )}
                        >
                          <Icon
                            className={cn(
                              "w-4 h-4 shrink-0 transition-colors",
                              isActive ? "text-[#38b87c]" : "text-[#7f8b96] group-hover:text-[#42c9d8]"
                            )}
                          />
                          {!collapsed && <span className="leading-snug flex-1 font-normal">{label}</span>}
                          {!collapsed && badge && (
                            <span
                              className={cn(
                                "font-mono text-[9px] px-1.5 py-0.5 rounded border shrink-0",
                                badge === "P1 · OPT"
                                  ? "bg-[#0e151d] text-[#94a3b8] border-[rgba(236,234,228,0.2)]"
                                  : "bg-[#e88b3a]/15 text-[#e88b3a] border-[#e88b3a]/40"
                              )}
                            >
                              {badge}
                            </span>
                          )}
                          {collapsed && (
                            <span className="pointer-events-none opacity-0 group-hover:opacity-100 transition-opacity absolute left-14 z-50 whitespace-nowrap rounded-md bg-[#141e29] border border-[rgba(56,184,124,0.35)] px-2.5 py-1 text-[11px] text-[#eceae4] shadow-lg">
                              {label}
                            </span>
                          )}
                        </Link>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </nav>

        {/* Bottom Compact User Profile & Secure Session Indicator */}
        <div className="p-3.5 pb-5 border-t border-[rgba(236,234,228,0.12)] bg-[#05080d]/70 space-y-2.5 shrink-0">
          {!collapsed ? (
            <>
              <div className="flex items-center gap-2.5">
                <div className="h-8 w-8 rounded-lg bg-[#141e29] border border-[rgba(56,184,124,0.3)] flex items-center justify-center font-mono text-[11px] font-semibold text-[#38b87c] shrink-0">
                  {roleMeta.actorCode.slice(0, 2)}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="text-xs font-medium text-[#eceae4] truncate">{roleMeta.label}</div>
                  <div className="font-mono text-[10px] text-[#7f8b96] truncate">{roleMeta.actorCode}</div>
                </div>
              </div>
              <div className="flex items-center justify-between px-2 py-1 rounded bg-[#0a121a] border border-[rgba(236,234,228,0.14)] font-mono text-[9px] text-[#42c9d8]">
                <span className="flex items-center gap-1.5">
                  <span className="h-1.5 w-1.5 rounded-full bg-[#38b87c] animate-pulse" />
                  ABAC SESSION ACTIVE
                </span>
                <Lock className="w-3 h-3" />
              </div>
            </>
          ) : (
            <div className="flex flex-col items-center gap-1.5" title={`${roleMeta.label} (${roleMeta.actorCode})`}>
              <div className="h-8 w-8 rounded-lg bg-[#141e29] border border-[rgba(56,184,124,0.3)] flex items-center justify-center font-mono text-[11px] text-[#38b87c]">
                {roleMeta.actorCode.slice(0, 2)}
              </div>
              <span className="h-1.5 w-1.5 rounded-full bg-[#38b87c]" />
            </div>
          )}
        </div>
      </div>
    );
  };

  return (
    <>
      {/* Desktop Persistent Sidebar */}
      <aside
        className={cn(
          "hidden lg:block shrink-0 transition-all duration-200 h-screen sticky top-0 z-30",
          sidebarCollapsed ? "w-[68px]" : "w-[280px]"
        )}
      >
        {renderContent(false)}
      </aside>

      {/* Mobile Drawer */}
      {mobileNavOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/70 backdrop-blur-sm"
            onClick={() => setMobileNavOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative w-[280px] max-w-[85vw] h-full z-10">{renderContent(true)}</aside>
        </div>
      )}
    </>
  );
}

