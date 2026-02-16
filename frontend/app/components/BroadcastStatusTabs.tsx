"use client";

import React, { useEffect, useState } from "react";
import axios from "axios";
import { BroadcastList } from "./BroadcastList";
import api from "@/lib/api";

type JobStatus = "pending" | "active" | "completed" | "failed";

interface BroadcastStatusTabsProps {
  setShowForm: React.Dispatch<React.SetStateAction<boolean>>;
}

export const BroadcastStatusTabs: React.FC<BroadcastStatusTabsProps> = ({
  setShowForm,
}) => {
  const [activeTab, setActiveTab] = useState<JobStatus>("pending");
  const [data, setData] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);

  const fetchJobs = async (status: JobStatus) => {
    try {
      setLoading(true);
      const response = await api.get(
        `${process.env.NEXT_PUBLIC_API_URL}/broadcast/monitor/${status}`
      );
      setData(response.data || []);
    } catch (err) {
      console.error(`Error fetching ${status} jobs:`, err);
      setData([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchJobs(activeTab);
  }, [activeTab]);

  const refresh = () => fetchJobs(activeTab);

  const tabs: JobStatus[] = ["pending", "active", "completed", "failed"];

  return (
    <div className="mt-6">
      {/* Tabs */}
      <div className="flex items-center justify-between mb-6 gap-4">
        {/*{tabs.map((tab) => (
          <button
            key={tab}
            onClick={() => setActiveTab(tab)}
            className={`px-4 py-2 text-sm font-medium rounded-t-md ${
              activeTab === tab
                ? "bg-purple-100 text-purple-700 border-b-2 border-purple-600"
                : "text-gray-600 hover:text-purple-600"
            }`}
          >
            {tab.charAt(0).toUpperCase() + tab.slice(1)}
          </button>
        ))} */}
        <div className="w-48 text-left">
          <button
            onClick={refresh}
            className="ml-auto text-xs px-3 py-1 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded"
          >
            Refresh
          </button>
        </div>
      </div>

      {/* Table */}
      {loading ? (
        <div className="text-center text-gray-500 py-10">Loading {activeTab} jobs...</div>
      ) : (
        <BroadcastList items={data} onRefresh={refresh} status={activeTab} setShowForm={setShowForm} />
      )}
    </div>
  );
};
