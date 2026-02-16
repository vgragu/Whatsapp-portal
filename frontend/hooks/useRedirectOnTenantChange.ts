"use client";
import { useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { useTenantStore } from "@/app/store/tenantStore";

const useRedirectOnTenantChange = (redirectPath: string = "/bots") => {
  const { selectedTenant } = useTenantStore();
  const router = useRouter();
  const previousTenant = useRef<string | null>(null);

  useEffect(() => {
    if (!selectedTenant) return;

    if (previousTenant.current === null) {
      previousTenant.current = selectedTenant.id;
      return;
    }

    if (previousTenant.current !== selectedTenant.id) {
      previousTenant.current = selectedTenant.id;
      router.push(redirectPath);
    }
  }, [selectedTenant, router, redirectPath]);
}

export default useRedirectOnTenantChange
  
