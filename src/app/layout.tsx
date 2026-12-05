import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./globals.css";
import { AdPilotProvider } from "@/context/AdPilotContext";
import { AuthProvider } from "@/context/AuthContext";
import { AppShell } from "@/components/AppShell";
import { CommandPalette } from "@/components/CommandPalette";
import { ToastContainer } from "@/components/ToastContainer";
import { FirebaseAnalytics } from "@/components/FirebaseAnalytics";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

export const metadata: Metadata = {
  title: "AdPilot(e) | Meta Ads & AI Automation Workspace",
  description:
    "Multi-client Meta Ads management, AI performance diagnostics, workflow automation, and instant lead CRM platform.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={inter.variable} suppressHydrationWarning>
      <body className="font-sans antialiased">
        <AuthProvider>
          <AdPilotProvider>
            <FirebaseAnalytics />
            <AppShell>{children}</AppShell>
            <CommandPalette />
            <ToastContainer />
          </AdPilotProvider>
        </AuthProvider>
      </body>
    </html>
  );
}
