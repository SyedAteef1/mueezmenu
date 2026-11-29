import type { Metadata, Viewport } from "next";
import { Cairo, Kaushan_Script } from "next/font/google";
import "./globals.css";

const cairo = Cairo({
  subsets: ["latin", "arabic"],
  weight: ["400", "500", "600", "700", "800"],
  display: "swap",
  variable: "--font-cairo",
});

const display = Kaushan_Script({
  subsets: ["latin"],
  weight: "400",
  display: "swap",
  variable: "--font-display",
});

export const metadata: Metadata = {
  title: "Tasty Town Restaurant",
  description: "Momos, burgers, fries, sandwiches, noodles, rolls and more. A perfect place for food lovers.",
  icons: { icon: "/menu/logo.svg", apple: "/menu/logo.svg" },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#17100c",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${cairo.variable} ${display.variable}`}>
      <body>{children}</body>
    </html>
  );
}
