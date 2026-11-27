"use client";

import React from "react";
import type { ModuleSlug } from "@/types/saksham";
import { CommandDashboardView } from "@/components/dashboard/CommandDashboardView";
import {
  ContextualRiskFusionModule,
  FatigueRiskModule,
  MyWelfareModule,
  OperationalLoadModule,
  PersonalBaselinesModule,
  PersonnelDirectoryModule,
  PersonnelProfileModule,
  RecoveryTrajectoryModule,
} from "@/components/modules/OperationalAndIntelligenceModules";
import {
  HumanReviewModule,
  InterventionIntelligenceModule,
  OrganizationalRiskModule,
  WellnessIntelligenceModule,
} from "@/components/modules/WelfareAndInterventionModules";
import {
  AccessAndAuditModule,
  ConsentAndPrivacyModule,
  DataIngestionModule,
  DataQualityModule,
  ModelMonitoringModule,
  ReportsAndSystemModule,
  WearableIntegrationModule,
} from "@/components/modules/DataGovernanceAndSystemModules";

export function ModuleRouter({ slug }: { slug: ModuleSlug }) {
  switch (slug) {
    case "command-dashboard":
      return <CommandDashboardView />;
    case "my-welfare":
      return <MyWelfareModule />;
    case "personnel-directory":
      return <PersonnelDirectoryModule />;
    case "personnel-profile":
      return <PersonnelProfileModule />;
    case "personal-baselines":
      return <PersonalBaselinesModule />;
    case "operational-load":
      return <OperationalLoadModule />;
    case "fatigue-risk":
      return <FatigueRiskModule />;
    case "recovery-trajectory":
      return <RecoveryTrajectoryModule />;
    case "wellness-intelligence":
      return <WellnessIntelligenceModule />;
    case "contextual-risk-fusion":
      return <ContextualRiskFusionModule />;
    case "organizational-risk":
      return <OrganizationalRiskModule />;
    case "intervention-intelligence":
      return <InterventionIntelligenceModule />;
    case "human-review":
      return <HumanReviewModule />;
    case "data-ingestion":
    case "data-sources":
      return <DataIngestionModule slug={slug} />;
    case "data-quality":
      return <DataQualityModule />;
    case "wearable-integration":
      return <WearableIntegrationModule />;
    case "consent-management":
    case "privacy-governance":
      return <ConsentAndPrivacyModule slug={slug} />;
    case "access-control":
    case "audit-logs":
      return <AccessAndAuditModule slug={slug} />;
    case "model-monitoring":
      return <ModelMonitoringModule />;
    case "reports-analytics":
    case "notifications":
    case "system-settings":
      return <ReportsAndSystemModule slug={slug} />;
    default:
      return <CommandDashboardView />;
  }
}

