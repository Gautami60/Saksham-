import type { ModuleSlug, UserRole } from "@/types/saksham";

export interface RoleMetadata {
  id: UserRole;
  label: string;
  shortLabel: string;
  actorCode: string;
  clearanceScope: string;
  description: string;
  defaultModule: ModuleSlug;
}

export const ROLE_METADATA: Record<UserRole, RoleMetadata> = {
  welfare_officer: {
    id: "welfare_officer",
    label: "Welfare Officer",
    shortLabel: "Welfare Officer",
    actorCode: "WO-ALPHA-04",
    clearanceScope: "Unit Welfare & Human Review",
    description:
      "Reviews explainable welfare patterns, coordinates human-led interventions, and tracks follow-up outcomes.",
    defaultModule: "command-dashboard",
  },
  personnel: {
    id: "personnel",
    label: "Uniformed Personnel",
    shortLabel: "Personnel",
    actorCode: "IND-8841-K",
    clearanceScope: "Self-Only Personal Welfare",
    description:
      "Views personal recovery trajectory, submits voluntary wellness check-ins, and manages explicit data consent.",
    defaultModule: "my-welfare",
  },
  commander: {
    id: "commander",
    label: "Commander / Leadership",
    shortLabel: "Commander",
    actorCode: "CMD-SECTOR-02",
    clearanceScope: "Aggregate Unit & Cohort Trends Only",
    description:
      "Inspects anonymized organizational psychosocial risk and workload recovery gaps (individual wellness hidden).",
    defaultModule: "command-dashboard",
  },
  clinical_professional: {
    id: "clinical_professional",
    label: "Occupational / Clinical Pro",
    shortLabel: "Clinical Pro",
    actorCode: "OCC-CLIN-11",
    clearanceScope: "Authorized Referrals Only",
    description:
      "Manages authorized Level 3–4 referrals, assigned case histories, and structured post-intervention follow-ups.",
    defaultModule: "human-review",
  },
  system_admin: {
    id: "system_admin",
    label: "System Administrator",
    shortLabel: "SysAdmin",
    actorCode: "SYS-OPS-01",
    clearanceScope: "Infrastructure, Integrations & Audit",
    description:
      "Administers HRMS/duty ingestion pipelines, data quality monitors, RBAC/ABAC policies, and audit trails.",
    defaultModule: "data-ingestion",
  },
  ml_governance: {
    id: "ml_governance",
    label: "ML / Data Governance",
    shortLabel: "ML Gov",
    actorCode: "GOV-ML-03",
    clearanceScope: "Model Registry, Calibration & Drift",
    description:
      "Audits model validation reports, feature completeness, calibration drift, and governance guardrails.",
    defaultModule: "model-monitoring",
  },
};

export interface NavItemConfig {
  slug: ModuleSlug;
  label: string;
  shortLabel?: string;
  iconName: string;
  badgeText?: string;
  allowedRoles: UserRole[];
  roleLabelOverrides?: Partial<Record<UserRole, string>>;
}

export interface NavGroupConfig {
  id: string;
  code: string;
  title: string;
  items: NavItemConfig[];
}

export const SIDEBAR_GROUPS: NavGroupConfig[] = [
  {
    id: "overview",
    code: "A",
    title: "OVERVIEW",
    items: [
      {
        slug: "command-dashboard",
        label: "Command Dashboard",
        iconName: "LayoutDashboard",
        allowedRoles: ["welfare_officer", "commander", "system_admin"],
      },
      {
        slug: "my-welfare",
        label: "My Welfare Overview",
        iconName: "ShieldCheck",
        allowedRoles: ["personnel"],
      },
    ],
  },
  {
    id: "personnel",
    code: "B",
    title: "PERSONNEL INTELLIGENCE",
    items: [
      {
        slug: "personnel-directory",
        label: "Personnel Directory",
        iconName: "Users",
        allowedRoles: ["welfare_officer"],
      },
      {
        slug: "personnel-profile",
        label: "Personnel Profile",
        iconName: "UserCheck",
        allowedRoles: ["welfare_officer", "clinical_professional"],
        roleLabelOverrides: {
          clinical_professional: "Assigned Case Information",
        },
      },
      {
        slug: "personal-baselines",
        label: "Personal Baselines",
        iconName: "Activity",
        allowedRoles: ["personnel", "welfare_officer"],
      },
    ],
  },
  {
    id: "operational",
    code: "C",
    title: "OPERATIONAL INTELLIGENCE",
    items: [
      {
        slug: "operational-load",
        label: "Operational Load",
        iconName: "Clock3",
        allowedRoles: ["welfare_officer", "commander"],
        roleLabelOverrides: {
          commander: "Aggregate Operational Load",
        },
      },
      {
        slug: "fatigue-risk",
        label: "Fatigue Risk Intelligence",
        iconName: "Gauge",
        allowedRoles: ["welfare_officer"],
      },
      {
        slug: "recovery-trajectory",
        label: "Recovery & Trajectory",
        iconName: "TrendingUp",
        allowedRoles: ["personnel", "welfare_officer", "commander", "clinical_professional"],
        roleLabelOverrides: {
          personnel: "My Recovery & Trajectory",
          commander: "Cohort Recovery Trends",
          clinical_professional: "Follow-up Management",
        },
      },
      {
        slug: "wellness-intelligence",
        label: "Wellness Intelligence",
        iconName: "HeartHandshake",
        allowedRoles: ["personnel", "welfare_officer"],
        roleLabelOverrides: {
          personnel: "Wellness Check-in",
        },
      },
    ],
  },
  {
    id: "ai-welfare",
    code: "D",
    title: "AI & WELFARE INTELLIGENCE",
    items: [
      {
        slug: "contextual-risk-fusion",
        label: "Contextual Risk Fusion",
        iconName: "GitMerge",
        allowedRoles: ["welfare_officer", "ml_governance"],
      },
      {
        slug: "organizational-risk",
        label: "Organizational Psychosocial Risk",
        iconName: "Building2",
        allowedRoles: ["welfare_officer", "commander"],
      },
      {
        slug: "intervention-intelligence",
        label: "Intervention Intelligence",
        iconName: "Layers",
        allowedRoles: ["personnel", "welfare_officer", "clinical_professional"],
        roleLabelOverrides: {
          personnel: "Support Resources",
          clinical_professional: "Intervention History",
        },
      },
      {
        slug: "human-review",
        label: "Human Review & Case Management",
        iconName: "ClipboardCheck",
        allowedRoles: ["welfare_officer", "clinical_professional"],
        roleLabelOverrides: {
          clinical_professional: "Authorized Referrals",
        },
      },
    ],
  },
  {
    id: "data-integrations",
    code: "E",
    title: "DATA & INTEGRATIONS",
    items: [
      {
        slug: "data-ingestion",
        label: "Data Ingestion",
        iconName: "DatabaseZap",
        allowedRoles: ["system_admin"],
      },
      {
        slug: "data-sources",
        label: "Data Sources & HRMS Integration",
        iconName: "PlugZap",
        allowedRoles: ["system_admin"],
      },
      {
        slug: "data-quality",
        label: "Data Quality Monitoring",
        iconName: "CheckCircle2",
        allowedRoles: ["system_admin", "ml_governance", "welfare_officer"],
        roleLabelOverrides: {
          ml_governance: "Feature Quality",
        },
      },
      {
        slug: "wearable-integration",
        label: "Wearable & Device Integration",
        badgeText: "P1 · OPT",
        iconName: "Watch",
        allowedRoles: ["system_admin", "personnel"],
      },
    ],
  },
  {
    id: "governance",
    code: "F",
    title: "GOVERNANCE & SECURITY",
    items: [
      {
        slug: "consent-management",
        label: "Consent Management",
        iconName: "FileCheck2",
        allowedRoles: ["personnel", "system_admin"],
        roleLabelOverrides: {
          personnel: "Consent & Privacy",
        },
      },
      {
        slug: "access-control",
        label: "Access Control & Permissions",
        iconName: "KeyRound",
        allowedRoles: ["system_admin"],
      },
      {
        slug: "audit-logs",
        label: "Audit Logs",
        iconName: "ScrollText",
        allowedRoles: ["system_admin", "ml_governance"],
      },
      {
        slug: "privacy-governance",
        label: "Privacy & Data Governance",
        iconName: "Lock",
        allowedRoles: ["personnel", "system_admin", "ml_governance"],
      },
    ],
  },
  {
    id: "reports-system",
    code: "G",
    title: "REPORTS & SYSTEM",
    items: [
      {
        slug: "reports-analytics",
        label: "Reports & Analytics",
        iconName: "BarChart3",
        allowedRoles: ["welfare_officer", "commander", "ml_governance"],
        roleLabelOverrides: {
          commander: "Organizational Reports",
          ml_governance: "Validation Reports",
        },
      },
      {
        slug: "model-monitoring",
        label: "Model Monitoring",
        iconName: "Cpu",
        allowedRoles: ["ml_governance"],
      },
      {
        slug: "notifications",
        label: "Notifications",
        iconName: "Bell",
        allowedRoles: ["welfare_officer", "clinical_professional", "system_admin", "personnel"],
      },
      {
        slug: "system-settings",
        label: "System Settings",
        iconName: "Settings2",
        allowedRoles: ["system_admin"],
      },
    ],
  },
];

export function getAllNavItems(): NavItemConfig[] {
  return SIDEBAR_GROUPS.flatMap((g) => g.items);
}

export function getNavItemBySlug(slug: string): NavItemConfig | undefined {
  return getAllNavItems().find((i) => i.slug === slug);
}

export function isModuleAllowedForRole(slug: ModuleSlug, role: UserRole): boolean {
  const item = getNavItemBySlug(slug);
  if (!item) return false;
  return item.allowedRoles.includes(role);
}

export function getItemDisplayLabel(item: NavItemConfig, role: UserRole): string {
  return item.roleLabelOverrides?.[role] ?? item.label;
}

