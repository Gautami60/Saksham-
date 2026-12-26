"use client";

import React, { Suspense, useEffect, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { AlertCircle, Lock, WifiOff } from "lucide-react";
import { BrandEmblem } from "@/components/BrandEmblem";
import { useSakshamSession } from "@/hooks/useSakshamSession";
import { ROLE_METADATA } from "@/lib/roles";
import { ApiError } from "@/services/apiClient";

function getSafeNextPath(rawNext: string | null): string | null {
  if (!rawNext) return null;
  // Allow only relative same-origin paths (block open redirects like //evil.com or https://...)
  if (!rawNext.startsWith("/") || rawNext.startsWith("//") || rawNext.includes("\\")) {
    return null;
  }
  return rawNext;
}

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { authenticated, authLoading, currentUser, login, gatewayLive } = useSakshamSession();

  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const redirectedRef = useRef(false);
  const submittingRef = useRef(false);
  const [isOnline, setIsOnline] = useState(
    typeof navigator !== "undefined" ? navigator.onLine : true
  );

  useEffect(() => {
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);
    return () => {
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
    };
  }, []);

  useEffect(() => {
    if (!authenticated) {
      redirectedRef.current = false;
      return;
    }
    if (!authLoading && authenticated && currentUser && !redirectedRef.current) {
      redirectedRef.current = true;
      const safeNext = getSafeNextPath(searchParams?.get("next") ?? null);
      if (safeNext) {
        router.replace(safeNext);
      } else {
        const defMod = ROLE_METADATA[currentUser.role].defaultModule;
        router.replace(defMod === "command-dashboard" ? "/dashboard" : `/modules/${defMod}`);
      }
    }
  }, [authLoading, authenticated, currentUser, router, searchParams]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submittingRef.current) return;
    setErrorMessage(null);
    if (typeof navigator !== "undefined" && !navigator.onLine) {
      setErrorMessage("Browser is offline. Signing in requires a live network connection.");
      return;
    }
    if (!username.trim() || !password) {
      setErrorMessage("Enter both username and password.");
      return;
    }
    submittingRef.current = true;
    setSubmitting(true);
    try {
      await login(username.trim(), password);
      setPassword("");
    } catch (err) {
      if (err instanceof ApiError && err.status === 429) {
        const wait = err.retryAfter ? ` Try again in ${err.retryAfter} seconds.` : " Please wait before retrying.";
        setErrorMessage(`Too many login attempts (HTTP 429).${wait}`);
      } else if (err instanceof ApiError && err.status === 401) {
        setErrorMessage("Invalid username or password.");
      } else if (err instanceof ApiError && err.status >= 500) {
        setErrorMessage(`Server error (HTTP ${err.status}): ${err.message}`);
      } else {
        setErrorMessage(err instanceof Error ? err.message : "Sign-in failed.");
      }
    } finally {
      submittingRef.current = false;
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#080B08] text-[#F1F2E9] bg-tactical-grid flex items-center justify-center p-4">
      <div className="w-full max-w-md panel-elevated rounded-2xl p-6 sm:p-8 border border-[rgba(180,212,119,0.28)] space-y-6">
        <div className="flex flex-col items-center text-center space-y-3">
          <BrandEmblem size={48} animated />
          <div>
            <h1 className="font-display text-2xl font-semibold tracking-[0.14em]">SAKSHAM</h1>
            <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#92998B] mt-1">
              Authorized Welfare Intelligence Sign-In
            </p>
          </div>
        </div>

        {!isOnline && (
          <div className="rounded-lg p-3 bg-[#D69B48]/15 border border-[#D69B48]/40 text-xs text-[#D69B48] flex items-start gap-2">
            <WifiOff className="w-4 h-4 shrink-0 mt-0.5" />
            <span>You are currently offline. Sign-in requires network connectivity to verify your session.</span>
          </div>
        )}

        {isOnline && !gatewayLive && !authLoading && (
          <div className="rounded-lg p-3 bg-[#D69B48]/15 border border-[#D69B48]/40 text-xs text-[#D69B48] flex items-start gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>Backend API is unreachable. Ensure the FastAPI server and PostgreSQL are running.</span>
          </div>
        )}

        {errorMessage && (
          <div className="rounded-lg p-3 bg-[#D76B57]/15 border border-[#D76B57]/40 text-xs text-[#D76B57] flex items-start gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{errorMessage}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <label htmlFor="login-username" className="font-mono text-[10px] uppercase tracking-wider text-[#92998B] block">
              Username
            </label>
            <input
              id="login-username"
              type="text"
              autoComplete="username"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="e.g. wo.alpha"
              className="w-full rounded-lg bg-[#101510] border border-[rgba(180,195,155,0.2)] px-3.5 py-2.5 text-sm text-[#F1F2E9] focus:outline-none focus:border-[#B4D477]"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="login-password" className="font-mono text-[10px] uppercase tracking-wider text-[#92998B] block">
              Password
            </label>
            <input
              id="login-password"
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter account password"
              className="w-full rounded-lg bg-[#101510] border border-[rgba(180,195,155,0.2)] px-3.5 py-2.5 text-sm text-[#F1F2E9] focus:outline-none focus:border-[#B4D477]"
            />
          </div>

          <button
            type="submit"
            disabled={submitting || !isOnline}
            className="w-full inline-flex items-center justify-center gap-2 py-2.5 rounded-lg bg-[#B4D477] hover:bg-[#c5e28d] disabled:opacity-50 text-[#080B08] font-display font-semibold text-sm cursor-pointer"
          >
            <Lock className="w-4 h-4" />
            {submitting ? "Verifying Session..." : "Sign In"}
          </button>
        </form>

        <div className="text-[11px] font-mono text-[#92998B] text-center border-t border-[rgba(180,195,155,0.12)] pt-4">
          Exhibition environment · Credentials verified server-side via revocable HttpOnly sessions.
        </div>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#080B08] text-[#F1F2E9] flex items-center justify-center">
          <BrandEmblem size={42} animated />
        </div>
      }
    >
      <LoginForm />
    </Suspense>
  );
}
