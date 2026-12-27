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
    authenticated,
    gatewayLive,
    lastError,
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

  const hasAuthError = Boolean(lastError && /auth|401|unauth|session/i.test(lastError));
  const sessionOk = authenticated && gatewayLive && !lastError;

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
      <div className="flex flex-col h-full bg-[#0c1218]/68 backdrop-blur-xl border-r border-[rgba(255,255,255,0.08)] select-none">
        {/* Top Brand + Collapse Control */}
        <div className="h-[58px] px-4 flex items-center justify-between border-b border-[rgba(255,255,255,0.07)] shrink-0">
          <Link href="/" className="flex items-center gap-2.5 overflow-hidden">
            <BrandEmblem size={22} />
            {!collapsed && (
              <div className="flex flex-col leading-none">
                <span className="ws-wordmark leading-none">SAKSHAM</span>
                <span className="text-[10px] font-light text-[#7d8a96] mt-1 tracking-[0.02em]">
                  Welfare Intelligence
                </span>
              </div>
            )}
          </Link>

          {isMobileDrawer ? (
            <button
              type="button"
              onClick={() => setMobileNavOpen(false)}
              className="p-1.5 rounded-[4px] text-[#6e7b87] hover:text-[#eceff2] hover:bg-[rgba(255,255,255,0.05)] cursor-pointer"
              aria-label="Close navigation menu"
            >
              <X className="w-4 h-4" />
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setSidebarCollapsed(!sidebarCollapsed)}
              className="p-1.5 rounded-[4px] text-[#6e7b87] hover:text-[#eceff2] hover:bg-[rgba(255,255,255,0.05)] transition-colors cursor-pointer"
              title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
              aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            >
              {collapsed ? <ChevronRight className="w-3.5 h-3.5" /> : <ChevronLeft className="w-3.5 h-3.5" />}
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
              <div key={group.id} className="space-y-0.5">
                {!collapsed ? (
                  <button
                    type="button"
                    onClick={() => toggleGroup(group.id)}
                    className="w-full flex items-center justify-between px-2 py-1 text-[10px] font-medium uppercase tracking-[0.08em] text-[#687480] hover:text-[#96a2ad] transition-colors cursor-pointer"
                  >
                    <span>{group.title}</span>
                    <ChevronDown
                      className={cn("w-3 h-3 transition-transform duration-200", !isOpen && "-rotate-90")}
                    />
                  </button>
                ) : (
                  <div className="h-px bg-[rgba(255,255,255,0.07)] mx-2 my-2" />
                )}

                {(collapsed || isOpen) && (
                  <div className="space-y-[2px]">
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
                            "group relative flex items-center gap-2.5 rounded-[4px] px-2.5 py-1.5 text-[12.5px] font-normal transition-colors",
                            collapsed && "justify-center px-0",
                            isActive
                              ? "ws-nav-active"
                              : "text-[#98a4b0] hover:text-[#f0f2f4] hover:bg-[rgba(255,255,255,0.04)]"
                          )}
                        >
                          <Icon
                            className={cn(
                              "w-[14px] h-[14px] shrink-0 transition-colors",
                              isActive ? "text-[#42c9d8]" : "text-[#6e7b87] group-hover:text-[#cfd8e0]"
                            )}
                          />
                          {!collapsed && <span className="leading-snug flex-1 whitespace-normal">{label}</span>}
                          {!collapsed && badge && (
                            <span
                              className={cn(
                                "ws-num text-[9.5px] font-medium px-1.5 py-0.5 rounded-[3px] shrink-0",
                                badge === "P1 · OPT"
                                  ? "bg-[rgba(255,255,255,0.05)] text-[#7d8a96]"
                                  : "bg-[rgba(226,132,52,0.16)] text-[#e28434]"
                              )}
                            >
                              {badge}
                            </span>
                          )}
                          {collapsed && (
                            <span className="pointer-events-none opacity-0 group-hover:opacity-100 transition-opacity absolute left-14 z-50 whitespace-nowrap rounded-[4px] bg-[#0e141a]/96 border border-[rgba(255,255,255,0.14)] px-2.5 py-1 text-[11px] text-[#eceff2] shadow-lg">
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

        {/* Bottom Honest Session & Officer Strip */}
        <div className="p-3.5 pb-5 border-t border-[rgba(255,255,255,0.07)] bg-[#080d12]/55 space-y-2.5 shrink-0">
          {!collapsed ? (
            <>
              <div className="flex items-center gap-2.5">
                <div className="h-7 w-7 rounded-[4px] bg-[rgba(255,255,255,0.05)] border border-[rgba(255,255,255,0.12)] flex items-center justify-center text-[10.5px] font-medium text-[#38b87c] shrink-0">
                  {roleMeta.actorCode.slice(0, 2)}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="text-[12px] font-medium text-[#eceff2] truncate">{roleMeta.label}</div>
                  <div className="ws-micro-code text-[#6e7b87] truncate">{roleMeta.actorCode}</div>
                </div>
              </div>
              <div
                className={cn(
                  "flex items-center justify-between px-2.5 py-1.5 rounded-[4px] border text-[10px] font-medium tracking-[0.06em] uppercase",
                  sessionOk
                    ? "bg-[rgba(56,184,124,0.08)] border-[rgba(56,184,124,0.22)] text-[#38b87c]"
                    : hasAuthError
                      ? "bg-[rgba(214,72,68,0.08)] border-[rgba(214,72,68,0.28)] text-[#e58987]"
                      : "bg-[rgba(226,132,52,0.08)] border-[rgba(226,132,52,0.25)] text-[#e28434]"
                )}
              >
                <span className="flex items-center gap-1.5">
                  <span
                    className={cn(
                      "h-[5px] w-[5px] rounded-full",
                      sessionOk ? "bg-[#38b87c]" : hasAuthError ? "bg-[#d64844]" : "bg-[#e28434]"
                    )}
                  />
                  {sessionOk ? "RBAC Active" : hasAuthError ? "Auth Required" : "Check Session"}
                </span>
                <Lock className="w-3 h-3 opacity-75" />
              </div>
            </>
          ) : (
            <div className="flex flex-col items-center gap-1.5" title={`${roleMeta.label} (${roleMeta.actorCode})`}>
              <div className="h-7 w-7 rounded-[4px] bg-[rgba(255,255,255,0.05)] border border-[rgba(255,255,255,0.12)] flex items-center justify-center text-[10px] font-medium text-[#38b87c]">
                {roleMeta.actorCode.slice(0, 2)}
              </div>
              <span
                className={cn(
                  "h-[5px] w-[5px] rounded-full",
                  sessionOk ? "bg-[#38b87c]" : hasAuthError ? "bg-[#d64844]" : "bg-[#e28434]"
                )}
              />
            </div>
          )}
        </div>
      </div>
    );
  };

  return (
    <>
      <aside
        className={cn(
          "hidden lg:block shrink-0 transition-all duration-200 h-screen sticky top-0 z-30",
          sidebarCollapsed ? "w-[64px]" : "w-[280px]"
        )}
      >
        {renderContent(false)}
      </aside>

      {mobileNavOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/65 backdrop-blur-sm"
            onClick={() => setMobileNavOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative w-[280px] max-w-[85vw] h-full z-10">{renderContent(true)}</aside>
        </div>
      )}
    </>
  );
}
