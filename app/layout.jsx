import { Instrument_Serif, JetBrains_Mono, Space_Grotesk } from "next/font/google";
import "./globals.css";
import Navbar from "../components/layout/Navbar";
import SoundScape from "../components/layout/SoundScape";
import Shortcuts from "../components/layout/Shortcuts";
import Centre from "../components/centre/Centre";
import Travel from "../components/centre/Travel";
import { getProjects } from "@/lib/actions";
import { Analytics } from '@vercel/analytics/next';
import { SpeedInsights } from '@vercel/speed-insights/next';

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-mono",
  display: "swap",
});

// film titling: a display serif for scene titles on the cinema screen
const instrumentSerif = Instrument_Serif({
  subsets: ["latin"],
  weight: "400",
  style: ["normal", "italic"],
  variable: "--font-display",
  display: "swap",
});

const spaceGrotesk = Space_Grotesk({
  subsets: ["latin"],
  variable: "--font-sans",
  display: "swap",
});

export const metadata = {
  title: "Eddy Lim Portfolio",
  description:
    "Forward Deployed Engineer building AI solutions for real-world problems.",
};

export default async function RootLayout({ children }) {
  // the museum's collection stands in the 3D world on every page (the lobby looks into the hall)
  const projects = await getProjects().catch(() => []);
  return (
    <html
      lang="en"
      data-scroll-behavior="smooth"
      className={`${jetbrainsMono.variable} ${spaceGrotesk.variable} ${instrumentSerif.variable}`}
    >
      <body className="antialiased text-[#e0e0e0]">
        <Centre projects={projects} />
        <Travel />
        <Navbar />
        <SoundScape />
        <Shortcuts />
        <main className="relative z-10 min-h-screen">{children}</main>
        <Analytics />
        <SpeedInsights />
      </body>
    </html>
  );
}
