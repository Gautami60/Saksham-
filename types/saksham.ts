export type UserRole =
  | "personnel"
  | "welfare_officer"
  | "commander"
  | "clinical_professional"
  | "system_admin"
  | "ml_governance";

export type ModuleSlug =
  | "command-dashboard"
  | "my-welfare"
  | "personnel-directory"
  | "personnel-profile"
  | "personal-baselines"
  | "operational-load"
  | "fatigue-risk"
  | "recovery-trajectory"
  | "wellness-intelligence"
  | "contextual-risk-fusion"
  | "organizational-risk"
  | "intervention-intelligence"
  | "human-review"
  | "data-ingestion"
  | "data-sources"
  | "data-quality"
  | "wearable-integration"
  | "consent-management"
  | "access-control"
  | "audit-logs"
  | "privacy-governance"
  | "reports-analytics"
  | "model-monitoring"
  | "notifications"
  | "system-settings";

export type WelfareStateLabel = "Baseline" | "Watch" | "Elevated" | "Priority Review";
export type TrajectoryLabel = "Improving" | "Stable" | "Deteriorating";
export type ConfidenceLabel = "High" | "Moderate" | "Limited";
export type ReviewStatusLabel =
  | "Pending Human Review"
  | "Under Review"
  | "Accepted"
  | "Modified"
  | "Rejected"
  | "No Intervention Required"
  | "Intervention Initiated"
  | "Follow-up Due"
  | "Follow-up Scheduled"
  | "Completed"
  | "Closed";

export interface WelfareIntelligenceOutput {
  currentState: WelfareStateLabel;
  trajectory: TrajectoryLabel;
  confidence: ConfidenceLabel;
  evidenceCompleteness: number;
  contributingIndicators: string[];
  recommendedNextStep: string;
  humanReviewStatus: ReviewStatusLabel;
  isSynthetic: true;
  disclaimer: string;
}

export interface PersonnelRecord {
  pseudonymId: string;
  displayCode: string;
  unitCohort: string;
  roleCategory: string;
  serviceBand: string;
  dutyDuration7dHours: number;
  nightDutyCount14d: number;
  consecutiveDutyDays: number;
  deploymentCategory: "Static" | "Field Rotation" | "High-Altitude" | "Quick-Response";
  deploymentDays: number;
  trainingLoadLevel: "Low" | "Moderate" | "High";
  restHoursAvg7d: number;
  recoveryDebtIndex: number; // Product-derived internal indicator only
  welfareOutput: WelfareIntelligenceOutput;
  baselineConfidence: ConfidenceLabel;
  dataSufficiencyPct: number;
  consentActive: boolean;
  wearableLinked: boolean;
  lastCheckInAt: string;
}

export interface OperationalLoadTrendPoint {
  period: string;
  dayDutyHrs: number;
  nightDutyHrs: number;
  restOpportunityHrs: number;
  consecutivePeakDays: number;
  trainingLoadIndex: number;
}

export interface RecoveryTrajectoryPoint {
  day: string;
  recoveryDebtIndex: number;
  restHours: number;
  baselineBand: number;
  interventionMarker?: string;
}

export interface CohortPsychosocialCell {
  cohortId: string;
  cohortName: string;
  sampleSize: number; // Always >= 15 for privacy aggregation threshold
  nightDutyConcentration: "Low" | "Moderate" | "Elevated" | "High";
  recoveryGapScore: number;
  workloadPressure: "Nominal" | "Watch" | "Elevated";
  deploymentIntensity: "Low" | "Moderate" | "High";
  trainingCycleStrain: "Low" | "Moderate" | "Elevated";
  interventionAdoptionPct: number;
}

export type InterventionLevel = 0 | 1 | 2 | 3 | 4;

export interface InterventionCatalogueItem {
  id: string;
  level: InterventionLevel;
  levelName:
    | "Self-Management"
    | "Preventive Welfare"
    | "Organizational Adjustment"
    | "Professional Support"
    | "Safety Pathway";
  title: string;
  description: string;
  applicablePolicy: string;
  eligibilityConstraint: string;
  authorizedOwner: string;
  typicalDuration: string;
}

export interface HumanReviewCase {
  caseId: string;
  pseudonymId: string;
  unitCohort: string;
  detectedPattern: string;
  welfareOutput: WelfareIntelligenceOutput;
  evidenceSources: { source: string; freshness: string; completeness: number }[];
  missingInformation: string[];
  applicablePolicy: string;
  recommendedLevel: InterventionLevel;
  recommendedInterventionTitle: string;
  authorizedDecisionOwner: string;
  assignedTo: string;
  status: ReviewStatusLabel;
  followUpDate: string;
  reviewNotes: string;
  decisionReason?: string;
  observedOutcome?: string;
  updatedAt: string;
}

export interface WellnessCheckInEntry {
  id: string;
  date: string;
  sleepQuality: 1 | 2 | 3 | 4 | 5;
  physicalFatigue: 1 | 2 | 3 | 4 | 5;
  workloadManageability: 1 | 2 | 3 | 4 | 5;
  recoverySatisfaction: 1 | 2 | 3 | 4 | 5;
  voluntaryNote: string;
  urgentSupportRequested: boolean;
  consentVerified: boolean;
  syncStatus: "Synced" | "Encrypted Local Queue";
}

export interface DataSourceStatus {
  id: string;
  name: string;
  category: "HRMS" | "Duty & Deployment" | "Leave & Training" | "Voluntary Wellness" | "Optional P1 Device";
  connectionStatus: "Connected" | "Degraded" | "Optional / Disconnected";
  lastSync: string;
  completenessPct: number;
  freshnessMinutes: number;
  schemaValid: boolean;
  recordsProcessed24h: number;
  failedJobs24h: number;
}

export interface ConsentRecord {
  id: string;
  category: string;
  purpose: string;
  voluntary: boolean;
  granted: boolean;
  retentionWindow: string;
  lastUpdated: string;
  accessibleBy: string[];
}

export interface AuditLogEntry {
  id: string;
  timestamp: string;
  actorRole: string;
  actorId: string;
  action: string;
  targetResource: string;
  purposeCode: string;
  outcome: "Authorized" | "Denied (ABAC Policy)" | "Aggregated Only";
  ipSegment: string;
}

export interface ModelRegistryItem {
  modelId: string;
  name: string;
  version: string;
  maturity: "Validated Production" | "Shadow Validation" | "Prototype Demonstration";
  calibrationScore: number;
  subgroupParityDelta: number;
  driftStatus: "Nominal" | "Monitor" | "Recalibration Queued";
  lastValidated: string;
  rollbackVersion: string;
}

export interface WearableSignalRecord {
  id: string;
  pseudonymId: string;
  deviceSource: string;
  timestamp: string;
  signalType: "Resting HR Band" | "Sleep Window Duration" | "Activity Recovery Ratio";
  normalizedValue: string;
  signalQualityPct: number;
  consentActive: boolean;
}

export interface NotificationItem {
  id: string;
  title: string;
  detail: string;
  severity: "info" | "warning" | "priority";
  timestamp: string;
  targetModule: ModuleSlug;
  unread: boolean;
  visibleTo: UserRole[];
}

export interface ArchitectureNode {
  id: string;
  layer: 1 | 2 | 3 | 4 | 5;
  layerName: string;
  name: string;
  shortTag: string;
  responsibilities: string[];
  dataExchanged: string[];
  protocol: string;
}

