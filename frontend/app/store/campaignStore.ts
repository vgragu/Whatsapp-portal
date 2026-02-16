import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";

export interface CampaignShort {
  id: string;
  name: string;
}

export interface StepShort {
  id: string;
  campaignId: string;
  order: number;
}

interface CampaignStore {
  selectedCampaign: CampaignShort | null;
  selectedStep: StepShort | null;

  setSelectedCampaign: (c: CampaignShort | null) => void;
  setSelectedStep: (s: StepShort | null) => void;

  reset: () => void;
}

export const useCampaignStore = create<CampaignStore>()(
  persist(
    (set) => ({
      selectedCampaign: null,
      selectedStep: null,

      setSelectedCampaign: (c) => set({ selectedCampaign: c }),
      setSelectedStep: (s) => set({ selectedStep: s }),

      reset: () => set({ selectedCampaign: null, selectedStep: null }),
    }),
    {
      name: "campaign-store",

      // ✅ correct option
      storage: createJSONStorage(() => localStorage),

      // Optional: persist only what you want
      partialize: (state) => ({
        selectedCampaign: state.selectedCampaign,
        selectedStep: state.selectedStep,
      }),
    }
  )
);
