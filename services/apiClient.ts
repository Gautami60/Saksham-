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
  WellnessCheckInEntry,
} from "@/types/saksham";

export interface InterventionRecord {
  interventionCode: string;
  caseCode: string;
  category: string;
  title: string;
  description: string;
  reasonForRecommendation: string;
  approvalStatus: string;
  approvedBy: string | null;
  startDate: string | null;
  targetFollowUpDate: string;
  actualCompletionDate: string | null;
  outcomeStatus: string;
  notes: string;
  supportingEvidence: string[];
  updatedAt: string;
}

export interface OutcomeMeasurementRecord {
  measurementCode: string;
  interventionCode?: string;
  outcomeClassification: string;
  reviewerAssessment: string;
  preOperationalSnapshot: Record<string, number | string | null>;
  postOperationalSnapshot: Record<string, number | string | null>;
  preWellnessSnapshot?: Record<string, number | string | null>;
  postWellnessSnapshot?: Record<string, number | string | null>;
  causalCaveat: string;
  measuredAt: string;
}

export interface AuthenticatedUser {
  id: string;
  username: string;
  role: UserRole;
  actorCode: string;
  displayName: string;
  unitCohort: string | null;
  personnelId: string | null;
  isActive: boolean;
}

export class ApiError extends Error {
  status: number;
  retryAfter: string | null;
  constructor(status: number, message: string, retryAfter: string | null = null) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.retryAfter = retryAfter;
  }
}

let memoryCsrfToken: string | null = null;

export function setCsrfToken(token: string | null) {
  memoryCsrfToken = token;
}

function readCookie(name: string): string | null {
  if (typeof document === "undefined") return null;
  const escaped = name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const match = document.cookie.match(new RegExp(`(?:^|; )${escaped}=([^;]*)`));
  return match ? decodeURIComponent(match[1]) : null;
}

function getCsrfToken(): string | null {
  return readCookie("saksham_csrf") || memoryCsrfToken;
}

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

async function apiFetch<T>(path: string, options: RequestInit = {}): Promise<T> {
  const method = (options.method || "GET").toUpperCase();
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    ...(options.headers as Record<string, string> | undefined),
  };

  if (method !== "GET" && method !== "HEAD" && method !== "OPTIONS") {
    const csrf = getCsrfToken();
    if (csrf) {
      headers["X-CSRF-Token"] = csrf;
    }
  }

  const res = await fetch(resolveApiUrl(path), {
    ...options,
    method,
    headers,
    credentials: "include",
  });

  if (!res.ok) {
    let detail = `Request failed with status ${res.status}`;
    try {
      const body = (await res.json()) as { detail?: string; type?: string; correlationId?: string };
      if (body?.detail) {
        detail = body.type ? `${body.detail} (${body.type})` : body.detail;
      }
    } catch {
      // keep default detail
    }
    throw new ApiError(res.status, detail, res.headers.get("retry-after"));
  }

  return (await res.json()) as T;
}

export const sakshamApi = {
  async checkGatewayHealth(): Promise<{ status: string; mounted_services: number }> {
    return apiFetch<{ status: string; mounted_services: number }>("/health");
  },

  async login(
    username: string,
    password: string
  ): Promise<{ authenticated: boolean; user: AuthenticatedUser; csrfToken: string; expiresAt: string }> {
    const data = await apiFetch<{
      authenticated: boolean;
      user: AuthenticatedUser;
      csrfToken: string;
      expiresAt: string;
    }>("/identity/login", {
      method: "POST",
      body: JSON.stringify({ username, password }),
    });
    setCsrfToken(data.csrfToken);
    return data;
  },

  async logout(): Promise<{ ok: boolean }> {
    const res = await apiFetch<{ ok: boolean }>("/identity/logout", { method: "POST" });
    setCsrfToken(null);
    return res;
  },

  async getMe(): Promise<{ authenticated: boolean; user: AuthenticatedUser }> {
    return apiFetch<{ authenticated: boolean; user: AuthenticatedUser }>("/identity/me");
  },

  async fetchPersonnel(): Promise<PersonnelRecord[]> {
    return apiFetch<PersonnelRecord[]>("/personnel");
  },

  async fetchOperationalTrend(): Promise<OperationalLoadTrendPoint[]> {
    return apiFetch<OperationalLoadTrendPoint[]>("/operational/load-trend");
  },

  async fetchRecoveryTrajectory(): Promise<RecoveryTrajectoryPoint[]> {
    return apiFetch<RecoveryTrajectoryPoint[]>("/analytics/recovery-trajectory");
  },

  async fetchCohortHeatmap(): Promise<CohortPsychosocialCell[]> {
    return apiFetch<CohortPsychosocialCell[]>("/organizational/psychosocial-heatmap");
  },

  async fetchReviewCases(): Promise<HumanReviewCase[]> {
    return apiFetch<HumanReviewCase[]>("/human-review/cases");
  },

  async submitCaseDecision(
    caseId: string,
    payload: {
      status: ReviewStatusLabel;
      decisionReason: string;
      followUpDate: string;
      observedOutcome?: string;
    }
  ): Promise<{ ok: boolean; case: HumanReviewCase }> {
    return apiFetch<{ ok: boolean; case: HumanReviewCase }>(
      `/human-review/cases/${encodeURIComponent(caseId)}/decision`,
      {
        method: "POST",
        body: JSON.stringify(payload),
      }
    );
  },

  async fetchWellnessCheckIns(): Promise<WellnessCheckInEntry[]> {
    return apiFetch<WellnessCheckInEntry[]>("/wellness/checkins");
  },

  async submitWellnessCheckIn(
    entry: Omit<WellnessCheckInEntry, "id" | "syncStatus"> & { id?: string; syncStatus?: string }
  ): Promise<{ ok: boolean; checkin: WellnessCheckInEntry; safety_pathway_triggered: boolean }> {
    return apiFetch<{ ok: boolean; checkin: WellnessCheckInEntry; safety_pathway_triggered: boolean }>(
      "/wellness/checkins",
      {
        method: "POST",
        body: JSON.stringify(entry),
      }
    );
  },

  async fetchDataSources(): Promise<Record<string, unknown>[]> {
    return apiFetch<Record<string, unknown>[]>("/operational/sources");
  },

  async fetchDataQuality(): Promise<{
    calculatedAt: string;
    datasets: {
      dutyRecords: {
        recordCount: number;
        completenessPct: number | null;
        coverageStart: string | null;
        coverageEnd: string | null;
        freshnessDays: number | null;
        fieldState: string;
      };
      wellnessCheckins: {
        recordCount: number;
        latestDate: string | null;
        freshnessDays: number | null;
        fieldState: string;
      };
    };
    sources: Array<{
      sourceCode: string;
      name: string;
      category: string;
      adapterType: string;
      connectionStatus: string;
      isExternalConnected: boolean;
      expectedFreshnessHours: number;
      totalBatches: number;
      totalSubmittedRecords: number;
      acceptedRecords: number;
      rejectedRecords: number;
      duplicateRecords: number;
      validityPct: number | null;
      duplicateRatePct: number | null;
      sourceReliabilityPct: number | null;
      freshnessHours: number | null;
      lastSuccessfulIngestion: string | null;
      fieldState: string;
      qualityStatus: string;
    }>;
  }> {
    return apiFetch("/operational/data-quality");
  },

  async fetchIngestionBatches(): Promise<
    Array<{
      batchCode: string;
      sourceCode: string;
      adapterType: string;
      status: string;
      totalRecords: number;
      acceptedRecords: number;
      rejectedRecords: number;
      duplicateRecords: number;
      coverageStart: string | null;
      coverageEnd: string | null;
      errors: Array<{ row: number; reason: string }>;
      completedAt: string;
    }>
  > {
    return apiFetch("/operational/ingestion-batches");
  },

  async ingestOperationalJson(payload: {
    sourceCode: string;
    idempotencyKey: string;
    records: Array<{
      pseudonymId: string;
      dutyDate: string;
      shiftType: string;
      durationHours: number;
      isNightDuty: boolean;
      restHoursAfter: number;
      trainingLoadLevel: "Low" | "Moderate" | "High";
      deploymentCategory?: string;
    }>;
  }): Promise<{
    batchCode: string;
    status: string;
    idempotentReplay: boolean;
    acceptedRecords: number;
    rejectedRecords: number;
    duplicateRecords: number;
  }> {
    return apiFetch("/operational/ingest", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },

  async ingestOperationalCsv(payload: {
    sourceCode: string;
    idempotencyKey: string;
    csvContent: string;
  }): Promise<{
    batchCode: string;
    sourceCode: string;
    status: string;
    idempotentReplay: boolean;
    totalRecords: number;
    acceptedRecords: number;
    rejectedRecords: number;
    duplicateRecords: number;
    errors: Array<{ row: number; reason: string }>;
  }> {
    return apiFetch("/operational/ingest/csv", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },

  async fetchOperationalLoadAnalytics(pseudonymId?: string): Promise<Record<string, unknown>> {
    const query = pseudonymId ? `?pseudonym_id=${encodeURIComponent(pseudonymId)}` : "";
    return apiFetch(`/analytics/operational-load${query}`);
  },

  async fetchRecoveryTrajectoryAnalytics(pseudonymId?: string): Promise<Record<string, unknown>> {
    const query = pseudonymId ? `?pseudonym_id=${encodeURIComponent(pseudonymId)}` : "";
    return apiFetch(`/analytics/recovery-trajectory${query}`);
  },

  async fetchContextualFusion(pseudonymId: string): Promise<Record<string, unknown>> {
    return apiFetch(`/intelligence/fusion/${encodeURIComponent(pseudonymId)}`);
  },

  async evaluateAndQueueReviewCase(pseudonymId: string): Promise<{
    fusion: Record<string, unknown>;
    reviewCase: HumanReviewCase | null;
  }> {
    return apiFetch(`/intelligence/evaluate/${encodeURIComponent(pseudonymId)}`, {
      method: "POST",
    });
  },

  async fetchDashboardSummary(): Promise<{
    calculatedAt: string;
    isSyntheticExhibitionData: boolean;
    minCohortAggregationSize: number;
    personnelCount: number;
    pendingHumanReviews: number | null;
    activeInterventions: number | null;
    dutyRecordCount: number;
    dutyCompletenessPct: number | null;
    dutyFieldState: string;
    dutyCoverageEnd: string | null;
    cohortsAboveThreshold: number;
  }> {
    return apiFetch("/organizational/dashboard-summary");
  },

  async fetchCaseDecisions(caseCode: string): Promise<
    Array<{
      id: string;
      status: string;
      decisionReason: string;
      followUpDate: string;
      observedOutcome: string | null;
      evidenceRef: string | null;
      decidedBy: string;
      createdAt: string;
    }>
  > {
    return apiFetch(`/human-review/cases/${encodeURIComponent(caseCode)}/decisions`);
  },

  async fetchInterventions(): Promise<InterventionRecord[]> {
    return apiFetch<InterventionRecord[]>("/interventions");
  },

  async createIntervention(payload: {
    caseCode: string;
    category: string;
    title: string;
    description: string;
    reasonForRecommendation: string;
    targetFollowUpDate: string;
    notes?: string;
    supportingEvidence?: string[];
  }): Promise<InterventionRecord> {
    return apiFetch<InterventionRecord>("/interventions", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },

  async approveIntervention(interventionCode: string): Promise<InterventionRecord> {
    return apiFetch<InterventionRecord>(`/interventions/${encodeURIComponent(interventionCode)}/approve`, {
      method: "POST",
    });
  },

  async measureInterventionOutcome(
    interventionCode: string,
    payload: {
      outcomeClassification: string;
      reviewerAssessment: string;
      actualCompletionDate?: string;
      notes?: string;
    }
  ): Promise<OutcomeMeasurementRecord> {
    return apiFetch<OutcomeMeasurementRecord>(
      `/interventions/${encodeURIComponent(interventionCode)}/measure-outcome`,
      {
        method: "POST",
        body: JSON.stringify(payload),
      }
    );
  },

  async fetchInterventionOutcomes(interventionCode: string): Promise<OutcomeMeasurementRecord[]> {
    return apiFetch<OutcomeMeasurementRecord[]>(
      `/interventions/${encodeURIComponent(interventionCode)}/outcomes`
    );
  },

  async fetchConsentRecords(): Promise<ConsentRecord[]> {
    return apiFetch<ConsentRecord[]>("/governance/consents");
  },

  async updateConsent(consentCode: string, granted: boolean): Promise<{ ok: boolean; consent: ConsentRecord }> {
    return apiFetch<{ ok: boolean; consent: ConsentRecord }>(
      `/governance/consents/${encodeURIComponent(consentCode)}`,
      {
        method: "PATCH",
        body: JSON.stringify({ granted }),
      }
    );
  },

  async fetchAuditLogs(): Promise<AuditLogEntry[]> {
    return apiFetch<AuditLogEntry[]>("/governance/audit-logs");
  },

  async fetchModelRegistry(): Promise<ModelRegistryItem[]> {
    return apiFetch<ModelRegistryItem[]>("/intelligence/models");
  },

  async fetchNotifications(): Promise<NotificationItem[]> {
    return apiFetch<NotificationItem[]>("/notifications");
  },

  async markNotificationRead(notificationCode: string): Promise<{ ok: boolean }> {
    return apiFetch<{ ok: boolean }>(`/notifications/${encodeURIComponent(notificationCode)}/read`, {
      method: "POST",
    });
  },
};
