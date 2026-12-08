import type { Metadata, Viewport } from "next";
import { Inter, Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";
import "./transitions.css";

const inter = Inter({ subsets: ["latin"], variable: "--font-inter" });
const display = Plus_Jakarta_Sans({ subsets: ["latin"], variable: "--font-display" });

export const metadata: Metadata = {
  title: "Habibi Budget",
  description: "Your UAE money companion: see where it goes, plan your rent, reach your goals.",
  manifest: "/manifest.json",
  icons: {
    icon: [{ url: "data:image/svg+xml,%3Csvg%20xmlns%3D%27http%3A//www.w3.org/2000/svg%27%20viewBox%3D%270%200%20100%20100%27%3E%3Crect%20width%3D%27100%27%20height%3D%27100%27%20rx%3D%2720%27%20fill%3D%27%230C3B2E%27/%3E%3Ctext%20x%3D%2750%27%20y%3D%2768%27%20font-size%3D%2762%27%20text-anchor%3D%27middle%27%3E%F0%9F%8C%B4%3C/text%3E%3C/svg%3E", type: "image/svg+xml" }]
  },
  appleWebApp: { capable: true, statusBarStyle: "black-translucent", title: "Habibi Budget" }
};

export const viewport: Viewport = {
  themeColor: "#F5F5F7",
  width: "device-width",
  initialScale: 1,
  maximumScale: 1
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className={`${inter.variable} ${display.variable}`}>{children}</body>
    </html>
  );
}


