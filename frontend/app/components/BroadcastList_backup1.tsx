"use client";

import React, { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import io from "socket.io-client";

import {
  getQueueStats,
  getPendingJobs,
  getCompletedJobs,
  getFailedJobs,
  getfetchDrafts,
  getBroadcastById,
  retryJob,
  removeJob,
  cleanCompleted,
  cleanFailed,
  cleanAllJobs,
  deleteBroadcastDraft,
} from "../api/broadcastApi";

import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

import {
  Tabs,
  TabsList,
  TabsTrigger,
  TabsContent,
} from "@/components/ui/tabs";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";

// SOCKET
const socket = io("http://localhost:3300", { transports: ["websocket"] });

interface BroadcastListProps {
  setShowForm: React.Dispatch<React.SetStateAction<boolean>>;
}

export const BroadcastList: React.FC<BroadcastListProps> = ({ setShowForm }) => {
  const queryClient = useQueryClient();

  // Per-job progress
  const [progress, setProgress] = useState<
    Record<string, { processed: number; total: number }>
  >({});

  // Broadcast extra details (name, etc.)
  const [broadcastDetails, setBroadcastDetails] = useState<
    Record<string, any>
  >({});

  // Tabs + filters + pagination
  const [activeTab, setActiveTab] = useState<"pending" | "completed" | "failed" | "drafts">("pending");
  const [search, setSearch] = useState("");
  const [senderFilter, setSenderFilter] = useState<"all" | "whatsapp" | "sms" | "email">("all");
  const [typeFilter, setTypeFilter] = useState<"all" | "free-text" | "template" | "media">("all");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  // Reset to page 1 when filters or tab change
  useEffect(() => {
    setPage(1);
  }, [activeTab, search, senderFilter, typeFilter]);

  // Queries
  const { data: stats } = useQuery({ queryKey: ["stats"], queryFn: getQueueStats });
  const { data: pendingJobs } = useQuery({ queryKey: ["pendingJobs"], queryFn: getPendingJobs });
  const { data: completedJobs } = useQuery({ queryKey: ["completedJobs"], queryFn: getCompletedJobs });
  const { data: failedJobs } = useQuery({ queryKey: ["failedJobs"], queryFn: getFailedJobs });
  const { data: drafts } = useQuery({ queryKey: ["drafts"], queryFn: getfetchDrafts });

  // SOCKET: progress updates
  useEffect(() => {
    const handleProgress = (data: any) => {
      setProgress((prev) => ({
        ...prev,
        [data.jobId]: { processed: data.processed, total: data.total },
      }));
    };

    socket.on("broadcastProgress", handleProgress);
    return () => {
      socket.off("broadcastProgress", handleProgress);
    };
  }, []);

  // SOCKET: invalidate queries on events
  useEffect(() => {
    const invalidateAll = () =>
      queryClient.invalidateQueries({
        queryKey: ["stats", "pendingJobs", "completedJobs", "failedJobs", "drafts"],
        exact: false,
      });

    socket.on("jobPending", invalidateAll);
    socket.on("jobCompleted", () => {
      invalidateAll();
      toast.success("Broadcast Completed");
    });
    socket.on("jobFailed", () => {
      invalidateAll();
      toast.error("Broadcast Failed");
    });
    socket.on("jobdrafts", invalidateAll);

    return () => {
      socket.off("jobPending");
      socket.off("jobCompleted");
      socket.off("jobFailed");
      socket.off("jobdrafts");
    };
  }, [queryClient]);

  // Actions
  const handleRetry = async (id: string) => {
    await retryJob(id);
    queryClient.invalidateQueries();
    toast.success("Retry started");
  };

  const handleRemove = async (id: string) => {
    await removeJob(id);
    queryClient.invalidateQueries();
    toast.success("Job removed");
  };

  const handleCleanCompleted = async () => {
    await cleanCompleted();
    queryClient.invalidateQueries();
    toast.success("Completed jobs cleared");
  };

  const handleCleanFailed = async () => {
    await cleanFailed();
    queryClient.invalidateQueries();
    toast.success("Failed jobs cleared");
  };

  const handledeleteDraft = async (id: string) => {
    if (!confirm("Do you really want to delete this draft?")) return;
    await deleteBroadcastDraft(id);
    queryClient.invalidateQueries();
    toast.success("Deleted this draft");
  };

  // Collect all jobs for broadcast details lookup
  const allJobs = [
    ...(pendingJobs || []),
    ...(completedJobs || []),
    ...(failedJobs || []),
    ...(drafts || []),
  ];

  // Load broadcast names/details once per change of jobs
  useEffect(() => {
    const loadBroadcasts = async () => {
      if (!allJobs.length) return;

      const results: Record<string, any> = {};

      for (const job of allJobs) {
        const broadcastId = job.data?.broadcastId;
        if (!broadcastId) continue;
        if (results[broadcastId]) continue;

        try {
          const detail = await getBroadcastById(broadcastId);
          results[broadcastId] = detail;
        } catch {
          results[broadcastId] = null;
        }
      }

      setBroadcastDetails(results);
    };

    loadBroadcasts();
  }, [pendingJobs, completedJobs, failedJobs, drafts]);

  // -----------------------------------
  // Helpers: filter + search + paginate
  // -----------------------------------
  const normalize = (v: any) =>
    typeof v === "string" ? v.toLowerCase() : String(v ?? "").toLowerCase();

  const getFilteredPaginatedJobs = (jobs: any[] | undefined) => {
    let list = jobs || [];

    // Apply filters
    list = list.filter((job) => {
      const data = job.data || {};
      const sender = (data.sender || "").toLowerCase();
      const msgType = (data.messageType || "").toLowerCase();

      if (senderFilter !== "all" && sender !== senderFilter) return false;
      if (typeFilter !== "all" && msgType !== typeFilter) return false;

      if (search.trim()) {
        const s = search.trim().toLowerCase();
        const broadcastId = data.broadcastId;
        const detail = broadcastId ? broadcastDetails[broadcastId] : null;

        const fieldsToSearch = [
          detail?.name,
          data.message,
          data.messageText,
          data.phone,
          data.recipientPhone,
          job.id,
        ];

        const match = fieldsToSearch.some((f) =>
          f ? normalize(f).includes(s) : false
        );

        if (!match) return false;
      }

      return true;
    });

    const totalFiltered = list.length;
    const totalPages = Math.max(1, Math.ceil(totalFiltered / pageSize));
    const safePage = Math.min(page, totalPages);
    const start = (safePage - 1) * pageSize;
    const paged = list.slice(start, start + pageSize);

    return { paged, totalFiltered, totalPages, currentPage: safePage };
  };

  // -------------------------
  // Render functions
  // -------------------------
  const renderJobs = (jobs: any[], type: "pending" | "completed" | "failed") =>
    jobs?.length ? (
      jobs.map((job: any) => {
        const jobProgress = progress[job.id];
        const broadcastId = job.data?.broadcastId;
        const crtBroadcast = broadcastDetails[broadcastId];

        return (
          <TableRow key={job.id}>
            <TableCell>
              {crtBroadcast?.name ?? job.data?.message ?? "Broadcast"}
            </TableCell>

            <TableCell>
              <Badge
                variant={
                  type === "pending"
                    ? "secondary"
                    : type === "completed"
                    ? "success"
                    : "destructive"
                }
              >
                {type.charAt(0).toUpperCase() + type.slice(1)}
              </Badge>

              {type === "pending" && jobProgress && (
                <div className="mt-2 w-full bg-gray-200 rounded-full h-4 overflow-hidden">
                  <div
                    className="bg-blue-600 h-4 text-xs text-white px-2 transition-all duration-300"
                    style={{
                      width: `${(jobProgress.processed / jobProgress.total) * 100}%`,
                    }}
                  >
                    {jobProgress.processed}/{jobProgress.total}
                  </div>
                </div>
              )}
            </TableCell>

            {type === "failed" && (
              <TableCell className="space-x-2">
                <Button size="sm" variant="outline" onClick={() => handleRetry(job.id)}>
                  Retry
                </Button>
                <Button size="sm" variant="destructive" onClick={() => handleRemove(job.id)}>
                  Remove
                </Button>
              </TableCell>
            )}
          </TableRow>
        );
      })
    ) : (
      <TableRow>
        <TableCell
          colSpan={type === "failed" ? 4 : 3}
          className="text-center py-4"
        >
          {type === "pending"
            ? "No pending jobs"
            : type === "completed"
            ? "No completed jobs yet"
            : "No failed jobs"}
        </TableCell>
      </TableRow>
    );

  const renderDrafts = (jobs: any[]) =>
    jobs?.length ? (
      jobs.map((job: any) => (
        <TableRow key={job.id}>
          <TableCell>{job?.name || "Draft"}</TableCell>

          <TableCell>{new Date(job.createdAt).toLocaleString()}</TableCell>

          <TableCell className="space-x-2">
            <Button
              className="bg-purple-600 px-3 py-1 rounded-md"
              onClick={() => {
                localStorage.setItem(
                  "draft_to_load",
                  JSON.stringify(job.payload)
                );
                localStorage.setItem("draft_id", job.id);
                localStorage.setItem("draft_loaded", "yes");
                setShowForm(true);
              }}
            >
              Load
            </Button>

            <Button
              className="bg-red-600 hover:bg-red-700 px-3 py-1 rounded-md"
              onClick={() => handledeleteDraft(job.id)}
            >
              Delete
            </Button>
          </TableCell>
        </TableRow>
      ))
    ) : (
      <TableRow>
        <TableCell colSpan={3} className="text-center py-4">
          No drafts jobs
        </TableCell>
      </TableRow>
    );

  const renderJobsTab = (
    jobs: any[] | undefined,
    type: "pending" | "completed" | "failed",
    showActions: boolean
  ) => {
    const { paged, totalFiltered, totalPages, currentPage } =
      getFilteredPaginatedJobs(jobs);

    return (
      <Card>
        <CardHeader>
          <CardTitle>
            {type.charAt(0).toUpperCase() + type.slice(1)} Jobs
          </CardTitle>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Message</TableHead>
                <TableHead>Status</TableHead>
                {showActions && <TableHead>Actions</TableHead>}
              </TableRow>
            </TableHeader>
            <TableBody>{renderJobs(paged, type)}</TableBody>
          </Table>

          {totalFiltered > 0 && (
            <div className="flex items-center justify-between mt-4 text-sm">
              <div>
                Showing{" "}
                <span className="font-semibold">
                  {(currentPage - 1) * pageSize + 1}
                </span>{" "}
                -{" "}
                <span className="font-semibold">
                  {Math.min(currentPage * pageSize, totalFiltered)}
                </span>{" "}
                of <span className="font-semibold">{totalFiltered}</span>
              </div>
              <div className="flex items-center gap-3">
                <Button
                  variant="outline"
                  size="sm"
                  disabled={currentPage === 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                >
                  Prev
                </Button>
                <span>
                  Page {currentPage} / {totalPages}
                </span>
                <Button
                  variant="outline"
                  size="sm"
                  disabled={currentPage === totalPages}
                  onClick={() =>
                    setPage((p) => Math.min(totalPages, p + 1))
                  }
                >
                  Next
                </Button>
              </div>
            </div>
          )}
        </CardContent>
      </Card>
    );
  };

  const renderDraftsTab = (jobs: any[] | undefined) => {
    const { paged, totalFiltered, totalPages, currentPage } =
      getFilteredPaginatedJobs(jobs);

    return (
      <Card>
        <CardHeader>
          <CardTitle>Draft Jobs</CardTitle>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Name</TableHead>
                <TableHead>Created</TableHead>
                <TableHead>Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>{renderDrafts(paged)}</TableBody>
          </Table>

          {totalFiltered > 0 && (
            <div className="flex items-center justify-between mt-4 text-sm">
              <div>
                Showing{" "}
                <span className="font-semibold">
                  {(currentPage - 1) * pageSize + 1}
                </span>{" "}
                -{" "}
                <span className="font-semibold">
                  {Math.min(currentPage * pageSize, totalFiltered)}
                </span>{" "}
                of <span className="font-semibold">{totalFiltered}</span>
              </div>
              <div className="flex items-center gap-3">
                <Button
                  variant="outline"
                  size="sm"
                  disabled={currentPage === 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                >
                  Prev
                </Button>
                <span>
                  Page {currentPage} / {totalPages}
                </span>
                <Button
                  variant="outline"
                  size="sm"
                  disabled={currentPage === totalPages}
                  onClick={() =>
                    setPage((p) => Math.min(totalPages, p + 1))
                  }
                >
                  Next
                </Button>
              </div>
            </div>
          )}
        </CardContent>
      </Card>
    );
  };

  // ============================
  //           UI
  // ============================
  return (
    <div className="space-y-6 mt-10">
      {/* Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <Card>
          <CardHeader>
            <CardTitle>Pending</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold text-yellow-600">
              {stats?.pending ?? 0}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Completed</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold text-green-600">
              {stats?.completed ?? 0}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Failed</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold text-red-600">
              {stats?.failed ?? 0}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Total</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold">{stats?.total ?? 0}</p>
          </CardContent>
        </Card>
      </div>

      {/* Admin Buttons */}
      <div className="flex flex-wrap gap-4 items-center">
        <Button variant="destructive" onClick={handleCleanFailed}>
          Clean Failed
        </Button>
        <Button variant="secondary" onClick={handleCleanCompleted}>
          Clean Completed
        </Button>
        <Button
          variant="destructive"
          onClick={async () => {
            try {
              const result = await cleanAllJobs();
              toast.success(`All jobs cleared (${result.removed})`);
              queryClient.invalidateQueries([
                "stats",
                "pendingJobs",
                "completedJobs",
                "failedJobs",
              ]);
            } catch (err) {
              toast.error("Failed to clean jobs");
            }
          }}
        >
          Clean ALL Jobs & Cron
        </Button>
      </div>

      {/* Tabs + Filters/Search */}
      <Tabs
        value={activeTab}
        onValueChange={(v) =>
          setActiveTab(v as "pending" | "completed" | "failed" | "drafts")
        }
      >
        <TabsList className="mb-4">
          <TabsTrigger value="pending">Pending</TabsTrigger>
          <TabsTrigger value="completed">Completed</TabsTrigger>
          <TabsTrigger value="failed">Failed</TabsTrigger>
          <TabsTrigger value="drafts">Drafts</TabsTrigger>
        </TabsList>

        {/* Filters + Search + PageSize */}
        <div className="flex flex-wrap items-center gap-3 mb-4">
          <input
            className="border rounded px-3 py-1 text-sm bg-background"
            placeholder="Search message / name / phone..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />

          <select
            className="border rounded px-2 py-1 text-sm bg-background"
            value={senderFilter}
            onChange={(e) =>
              setSenderFilter(e.target.value as typeof senderFilter)
            }
          >
            <option value="all">All Senders</option>
            <option value="whatsapp">WhatsApp</option>
            <option value="sms">SMS</option>
            <option value="email">Email</option>
          </select>

          <select
            className="border rounded px-2 py-1 text-sm bg-background"
            value={typeFilter}
            onChange={(e) =>
              setTypeFilter(e.target.value as typeof typeFilter)
            }
          >
            <option value="all">All Types</option>
            <option value="free-text">Free Text</option>
            <option value="template">Template</option>
            <option value="media">Media</option>
          </select>

          <div className="ml-auto flex items-center gap-2">
            <span className="text-xs text-muted-foreground">Rows / page:</span>
            <select
              className="border rounded px-2 py-1 text-sm bg-background"
              value={pageSize}
              onChange={(e) => setPageSize(Number(e.target.value))}
            >
              <option value={10}>10</option>
              <option value={25}>25</option>
              <option value={50}>50</option>
              <option value={100}>100</option>
            </select>
          </div>
        </div>

        <TabsContent value="pending">
          {renderJobsTab(pendingJobs, "pending", false)}
        </TabsContent>

        <TabsContent value="completed">
          {renderJobsTab(completedJobs, "completed", false)}
        </TabsContent>

        <TabsContent value="failed">
          {renderJobsTab(failedJobs, "failed", true)}
        </TabsContent>

        <TabsContent value="drafts">
          {renderDraftsTab(drafts)}
        </TabsContent>
      </Tabs>
    </div>
  );
};