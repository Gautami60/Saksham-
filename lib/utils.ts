import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
import type { ConfidenceLabel, TrajectoryLabel, WelfareStateLabel } from "@/types/saksham";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function getWelfareStateBadgeClass(state: WelfareStateLabel): string {
  switch (state) {
    case "Baseline":
      return "bg-[#8B9B62]/15 text-[#B4D477] border-[#8B9B62]/40";
    case "Watch":
      return "bg-[#C2B99B]/15 text-[#C2B99B] border-[#C2B99B]/40";
    case "Elevated":
      return "bg-[#D69B48]/15 text-[#D69B48] border-[#D69B48]/40";
    case "Priority Review":
      return "bg-[#D76B57]/15 text-[#D76B57] border-[#D76B57]/40";
  }
}

export function getTrajectoryColor(trajectory: TrajectoryLabel): string {
  switch (trajectory) {
    case "Improving":
      return "text-[#B4D477]";
    case "Stable":
      return "text-[#C2B99B]";
    case "Deteriorating":
      return "text-[#D69B48]";
  }
}

export function getConfidenceColor(confidence: ConfidenceLabel): string {
  switch (confidence) {
    case "High":
      return "text-[#B4D477]";
    case "Moderate":
      return "text-[#C2B99B]";
    case "Limited":
      return "text-[#D69B48]";
  }
}

