import type { Metadata, Viewport } from "next";
import { Caveat, Fraunces, Inter_Tight } from "next/font/google";
import { Providers } from "@/components/Providers";
import { Grain } from "@/components/ui/Grain";
import { APP_NAME } from "@/lib/config";
import "./globals.css";

const fraunces = Fraunces({
  variable: "--font-fraunces",
  subsets: ["latin"],
  axes: ["SOFT", "WONK", "opsz"],
});

const interTight = Inter_Tight({
  variable: "--font-inter-tight",
  subsets: ["latin"],
});

const caveat = Caveat({
  variable: "--font-caveat",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: APP_NAME,
  description: "Phones in hand, one big screen. Party games for the living room.",
};

export const viewport: Viewport = {
  themeColor: "#F4ECDD",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${fraunces.variable} ${interTight.variable} ${caveat.variable} h-full antialiased`}
    >
      <body className="min-h-full">
        <Providers>{children}</Providers>
        <Grain />
      </body>
    </html>
  );
}
