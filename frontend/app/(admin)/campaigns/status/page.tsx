"use client";

import { useEffect, useMemo, useState } from "react";
import toast from "react-hot-toast";
import { Button } from "@/components/ui/button";
import { useCampaignStore } from "@/app/store/campaignStore";
import { useRouter } from "next/navigation";
import api from "@/lib/api";

const API_BASE = process.env.NEXT_PUBLIC_API_URL ?? "";

// ------------------ Types -------------------
type StepRun = {
  id: string;
  stepId: string;
  status: "pending" | "success" | "failed" | string;
  attempts: number;
  error?: string | null;
  createdAt: string;

  contact?: {
    firstName?: string | null;
    lastName?: string | null;
    phone?: string | null;
  } | null;

  step?: {
    type?: string | null;
    order?: number | null;
    content?: string | null;
    sendOn?: string | null;
  } | null;
};

// ------------------- Helpers -------------------
const getTenantId = () => {
  try {
    const raw = sessionStorage.getItem("tenant-storage");
    return raw ? (JSON.parse(raw)?.state?.selectedTenant?.id ?? null) : null;
  } catch {
    return null;
  }
};

// =========================================================
//                 MAIN COMPONENT
// =========================================================
export default function CampaignStatusPage() {
  const router = useRouter();

  const {
    selectedCampaign,
    selectedStep,
    setSelectedCampaign,
    setSelectedStep,
  } = useCampaignStore();

  const [list, setList] = useState<StepRun[]>([]);
  const [loading, setLoading] = useState(true);
  const [retryLoading, setRetryLoading] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // ✅ tenant as state
  const [tenantId, setTenantId] = useState<string | null>(getTenantId());

  // Filters
  const [searchQuery, setSearchQuery] = useState("");
  const [filterStatus, setFilterStatus] = useState("all");
  const [filterType, setFilterType] = useState("all");

  // Pagination
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  // Bot Flows
  const [botFlowsMap, setBotFlowsMap] = useState<Record<string, string>>({});

  // =========================================================
  //          Detect Tenant Change (same as your list page)
  // =========================================================
  useEffect(() => {
    let prev = getTenantId();

    const interval = setInterval(() => {
      const current = getTenantId();
      if (current !== prev) {
        prev = current;
        setTenantId(current);
      }
    }, 1200);

    return () => clearInterval(interval);
  }, []);

  // =========================================================
  //   Tenant changed → EXIT status page (Next.js way)
  // =========================================================
  useEffect(() => {
    // If user refreshes or opens status page directly
    if (!selectedCampaign || !selectedStep) {
      router.replace("/campaigns");
    }
  }, [selectedCampaign, selectedStep, router]);

  // =========================================================
  //                Load Bot Flows (Tenant-based)
  // =========================================================
  useEffect(() => {
    if (!tenantId) return;

    const loadBotFlows = async () => {
      try {
        const botRes = await api.get(
          `${API_BASE}/campaigns/bot/by-tenant/${tenantId}`,
        );
        const botData = botRes.data;

        if (!botData?.id) {
          setBotFlowsMap({});
          return;
        }

        const flowRes = await api.get(`${API_BASE}/bot-flows/${botData.id}`);
        const flowData = flowRes.data;

        const map: Record<string, string> = {};
        (flowData?.flows ?? []).forEach((f: any) => {
          if (f?.id) map[f.id] = f.flowName;
        });

        setBotFlowsMap(map);
      } catch {
        setBotFlowsMap({});
      }
    };

    loadBotFlows();
  }, [tenantId]);

  // =========================================================
  //                Fetch Step Status
  // =========================================================
  const fetchStatus = async () => {
    if (!tenantId || !selectedCampaign || !selectedStep) {
      setList([]);
      setLoading(false);
      return;
    }

    setLoading(true);
    setErrorMessage(null);

    // DEBUG LOG
    console.log("Fetching status with:", {
      campaignId: selectedCampaign.id,
      stepId: selectedStep.id,
      tenantId,
    });

    try {
      const res = await api.get(
        `/campaigns/${selectedCampaign.id}/step-status` +
          `?stepId=${selectedStep.id}&tenantId=${tenantId}`,
      );

      const data = res.data;

      // ❌ API returned error (404, 400, etc.)
      if (!res.data) {
        setList([]);
        setErrorMessage(data?.message || "Failed to load campaign status");
        toast.error(data?.message || "Failed to load campaign status");
        return;
      }

      // ✅ Success
      setList(Array.isArray(data?.data) ? data.data : []);
    } catch (error: any) {
      console.error("Step Status Error:", error);
      const msg =
        error?.response?.data?.message ||
        "Something went wrong. Please try again.";
      setErrorMessage(msg);
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchStatus();
  }, [tenantId, selectedCampaign, selectedStep]);

  // =========================================================
  //                        Retry
  // =========================================================
  const retryFailed = async (stepRunId: string) => {
    if (!selectedCampaign) return;

    setRetryLoading(stepRunId);

    try {
      const res = await api.post(
        `/campaigns/${selectedCampaign.id}/retry-step`,
        { stepRunId },
      );

      if (!res.data) throw new Error();

      toast.success("Retry queued");

      setList((prev) =>
        prev.map((r) =>
          r.id === stepRunId
            ? { ...r, status: "pending", attempts: r.attempts + 1, error: null }
            : r,
        ),
      );
    } catch {
      toast.error("Retry failed");
    } finally {
      setRetryLoading(null);
    }
  };

  // =========================================================
  //              Resolve Message / Path Content
  // =========================================================
  const resolveStepContent = (step?: StepRun["step"]) => {
    if (!step) return "";

    if (step.type === "path") {
      return botFlowsMap[step.content ?? ""] ?? "Unknown Flow";
    }

    return (
      <div
        dangerouslySetInnerHTML={{
          __html: (step.content ?? "").slice(0, 140),
        }}
      />
    );
  };

  // =========================================================
  //                   Contact Display
  // =========================================================
  const contactDisplay = (r: StepRun) => {
    if (r.contact) {
      const name = `${r.contact.firstName ?? ""} ${
        r.contact.lastName ?? ""
      }`.trim();

      return {
        title: name || "(No name)",
        subtitle: r.contact.phone ?? "-",
      };
    }

    return { title: "(missing)", subtitle: "-" };
  };

  // =========================================================
  //                 Filters + Sorting
  // =========================================================
  const filteredData = useMemo(() => {
    return list
      .filter((item) => {
        // ✅ show ONLY selected step status
        if (item.stepId !== selectedStep?.id) return false;

        const c = contactDisplay(item);

        // Search
        if (searchQuery.trim()) {
          const q = searchQuery.toLowerCase();
          if (!c.title.toLowerCase().includes(q) && !c.subtitle.includes(q))
            return false;
        }

        // Status filter
        if (filterStatus !== "all" && item.status !== filterStatus)
          return false;

        return true;
      })
      .sort(
        (a, b) =>
          new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
      );
  }, [list, searchQuery, filterStatus, selectedStep]);

  // =========================================================
  //                    Pagination
  // =========================================================
  const total = filteredData.length;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const pageData = filteredData.slice((page - 1) * pageSize, page * pageSize);

  // =========================================================
  //                        UI
  // =========================================================
  return (
    <div className="p-6 text-white">
      {!selectedCampaign || !selectedStep ? (
        <div className="text-gray-400 text-center text-lg mt-10">
          <br />
          <br />
          Loading...
        </div>
      ) : (
        <>
          <div className="flex justify-between items-center mb-5">
            <h2 className="text-2xl font-bold">{selectedCampaign.name}</h2>
            <Button onClick={fetchStatus}>Refresh</Button>
          </div>

          {/* Filters */}
          <div className="border border-neutral-800 rounded p-4 mb-4 grid grid-cols-1 md:grid-cols-3 gap-4">
            {/* Search */}
            <div>
              <label className="text-sm text-gray-300">Search</label>
              <input
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full mt-1 border border-neutral-700 rounded px-3 py-2"
                placeholder="Name or phone..."
              />
            </div>

            {/* Status */}
            <div>
              <label className="text-sm text-gray-300">Status</label>
              <select
                value={filterStatus}
                onChange={(e) => setFilterStatus(e.target.value)}
                className="w-full mt-1 bg-[#0f172a] border border-neutral-700 rounded px-3 py-2"
              >
                <option value="all">All</option>
                <option value="pending">Pending</option>
                <option value="success">Success</option>
                <option value="failed">Failed</option>
              </select>
            </div>

            {/* Type */}
            {/*<div>
              <label className="text-sm text-gray-300">Type</label>
              <select
                value={filterType}
                onChange={(e) => setFilterType(e.target.value)}
                className="w-full mt-1 bg-[#0f172a] border border-neutral-700 rounded px-3 py-2"
              >
                <option value="all">All</option>
                <option value="message">Message</option>
                <option value="path">Path</option>
              </select>
            </div>*/}
          </div>

          {/* Table */}
          <div className="border border-neutral-800 rounded overflow-hidden">
            <table className="w-full">
              <thead className="">
                <tr>
                  <th className="px-4 py-3 text-left text-sm text-gray-300">
                    Contacts
                  </th>
                  {/*<th className="px-4 py-3 text-left text-sm text-gray-300">Message</th>*/}
                  <th className="px-4 py-3 text-left text-sm text-gray-300">
                    Status
                  </th>
                  <th className="px-4 py-3 text-left text-sm text-gray-300">
                    Attempts
                  </th>
                  <th className="px-4 py-3 text-left text-sm text-gray-300">
                    Date
                  </th>
                  <th className="px-4 py-3 text-right text-sm text-gray-300">
                    Actions
                  </th>
                </tr>
              </thead>

              <tbody>
                {loading ? (
                  <tr>
                    <td colSpan={6} className="p-6 text-center text-gray-400">
                      Loading...
                    </td>
                  </tr>
                ) : errorMessage ? (
                  <tr>
                    <td colSpan={6} className="p-6 text-center text-red-400">
                      {errorMessage}
                    </td>
                  </tr>
                ) : pageData.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="p-6 text-center text-gray-400">
                      No records found
                    </td>
                  </tr>
                ) : (
                  pageData.map((item) => {
                    const c = contactDisplay(item);

                    return (
                      <tr key={item.id} className="border-t border-neutral-800">
                        {/* Contact */}
                        <td className="px-4 py-3">
                          <div className="text-sm font-medium">{c.title}</div>
                          <div className="text-xs text-gray-400">
                            {c.subtitle}
                          </div>
                        </td>

                        {/* Content */}
                        {/*<td className="px-4 py-3 text-sm">
                          {resolveStepContent(item.step)}
                        </td>*/}

                        {/* Status */}
                        <td className="px-4 py-3">
                          <span
                            className={`px-2 py-1 rounded text-xs font-semibold ${
                              item.status === "failed"
                                ? "bg-red-800/40 text-red-400"
                                : item.status === "success"
                                  ? "bg-green-800/40 text-green-400"
                                  : "bg-yellow-800/40 text-yellow-300"
                            }`}
                          >
                            {item.status}
                          </span>

                          {item.status === "failed" && item.error && (
                            <div className="text-xs text-red-400 mt-1">
                              Error: {item.error}
                            </div>
                          )}
                        </td>
                        {/* Attempts */}
                        <td className="px-4 py-3">{item.attempts}</td>

                        {/* Date */}
                        <td className="px-4 py-3 text-gray-300 text-sm">
                          {new Date(item.createdAt).toLocaleString()}
                        </td>

                        {/* Retry */}
                        <td className="px-4 py-3 text-right">
                          {item.status === "failed" ? (
                            item.attempts == 3 ? (
                              <span className="text-gray-500 text-xs">
                                Max retries reached
                              </span>
                            ) : (
                              <Button
                                className="bg-red-600"
                                disabled={retryLoading === item.id}
                                onClick={() => retryFailed(item.id)}
                              >
                                {retryLoading === item.id
                                  ? "Retrying..."
                                  : "Retry"}
                              </Button>
                            )
                          ) : (
                            <span className="text-gray-500">—</span>
                          )}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>

          {/* Pagination */}
          <div className="flex justify-between items-center mt-4 text-gray-300 text-sm">
            <div className="flex items-center gap-3">
              <span>Rows:</span>
              <select
                value={pageSize}
                onChange={(e) => setPageSize(Number(e.target.value))}
                className="border border-neutral-700 rounded px-2 py-1"
              >
                {[5, 10, 20, 50].map((n) => (
                  <option key={n}>{n}</option>
                ))}
              </select>

              <span>
                Showing {(page - 1) * pageSize + 1}–
                {Math.min(page * pageSize, total)} of {total}
              </span>
            </div>

            <div className="flex items-center gap-2">
              <button
                onClick={() => setPage((prev) => Math.max(1, prev - 1))}
                disabled={page <= 1}
                className="px-3 py-1 rounded disabled:opacity-50"
              >
                Prev
              </button>

              <span>
                Page {page} / {totalPages}
              </span>

              <button
                onClick={() =>
                  setPage((prev) => Math.min(totalPages, prev + 1))
                }
                disabled={page >= totalPages}
                className="px-3 py-1 rounded disabled:opacity-50"
              >
                Next
              </button>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
