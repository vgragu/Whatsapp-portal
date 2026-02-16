"use client";

import React, { useEffect, useState } from "react";
import axios from "axios";
import { BroadcastStatusTabs } from "./BroadcastStatusTabs";
//import { BroadcastForm } from "./BroadcastForm";
import { BroadcastFormData } from "./BroadcastFormData";
import { useSearchParams } from "next/navigation";
import api from "@/lib/api";

// Small stat box
const StatCard: React.FC<{ title: string; value: number }> = ({ title, value }) => (
  <div className="bg-white-50 border rounded-xl p-4 text-center shadow-sm">
    <div className="text-xs text-white">{title}</div>
    <div className="text-2xl font-semibold text-white mt-1">{value}</div>
  </div>
);

export const BroadcastDashboardPage: React.FC = () => {
  const [totals, setTotals] = useState({
    pending: 0,
    active: 0,
    completed: 0,
    failed: 0,
    successRate: 0,
  });
  const [connected, setConnected] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const searchParams = useSearchParams();

  useEffect(() => {
    const groupId = searchParams.get("groupId");
    if (groupId) {
      setShowForm(true);
    }
  }, [searchParams]);

  useEffect(() => {
    if (!showForm) {
      localStorage.removeItem("draft_id");
      localStorage.removeItem("draft_to_load");
      localStorage.removeItem("draft_loaded");
    }
  }, [showForm]);

  // Fetch stats
  const fetchStats = async () => {
    try {
      const res = await api.get(`${process.env.NEXT_PUBLIC_API_URL}/broadcast/monitor/stats`);
      const data = res.data || {};
      const successRate =
        data.completed + data.failed > 0
          ? Math.round((data.completed / (data.completed + data.failed)) * 100)
          : 0;

      setTotals({
        pending: data.pending || 0,
        active: data.active || 0,
        completed: data.completed || 0,
        failed: data.failed || 0,
        successRate,
      });
    } catch (err) {
      console.error("Error fetching stats:", err);
    }
  };

  useEffect(() => {
    fetchStats();
    const interval = setInterval(fetchStats, 10000);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => setConnected(true), 1000);
    return () => clearTimeout(timer);
  }, []);

  // ------------------------------------------------------------------
  // CLEAN ALL JOBS
  // ------------------------------------------------------------------
  const cleanAllJobs = async () => {
    if (!confirm("Are you sure you want to remove ALL jobs from queue?"))
      return;

    try {
      await api.post(`${process.env.NEXT_PUBLIC_API_URL}/broadcast/monitor/clean/all`);
      alert("Jobs cleaned!");
      fetchStats();
    } catch (err) {
      console.error("Clean jobs error:", err);
      alert("Failed to clean jobs");
    }
  };

  return (
    <div className="min-h-screen py-10 px-6">
      <div className="max-w-7xl mx-auto shadow-sm rounded-2xl p-8 transition-all">
        {/* Header */}
        <div className="flex items-center justify-between mb-6">
          <h1 className="text-2xl font-semibold text-white">
            {showForm ? "Create New Broadcast" : "Broadcast Monitor"}
          </h1>

          {!showForm && (
            <button
              onClick={() => setShowForm(true)}
              className="bg-[#1e293b] hover:bg-[#111827] text-white px-4 py-2 rounded-md shadow-sm transition cursor-pointer"
            >
              + Create New Broadcast
            </button>
          )}

          {showForm && (
            <button
              onClick={() => setShowForm(false)}
              className="bg-white-200 hover:bg-white-300 text-white px-4 py-2 rounded-md shadow-sm transition cursor-pointer"
            >
              ← Back to Dashboard
            </button>
          )}
        </div>

        {/* 🟢 Stats always visible on top */}
        <div className="flex items-center justify-between mb-6 gap-4">
          {/* <div className="grid grid-cols-4 gap-4 flex-1">
            <StatCard title="Pending" value={totals.pending} />
            <StatCard title="Active" value={totals.active} />
            <StatCard title="Completed" value={totals.completed} />
            <StatCard title="Failed" value={totals.failed} />
          </div> */}

          <div className="w-48 text-left">
            <div className="text-xs text-white">Connection</div>
            <div
              className={`mt-1 font-medium ${
                connected ? "text-green-600" : "text-yellow-600"
              }`}
            >
              {connected ? "Live (SSE)" : "Polling / Disconnected"}
            </div>
          </div>
          <div className="w-48 text-left">
            <button
              onClick={cleanAllJobs}
              className="ml-auto bg-red-600 hover:bg-red-700 text-white px-4 py-1 rounded"
            >
              Clean All Jobs
            </button>
          </div>
        </div>

        {/* 🧩 Conditional Section */}
        {showForm ? (
          <div className="animate-fadeIn">
            {/* <BroadcastForm /> */}
            <BroadcastFormData setShowForm={setShowForm} showForm={showForm} />
          </div>
        ) : (
          <>
            <BroadcastStatusTabs setShowForm={setShowForm} />

            {/* 📊 Quick Analytics */}
            <div className="mt-6 border-t pt-4 hidden">
              <h3 className="text-sm font-semibold text-white">
                Quick Analytics
              </h3>

              <div className="mt-3 flex items-center gap-6">
                <div>
                  <div className="text-xs text-white">Success Rate</div>
                  <div className="text-2xl font-bold">
                    {totals.successRate}%
                  </div>
                </div>

                <div className="flex-1">
                  <div className="text-xs text-white mb-1">
                    Completed vs Failed
                  </div>
                  <div className="w-full bg-white-100 h-4 rounded-full overflow-hidden">
                    <div
                      style={{
                        width: `${
                          totals.completed + totals.failed === 0
                            ? 50
                            : (totals.completed /
                                (totals.completed + totals.failed)) *
                              100
                        }%`,
                      }}
                      className="h-full bg-green-500 transition-all duration-700"
                    />
                  </div>
                  <div className="mt-2 text-xs text-white">
                    {totals.completed} completed • {totals.failed} failed
                  </div>
                </div>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
};

export default BroadcastDashboardPage;
