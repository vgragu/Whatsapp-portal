//useAuthStore.ts
import { create } from "zustand";

export type User = {
  id: string;
  email: string;
  name: string;
  role: "ADMIN" | "MANAGER" | "AGENT";
  authType: "jwt" | "google";
};
type AuthState = {
  user: User | null;
  loading: boolean;
  fetchUser: () => Promise<void>;
  logout: () => void;
};
export const useAuthStore = create<AuthState>((set) => ({
  user: null,
  loading: true,
  fetchUser: async () => {
    try {
      const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/auth/me`, {
        credentials: "include",
      });
      console.log(res.body, "reponse of auth");
      if (!res.ok) throw new Error("Unauthenticated");
      const data = await res.json();
      console.log(data, "user data");
      set({ user: data.user || data, loading: false });
    } catch {
      set({ user: null, loading: false });
    }
  },
  logout: () => {
    set({ user: null });
    window.location.href = "https://portal.nibavlifts.com/logout";
  },
}));
