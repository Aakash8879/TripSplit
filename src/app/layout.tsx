import type { Metadata, Viewport } from "next";
import { Geist_Mono } from "next/font/google";
import localFont from "next/font/local";
import { AndroidBackHandler } from "@/components/layout/android-back-handler";
import { Toaster } from "@/components/ui/sonner";
import "./globals.css";

// Overpass descends from Highway Gothic, the lettering on road signs. This is a
// subset of the variable font that keeps ₹ and the other currency symbols.
const overpass = localFont({
  src: "./fonts/Overpass-Variable.woff2",
  variable: "--font-overpass",
  weight: "400 900",
  display: "swap",
  // The font's own metrics sit text too high inside buttons and badges
  declarations: [
    { prop: "ascent-override", value: "98%" },
    { prop: "descent-override", value: "28%" },
  ],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
  // Only used for recovery codes
  preload: false,
});

export const metadata: Metadata = {
  title: "Put Hisab: split trip expenses with friends",
  description:
    "Add what everyone spent on a trip and see exactly who should pay whom.",
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "Put Hisab",
  },
};

export const viewport: Viewport = {
  themeColor: "#222926",
  viewportFit: "cover",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${overpass.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full">
        {children}
        <Toaster />
        <AndroidBackHandler />
      </body>
    </html>
  );
}
