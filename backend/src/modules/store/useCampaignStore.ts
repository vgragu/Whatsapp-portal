import { create } from 'zustand';

type CampaignForm = {
  name: string;
  description?: string;
  scheduledAt?: string; // ISO
  set: (patch: Partial<CampaignForm>) => void;
};

export const useCampaignStore = create<CampaignForm>((set) => ({
  name: '',
  description: '',
  scheduledAt: '',
  set: (patch) => set((state) => ({ ...state, ...patch })),
}));
