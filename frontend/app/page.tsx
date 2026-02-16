"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAuthStore } from "./store/useAuthStore";

export default function HomePage() {
  const router = useRouter();

  const fetchUser = useAuthStore((s) => s.fetchUser);
  console.log("fetching user");
  //console.log(fetchUser, "user fetched");

  useEffect(() => {
    fetchUser();
  }, []);
  const { user, loading } = useAuthStore();
  console.log(user, "user");
  useEffect(() => {
    if (loading) return;

    if (!user) {
      console.log("no user");
      //router.replace("https://portal.nibavlifts.com/login");
    } else {
      router.replace("/dashboard");
    }
  }, [loading, user, router]);

  if (loading) {
    return <p>Loading…</p>;
  }

  return (
    <div className="flex items-center justify-center min-h-screen">
      <p>Redirecting...</p>
    </div>
  );
}
