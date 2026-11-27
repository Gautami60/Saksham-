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
  title: "SAKSHAM — Personnel Resilience & Welfare Intelligence Platform",
  description:
    "AI-assisted, privacy-preserving personnel welfare intelligence platform for high-stress uniformed services. Detect, Explain, Recommend, Human Review, Intervene, Measure.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className="dark">
      <body className="min-h-screen bg-[#080B08] text-[#F1F2E9] antialiased selection:bg-[#8B9B62]/30 selection:text-[#F1F2E9]">
        <SakshamProvider>{children}</SakshamProvider>
      </body>
    </html>
  );
}

