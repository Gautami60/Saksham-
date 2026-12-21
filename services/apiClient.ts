import type {
  AuditLogEntry,
  CohortPsychosocialCell,
  ConsentRecord,
  DataSourceStatus,
  HumanReviewCase,
  ModelRegistryItem,
  NotificationItem,
  OperationalLoadTrendPoint,
  PersonnelRecord,
  RecoveryTrajectoryPoint,
  ReviewStatusLabel,
  UserRole,
  WearableSignalRecord,
  WellnessCheckInEntry,
} from "@/types/saksham";
import {
  AUDIT_LOGS,
  COHORT_PSYCHOSOCIAL_HEATMAP,
  DATA_SOURCES,
  INITIAL_CONSENT_RECORDS,
  INITIAL_HUMAN_REVIEW_CASES,
  INITIAL_NOTIFICATIONS,
  INITIAL_WELLNESS_HISTORY,
  MODEL_REGISTRY,
  OPERATIONAL_LOAD_TREND,
  PERSONNEL_RECORDS,
  RECOVERY_TRAJECTORY_SERIES,
  WEARABLE_SIGNALS,
} from "@/lib/syntheticData";

function resolveApiUrl(path: string): string {
  const normalizedPath = path.startsWith("/") ? path : `/${path}`;

  if (typeof window === "undefined") {
    const internalServiceUrl =
      process.env.BACKEND_URL || process.env.NEXT_PUBLIC_API_BASE_URL || "http://127.0.0.1:8000";
    const originBase = internalServiceUrl.replace(/\/api\/v1\/?$/, "");
    return new URL(`/api/v1${normalizedPath}`, originBase).toString();
  }

  const clientBase = (process.env.NEXT_PUBLIC_API_BASE_URL || "/api/v1").replace(/\/$/, "");
  return `${clientBase}${normalizedPath}`;
}

async function tryFetch<T>(path: string, options?: RequestInit, fallback?: T): Promise<{ data: T; live: boolean }> {
  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 1600);
    const res = await fetch(resolveApiUrl(path), {
      ...options,
      headers: {
        "Content-Type": "application/json",
        ...(options?.headers || {}),
      },
      signal: controller.signal,
    });
    clearTimeout(timeout);
    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`);
    }
    const json = (await res.json()) as T;
    return { data: json, live: true };
  } catch {
    if (fallback !== undefined) {
      return { data: fallback, live: false };
    }
    throw new Error(`API unavailable for ${path}`);
  }
}

export const sakshamApi = {
  async checkGatewayHealth(): Promise<{ status: string; services: number; live: boolean }> {
    const res = await tryFetch<{ status: string; mounted_services: number }>(
      "/health",
      undefined,
      { status: "synthetic-local", mounted_services: 12 }
    );
    return { status: res.data.status, services: res.data.mounted_services, live: res.live };
  },

  async fetchPersonnel(role: UserRole): Promise<{ data: PersonnelRecord[]; live: boolean }> {
    return tryFetch<PersonnelRecord[]>(
      `/personnel?role=${encodeURIComponent(role)}`,
      { headers: { "X-Saksham-Role": role } },
      role === "commander" ? [] : PERSONNEL_RECORDS
    );
  },

  async fetchOperationalTrend(): Promise<{ data: OperationalLoadTrendPoint[]; live: boolean }> {
    return tryFetch<OperationalLoadTrendPoint[]>("/operational/load-trend", undefined, OPERATIONAL_LOAD_TREND);
  },

  async fetchRecoveryTrajectory(): Promise<{ data: RecoveryTrajectoryPoint[]; live: boolean }> {
    return tryFetch<RecoveryTrajectoryPoint[]>("/analytics/recovery-trajectory", undefined, RECOVERY_TRAJECTORY_SERIES);
  },

  async fetchCohortHeatmap(): Promise<{ data: CohortPsychosocialCell[]; live: boolean }> {
    return tryFetch<CohortPsychosocialCell[]>("/organizational/psychosocial-heatmap", undefined, COHORT_PSYCHOSOCIAL_HEATMAP);
  },

  async fetchReviewCases(): Promise<{ data: HumanReviewCase[]; live: boolean }> {
    return tryFetch<HumanReviewCase[]>("/human-review/cases", undefined, INITIAL_HUMAN_REVIEW_CASES);
  },

  async submitCaseDecision(
    caseId: string,
    payload: {
      status: ReviewStatusLabel;
      decisionReason: string;
      followUpDate: string;
      observedOutcome?: string;
    },
    role: UserRole
  ): Promise<{ ok: boolean; live: boolean }> {
    const res = await tryFetch<{ ok: boolean }>(
      `/human-review/cases/${encodeURIComponent(caseId)}/decision`,
      {
        method: "POST",
        headers: { "X-Saksham-Role": role },
        body: JSON.stringify(payload),
      },
      { ok: true }
    );
    return { ok: res.data.ok, live: res.live };
  },

  async fetchWellnessCheckIns(): Promise<{ data: WellnessCheckInEntry[]; live: boolean }> {
    return tryFetch<WellnessCheckInEntry[]>("/wellness/checkins", undefined, INITIAL_WELLNESS_HISTORY);
  },

  async submitWellnessCheckIn(entry: WellnessCheckInEntry): Promise<{ ok: boolean; live: boolean }> {
    const res = await tryFetch<{ ok: boolean }>(
      "/wellness/checkins",
      {
        method: "POST",
        body: JSON.stringify(entry),
      },
      { ok: true }
    );
    return { ok: res.data.ok, live: res.live };
  },

  async fetchDataSources(): Promise<{ data: DataSourceStatus[]; live: boolean }> {
    return tryFetch<DataSourceStatus[]>("/operational/sources", undefined, DATA_SOURCES);
  },

  async fetchConsentRecords(): Promise<{ data: ConsentRecord[]; live: boolean }> {
    return tryFetch<ConsentRecord[]>("/governance/consents", undefined, INITIAL_CONSENT_RECORDS);
  },

  async fetchAuditLogs(): Promise<{ data: AuditLogEntry[]; live: boolean }> {
    return tryFetch<AuditLogEntry[]>("/governance/audit-logs", undefined, AUDIT_LOGS);
  },

  async fetchModelRegistry(): Promise<{ data: ModelRegistryItem[]; live: boolean }> {
    return tryFetch<ModelRegistryItem[]>("/intelligence/models", undefined, MODEL_REGISTRY);
  },

  async fetchWearableSignals(): Promise<{ data: WearableSignalRecord[]; live: boolean }> {
    return tryFetch<WearableSignalRecord[]>("/devices/signals", undefined, WEARABLE_SIGNALS);
  },

  async fetchNotifications(): Promise<{ data: NotificationItem[]; live: boolean }> {
    return tryFetch<NotificationItem[]>("/notifications", undefined, INITIAL_NOTIFICATIONS);
  },
};

