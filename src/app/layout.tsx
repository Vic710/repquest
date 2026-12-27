import type { Metadata, Viewport } from "next";
import { Bebas_Neue, Noto_Sans_Tamil, Outfit } from "next/font/google";
import { OfflineIndicator } from "@/components/OfflineIndicator";
import { PwaRegister } from "@/components/PwaRegister";
import { TactileFeedback } from "@/components/TactileFeedback";
import "./globals.css";

const outfit = Outfit({
  variable: "--font-outfit",
  subsets: ["latin"],
});

const bebas = Bebas_Neue({
  variable: "--font-bebas",
  weight: "400",
  subsets: ["latin"],
});

const notoTamil = Noto_Sans_Tamil({
  variable: "--font-noto-tamil",
  subsets: ["tamil"],
  weight: ["400", "600", "700"],
});

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#0A0C10",
};

export const metadata: Metadata = {
  title: "RepQuest — Calisthenics Training",
  description:
    "Daily calisthenics quests, a skill tree, and a Sarvam AI voice coach that hears your set and speaks the next cue.",
  manifest: "/manifest.json",
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "RepQuest",
  },
  icons: {
    icon: [
      { url: "/icon.svg", type: "image/svg+xml" },
      { url: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { url: "/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
    apple: [
      { url: "/apple-icon.svg", type: "image/svg+xml" },
      { url: "/apple-touch-icon.png", sizes: "180x180" },
    ],
  },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${outfit.variable} ${bebas.variable} ${notoTamil.variable} h-full antialiased`}
    >
      <head>
        <meta property="og:title" content="RepQuest" />
        <meta property="og:image" content="/og.jpg" />
        <meta property="og:image:type" content="image/jpeg" />
        <meta property="og:image:width" content="1200" />
        <meta property="og:image:height" content="630" />
        <meta name="twitter:card" content="summary_large_image" />
      </head>
      <body className="min-h-full overflow-x-hidden">
        <PwaRegister />
        <TactileFeedback />
        <OfflineIndicator />
        {children}
      </body>
    </html>
  );
}
