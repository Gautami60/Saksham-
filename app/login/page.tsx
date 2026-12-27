"use client";

import React, { Suspense, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { AlertCircle, ArrowLeft, CheckCircle2, Lock, WifiOff } from "lucide-react";
import { BrandEmblem, BrandWordmark } from "@/components/BrandEmblem";
import { useSakshamSession } from "@/hooks/useSakshamSession";
import { ROLE_METADATA } from "@/lib/roles";
import { ApiError } from "@/services/apiClient";

function getSafeNextPath(rawNext: string | null): string | null {
  if (!rawNext) return null;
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
    <div className="min-h-screen bg-[#060908] text-[#ECEEE8] grid grid-cols-1 lg:grid-cols-12">
      {/* Left Environmental Brand Panel */}
      <div className="hidden lg:flex lg:col-span-6 xl:col-span-7 flex-col justify-between p-12 border-r border-[rgba(162,184,174,0.14)] bg-radial-vignette">
        <div className="flex items-center justify-between">
          <Link href="/" className="focus:outline-none">
            <BrandWordmark />
          </Link>
        </div>

        <div className="max-w-lg space-y-6">
          <h1 className="font-display text-4xl xl:text-5xl font-semibold leading-[1.06] tracking-tight text-[#ECEEE8]">
            Verified access to welfare &amp; recovery intelligence.
          </h1>
          <p className="text-sm text-[#929D97] leading-relaxed">
            Sessions are verified server-side using revocable database-backed cookies and role-scoped authorization.
            Client-side role selection is disabled.
          </p>

          <div className="space-y-3 pt-2">
            {[
              "Detect, explain, review, intervene, and measure",
              "Opaque SHA-256 hashed session cookies (HttpOnly + CSRF)",
              "Synthetic demonstration accounts — non-diagnostic scope",
            ].map((line) => (
              <div key={line} className="flex items-center gap-2.5 text-sm text-[#929D97]">
                <CheckCircle2 className="w-4 h-4 text-[#8EC97A] shrink-0" />
                <span>{line}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="text-xs text-[#5D6963]">
          Prototype / controlled pilot preparation · Local demo authentication provider
        </div>
      </div>

      {/* Right Sign-In Panel */}
      <div className="lg:col-span-6 xl:col-span-5 flex flex-col justify-center items-center p-6 sm:p-10 bg-tactical-grid">
        <div className="w-full max-w-md space-y-7">
          <div className="flex items-center justify-between">
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 text-sm text-[#929D97] hover:text-[#ECEEE8] transition-colors"
            >
              <ArrowLeft className="w-4 h-4" />
              Back to overview
            </Link>
            <div className="lg:hidden">
              <BrandEmblem size={26} />
            </div>
          </div>

          <div className="space-y-2">
            <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[#ECEEE8]">Sign in to SAKSHAM</h2>
            <p className="text-sm text-[#929D97]">
              Enter your assigned synthetic demonstration account credentials.
            </p>
          </div>

          {!isOnline && (
            <div className="rounded-[4px] p-3.5 bg-[#C78D4A]/10 border border-[#C78D4A]/35 text-xs text-[#C78D4A] flex items-start gap-2.5">
              <WifiOff className="w-4 h-4 shrink-0 mt-0.5" />
              <span>You are currently offline. Sign-in requires network connectivity to verify your session.</span>
            </div>
          )}

          {isOnline && !gatewayLive && !authLoading && (
            <div className="rounded-[4px] p-3.5 bg-[#C78D4A]/10 border border-[#C78D4A]/35 text-xs text-[#C78D4A] flex items-start gap-2.5">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>Backend API is unreachable. Ensure the FastAPI server and PostgreSQL are running.</span>
            </div>
          )}

          {errorMessage && (
            <div className="rounded-[4px] p-3.5 bg-[#C85F54]/10 border border-[#C85F54]/35 text-xs text-[#C85F54] flex items-start gap-2.5">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{errorMessage}</span>
            </div>
          )}

          <form
            onSubmit={handleSubmit}
            className="space-y-4 bg-[#0B100F] border border-[rgba(162,184,174,0.16)] rounded-md p-6"
          >
            <div className="space-y-1.5">
              <label htmlFor="login-username" className="text-xs font-medium text-[#929D97] block">
                Username
              </label>
              <input
                id="login-username"
                type="text"
                autoComplete="username"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="e.g. wo.alpha"
                className="w-full rounded-[4px] bg-[#080C0B] border border-[rgba(162,184,174,0.22)] px-3.5 py-2.5 text-sm text-[#ECEEE8] placeholder:text-[#5D6963] focus:outline-none focus:border-[#7EB899] transition-colors"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="login-password" className="text-xs font-medium text-[#929D97] block">
                Password
              </label>
              <input
                id="login-password"
                type="password"
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter account password"
                className="w-full rounded-[4px] bg-[#080C0B] border border-[rgba(162,184,174,0.22)] px-3.5 py-2.5 text-sm text-[#ECEEE8] placeholder:text-[#5D6963] focus:outline-none focus:border-[#7EB899] transition-colors"
              />
            </div>

            <button type="submit" disabled={submitting || !isOnline} className="btn-primary w-full mt-2">
              <Lock className="w-4 h-4" />
              {submitting ? "Verifying session..." : "Sign in"}
            </button>
          </form>

          <div className="text-xs text-[#5D6963] text-center">
            Need offline field entry?{" "}
            <Link href="/mobile" className="text-[#7EB899] hover:underline">
              Open field view
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#060908] text-[#ECEEE8] flex items-center justify-center">
          <BrandEmblem size={32} />
        </div>
      }
    >
      <LoginForm />
    </Suspense>
  );
}
