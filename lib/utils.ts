import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
import type { ConfidenceLabel, TrajectoryLabel, WelfareStateLabel } from "@/types/saksham";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function getWelfareStateBadgeClass(state: WelfareStateLabel): string {
  switch (state) {
    case "Baseline":
      return "bg-[#42c9d8]/15 text-[#38b87c] border-[#42c9d8]/40";
    case "Watch":
      return "bg-[#94a3b8]/15 text-[#94a3b8] border-[#94a3b8]/40";
    case "Elevated":
      return "bg-[#e88b3a]/15 text-[#e88b3a] border-[#e88b3a]/40";
    case "Priority Review":
      return "bg-[#d94b43]/15 text-[#d94b43] border-[#d94b43]/40";
  }
}

export function getTrajectoryColor(trajectory: TrajectoryLabel): string {
  switch (trajectory) {
    case "Improving":
      return "text-[#38b87c]";
    case "Stable":
      return "text-[#94a3b8]";
    case "Deteriorating":
      return "text-[#e88b3a]";
  }
}

export function getConfidenceColor(confidence: ConfidenceLabel): string {
  switch (confidence) {
    case "High":
      return "text-[#38b87c]";
    case "Moderate":
      return "text-[#94a3b8]";
    case "Limited":
      return "text-[#e88b3a]";
  }
}

