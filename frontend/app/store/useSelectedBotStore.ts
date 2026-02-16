import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";

interface Bot {
  id: string;
  name: string;
  status: boolean;
  tenant: {
    businessId: string;
  }
  createdAt: string;
  updatedAt: string;
}

type BotStore = {
  selectedBot: Bot | null;
  setSelectedBot: (bot: Bot) => void;
  clearBot: () => void;
};

export const useSelectedBotStore = create(
  persist<BotStore>(
    (set) => ({
      selectedBot: null,
      setSelectedBot: (bot) => set({ selectedBot: bot }),
      clearBot: () => set({ selectedBot: null }),
    }),
    {
      name: "selected-bot-storage",
      storage: createJSONStorage(() => sessionStorage),
    }
  )
);
