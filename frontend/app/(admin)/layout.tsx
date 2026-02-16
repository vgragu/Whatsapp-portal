"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "nprogress/nprogress.css";
import { AppSidebar } from "@/components/app-sidebar";
import { SiteHeader } from "@/components/site-header";
import { SidebarProvider, SidebarInset } from "@/components/ui/sidebar";
import { HeaderProvider } from "@/components/header-provider";
import { Toaster } from "@/components/ui/sonner";
import { Providers } from "../providers";
import { useAuthStore } from "../store/useAuthStore";
import { Loader2 } from "lucide-react";
import { NotificationProvider } from "@/components/NotificationProvider";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

// export const metadata: Metadata = {
//   title: "WhatsApp Portal",
//   description: "WhatsApp Portal",
// };

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const router = useRouter();
  const fetchUser = useAuthStore(
    (state: { fetchUser: any }) => state.fetchUser,
  );
  const user = useAuthStore((state: { user: any }) => state.user);
  const loading = useAuthStore((state: { loading: boolean }) => state.loading);

  console.log("user value:", user);

  // Fetch user on mount
  useEffect(() => {
    fetchUser();
  }, [fetchUser]);

  // Redirect if not logged in
  useEffect(() => {
    if (!loading && user === null) {
      router.replace("https://portal.nibavlifts.com/login");
    }
  }, [user, loading, router]);

  if (loading || !user) {
    return (
      <div className="flex h-screen w-full items-center justify-center">
        <Loader2 className="h-10 w-10 animate-spin text-blue-600" />
      </div>
    );
  }

  return (
    <html lang="en">
      <body
        className={`${geistSans.variable} ${geistMono.variable} antialiased`}
      >
        <Toaster position="top-right" />
        <SidebarProvider
          style={
            {
              "--sidebar-width": "calc(var(--spacing) * 62)",
              "--header-height": "calc(var(--spacing) * 12)",
            } as React.CSSProperties
          }
        >
          <HeaderProvider>
            <NotificationProvider>
              <div className="group/sidebar-wrapper flex min-h-screen w-full">
                <AppSidebar />
                <SidebarInset>
                  <SiteHeader />
                  <Providers>{children}</Providers>
                </SidebarInset>
              </div>
            </NotificationProvider>
          </HeaderProvider>
        </SidebarProvider>
      </body>
    </html>
  );
}
