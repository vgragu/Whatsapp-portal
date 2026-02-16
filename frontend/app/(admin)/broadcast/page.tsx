"use client";
import { HeaderTitleContext } from "@/components/header-provider";
import { useContext, useEffect } from "react";
//import { BroadcastPage } from "../../components/BroadcastPage";
import { BroadcastDashboardPage } from "../../components/BroadcastDashboardPage";
import { Providers } from "../../providers";

export default function Page() {
  const { setTitle } = useContext(HeaderTitleContext);

  useEffect(() => {
    setTitle("Broadcast");
  }, [setTitle]);

  return (
    <Providers>
      {/*<BroadcastPage />*/}
      <BroadcastDashboardPage />
    </Providers>
  );
}