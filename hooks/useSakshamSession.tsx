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
import {
  AUDIT_LOGS,
  INITIAL_CONSENT_RECORDS,
  INITIAL_HUMAN_REVIEW_CASES,
  INITIAL_NOTIFICATIONS,
  INITIAL_WELLNESS_HISTORY,
  PERSONNEL_RECORDS,
} from "@/lib/syntheticData";
import { ROLE_METADATA } from "@/lib/roles";
import { sakshamApi } from "@/services/apiClient";

interface SakshamContextValue {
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
  toggleConsent: (id: string) => void;
  notifications: NotificationItem[];
  markNotificationRead: (id: string) => void;
  auditLogs: AuditLogEntry[];
  gatewayLive: boolean;
  wearableEnabled: boolean;
  setWearableEnabled: (v: boolean) => void;
}

const SakshamContext = createContext<SakshamContextValue | null>(null);

export function SakshamProvider({ children }: { children: React.ReactNode }) {
  const [role, setRoleState] = useState<UserRole>("welfare_officer");
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [selectedPersonnelId, setSelectedPersonnelId] = useState<string>(PERSONNEL_RECORDS[0].pseudonymId);
  const [personnel, setPersonnel] = useState<PersonnelRecord[]>(PERSONNEL_RECORDS);
  const [cases, setCases] = useState<HumanReviewCase[]>(INITIAL_HUMAN_REVIEW_CASES);
  const [wellnessHistory, setWellnessHistory] = useState<WellnessCheckInEntry[]>(INITIAL_WELLNESS_HISTORY);
  const [offlineMode, setOfflineMode] = useState(false);
  const [consents, setConsents] = useState<ConsentRecord[]>(INITIAL_CONSENT_RECORDS);
  const [notifications, setNotifications] = useState<NotificationItem[]>(INITIAL_NOTIFICATIONS);
  const [auditLogs, setAuditLogs] = useState<AuditLogEntry[]>(AUDIT_LOGS);
  const [gatewayLive, setGatewayLive] = useState(false);
  const [wearableEnabled, setWearableEnabled] = useState(false);

  useEffect(() => {
    let active = true;
    (async () => {
      const health = await sakshamApi.checkGatewayHealth();
      if (!active) return;
      setGatewayLive(health.live);
      if (health.live) {
        const [casesRes, auditRes] = await Promise.all([
          sakshamApi.fetchReviewCases(),
          sakshamApi.fetchAuditLogs(),
        ]);
        if (!active) return;
        if (casesRes.live && casesRes.data.length) setCases(casesRes.data);
        if (auditRes.live && auditRes.data.length) setAuditLogs(auditRes.data);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const appendAudit = useCallback((action: string, targetResource: string, purposeCode: string, actorRole: UserRole) => {
    const meta = ROLE_METADATA[actorRole];
    const entry: AuditLogEntry = {
      id: `AUD-${Math.floor(1000 + Math.random() * 9000)}`,
      timestamp: new Date().toISOString().replace("T", " ").slice(0, 19) + " UTC",
      actorRole: meta.label,
      actorId: meta.actorCode,
      action,
      targetResource,
      purposeCode,
      outcome: "Authorized",
      ipSegment: "10.24.8.14",
    };
    setAuditLogs((prev) => [entry, ...prev]);
  }, []);

  const setRole = useCallback(
    (nextRole: UserRole) => {
      setRoleState(nextRole);
      appendAudit("SWITCH_SESSION_ROLE", `ROLE:${nextRole.toUpperCase()}`, "DEMO_ROLE_CONTEXT", nextRole);
    },
    [appendAudit]
  );

  const updateCaseDecision = useCallback(
    async (
      caseId: string,
      status: ReviewStatusLabel,
      decisionReason: string,
      followUpDate: string,
      observedOutcome?: string
    ) => {
      await sakshamApi.submitCaseDecision(caseId, { status, decisionReason, followUpDate, observedOutcome }, role);
      setCases((prev) =>
        prev.map((c) =>
          c.caseId === caseId
            ? {
                ...c,
                status,
                decisionReason,
                followUpDate,
                observedOutcome: observedOutcome ?? c.observedOutcome,
                updatedAt: new Date().toISOString(),
                welfareOutput: {
                  ...c.welfareOutput,
                  humanReviewStatus: status,
                },
              }
            : c
        )
      );
      setPersonnel((prev) =>
        prev.map((p) => {
          const matchedCase = cases.find((c) => c.caseId === caseId);
          if (matchedCase && p.pseudonymId === matchedCase.pseudonymId) {
            return {
              ...p,
              welfareOutput: {
                ...p.welfareOutput,
                humanReviewStatus: status,
              },
            };
          }
          return p;
        })
      );
      appendAudit(`HUMAN_REVIEW_${status.toUpperCase().replace(/\s+/g, "_")}`, caseId, "WELFARE_DECISION_LOG", role);
    },
    [appendAudit, cases, role]
  );

  const addWellnessCheckIn = useCallback(
    async (entry: Omit<WellnessCheckInEntry, "id" | "syncStatus">) => {
      const fullEntry: WellnessCheckInEntry = {
        ...entry,
        id: `CHK-${Math.floor(910 + Math.random() * 890)}`,
        syncStatus: offlineMode ? "Encrypted Local Queue" : "Synced",
      };
      if (!offlineMode) {
        await sakshamApi.submitWellnessCheckIn(fullEntry);
      }
      setWellnessHistory((prev) => [fullEntry, ...prev]);
      appendAudit(
        fullEntry.urgentSupportRequested ? "URGENT_SAFETY_PATHWAY_TRIGGERED" : "VOLUNTARY_WELLNESS_CHECKIN",
        fullEntry.id,
        "SELF_WELFARE_CONSENTED",
        role
      );
    },
    [appendAudit, offlineMode, role]
  );

  const syncQueuedCheckIns = useCallback(async () => {
    const queued = wellnessHistory.filter((w) => w.syncStatus === "Encrypted Local Queue");
    if (queued.length === 0) return 0;
    for (const item of queued) {
      await sakshamApi.submitWellnessCheckIn({ ...item, syncStatus: "Synced" });
    }
    setWellnessHistory((prev) => prev.map((w) => ({ ...w, syncStatus: "Synced" })));
    appendAudit("SYNC_OFFLINE_ENCRYPTED_QUEUE", `${queued.length}_RECORDS`, "FIELD_SYNC_TLS", role);
    return queued.length;
  }, [appendAudit, role, wellnessHistory]);

  const toggleConsent = useCallback(
    (id: string) => {
      setConsents((prev) =>
        prev.map((c) => {
          if (c.id === id && c.voluntary) {
            const nextGranted = !c.granted;
            appendAudit(
              nextGranted ? "CONSENT_GRANTED" : "CONSENT_REVOKED",
              c.id,
              "CONSENT_MANAGEMENT",
              role
            );
            return { ...c, granted: nextGranted, lastUpdated: new Date().toISOString().slice(0, 10) };
          }
          return c;
        })
      );
    },
    [appendAudit, role]
  );

  const markNotificationRead = useCallback((id: string) => {
    setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, unread: false } : n)));
  }, []);

  return (
    <SakshamContext.Provider
      value={{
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

