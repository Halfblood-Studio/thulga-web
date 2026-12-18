import type { Metadata, Viewport } from "next";
import { Fraunces, Manrope } from "next/font/google";
import "./globals.css";

const body = Manrope({ variable: "--font-body", subsets: ["latin", "latin-ext"], display: "swap" });
const display = Fraunces({ variable: "--font-display-face", subsets: ["latin", "latin-ext"], display: "swap" });

export const metadata: Metadata = {
  title: { default: "Thulga — Motosiklet ekipmanları toptan satış", template: "%s — Thulga" },
  description:
    "Thulga, motosiklet kaskı, ekipman ve aksesuarlarında bayilere özel toptan satış yapar. Ürünleri inceleyin, bayi olun, siparişinizi çevrim içi verin.",
};

export const viewport: Viewport = { themeColor: "#faf8f4" };

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="tr" data-scroll-behavior="smooth" className={`${body.variable} ${display.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col">{children}</body>
    </html>
  );
}
