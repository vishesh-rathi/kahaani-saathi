import type { Metadata, Viewport } from "next";
import { Baloo_2 } from "next/font/google";
import type { ReactNode } from "react";
import "./globals.css";

const baloo = Baloo_2({ subsets: ["devanagari", "latin"], variable: "--baloo", display: "swap" });

export const metadata: Metadata = {
  title: "Kahaani Saathi",
  description: "A family member's spoken memory becomes a child's reading book.",
};

export const viewport: Viewport = { themeColor: "#fbf1dc", width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="hi" className={baloo.variable}>
      <body>{children}</body>
    </html>
  );
}
