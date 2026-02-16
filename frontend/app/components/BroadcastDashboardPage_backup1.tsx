"use client";

import React, { useEffect, useState } from "react";
import axios from "axios";
import { BroadcastFormData } from "./BroadcastFormData";

const API_MONITOR = "http://localhost:3300/api/broadcast/monitor";
const API_BROADCAST = "http://localhost:3300/api/broadcasts";

interface Job {
  id: string;
  attemptsMade?: number;
  attempts?: number;
  timestamp: number;
  data?: { phone?: string };
}

interface Draft {
  id: string;
  name: string;
  createdAt: string;
  payload: any;
}

export const BroadcastDashboardPage = () => {
  const [showForm, setShowForm] = useState(false);
  const [activeTab, setActiveTab] = useState("pending");

  const [stats, setStats] = useState({
    pending: 0,
    active: 0,
    completed: 0,
    failed: 0,
  });

  const [pendingJobs, setPendingJobs] = useState<Job[]>([]);
  const [failedJobs, setFailedJobs] = useState<Job[]>([]);
  const [completedJobs, setCompletedJobs] = useState<Job[]>([]);
  const [drafts, setDrafts] = useState<Draft[]>([]);

  const [connected, setConnected] = useState(false);

  // ------------------------------------------------------------------
  // FETCH STATS
  // ------------------------------------------------------------------
  const fetchStats = async () => {
    try {
      const res = await axios.get(`${API_MONITOR}/stats`);
      setStats(res.data || {});
    } catch (err) {
      console.error("Stats fetch error:", err);
    }
  };

  // ------------------------------------------------------------------
  // FETCH JOB TABLES
  // ------------------------------------------------------------------
  const fetchAllTables = async () => {
    try {
      const pending = await axios.get(`${API_MONITOR}/pending`);
      const failed = await axios.get(`${API_MONITOR}/failed`);
      const completed = await axios.get(`${API_MONITOR}/completed`);

      setPendingJobs(pending.data || []);
      setFailedJobs(failed.data || []);
      setCompletedJobs(completed.data || []);
    } catch (err) {
      console.error("Fetch tables error:", err);
    }
  };

  // ------------------------------------------------------------------
  // FETCH DRAFTS
  // ------------------------------------------------------------------
  const fetchDrafts = async () => {
    try {
      const res = await axios.get(`${API_BROADCAST}/drafts`);
      setDrafts(res.data || []);
    } catch (err) {
      console.error("Draft fetch error:", err);
    }
  };

  // ------------------------------------------------------------------
  // DELETE DRAFT
  // ------------------------------------------------------------------
  const deleteDraft = async (id: string) => {
    if (!confirm("Do you really want to delete this draft?")) return;

    try {
      await axios.delete(`${API_BROADCAST}/drafts/${id}`);
      await fetchDrafts();
    } catch (err) {
      console.error("Delete draft error:", err);
    }
  };

  // ------------------------------------------------------------------
  // CLEAN ALL JOBS
  // ------------------------------------------------------------------
  const cleanAllJobs = async () => {
    if (!confirm("Are you sure you want to remove ALL jobs from queue?"))
      return;

    try {
      await axios.post(`${API_MONITOR}/clean/all`);
      alert("Jobs cleaned!");
      fetchAllTables();
      fetchStats();
    } catch (err) {
      console.error("Clean jobs error:", err);
      alert("Failed to clean jobs");
    }
  };

  useEffect(() => {
    fetchStats();
    fetchAllTables();
    fetchDrafts();

    const interval = setInterval(fetchStats, 10000);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => setConnected(true), 1000);
    return () => clearTimeout(timer);
  }, []);

  // ------------------------------------------------------------------
  // TABLE RENDERERS
  // ------------------------------------------------------------------
  const renderTable = (items: Job[]) => (
    <table className="w-full text-white border border-gray-700 mt-4">
      <thead>
        <tr className="bg-gray-800 text-sm">
          <th className="p-2 border border-gray-700">Job ID</th>
          <th className="p-2 border border-gray-700">Attempts</th>
          <th className="p-2 border border-gray-700">Phone</th>
          <th className="p-2 border border-gray-700">Timestamp</th>
        </tr>
      </thead>
      <tbody>
        {items.map((job) => (
          <tr key={job.id} className="text-sm">
            <td className="p-2 border border-gray-700">{job.id}</td>
            <td className="p-2 border border-gray-700">
              {job.attemptsMade ?? job.attempts}
            </td>
            <td className="p-2 border border-gray-700">
              {job.data?.phone || "--"}
            </td>
            <td className="p-2 border border-gray-700">
              {new Date(job.timestamp).toLocaleString()}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );

  const renderDrafts = () => (
    <table className="w-full text-white border border-gray-700 mt-4">
      <thead>
        <tr className="bg-gray-800 text-sm">
          <th className="p-2 border border-gray-700">Name</th>
          <th className="p-2 border border-gray-700">Created</th>
          <th className="p-2 border border-gray-700">Action</th>
        </tr>
      </thead>
      <tbody>
        {drafts.map((d) => (
          <tr key={d.id} className="text-sm">
            <td className="p-2 border border-gray-700">{d.name}</td>
            <td className="p-2 border border-gray-700">
              {new Date(d.createdAt).toLocaleString()}
            </td>
            <td className="p-2 border border-gray-700 space-x-2">
              <button
                className="bg-purple-600 px-3 py-1 rounded-md"
                onClick={() => {
                  localStorage.setItem("draft_to_load", JSON.stringify(d.payload));
                  localStorage.setItem("draft_id", d.id);
                  localStorage.setItem("draft_loaded", "yes");
                  setShowForm(true);
                }}
              >
                Load
              </button>

              <button
                className="bg-red-600 hover:bg-red-700 px-3 py-1 rounded-md"
                onClick={() => deleteDraft(d.id)}
              >
                Delete
              </button>
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );

  // ------------------------------------------------------------------
  // UI
  // ------------------------------------------------------------------
  return (
    <div className="min-h-screen py-10 px-6">
      <div className="max-w-7xl mx-auto shadow-sm rounded-2xl p-8">

        {/* HEADER */}
        <div className="flex justify-between items-center mb-6">
          <h1 className="text-2xl text-white font-bold">
            {showForm ? "Create New Broadcast" : "Broadcast Monitor"}
          </h1>

          {!showForm && (
            <button
              onClick={() => setShowForm(true)}
              className="bg-purple-700 hover:bg-purple-800 text-white px-4 py-2 rounded-md"
            >
              + Create New Broadcast
            </button>
          )}

          {showForm && (
            <button
              onClick={() => setShowForm(false)}
              className="bg-gray-700 text-white px-4 py-2 rounded-md"
            >
              ← Back
            </button>
          )}
        </div>

        {/* Connection Status */}
        <div className="text-white text-sm mb-4">
          Connection:{" "}
          <span className={connected ? "text-green-400" : "text-yellow-400"}>
            {connected ? "Live (WS)" : "Polling"}
          </span>
        </div>

        {/* FORM */}
        {showForm ? (
          <BroadcastFormData />
        ) : (
          <>
            {/* TABS */}
            <div className="flex gap-3 text-white text-sm border-b border-gray-700 pb-2">
              {["pending", "completed", "failed", "drafts"].map((tab) => (
                <button
                  key={tab}
                  className={`px-3 py-1 rounded ${
                    activeTab === tab ? "bg-purple-700" : "bg-gray-700"
                  }`}
                  onClick={() => setActiveTab(tab)}
                >
                  {tab.toUpperCase()}
                </button>
              ))}

              <button
                onClick={cleanAllJobs}
                className="ml-auto bg-red-600 hover:bg-red-700 text-white px-4 py-1 rounded"
              >
                Clean All Jobs
              </button>
            </div>

            {/* TABLES */}
            {activeTab === "pending" && renderTable(pendingJobs)}
            {activeTab === "completed" && renderTable(completedJobs)}
            {activeTab === "failed" && renderTable(failedJobs)}
            {activeTab === "drafts" && renderDrafts()}
          </>
        )}
      </div>
    </div>
  );
};

export default BroadcastDashboardPage;
