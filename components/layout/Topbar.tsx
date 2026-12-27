"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Bell,
  ChevronDown,
  Globe,
  LogOut,
  Menu,
  PanelRight,
  Search,
  Shield,
  Smartphone,
} from "lucide-react";
import { useSakshamSession } from "@/hooks/useSakshamSession";
import { getAllNavItems, getItemDisplayLabel, getNavItemBySlug, ROLE_METADATA } from "@/lib/roles";
import type { ModuleSlug } from "@/types/saksham";
import { cn } from "@/lib/utils";

export function Topbar({ onOpenInspector }: { onOpenInspector?: () => void }) {
  const pathname = usePathname();
  const router = useRouter();
  const {
    authenticated,
    currentUser,
    logout,
    role,
    setMobileNavOpen,
    notifications,
    markNotificationRead,
    personnel,
    gatewayLive,
    lastError,
  } = useSakshamSession();

  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [searchFocused, setSearchFocused] = useState(false);

  const currentSlug: ModuleSlug = useMemo(() => {
    if (pathname === "/dashboard") return "command-dashboard";
    if (pathname?.startsWith("/modules/")) {
      return pathname.replace("/modules/", "") as ModuleSlug;
    }
    return "command-dashboard";
  }, [pathname]);

  const currentNav = getNavItemBySlug(currentSlug);
  const currentTitle = currentNav ? getItemDisplayLabel(currentNav, role) : "Command Dashboard";
  const roleMeta = ROLE_METADATA[role];

  const roleNotifications = notifications.filter((n) => n.visibleTo.includes(role));
  const unreadCount = roleNotifications.filter((n) => n.unread).length;

  const searchResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return [];
    const moduleHits = getAllNavItems()
      .filter((m) => m.allowedRoles.includes(role))
      .filter((m) => getItemDisplayLabel(m, role).toLowerCase().includes(q) || m.slug.includes(q))
      .slice(0, 5)
      .map((m) => ({
        kind: "Module",
        label: getItemDisplayLabel(m, role),
        sub: m.slug,
        href: m.slug === "command-dashboard" ? "/dashboard" : `/modules/${m.slug}`,
      }));

    const personnelHits =
      role === "welfare_officer" || role === "clinical_professional"
        ? personnel
            .filter(
              (p) =>
                p.pseudonymId.toLowerCase().includes(q) ||
                p.unitCohort.toLowerCase().includes(q) ||
                p.roleCategory.toLowerCase().includes(q)
            )
            .slice(0, 4)
            .map((p) => ({
              kind: "Pseudonym",
              label: `${p.pseudonymId} · ${p.welfareOutput.currentState}`,
              sub: p.unitCohort,
              href: `/modules/personnel-profile?id=${encodeURIComponent(p.pseudonymId)}`,
            }))
        : [];

    return [...moduleHits, ...personnelHits];
  }, [personnel, role, searchQuery]);

  const handleSignOut = async () => {
    setProfileMenuOpen(false);
    await logout();
  };

  // Honest real-state session status: never claim verified/active when lastError/401 is present
  const hasAuthError = Boolean(lastError && /auth|401|unauth|session/i.test(lastError));
  const sessionOk = authenticated && gatewayLive && !lastError;
  const sessionLabel = sessionOk
    ? "Session Active"
    : hasAuthError
      ? "Auth Required"
      : lastError
        ? "API Warning"
        : "Unverified";
  const sessionDotColor = sessionOk
    ? "bg-[#38b87c]"
    : hasAuthError
      ? "bg-[#d64844]"
      : "bg-[#e28434]";

  return (
    <header className="sticky top-0 z-20 h-[46px] bg-[#0c1218]/72 backdrop-blur-xl border-b border-[rgba(255,255,255,0.08)] px-4 sm:px-5 flex items-center justify-between gap-4">
      {/* Left: Mobile drawer trigger + full untruncated breadcrumb */}
      <div className="flex items-center gap-2.5 shrink-0">
        <button
          type="button"
          onClick={() => setMobileNavOpen(true)}
          className="lg:hidden p-1.5 text-[#eceff2]/80 hover:text-[#eceff2] cursor-pointer"
          aria-label="Open navigation"
        >
          <Menu className="w-4 h-4" />
        </button>

        <div className="flex items-center gap-2 whitespace-nowrap">
          <Link
            href="/"
            className="text-[11.5px] font-medium tracking-[0.18em] text-[#96a2ad] hover:text-[#f0f2f4] hidden sm:inline transition-colors"
          >
            SAKSHAM
          </Link>
          <span className="text-[#4f5c69] hidden sm:inline text-xs">/</span>
          <span className="text-[12.5px] font-medium text-[#eef1f4] whitespace-nowrap">{currentTitle}</span>
        </div>
      </div>

      {/* Center: Quiet minimal bottom-hairline search */}
      <div className="relative hidden md:block w-full max-w-[260px] lg:max-w-[300px]">
        <div className="flex items-center gap-2 py-1 border-b border-[rgba(255,255,255,0.12)] focus-within:border-[#42c9d8] transition-colors">
          <Search className="w-3.5 h-3.5 text-[#6e7b87] shrink-0" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            onFocus={() => setSearchFocused(true)}
            onBlur={() => setTimeout(() => setSearchFocused(false), 180)}
            placeholder="Search modules, cohorts, IDs"
            className="w-full bg-transparent text-[12px] text-[#eceff2] placeholder:text-[#5d6a76] focus:outline-none"
          />
          <span className="ws-micro-code text-[9.5px] text-[#6e7b87] shrink-0">⌘K</span>
        </div>

        {searchFocused && searchQuery.trim() && (
          <div className="absolute top-9 inset-x-0 rounded-[6px] bg-[#0e141a]/96 backdrop-blur-xl border border-[rgba(255,255,255,0.14)] shadow-2xl p-1 z-40 space-y-0.5">
            {searchResults.length === 0 ? (
              <div className="px-3 py-2 text-xs text-[#6e7b87]">No permitted matches for current role.</div>
            ) : (
              searchResults.map((hit, idx) => (
                <Link
                  key={idx}
                  href={hit.href}
                  onClick={() => setSearchQuery("")}
                  className="flex items-center justify-between px-2.5 py-2 rounded-[4px] hover:bg-[rgba(66,201,216,0.09)] text-xs"
                >
                  <div className="min-w-0">
                    <div className="text-[#eceff2] font-normal truncate">{hit.label}</div>
                    <div className="ws-micro-code text-[#6e7b87] truncate">{hit.sub}</div>
                  </div>
                  <span className="text-[9.5px] uppercase tracking-[0.06em] text-[#42c9d8] shrink-0 ml-2">
                    {hit.kind}
                  </span>
                </Link>
              ))
            )}
          </div>
        )}
      </div>

      {/* Right: Flat, unboxed utility strip separated by 14px vertical hairline dividers */}
      <div className="flex items-center gap-3 shrink-0 text-[11.5px]">
        {/* Honest real-state session status */}
        <div
          className="hidden xl:flex items-center gap-1.5 text-[#96a2ad] whitespace-nowrap"
          title={lastError ? `API warning: ${lastError}` : gatewayLive ? "Connected to PostgreSQL-backed API" : "API unreachable"}
        >
          <span className={cn("h-[5px] w-[5px] rounded-full shrink-0", sessionDotColor)} />
          <span className={cn(hasAuthError && "text-[#f0a39e]")}>{sessionLabel}</span>
        </div>

        <span className="hidden xl:block h-3.5 w-px bg-[rgba(255,255,255,0.12)]" aria-hidden="true" />

        {/* Mobile preview (flat link) */}
        <Link
          href="/mobile"
          className="hidden sm:inline-flex items-center gap-1.5 text-[#96a2ad] hover:text-[#f0f2f4] transition-colors whitespace-nowrap"
          title="Open Field Mobile View"
        >
          <Smartphone className="w-3.5 h-3.5" />
          <span className="hidden lg:inline">Mobile</span>
        </Link>

        {/* Public site link (flat icon) */}
        <Link
          href="/"
          className="hidden sm:inline-flex items-center text-[#96a2ad] hover:text-[#f0f2f4] transition-colors"
          title="Public Landing Page"
          aria-label="Public Landing Page"
        >
          <Globe className="w-3.5 h-3.5" />
        </Link>

        {/* Inspector Drawer Trigger (< 2xl) */}
        {onOpenInspector && (
          <button
            type="button"
            onClick={onOpenInspector}
            className="2xl:hidden inline-flex items-center text-[#96a2ad] hover:text-[#42c9d8] transition-colors cursor-pointer"
            title="Open Briefing Inspector"
            aria-label="Open Briefing Inspector"
          >
            <PanelRight className="w-3.5 h-3.5" />
          </button>
        )}

        {/* Notifications (flat bell + tiny 5px amber pip) */}
        <div className="relative">
          <button
            type="button"
            onClick={() => {
              setNotifOpen(!notifOpen);
              setProfileMenuOpen(false);
            }}
            className="relative inline-flex items-center p-1 text-[#96a2ad] hover:text-[#f0f2f4] transition-colors cursor-pointer"
            aria-label={`Notifications${unreadCount > 0 ? ` (${unreadCount} unread)` : ""}`}
            title={unreadCount > 0 ? `${unreadCount} unread notifications` : "Notifications"}
          >
            <Bell className="w-3.5 h-3.5" />
            {unreadCount > 0 && (
              <span className="absolute top-0.5 right-0.5 h-[5px] w-[5px] rounded-full bg-[#e28434]" />
            )}
          </button>

          {notifOpen && (
            <div className="absolute right-0 top-9 w-80 rounded-[6px] bg-[#0e141a]/96 backdrop-blur-xl border border-[rgba(255,255,255,0.14)] shadow-2xl p-3 z-50 space-y-2">
              <div className="flex items-center justify-between border-b border-[rgba(255,255,255,0.08)] pb-2">
                <span className="ws-panel-head">
                  Notifications {unreadCount > 0 ? `(${unreadCount})` : ""}
                </span>
                <Link
                  href="/modules/notifications"
                  onClick={() => setNotifOpen(false)}
                  className="text-[11px] text-[#42c9d8] hover:underline"
                >
                  View all
                </Link>
              </div>
              {roleNotifications.length === 0 ? (
                <p className="text-xs text-[#6e7b87] py-3 text-center">No active notifications for this account.</p>
              ) : (
                <div className="space-y-1.5 max-h-64 overflow-y-auto">
                  {roleNotifications.map((n) => (
                    <div
                      key={n.id}
                      onClick={() => {
                        void markNotificationRead(n.id);
                        setNotifOpen(false);
                        router.push(`/modules/${n.targetModule}`);
                      }}
                      className={cn(
                        "p-2.5 rounded-[4px] border cursor-pointer transition-colors",
                        n.unread
                          ? "bg-[rgba(66,201,216,0.07)] border-[rgba(66,201,216,0.28)]"
                          : "bg-transparent border-[rgba(255,255,255,0.06)] hover:border-[rgba(255,255,255,0.14)]"
                      )}
                    >
                      <div className="text-xs text-[#eceff2]">{n.title}</div>
                      <div className="text-[11px] text-[#96a2ad] mt-0.5">{n.detail}</div>
                      <div className="ws-micro-code text-[#42c9d8] mt-1">{n.timestamp}</div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        <span className="h-3.5 w-px bg-[rgba(255,255,255,0.12)]" aria-hidden="true" />

        {/* Unboxed Officer Identity */}
        <div className="relative">
          <button
            type="button"
            onClick={() => {
              setProfileMenuOpen(!profileMenuOpen);
              setNotifOpen(false);
            }}
            className="flex items-center gap-2 text-[#eceff2]/90 hover:text-[#f5f7f9] cursor-pointer transition-colors whitespace-nowrap"
          >
            <span className="h-[20px] w-[20px] rounded-[3px] bg-[rgba(255,255,255,0.06)] border border-[rgba(255,255,255,0.16)] flex items-center justify-center text-[9.5px] font-medium text-[#eceff2]">
              {roleMeta.actorCode.slice(0, 2)}
            </span>
            <span className="ws-micro-code text-[10.5px] hidden sm:inline">
              {currentUser ? currentUser.actorCode : "Signed Out"}
            </span>
            <ChevronDown className="w-3 h-3 text-[#6e7b87] hidden sm:inline" />
          </button>

          {profileMenuOpen && (
            <div className="absolute right-0 top-9 w-72 rounded-[6px] bg-[#0e141a]/96 backdrop-blur-xl border border-[rgba(255,255,255,0.14)] shadow-2xl p-3 z-50 space-y-3">
              <div className="space-y-1 border-b border-[rgba(255,255,255,0.08)] pb-2.5">
                <div className="text-[10px] font-medium uppercase tracking-[0.09em] text-[#38b87c] flex items-center gap-1.5">
                  <Shield className="w-3 h-3" />
                  Server-Verified Session
                </div>
                {currentUser ? (
                  <>
                    <div className="text-xs font-medium text-[#eceff2]">{currentUser.displayName}</div>
                    <div className="ws-micro-code text-[#96a2ad]">
                      {currentUser.username} · {roleMeta.label}
                    </div>
                    <div className="text-[10.5px] text-[#6e7b87]">{roleMeta.clearanceScope}</div>
                  </>
                ) : (
                  <div className="text-xs text-[#6e7b87]">No active server session.</div>
                )}
              </div>

              <div className="text-[10.5px] text-[#6e7b87] leading-relaxed">
                Local role switching is disabled. To use a different role, sign out and authenticate with that
                account&apos;s credentials.
              </div>

              {authenticated && (
                <button
                  type="button"
                  onClick={() => void handleSignOut()}
                  className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 rounded-[4px] bg-[rgba(214,72,68,0.12)] hover:bg-[rgba(214,72,68,0.22)] border border-[rgba(214,72,68,0.4)] text-xs text-[#f0a39e] cursor-pointer transition-colors"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  Sign Out &amp; Revoke Session
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
