import type { Metadata, Viewport } from "next";
import { Cairo } from "next/font/google";
import "./globals.css";

const cairo = Cairo({
  subsets: ["latin", "arabic"],
  weight: ["400", "500", "600", "700", "800"],
  display: "swap",
  variable: "--font-cairo",
});

export const metadata: Metadata = {
  title: "Kabab Shams Menu | قائمة كباب شمس",
  description: "Charcoal-grilled kababs, maglobat, sandwiches and more. Browse the Kabab Shams menu.",
  icons: { icon: "/menu/logo.webp", apple: "/menu/logo.webp" },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#1bab4f",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={cairo.variable}>
      <body>{children}</body>
    </html>
  );
}
