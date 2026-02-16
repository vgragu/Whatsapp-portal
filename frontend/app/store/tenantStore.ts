import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";

type Tenant = {
  id: string;
  name: string;
  businessId: string;
};

// separate state and actions so TS does not expect to persist functions
type TenantState = {
  selectedTenant: Tenant | null;
};

type TenantActions = {
  setSelectedTenant: (tenant: Tenant) => void;
};

export const useTenantStore = create<TenantState & TenantActions>()(
  persist(
    (set) => ({
      selectedTenant: null,
      setSelectedTenant: (tenant) => set({ selectedTenant: tenant }),
    }),
    {
      name: "tenant-storage",
      storage: createJSONStorage(() => sessionStorage),
      partialize: (state) => ({
        selectedTenant: state.selectedTenant, // only persist this
      }),
    }
  )
);
