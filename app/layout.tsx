import type { Metadata, Viewport } from "next";
import { Plus_Jakarta_Sans, Noto_Sans_Devanagari } from "next/font/google";
import { LangProvider } from "@/lib/i18n";
import "./globals.css";

const sans = Plus_Jakarta_Sans({ subsets: ["latin"], variable: "--font-sans" });
const deva = Noto_Sans_Devanagari({ subsets: ["devanagari"], weight: ["400", "500", "600", "700"], variable: "--font-deva" });

export const metadata: Metadata = {
  title: "TableTap — simple restaurant tables & bookings",
  description: "Seat guests, take bookings and manage the waiting list in one tap.",
};
export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: "#F7F3EE" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className={`${sans.variable} ${deva.variable} font-sans`}>
        <LangProvider>{children}</LangProvider>
      </body>
    </html>
  );
}
