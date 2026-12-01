import type { Metadata } from "next";
import { Inter, Geist_Mono } from "next/font/google";
import "./globals.css";
import { ToastProvider } from "@/components/providers/toast-provider";

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "LAST CHRISTMAS — Academic Resource Management Platform",
  description:
    "Your academic work. One place. Always accessible. Store practicals, assignments, programming codes, notes, and projects in one structured workspace.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      data-theme="dark"
      className={`${inter.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full font-sans antialiased bg-[var(--bg-main)] text-[var(--text-main)] selection:bg-[#A78BFA]/30 selection:text-[#F5F3FF]">
        <ToastProvider>{children}</ToastProvider>
      </body>
    </html>
  );
}
