"use client";

import React, { useState } from "react";
import { motion } from "framer-motion";
import { AlertCircle, Lock } from "lucide-react";
import { BrandEmblem } from "@/components/BrandEmblem";
import { Sidebar } from "@/components/layout/Sidebar";
import { Topbar } from "@/components/layout/Topbar";
import { useSakshamSession } from "@/hooks/useSakshamSession";

function AuthGateScreen() {
  const { login, authError, gatewayLive } = useSakshamSession();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError(null);
    if (!username.trim() || !password) {
      setLocalError("Enter both username and password.");
      return;
    }
    setSubmitting(true);
    try {
      await login(username.trim(), password);
      setPassword("");
    } catch (err) {
      setLocalError(err instanceof Error ? err.message : "Sign-in failed.");
    } finally {
      setSubmitting(false);
    }
  };

  const displayError = localError || authError;

  return (
    <div className="min-h-screen bg-[#080B08] text-[#F1F2E9] bg-tactical-grid flex items-center justify-center p-4">
      <div className="w-full max-w-md panel-elevated rounded-2xl p-6 sm:p-8 border border-[rgba(180,212,119,0.28)] space-y-6">
        <div className="flex flex-col items-center text-center space-y-3">
          <BrandEmblem size={48} animated />
          <div>
            <h1 className="font-display text-2xl font-semibold tracking-[0.14em]">SAKSHAM</h1>
            <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#92998B] mt-1">
              Authorized Welfare Intelligence Access
            </p>
          </div>
        </div>

        {!gatewayLive && (
          <div className="rounded-lg p-3 bg-[#D69B48]/15 border border-[#D69B48]/40 text-xs text-[#D69B48] flex items-start gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>Backend API is unreachable. Start the FastAPI server and PostgreSQL before signing in.</span>
          </div>
        )}

        {displayError && (
          <div className="rounded-lg p-3 bg-[#D76B57]/15 border border-[#D76B57]/40 text-xs text-[#D76B57] flex items-start gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{displayError}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <label htmlFor="saksham-username" className="font-mono text-[10px] uppercase tracking-wider text-[#92998B] block">
              Username
            </label>
            <input
              id="saksham-username"
              type="text"
              autoComplete="username"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="e.g. wo.alpha"
              className="w-full rounded-lg bg-[#101510] border border-[rgba(180,195,155,0.2)] px-3.5 py-2.5 text-sm text-[#F1F2E9] focus:outline-none focus:border-[#B4D477]"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="saksham-password" className="font-mono text-[10px] uppercase tracking-wider text-[#92998B] block">
              Password
            </label>
            <input
              id="saksham-password"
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
            disabled={submitting}
            className="w-full inline-flex items-center justify-center gap-2 py-2.5 rounded-lg bg-[#B4D477] hover:bg-[#c5e28d] disabled:opacity-50 text-[#080B08] font-display font-semibold text-sm cursor-pointer"
          >
            <Lock className="w-4 h-4" />
            {submitting ? "Verifying Session..." : "Sign In"}
          </button>
        </form>

        <div className="text-[11px] font-mono text-[#92998B] text-center border-t border-[rgba(180,195,155,0.12)] pt-4">
          Exhibition environment · Credentials are verified server-side via opaque DB-backed HttpOnly sessions.
        </div>
      </div>
    </div>
  );
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const { authenticated, authLoading } = useSakshamSession();

  if (authLoading) {
    return (
      <div className="min-h-screen bg-[#080B08] text-[#F1F2E9] flex flex-col items-center justify-center gap-3">
        <BrandEmblem size={42} animated />
        <span className="font-mono text-xs text-[#92998B] tracking-widest uppercase">
          Verifying server session...
        </span>
      </div>
    );
  }

  if (!authenticated) {
    return <AuthGateScreen />;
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
