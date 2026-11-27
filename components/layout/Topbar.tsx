"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Bell,
  ChevronDown,
  Globe,
  Lock,
  Menu,
  Search,
  Shield,
  Smartphone,
  UserCog,
} from "lucide-react";
import { useSakshamSession } from "@/hooks/useSakshamSession";
import { getAllNavItems, getItemDisplayLabel, getNavItemBySlug, ROLE_METADATA } from "@/lib/roles";
import type { ModuleSlug, UserRole } from "@/types/saksham";
import { cn } from "@/lib/utils";

export function Topbar() {
  const pathname = usePathname();
  const router = useRouter();
  const {
    role,
    setRole,
    setMobileNavOpen,
    notifications,
    markNotificationRead,
    personnel,
    gatewayLive,
  } = useSakshamSession();

  const [roleMenuOpen, setRoleMenuOpen] = useState(false);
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

  const handleRoleSwitch = (nextRole: UserRole) => {
    setRole(nextRole);
    setRoleMenuOpen(false);
    const nextDefault = ROLE_METADATA[nextRole].defaultModule;
    router.push(nextDefault === "command-dashboard" ? "/dashboard" : `/modules/${nextDefault}`);
  };

  return (
    <header className="sticky top-0 z-20 h-16 bg-[#080B08]/90 backdrop-blur-md border-b border-[rgba(180,195,155,0.16)] px-4 sm:px-6 flex items-center justify-between gap-3">
      {/* Left: Mobile Trigger + Breadcrumb */}
      <div className="flex items-center gap-3 min-w-0">
        <button
          type="button"
          onClick={() => setMobileNavOpen(true)}
          className="lg:hidden p-2 rounded-lg bg-[#101510] border border-[rgba(180,195,155,0.18)] text-[#F1F2E9]"
          aria-label="Open navigation"
        >
          <Menu className="w-4 h-4" />
        </button>

        <div className="flex items-center gap-2 text-xs font-mono min-w-0">
          <Link href="/" className="text-[#92998B] hover:text-[#B4D477] hidden sm:inline">
            SAKSHAM
          </Link>
          <span className="text-[#65744A] hidden sm:inline">/</span>
          <span className="text-[#F1F2E9] font-medium truncate">{currentTitle}</span>
        </div>
      </div>

      {/* Center: Global Search */}
      <div className="relative hidden md:block w-full max-w-sm">
        <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-[#101510] border border-[rgba(180,195,155,0.18)] focus-within:border-[#B4D477]/60">
          <Search className="w-3.5 h-3.5 text-[#92998B]" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            onFocus={() => setSearchFocused(true)}
            onBlur={() => setTimeout(() => setSearchFocused(false), 180)}
            placeholder="Search modules, cohorts, pseudonyms..."
            className="w-full bg-transparent text-xs text-[#F1F2E9] placeholder:text-[#687062] focus:outline-none"
          />
        </div>

        {searchFocused && searchQuery.trim() && (
          <div className="absolute top-11 inset-x-0 rounded-xl bg-[#171E17] border border-[rgba(180,212,119,0.28)] shadow-2xl p-1.5 z-40 space-y-0.5">
            {searchResults.length === 0 ? (
              <div className="px-3 py-2 text-xs text-[#92998B]">No permitted matches for current role.</div>
            ) : (
              searchResults.map((hit, idx) => (
                <Link
                  key={idx}
                  href={hit.href}
                  onClick={() => setSearchQuery("")}
                  className="flex items-center justify-between px-3 py-2 rounded-lg hover:bg-[#1D251D] text-xs"
                >
                  <div>
                    <div className="text-[#F1F2E9] font-medium">{hit.label}</div>
                    <div className="font-mono text-[10px] text-[#92998B]">{hit.sub}</div>
                  </div>
                  <span className="font-mono text-[9px] uppercase px-1.5 py-0.5 rounded bg-[#101510] text-[#B4D477]">
                    {hit.kind}
                  </span>
                </Link>
              ))
            )}
          </div>
        )}
      </div>

      {/* Right: Secure Indicator, Mobile Shortcut, Notifications, Role Switcher */}
      <div className="flex items-center gap-2 sm:gap-3 shrink-0">
        <div
          className="hidden xl:flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-[#101510] border border-[rgba(180,195,155,0.16)] font-mono text-[10px] text-[#92998B]"
          title={gatewayLive ? "Connected to FastAPI Gateway" : "Synthetic Local Mode"}
        >
          <Lock className="w-3 h-3 text-[#B4D477]" />
          <span>{gatewayLive ? "GATEWAY LIVE" : "SYNTHETIC DEMO"}</span>
        </div>

        <Link
          href="/mobile"
          className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#101510] hover:bg-[#171E17] border border-[rgba(180,195,155,0.18)] text-[11px] font-mono text-[#C2B99B]"
          title="Open Personnel Mobile Companion"
        >
          <Smartphone className="w-3.5 h-3.5 text-[#8B9B62]" />
          <span className="hidden lg:inline">Mobile</span>
        </Link>

        <Link
          href="/"
          className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#101510] hover:bg-[#171E17] border border-[rgba(180,195,155,0.18)] text-[11px] font-mono text-[#92998B] hover:text-[#F1F2E9]"
          title="Public Website"
        >
          <Globe className="w-3.5 h-3.5" />
        </Link>

        {/* Notifications */}
        <div className="relative">
          <button
            type="button"
            onClick={() => {
              setNotifOpen(!notifOpen);
              setRoleMenuOpen(false);
            }}
            className="relative p-2 rounded-lg bg-[#101510] hover:bg-[#171E17] border border-[rgba(180,195,155,0.18)] text-[#F1F2E9] cursor-pointer"
            aria-label="Notification Centre"
          >
            <Bell className="w-4 h-4 text-[#C2B99B]" />
            {unreadCount > 0 && (
              <span className="absolute -top-1 -right-1 h-4 min-w-[16px] px-1 rounded-full bg-[#D69B48] text-[#080B08] font-mono text-[9px] font-bold flex items-center justify-center">
                {unreadCount}
              </span>
            )}
          </button>

          {notifOpen && (
            <div className="absolute right-0 top-12 w-80 rounded-xl bg-[#171E17] border border-[rgba(180,212,119,0.28)] shadow-2xl p-3 z-50 space-y-2.5">
              <div className="flex items-center justify-between border-b border-[rgba(180,195,155,0.14)] pb-2">
                <span className="font-mono text-[10px] uppercase tracking-wider text-[#B4D477]">
                  Authorized Notifications
                </span>
                <Link
                  href="/modules/notifications"
                  onClick={() => setNotifOpen(false)}
                  className="font-mono text-[10px] text-[#C2B99B] hover:underline"
                >
                  View all
                </Link>
              </div>
              {roleNotifications.length === 0 ? (
                <p className="text-xs text-[#92998B] py-3 text-center">No active notifications for this role.</p>
              ) : (
                <div className="space-y-2 max-h-64 overflow-y-auto">
                  {roleNotifications.map((n) => (
                    <div
                      key={n.id}
                      onClick={() => {
                        markNotificationRead(n.id);
                        setNotifOpen(false);
                        router.push(`/modules/${n.targetModule}`);
                      }}
                      className={cn(
                        "p-2.5 rounded-lg border cursor-pointer transition-colors",
                        n.unread
                          ? "bg-[#1D251D] border-[rgba(180,212,119,0.28)]"
                          : "bg-[#101510] border-[rgba(180,195,155,0.12)]"
                      )}
                    >
                      <div className="text-xs font-medium text-[#F1F2E9]">{n.title}</div>
                      <div className="text-[11px] text-[#92998B] mt-0.5">{n.detail}</div>
                      <div className="font-mono text-[9px] text-[#8B9B62] mt-1">{n.timestamp}</div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Role Switcher / Profile Menu */}
        <div className="relative">
          <button
            type="button"
            onClick={() => {
              setRoleMenuOpen(!roleMenuOpen);
              setNotifOpen(false);
            }}
            className="flex items-center gap-2 px-2.5 py-1.5 rounded-lg bg-[#171E17] hover:bg-[#1D251D] border border-[rgba(180,212,119,0.28)] text-xs cursor-pointer"
          >
            <UserCog className="w-3.5 h-3.5 text-[#B4D477]" />
            <span className="font-medium text-[#F1F2E9] hidden sm:inline">{roleMeta.shortLabel}</span>
            <ChevronDown className="w-3.5 h-3.5 text-[#92998B]" />
          </button>

          {roleMenuOpen && (
            <div className="absolute right-0 top-12 w-72 rounded-xl bg-[#171E17] border border-[rgba(180,212,119,0.3)] shadow-2xl p-2 z-50 space-y-1">
              <div className="px-2.5 py-1.5 border-b border-[rgba(180,195,155,0.14)]">
                <div className="font-mono text-[10px] uppercase tracking-wider text-[#B4D477] flex items-center gap-1.5">
                  <Shield className="w-3 h-3" />
                  Switch Role Context (RBAC/ABAC)
                </div>
                <div className="text-[11px] text-[#92998B] mt-0.5">{roleMeta.clearanceScope}</div>
              </div>

              {(Object.keys(ROLE_METADATA) as UserRole[]).map((rKey) => {
                const rm = ROLE_METADATA[rKey];
                const active = rKey === role;
                return (
                  <button
                    key={rKey}
                    type="button"
                    onClick={() => handleRoleSwitch(rKey)}
                    className={cn(
                      "w-full text-left px-2.5 py-2 rounded-lg transition-colors cursor-pointer",
                      active ? "bg-[#1D251D] border border-[#B4D477]/40" : "hover:bg-[#101510]"
                    )}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-medium text-[#F1F2E9]">{rm.label}</span>
                      <span className="font-mono text-[9px] text-[#8B9B62]">{rm.actorCode}</span>
                    </div>
                    <div className="text-[10px] text-[#92998B] mt-0.5">{rm.clearanceScope}</div>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </header>
  );
}

