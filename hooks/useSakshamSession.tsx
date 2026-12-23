"use client";

import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import type {
  AuditLogEntry,
  ConsentRecord,
  HumanReviewCase,
  NotificationItem,
  PersonnelRecord,
  ReviewStatusLabel,
  UserRole,
  WellnessCheckInEntry,
} from "@/types/saksham";
import { ApiError, sakshamApi, type AuthenticatedUser } from "@/services/apiClient";

interface SakshamContextValue {
  authenticated: boolean;
  authLoading: boolean;
  authError: string | null;
  currentUser: AuthenticatedUser | null;
  login: (username: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  role: UserRole;
  setRole: (role: UserRole) => void;
  sidebarCollapsed: boolean;
  setSidebarCollapsed: (v: boolean) => void;
  mobileNavOpen: boolean;
  setMobileNavOpen: (v: boolean) => void;
  selectedPersonnelId: string;
  setSelectedPersonnelId: (id: string) => void;
  personnel: PersonnelRecord[];
  cases: HumanReviewCase[];
  updateCaseDecision: (
    caseId: string,
    status: ReviewStatusLabel,
    decisionReason: string,
    followUpDate: string,
    observedOutcome?: string
  ) => Promise<void>;
  wellnessHistory: WellnessCheckInEntry[];
  addWellnessCheckIn: (entry: Omit<WellnessCheckInEntry, "id" | "syncStatus">) => Promise<void>;
  offlineMode: boolean;
  setOfflineMode: (v: boolean) => void;
  syncQueuedCheckIns: () => Promise<number>;
  consents: ConsentRecord[];
  toggleConsent: (id: string) => Promise<void>;
  notifications: NotificationItem[];
  markNotificationRead: (id: string) => Promise<void>;
  auditLogs: AuditLogEntry[];
  gatewayLive: boolean;
  wearableEnabled: boolean;
  setWearableEnabled: (v: boolean) => void;
  lastError: string | null;
  refreshAuthorizedData: () => Promise<void>;
}

const SakshamContext = createContext<SakshamContextValue | null>(null);

export function SakshamProvider({ children }: { children: React.ReactNode }) {
  const [authenticated, setAuthenticated] = useState(false);
  const [authLoading, setAuthLoading] = useState(true);
  const [authError, setAuthError] = useState<string | null>(null);
  const [currentUser, setCurrentUser] = useState<AuthenticatedUser | null>(null);
  const [lastError, setLastError] = useState<string | null>(null);
  const [gatewayLive, setGatewayLive] = useState(false);

  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [selectedPersonnelId, setSelectedPersonnelId] = useState<string>("");
  const [personnel, setPersonnel] = useState<PersonnelRecord[]>([]);
  const [cases, setCases] = useState<HumanReviewCase[]>([]);
  const [wellnessHistory, setWellnessHistory] = useState<WellnessCheckInEntry[]>([]);
  const [offlineMode, setOfflineMode] = useState(false);
  const [consents, setConsents] = useState<ConsentRecord[]>([]);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLogEntry[]>([]);
  const [wearableEnabled, setWearableEnabled] = useState(false);

  const role: UserRole = currentUser?.role ?? "personnel";

  const clearDomainState = useCallback(() => {
    setPersonnel([]);
    setCases([]);
    setWellnessHistory([]);
    setConsents([]);
    setNotifications([]);
    setAuditLogs([]);
    setSelectedPersonnelId("");
  }, []);

  const loadAuthorizedData = useCallback(async (user: AuthenticatedUser) => {
    setLastError(null);
    const tasks: Promise<void>[] = [
      sakshamApi
        .fetchNotifications()
        .then(setNotifications)
        .catch(() => setNotifications([])),
    ];

    if (user.role === "personnel" || user.role === "welfare_officer" || user.role === "clinical_professional") {
      tasks.push(
        sakshamApi
          .fetchPersonnel()
          .then((rows) => {
            setPersonnel(rows);
            if (rows.length > 0) setSelectedPersonnelId(rows[0].pseudonymId);
          })
          .catch((err) => {
            setPersonnel([]);
            if (err instanceof ApiError && err.status !== 403) setLastError(err.message);
          })
      );
      tasks.push(
        sakshamApi
          .fetchWellnessCheckIns()
          .then(setWellnessHistory)
          .catch(() => setWellnessHistory([]))
      );
    }

    if (user.role === "welfare_officer" || user.role === "clinical_professional") {
      tasks.push(
        sakshamApi
          .fetchReviewCases()
          .then(setCases)
          .catch((err) => {
            setCases([]);
            if (err instanceof ApiError && err.status !== 403) setLastError(err.message);
          })
      );
    }

    if (user.role === "personnel") {
      tasks.push(
        sakshamApi
          .fetchConsentRecords()
          .then(setConsents)
          .catch(() => setConsents([]))
      );
    }

    if (user.role === "system_admin" || user.role === "ml_governance") {
      tasks.push(
        sakshamApi
          .fetchAuditLogs()
          .then(setAuditLogs)
          .catch(() => setAuditLogs([]))
      );
    }

    await Promise.all(tasks);
  }, []);

  // Hydrate strictly from server-verified /identity/me
  useEffect(() => {
    let active = true;
    (async () => {
      try {
        await sakshamApi.checkGatewayHealth();
        if (!active) return;
        setGatewayLive(true);
      } catch {
        if (!active) return;
        setGatewayLive(false);
      }

      try {
        const me = await sakshamApi.getMe();
        if (!active) return;
        if (me.authenticated && me.user) {
          setCurrentUser(me.user);
          setAuthenticated(true);
          setAuthError(null);
          await loadAuthorizedData(me.user);
        } else {
          setCurrentUser(null);
          setAuthenticated(false);
          clearDomainState();
        }
      } catch (err) {
        if (!active) return;
        setCurrentUser(null);
        setAuthenticated(false);
        clearDomainState();
        if (err instanceof ApiError && err.status !== 401) {
          setAuthError(err.message);
        }
      } finally {
        if (active) setAuthLoading(false);
      }
    })();

    return () => {
      active = false;
    };
  }, [clearDomainState, loadAuthorizedData]);

  const login = useCallback(
    async (username: string, password: string) => {
      setAuthError(null);
      setLastError(null);
      try {
        const res = await sakshamApi.login(username, password);
        setCurrentUser(res.user);
        setAuthenticated(true);
        setGatewayLive(true);
        await loadAuthorizedData(res.user);
      } catch (err) {
        setCurrentUser(null);
        setAuthenticated(false);
        clearDomainState();
        const message = err instanceof Error ? err.message : "Authentication failed.";
        setAuthError(message);
        throw err;
      }
    },
    [clearDomainState, loadAuthorizedData]
  );

  const logout = useCallback(async () => {
    try {
      await sakshamApi.logout();
    } catch {
      // Clear local session state even if server session already expired
    } finally {
      setCurrentUser(null);
      setAuthenticated(false);
      setAuthError(null);
      setLastError(null);
      clearDomainState();
    }
  }, [clearDomainState]);

  // Client-side role switching is intentionally disabled — security requires real authentication
  const setRole = useCallback(() => {
    setLastError("Role switching is disabled. Sign out and sign in with the target account credentials.");
  }, []);

  const refreshAuthorizedData = useCallback(async () => {
    if (!currentUser) return;
    await loadAuthorizedData(currentUser);
  }, [currentUser, loadAuthorizedData]);

  const updateCaseDecision = useCallback(
    async (
      caseId: string,
      status: ReviewStatusLabel,
      decisionReason: string,
      followUpDate: string,
      observedOutcome?: string
    ) => {
      setLastError(null);
      try {
        const result = await sakshamApi.submitCaseDecision(caseId, {
          status,
          decisionReason,
          followUpDate,
          observedOutcome,
        });
        setCases((prev) => prev.map((c) => (c.caseId === caseId ? result.case : c)));
        if (currentUser) {
          await loadAuthorizedData(currentUser);
        }
      } catch (err) {
        const message = err instanceof Error ? err.message : "Failed to save human review decision.";
        setLastError(message);
        throw err;
      }
    },
    [currentUser, loadAuthorizedData]
  );

  const addWellnessCheckIn = useCallback(
    async (entry: Omit<WellnessCheckInEntry, "id" | "syncStatus">) => {
      setLastError(null);
      if (offlineMode) {
        const queued: WellnessCheckInEntry = {
          ...entry,
          id: `CHK-Q-${Date.now()}`,
          syncStatus: "Encrypted Local Queue",
        };
        setWellnessHistory((prev) => [queued, ...prev]);
        return;
      }
      try {
        const result = await sakshamApi.submitWellnessCheckIn(entry);
        setWellnessHistory((prev) => [result.checkin, ...prev]);
        if (currentUser) {
          sakshamApi.fetchNotifications().then(setNotifications).catch(() => undefined);
        }
      } catch (err) {
        const message = err instanceof Error ? err.message : "Failed to record wellness check-in.";
        setLastError(message);
        throw err;
      }
    },
    [currentUser, offlineMode]
  );

  const syncQueuedCheckIns = useCallback(async () => {
    const queued = wellnessHistory.filter((w) => w.syncStatus === "Encrypted Local Queue");
    if (queued.length === 0) return 0;
    let syncedCount = 0;
    for (const item of queued) {
      const res = await sakshamApi.submitWellnessCheckIn({
        date: item.date,
        sleepQuality: item.sleepQuality,
        physicalFatigue: item.physicalFatigue,
        workloadManageability: item.workloadManageability,
        recoverySatisfaction: item.recoverySatisfaction,
        voluntaryNote: item.voluntaryNote,
        urgentSupportRequested: item.urgentSupportRequested,
        consentVerified: item.consentVerified,
        syncStatus: "Synced",
      });
      setWellnessHistory((prev) => prev.map((w) => (w.id === item.id ? res.checkin : w)));
      syncedCount += 1;
    }
    return syncedCount;
  }, [wellnessHistory]);

  const toggleConsent = useCallback(
    async (consentCode: string) => {
      setLastError(null);
      const target = consents.find((c) => c.id === consentCode);
      if (!target || !target.voluntary) return;
      try {
        const res = await sakshamApi.updateConsent(consentCode, !target.granted);
        setConsents((prev) => prev.map((c) => (c.id === consentCode ? res.consent : c)));
      } catch (err) {
        const message = err instanceof Error ? err.message : "Failed to update consent record.";
        setLastError(message);
        throw err;
      }
    },
    [consents]
  );

  const markNotificationRead = useCallback(async (notificationCode: string) => {
    try {
      await sakshamApi.markNotificationRead(notificationCode);
      setNotifications((prev) => prev.map((n) => (n.id === notificationCode ? { ...n, unread: false } : n)));
    } catch (err) {
      const message = err instanceof Error ? err.message : "Failed to acknowledge notification.";
      setLastError(message);
    }
  }, []);

  return (
    <SakshamContext.Provider
      value={{
        authenticated,
        authLoading,
        authError,
        currentUser,
        login,
        logout,
        role,
        setRole,
        sidebarCollapsed,
        setSidebarCollapsed,
        mobileNavOpen,
        setMobileNavOpen,
        selectedPersonnelId,
        setSelectedPersonnelId,
        personnel,
        cases,
        updateCaseDecision,
        wellnessHistory,
        addWellnessCheckIn,
        offlineMode,
        setOfflineMode,
        syncQueuedCheckIns,
        consents,
        toggleConsent,
        notifications,
        markNotificationRead,
        auditLogs,
        gatewayLive,
        wearableEnabled,
        setWearableEnabled,
        lastError,
        refreshAuthorizedData,
      }}
    >
      {children}
    </SakshamContext.Provider>
  );
}

export function useSakshamSession() {
  const ctx = useContext(SakshamContext);
  if (!ctx) throw new Error("useSakshamSession must be used inside SakshamProvider");
  return ctx;
}
