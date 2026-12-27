import type { Metadata } from "next";
import "@fontsource/space-grotesk/400.css";
import "@fontsource/space-grotesk/500.css";
import "@fontsource/space-grotesk/600.css";
import "@fontsource/space-grotesk/700.css";
import "@fontsource/inter/400.css";
import "@fontsource/inter/500.css";
import "@fontsource/inter/600.css";
import "@fontsource/ibm-plex-mono/400.css";
import "@fontsource/ibm-plex-mono/500.css";
import "./globals.css";
import { SakshamProvider } from "@/hooks/useSakshamSession";

export const metadata: Metadata = {
  title: "SAKSHAM — Personnel Resilience & Operational Recovery Intelligence System",
  description:
    "Explainable, rules-based personnel resilience and operational recovery intelligence system for uniformed services. Detect, Explain, Recommend, Human Review, Intervene, Measure.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className="dark" suppressHydrationWarning>
      <body className="min-h-screen bg-[#060908] text-[#ECEEE8] antialiased selection:bg-[#3F7D63]/35 selection:text-[#ECEEE8]" suppressHydrationWarning>
        <SakshamProvider>{children}</SakshamProvider>
      </body>
    </html>
  );
}

