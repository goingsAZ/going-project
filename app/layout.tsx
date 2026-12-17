import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono, Outfit } from "next/font/google";
import "./globals.css";
import { AppHeader } from "@/components/refood/app-header";
import { AppNav } from "@/components/refood/app-nav";
import { cn } from "@/lib/utils";

const geistHeading = Geist({subsets:['latin'],variable:'--font-heading'});

const outfit = Outfit({subsets:['latin'],variable:'--font-sans'});

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "refood",
  description: "냉장고 재료로 초보도 만들 수 있는 집밥 메뉴를 정해요.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="ko"
      className={cn("h-full", "antialiased", geistSans.variable, geistMono.variable, "font-sans", outfit.variable, geistHeading.variable)}
    >
      <body className="min-h-full flex flex-col">
        <AppHeader />
        <main className="mx-auto flex w-full max-w-md flex-1 flex-col px-4 pt-6 pb-28">
          {children}
        </main>
        <AppNav />
      </body>
    </html>
  );
}
