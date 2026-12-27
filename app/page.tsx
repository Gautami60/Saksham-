import { Playfair_Display, Inter, IBM_Plex_Mono } from "next/font/google";
import { SpatialLanding } from "@/components/landing/SpatialLanding";

const playfair = Playfair_Display({
  subsets: ["latin"],
  weight: ["400", "500"],
  style: ["normal", "italic"],
  variable: "--font-serif",
  display: "swap",
});

const inter = Inter({
  subsets: ["latin"],
  weight: ["300", "400", "500"],
  variable: "--font-sans",
  display: "swap",
});

const ibmMono = IBM_Plex_Mono({
  subsets: ["latin"],
  weight: ["400", "500"],
  variable: "--font-mono",
  display: "swap",
});

export default function HomePage() {
  return (
    <SpatialLanding
      fontClasses={`${playfair.variable} ${inter.variable} ${ibmMono.variable}`}
    />
  );
}
