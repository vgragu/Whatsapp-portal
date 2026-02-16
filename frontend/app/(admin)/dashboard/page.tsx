"use client";
import { ChartAreaInteractive } from "@/components/chart-area-interactive";
import { DataTable } from "@/components/data-table";
import { SectionCards } from "@/components/section-cards";
import data from "../../data/data.json";
import { HeaderTitleContext } from "@/components/header-provider";
import { useContext, useEffect, useState } from "react";
import {
  getDashboardStats,
  getDashboardTrends,
  getMonthlyConsumption,
} from "@/lib/api";
import { useTenantStore } from "@/app/store/tenantStore";
import { useAuthStore } from "../../store/useAuthStore";

export default function Page() {
  const { setTitle } = useContext(HeaderTitleContext);
  const { selectedTenant } = useTenantStore();
  const user = useAuthStore((state: any) => state.user);
  const [stats, setStats] = useState<any>(null);
  const [trends, setTrends] = useState<any[]>([]);
  const [timeRange, setTimeRange] = useState("90d");
  const [loading, setLoading] = useState(true);
  const [consumption, setConsumption] = useState<any>(null);

  useEffect(() => {
    setTitle("Dashboard");
  }, [setTitle]);

  useEffect(() => {
    async function fetchData() {
      if (!selectedTenant?.id) return;

      try {
        setLoading(true);
        // Map timeRange string to days
        const days = timeRange === "7d" ? 7 : timeRange === "30d" ? 30 : 90;

        const isAuthorized = user?.role === "ADMIN" || user?.role === "MANAGER";

        const [statsData, trendsData, consumptionData] = await Promise.all([
          getDashboardStats(selectedTenant.id).catch((e) => {
            console.error("Stats fetch failed:", e);
            return null;
          }),
          getDashboardTrends(selectedTenant.id, days).catch((e) => {
            console.error("Trends fetch failed:", e);
            return [];
          }),
          isAuthorized
            ? getMonthlyConsumption(selectedTenant.id).catch((e) => {
                console.error("Consumption fetch failed:", e);
                return { totalCost: 0, currency: "USD", month: "N/A" };
              })
            : Promise.resolve(null),
        ]);

        setStats(statsData);
        setTrends(trendsData || []);
        setConsumption(consumptionData);
      } catch (error) {
        console.error("Failed to fetch dashboard data:", error);
      } finally {
        setLoading(false);
      }
    }
    fetchData();
  }, [timeRange, selectedTenant?.id]);

  return (
    <div className="flex flex-1 flex-col">
      <div className="@container/main flex flex-1 flex-col gap-2">
        <div className="flex flex-col gap-4 py-4 md:gap-6 md:py-6">
          <SectionCards stats={stats} consumption={consumption} />
          <div className="px-4 lg:px-6">
            <ChartAreaInteractive
              data={trends}
              timeRange={timeRange}
              onTimeRangeChange={setTimeRange}
            />
          </div>
          {/* <DataTable data={data} /> */}
        </div>
      </div>
    </div>
  );
}
