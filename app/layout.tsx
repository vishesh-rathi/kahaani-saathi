import type { Metadata, Viewport } from "next";
import { Baloo_2 } from "next/font/google";
import type { ReactNode } from "react";
import { appName } from "@/lib/name";
import "./globals.css";

const baloo = Baloo_2({ subsets: ["devanagari", "latin"], variable: "--baloo", display: "swap" });

export const metadata: Metadata = {
  title: appName("en"),
  description: "Help your child read, even if you cannot read yourself.",
  appleWebApp: { capable: true, title: appName("en"), statusBarStyle: "default" },
  icons: { icon: "/icons/192.png", apple: "/icons/180.png" },
};

export const viewport: Viewport = { themeColor: "#fbf1dc", width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="hi" className={baloo.variable}>
      <body>{children}</body>
    </html>
  );
}
