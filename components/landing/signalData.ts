export type SignalTone = "calm" | "watch" | "alert";

export type PlateVisualType =
  | "topography-pulse"
  | "circadian-arc"
  | "waveform-gap"
  | "signal-noise"
  | "horizon-split"
  | "terrain-slope"
  | "descent-curve"
  | "corridor-light"
  | "radar-sweep"
  | "dawn-band"
  | "dual-trace"
  | "whiteout-contour"
  | "masked-spike"
  | "phase-lock"
  | "strata-bars"
  | "missed-tick"
  | "rail-tracks"
  | "focus-lens"
  | "red-line"
  | "vault-frame"
  | "synapse-core";

export interface SignalRecord {
  id: string;
  tone: SignalTone;
  visual: PlateVisualType;
  title: string;
  sector: string;
  note: string;
  tall?: boolean;
}

export const TONE_HEX: Record<SignalTone, string> = {
  calm: "#38b87c",
  watch: "#e88b3a",
  alert: "#d94b43",
};

export const TONE_LABEL: Record<SignalTone, string> = {
  calm: "NOMINAL",
  watch: "WATCH",
  alert: "STRAIN",
};

export const SIGNAL_RECORDS: SignalRecord[] = [
  {
    id: "SIG-01",
    tone: "watch",
    visual: "topography-pulse",
    title: "Before the Whistle Sounds",
    sector: "High Altitude · Forward Post",
    note: "Readiness rarely drops all at once. It erodes quietly in the hour before anything happens—in breath held slightly too long, in eyes that never rest on the horizon.",
  },
  {
    id: "SIG-02",
    tone: "alert",
    visual: "circadian-arc",
    title: "The Third Watch",
    sector: "Ladakh · 03:14 IST",
    note: "Three consecutive nights cut into two-hour fragments look ordinary on a duty roster. Inside the cortex, they read like static.",
  },
  {
    id: "SIG-03",
    tone: "watch",
    visual: "waveform-gap",
    title: "Something Unsaid",
    sector: "Northern Sector · Coy B",
    note: "Most personnel never report exhaustion first. They simply speak a few seconds slower, and stop asking questions at debrief.",
  },
  {
    id: "SIG-04",
    tone: "alert",
    visual: "signal-noise",
    title: "Six Hours of Static",
    sector: "Signal Line · Outpost 4",
    note: "Constant vigilance burns fuel whether a threat arrives or not. Silence on the radio does not mean stillness in the mind.",
  },
  {
    id: "SIG-05",
    tone: "watch",
    visual: "horizon-split",
    title: "Quiet on the Call",
    sector: "Transit Camp · Leave Rotation",
    note: "Distance changes the shape of home. Carrying both rooms inside one head takes more energy than the march itself.",
  },
  {
    id: "SIG-06",
    tone: "watch",
    visual: "terrain-slope",
    title: "Weight of the Kit",
    sector: "Field Drill · Monsoon Sector",
    note: "Physical load is measured in kilograms and kilometres. Mental load hides in the shoulders long after the pack comes off.",
  },
  {
    id: "SIG-07",
    tone: "calm",
    visual: "descent-curve",
    title: "After the Convoy Clears",
    sector: "Mountain Pass · Dusk",
    note: "When the roar dies, the pulse stays high for eleven minutes longer than the body needs. Recovery starts when someone gives it permission.",
  },
  {
    id: "SIG-08",
    tone: "watch",
    visual: "corridor-light",
    title: "The Unread Letter",
    sector: "Base Quarters · Mail Call",
    note: "Isolation is rarely about being alone in a bunker. It is about sitting among forty people and keeping the heaviest sentence private.",
  },
  {
    id: "SIG-09",
    tone: "alert",
    visual: "radar-sweep",
    title: "Counting the Perimeter",
    sector: "Watchtower · Night Shift",
    note: "Attention narrows into a beam after midnight. Every shadow gets checked twice; every sound asks for a decision.",
  },
  {
    id: "SIG-10",
    tone: "calm",
    visual: "dawn-band",
    title: "First Cup at Dawn",
    sector: "Mess Hall · 05:40 IST",
    note: "Five warm minutes with zero orders issued. Micro-rituals reset more stress baselines than any lecture ever will.",
  },
  {
    id: "SIG-11",
    tone: "calm",
    visual: "dual-trace",
    title: "Two Bunks Down",
    sector: "Barracks · Reserve Unit",
    note: "Long before an algorithm sees a trend, a colleague notices the chair left empty a minute too early.",
  },
  {
    id: "SIG-12",
    tone: "watch",
    visual: "whiteout-contour",
    title: "Low Visibility",
    sector: "Alpine Ridge · Whiteout",
    note: "Fog removes every familiar reference point. When the outside goes blank, internal composure carries the entire weight.",
  },
  {
    id: "SIG-13",
    tone: "alert",
    visual: "masked-spike",
    title: "Hands Still Steady",
    sector: "Briefing Room · Debrief",
    note: "Competence hides strain better than armour. The sharpest performers are often the last to admit the battery is below ten percent.",
  },
  {
    id: "SIG-14",
    tone: "calm",
    visual: "phase-lock",
    title: "Static to Clear",
    sector: "Welfare Desk · Check-In",
    note: "One unhurried, non-judgmental conversation shifts an erratic line back toward steady rhythm.",
  },
  {
    id: "SIG-15",
    tone: "alert",
    visual: "strata-bars",
    title: "Fourteen Months On",
    sector: "Deployment Log · Rotation 3",
    note: "Stress does not reset cleanly to zero between tours. It layers quietly until someone maps the whole sequence.",
  },
  {
    id: "SIG-16",
    tone: "watch",
    visual: "missed-tick",
    title: "The Smallest Signal",
    sector: "Routine Form · Missed Tick",
    note: "A single skipped check-in is rarely an emergency. It is a prompt to look gently before silence turns into drift.",
  },
  {
    id: "SIG-17",
    tone: "watch",
    visual: "rail-tracks",
    title: "First Night Home",
    sector: "Civil Rail · Return Journey",
    note: "Coming back changes the scenery faster than the nervous system can follow. A quiet door still sounds loud for a week.",
  },
  {
    id: "SIG-18",
    tone: "calm",
    visual: "focus-lens",
    title: "Listening Posture",
    sector: "Officer Room · Confidential",
    note: "Data highlights where attention is owed. Empathy decides how softly to knock on the door.",
  },
  {
    id: "SIG-19",
    tone: "alert",
    visual: "red-line",
    title: "A Line of Red",
    sector: "Neural Trace · Strain Peak",
    note: "Autonomic overload announces itself as a sharp crest. Caught early, it never becomes a crisis.",
  },
  {
    id: "SIG-20",
    tone: "calm",
    visual: "vault-frame",
    title: "Held in Confidence",
    sector: "Protected Record · Revocable",
    note: "Every check-in belongs behind strict HttpOnly sessions, explicit role scope, and zero punitive exposure.",
    tall: true,
  },
  {
    id: "SIG-21",
    tone: "calm",
    visual: "synapse-core",
    title: "The Other Side",
    sector: "Welfare Officer · On Duty",
    note: "Proof that behind every telemetry metric stands a human watching closely, keeping watch on the watchers.",
  },
];
