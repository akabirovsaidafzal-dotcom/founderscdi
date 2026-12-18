import type { Metadata, Viewport } from "next";
import { Manrope, Onest } from "next/font/google";
import "./globals.css";
import { MotionProvider } from "@/components/motion-provider";

const onest = Onest({ subsets: ["latin", "cyrillic"], variable: "--font-onest", display: "swap" });
const manrope = Manrope({ subsets: ["latin", "cyrillic"], variable: "--font-manrope", display: "swap" });

export const metadata: Metadata = {
  title: { default: "Founders CDI — IELTS Platform", template: "%s · Founders CDI" },
  description: "Computer-delivered IELTS practice, exam mocks and personal study plans by Founders English School.",
};

export const viewport: Viewport = { themeColor: "#ED1515", width: "device-width", initialScale: 1, viewportFit: "cover", interactiveWidget: "resizes-visual" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${onest.variable} ${manrope.variable}`} suppressHydrationWarning>
      <head>
        {/* the student's light/dark choice, applied before the first paint so pages never flash */}
        <script dangerouslySetInnerHTML={{ __html: `try{var t=localStorage.getItem("fcdi_theme");if(t==="dark"||(!t&&matchMedia("(prefers-color-scheme: dark)").matches))document.documentElement.dataset.theme="dark"}catch(e){}` }} />
      </head>
      <body className="min-h-svh">
        <MotionProvider>{children}</MotionProvider>
      </body>
    </html>
  );
}
