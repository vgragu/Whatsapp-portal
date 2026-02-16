"use client";

import React, { useEffect, useRef } from "react";
import { useRouter, usePathname } from "next/navigation";
import io, { Socket } from "socket.io-client";
import { useTenantStore } from "@/app/store/tenantStore";
import { useAuthStore } from "@/app/store/useAuthStore";
import api from "@/lib/api";
import { toast } from "sonner";

const SOCKET_URL =
  process.env.NEXT_PUBLIC_SOCKET_URL || "wss://dev-wa-api.nibavlifts.com";

export function NotificationProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const router = useRouter();
  const currentPath = usePathname();
  const { selectedTenant, setSelectedTenant } = useTenantStore();
  const user = useAuthStore((state) => state.user);
  const socketRef = useRef<Socket | null>(null);
  const tenantsRef = useRef<any[]>([]);

  // Keep a ref to currentPath and selectedTenant for access inside the event listener closure
  const currentPathRef = useRef(currentPath);
  const selectedTenantRef = useRef(selectedTenant);

  useEffect(() => {
    currentPathRef.current = currentPath;
  }, [currentPath]);

  useEffect(() => {
    selectedTenantRef.current = selectedTenant;
  }, [selectedTenant]);

  useEffect(() => {
    if (!user) return;

    // 1. Request Notification Permission
    if (typeof window !== "undefined" && "Notification" in window) {
      if (Notification.permission === "default") {
        Notification.requestPermission();
      }
    }

    // 2. Fetch all tenants for this user and init socket
    const initNotifications = async () => {
      try {
        const res = await api.get(`${process.env.NEXT_PUBLIC_API_URL}/tenants`);
        const tenants = res.data;
        tenantsRef.current = tenants;

        // 3. Initialize Global Socket (only once)
        if (!socketRef.current) {
          const s = io(SOCKET_URL, {
            transports: ["websocket", "polling"],
          });
          socketRef.current = s;

          s.on("connect", () => {
            console.log("🔔 Notification Socket Connected:", s.id);
            tenants.forEach((tenant: any) => {
              s.emit("joinTenant", { tenantId: tenant.id });
            });
          });

          s.on("newMessage", (data: any) => {
            const { conversationId, message } = data;
            if (!message || message.direction !== "INBOUND") return;

            const messageTenantId = message.businessId;
            const activeTenantId = selectedTenantRef.current?.id;
            const isChatPage = currentPathRef.current?.includes("/twoway");

            // Show notification if:
            // - Tab is hidden
            // - OR message is for a different tenant
            // - OR it's the same tenant but NOT on the chat page
            const shouldNotify =
              document.visibilityState === "hidden" ||
              activeTenantId !== messageTenantId ||
              !isChatPage;

            console.log("📩 New Message Event:", {
              messageTenantId,
              activeTenantId,
              isChatPage,
              shouldNotify,
              visibility: document.visibilityState,
            });

            if (shouldNotify) {
              const tenantName =
                tenantsRef.current.find((t) => t.id === messageTenantId)
                  ?.name || "New Message";

              if (Notification.permission === "granted") {
                const notification = new Notification(tenantName, {
                  body: `${message.customerName || message.phoneNumber}: ${message.content || "Media message"}`,
                  icon: "/favicon.ico",
                });

                notification.onclick = () => {
                  window.focus();
                  if (activeTenantId !== messageTenantId) {
                    const targetTenant = tenantsRef.current.find(
                      (t) => t.id === messageTenantId,
                    );
                    if (targetTenant) {
                      setSelectedTenant({
                        id: targetTenant.id,
                        businessId: targetTenant.businessId,
                        name: targetTenant.name,
                      });
                    }
                  }
                  router.push("/twoway");
                };
              } else {
                toast.info(`New message in ${tenantName}`);
              }
            }
          });

          s.on("disconnect", () => {
            console.log("❌ Notification Socket Disconnected");
          });
        } else {
          // If socket already exists but tenants re-fetched, rejoin rooms just in case
          tenants.forEach((tenant: any) => {
            socketRef.current?.emit("joinTenant", { tenantId: tenant.id });
          });
        }
      } catch (err) {
        console.error("Failed to initialize notifications:", err);
      }
    };

    initNotifications();
  }, [user, setSelectedTenant]); // Only recreate/reinit if user changes

  return <>{children}</>;
}
