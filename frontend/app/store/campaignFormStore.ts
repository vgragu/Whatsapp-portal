import { create } from 'zustand';

type CampaignFormStore = {
  name: string;
  description: string;
  scheduledAt: string; // ISO format
  set: (patch: Partial<CampaignFormStore>) => void;
  reset: () => void;
};

export const useCampaignFormStore = create<CampaignFormStore>((set) => ({
  name: '',
  description: '',
  scheduledAt: '',
  set: (patch) => set((state) => ({ ...state, ...patch })),
  reset: () => set({ name: '', description: '', scheduledAt: '' }),
}));
