"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useQuery, useQueryClient, useQueries } from "@tanstack/react-query";
import io from "socket.io-client";

import {
  getQueueStats,
  getPendingJobs,
  getCompletedJobs,
  getFailedJobs,
  getfetchDrafts,
  getBroadcastById,
  getBroadcastHistory,
  retryJob,
  removeJob,
  cleanCompleted,
  cleanFailed,
  cleanAllJobs,
  deleteBroadcastDraft,
} from "../api/broadcastApi";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { useTenantStore } from "../store/tenantStore";

// SOCKET
//const socket = io("http://localhost:3300", { transports: ["websocket"] });
//const SOCKET_URL = process.env.NEXT_PUBLIC_BASE_URL || "http://localhost:3303";
const SOCKET_URL =
  process.env.NEXT_PUBLIC_API_URL?.replace(/\/api$/, "") ||
  "http://localhost:3303";

const socket = io(SOCKET_URL, {
  transports: ["websocket"],
});

interface BroadcastListProps {
  setShowForm: React.Dispatch<React.SetStateAction<boolean>>;
}

interface Job {
  id: string;
  data: {
    broadcastId?: string;
    message?: string;
    [key: string]: any;
  };
  payload?: any;
  name?: string;
  createdAt?: string;
}

interface Recipient {
  status: string;
  [key: string]: any;
}

interface BroadcastDetail {
  id: string;
  name: string;
  recipients?: Recipient[];
  createdAt: string;
  [key: string]: any;
}

export const BroadcastList: React.FC<BroadcastListProps> = ({
  setShowForm,
}) => {
  const queryClient = useQueryClient();
  const router = useRouter();

  const [progress, setProgress] = useState<
    Record<string, { processed: number; total: number }>
  >({});

  /*const [broadcastDetails, setBroadcastDetails] = useState<
    Record<string, any>
  >({});*/

  const [activeTab, setActiveTab] = useState("pending");
  const { selectedTenant } = useTenantStore();

  const [completedPage, setCompletedPage] = useState(1);
  const [failedPage, setFailedPage] = useState(1);
  const [draftPage, setDraftPage] = useState(1);
  const [page, setPage] = useState(1);

  const pageSize = 10; // how many rows per page

  // Fetch Queries
  //const { data: stats } = useQuery({ queryKey: ["stats"], queryFn: getQueueStats });
  const { data: stats } = useQuery({
    queryKey: ["stats", selectedTenant?.id],
    queryFn: () => getQueueStats(selectedTenant?.id),
    enabled: !!selectedTenant?.id,
  });
  //const { data: pendingJobs } = useQuery({ queryKey: ["pendingJobs"], queryFn: getPendingJobs });
  const { data: pendingJobs, isLoading: isLoadingPending } = useQuery({
    queryKey: ["pendingJobs", selectedTenant?.id],
    queryFn: () => getPendingJobs(selectedTenant?.id),
    enabled: !!selectedTenant?.id,
  });
  /*const { data: completedJobs } = useQuery({ queryKey: ["completedJobs", selectedTenant?.id], queryFn: () => getCompletedJobs(selectedTenant?.id), enabled: !!selectedTenant?.id,});*/
  // History (Database) - Overall Status tab
  const { data: broadcastHistory, isLoading: isLoadingHistory } = useQuery({
    queryKey: ["broadcastHistory", selectedTenant?.id, page],
    queryFn: () => getBroadcastHistory(selectedTenant?.id, page, 10),
    enabled: !!selectedTenant?.id,
  });
  //const { data: failedJobs } = useQuery({ queryKey: ["failedJobs"], queryFn: getFailedJobs });
  const { data: failedJobs, isLoading: isLoadingFailed } = useQuery({
    queryKey: ["failedJobs", selectedTenant?.id],
    queryFn: () => getFailedJobs(selectedTenant?.id),
    enabled: !!selectedTenant?.id,
  });
  const { data: drafts, isLoading: isLoadingDrafts } = useQuery({
    queryKey: ["drafts", selectedTenant?.id, draftPage],
    queryFn: () => getfetchDrafts(selectedTenant?.id, draftPage, 10),
    enabled: !!selectedTenant?.id,
  });

  // Listen for progress
  useEffect(() => {
    const handleProgress = (data: {
      jobId: string;
      processed: number;
      total: number;
    }) => {
      setProgress((prev) => ({
        ...prev,
        [data.jobId]: { processed: data.processed, total: data.total },
      }));
      // Optional: invalidate stats to update numbers in real-time
      // queryClient.invalidateQueries(["stats", "broadcast"]);
    };

    socket.on("broadcastProgress", handleProgress);
    return () => {
      socket.off("broadcastProgress", handleProgress);
    };
  }, []);

  // Auto refresh queues
  useEffect(() => {
    const invalidate = () => {
      [
        "stats",
        "pendingJobs",
        "broadcastHistory", // Changed from "completedJobs"
        "failedJobs",
        "drafts",
        "broadcast",
      ].forEach((key) => {
        queryClient.invalidateQueries({ queryKey: [key] });
      });
    };

    socket.on("jobPending", invalidate);
    socket.on("jobCompleted", () => {
      invalidate();
      toast.success("Broadcast Completed");
    });
    socket.on("jobFailed", () => {
      invalidate();
      toast.error("Broadcast Failed");
    });
    socket.on("jobdrafts", invalidate);

    return () => {
      socket.off("jobPending");
      socket.off("jobCompleted");
      socket.off("jobFailed");
      socket.off("jobdrafts");
    };
  }, [queryClient]);

  // Load broadcast details (names)
  const allJobs = [
    ...(pendingJobs || []),
    ...(broadcastHistory?.data || []),
    ...(failedJobs || []),
    ...(drafts?.data || []),
  ];

  const broadcastIds = React.useMemo(() => {
    const ids = new Set<string>();

    [
      ...(pendingJobs || []),
      ...(broadcastHistory?.data || []),
      ...(failedJobs || []),
    ].forEach((job) => {
      if (job?.data?.broadcastId) {
        ids.add(job.data.broadcastId);
      } else if (
        job?.id &&
        (job.status === "completed" || job.status === "failed")
      ) {
        ids.add(job.id);
      }
    });

    return Array.from(ids);
  }, [pendingJobs, broadcastHistory, failedJobs]);

  const broadcastQueries = useQueries({
    queries: broadcastIds.map((id) => ({
      queryKey: ["broadcast", id],
      queryFn: () => getBroadcastById(id),
      enabled: !!id,
      staleTime: 5 * 60 * 1000, // cache 5 min
    })),
  });

  const broadcastDetails = React.useMemo(() => {
    const map: Record<string, any> = {};

    broadcastQueries.forEach((q, index) => {
      if (q.data) {
        map[broadcastIds[index]] = q.data;
      }
    });

    return map;
  }, [broadcastQueries, broadcastIds]);

  /*useEffect(() => {
    const load = async () => {
      const results = {};
      for (const job of allJobs) {
        const id = job.data?.broadcastId;
        if (!id || results[id]) continue;

        try {
          results[id] = await getBroadcastById(id);
        } catch {
          results[id] = null;
        }
      }
      setBroadcastDetails(results);
    };

    load();
  }, [pendingJobs, completedJobs, failedJobs, drafts]);*/

  // Action Buttons
  const handleRetry = async (id: string) => {
    await retryJob(id);
    queryClient.invalidateQueries();
  };
  const handleRemove = async (id: string) => {
    await removeJob(id);
    console.log(id);
    queryClient.invalidateQueries();
  };
  const handledeleteDraft = async (id: string) => {
    await deleteBroadcastDraft(id);
    queryClient.invalidateQueries();
  };

  const paginate = (items: Job[], page: number) => {
    const start = (page - 1) * pageSize;
    return items.slice(start, start + pageSize);
  };

  const getTotalPages = (items: Job[]) => {
    return Math.ceil(items.length / pageSize);
  };

  const goToBroadcast = (broadcastId: string) => {
    router.push(`/broadcast/view/${broadcastId}`);
  };

  const computeStats = (broadcastId: string) => {
    const detail = broadcastDetails[broadcastId] as BroadcastDetail;
    if (!detail || !detail.recipients) return null;

    const total = detail.recipients.length;
    const completed = detail.recipients.filter(
      (r: Recipient) => r.status === "sent",
    ).length;
    const failed = detail.recipients.filter(
      (r: Recipient) => r.status === "failed",
    ).length;
    const pending = detail.recipients.filter(
      (r: Recipient) => r.status === "pending",
    ).length;

    return { total, completed, failed, pending };
  };

  /*const formatDate = (value: any) => {
    if (!value) return "N/A";

    const d = new Date(value);
    if (isNaN(d.getTime())) return "N/A";

    return new Intl.DateTimeFormat("en-IN", {
      dateStyle: "medium",
      timeStyle: "short"
    }).format(d);
  };*/

  const formatDate = (value: any) => {
    if (!value) return "N/A";

    const d = new Date(value);
    if (isNaN(d.getTime())) return "N/A";

    const date = new Intl.DateTimeFormat("en-IN", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
    }).format(d);

    const time = new Intl.DateTimeFormat("en-IN", {
      hour: "2-digit",
      minute: "2-digit",
      hour12: true,
    }).format(d);

    return `${date.replaceAll("/", "-")} : ${time}`;
  };

  const EMPTY_ROWS = 10;

  const LoadingRow = ({ index }: { index: number }) => (
    <TableRow key={`loading-${index}`} className="h-[56px]">
      <TableCell colSpan={5}>
        <div className="relative h-6 w-full overflow-hidden rounded-md">
          {/* Glass layer */}
          <div className="absolute inset-0 bg-black/20 backdrop-blur-[2px]" />

          {/* Soft shimmer */}
          <div className="absolute inset-0 animate-pulse bg-gradient-to-r from-transparent via-white/20 to-transparent" />
        </div>
      </TableCell>
    </TableRow>
  );

  const renderEmptyRows = () =>
    Array.from({ length: EMPTY_ROWS }).map((_, i) => (
      <LoadingRow key={i} index={i} />
    ));

  // Render Job Rows
  const renderJobs = (jobs: any[], type: string, isLoading = false) => {
    // For pending/failed, we use BullMQ jobs
    // For history/completed, we use Database broadcasts
    const isHistory = type === "completed" || type === "history";

    const displayJobs =
      type === "pending" && jobs
        ? jobs.filter((job) => {
            const broadcastId = job.data?.broadcastId; // Changed from bId
            const status = broadcastId
              ? broadcastDetails[broadcastId]?.status
              : null;
            return status !== "completed" && status !== "failed";
          })
        : jobs;

    return isLoading ? (
      renderEmptyRows()
    ) : displayJobs?.length ? (
      displayJobs.map((job: any) => {
        const prg = progress[job.id];

        // Map BullMQ Job or DB Broadcast to a common layout
        const broadcastId = isHistory ? job.id : job.data?.broadcastId;
        const jobName = isHistory
          ? job.name
          : (broadcastDetails[broadcastId]?.name ?? job.id);
        const status = isHistory ? job.status : job.status; // both have status string
        const createdAt = isHistory ? job.createdAt : null; // we'll use details for BullMQ

        const detail = broadcastId
          ? broadcastDetails[broadcastId]
          : isHistory
            ? job
            : null;
        const formattedDate = formatDate(detail?.createdAt);
        //console.log(detail);
        return (
          <TableRow key={job.id}>
            <TableCell className="font-medium text-white border-r border-[#e2e8f0]">
              {detail?.name ?? job.data?.message ?? "Broadcast"}
            </TableCell>

            <TableCell className="border-r border-[#e2e8f0]">
              <Badge
                variant={
                  type === "pending"
                    ? "secondary"
                    : type === "completed"
                      ? "default"
                      : "destructive"
                }
              >
                {type.toUpperCase()}
              </Badge>

              {/* Completed tab → show stats */}
              {type === "completed" &&
                (() => {
                  const stats = broadcastId ? computeStats(broadcastId) : null; // Changed from bId
                  if (!stats) return null;

                  return (
                    <div className="mt-2 text-sm text-gray-300">
                      <span className="text-green-400">{stats.completed}</span>{" "}
                      Sent /
                      <span className="text-red-400"> {stats.failed}</span>{" "}
                      Failed /
                      <span className="text-blue-400"> {stats.total}</span>{" "}
                      Total
                    </div>
                  );
                })()}

              {type === "pending" && prg && (
                <div className="mt-2 w-full bg-gray-200 h-4 rounded">
                  <div
                    className="h-4 bg-blue-600 text-white text-xs px-2"
                    style={{ width: `${(prg.processed / prg.total) * 100}%` }}
                  >
                    {prg.processed}/{prg.total}
                  </div>
                </div>
              )}
            </TableCell>

            <TableCell className="border-r border-[#e2e8f0]">
              {formattedDate}
            </TableCell>

            <TableCell>
              <div className="flex gap-2">
                <Button
                  size="sm"
                  className="cursor-pointer bg-[#0f172a] hover:bg-[#0f172a] text-white px-4 py-2 rounded"
                  onClick={() => handleRetry(isHistory ? job.id : job.id)}
                >
                  Retry
                </Button>

                <Button
                  size="sm"
                  className="cursor-pointer bg-[#0f172a] hover:bg-[#0f172a] text-white px-4 py-2 rounded"
                  variant="destructive"
                  //onClick={() => handleRemove(job.id)}
                  onClick={() => {
                    const confirmed = window.confirm(
                      "Are you sure you want to remove this broadcast?",
                    );

                    if (confirmed && job.id) {
                      handleRemove(job.id);
                    }
                  }}
                >
                  Remove
                </Button>
              </div>
            </TableCell>

            {/* VIEW DETAILS */}
            <TableCell>
              <Button
                size="sm"
                className="cursor-pointer bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded"
                onClick={() => {
                  const bId = isHistory ? job.id : job.data?.broadcastId;
                  if (bId) {
                    goToBroadcast(bId);
                  }
                }}
              >
                View
              </Button>
            </TableCell>
          </TableRow>
        );
      })
    ) : (
      <TableRow>
        <TableCell colSpan={3} className="text-center">
          No {type} jobs
        </TableCell>
      </TableRow>
    );
  };

  const renderDrafts = (jobs: Job[], type: string, isLoadingDrafts = false) =>
    isLoadingDrafts ? (
      renderEmptyRows()
    ) : jobs?.length ? (
      jobs.map((job: Job) => (
        <TableRow key={job.id}>
          <TableCell>{job?.name || "Draft"}</TableCell>
          <TableCell>{formatDate(job?.createdAt)}</TableCell>

          <TableCell>
            <Button
              className="bg-purple-600"
              onClick={() => {
                localStorage.setItem(
                  "draft_to_load",
                  JSON.stringify(job.payload),
                );
                localStorage.setItem("draft_id", job.id);
                localStorage.setItem("draft_loaded", "yes");
                setShowForm(true);
              }}
            >
              Load
            </Button>

            <Button
              className="bg-red-600 ml-2"
              onClick={() => {
                const confirmed = window.confirm(
                  "Are you sure you want to delete this draft?",
                );

                if (confirmed) {
                  handledeleteDraft(job.id);
                }
              }}
            >
              Delete
            </Button>
          </TableCell>
        </TableRow>
      ))
    ) : (
      <TableRow>
        <TableCell colSpan={3} className="text-center">
          No drafts
        </TableCell>
      </TableRow>
    );

  const completedPaginated = broadcastHistory?.data || [];
  const completedTotalPages = broadcastHistory?.meta?.totalPages || 1;
  const failedPaginated = paginate(failedJobs ?? [], failedPage);
  const failedTotalPages = getTotalPages(failedJobs ?? []);
  const draftPaginated = paginate(drafts?.data ?? [], draftPage);
  const draftTotalPages = getTotalPages(drafts?.data ?? []);

  // ============================
  //          UI TABS
  // ============================
  return (
    <div className="space-y-6 mt-10">
      {/* Top Stats */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4 hidden">
        <Card>
          <CardHeader>
            <CardTitle>Pending</CardTitle>
          </CardHeader>
          <CardContent>{stats?.pending ?? 0}</CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Completed</CardTitle>
          </CardHeader>
          <CardContent>{stats?.completed ?? 0}</CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Failed</CardTitle>
          </CardHeader>
          <CardContent>{stats?.failed ?? 0}</CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Total</CardTitle>
          </CardHeader>
          <CardContent>{stats?.total ?? 0}</CardContent>
        </Card>
      </div>

      {/* Tabs */}
      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList className="mb-4">
          <TabsTrigger value="pending">Pending</TabsTrigger> |
          <TabsTrigger value="completed">Overall status</TabsTrigger> |
          {/* <TabsTrigger value="failed">Send Failed</TabsTrigger> | */}
          <TabsTrigger value="drafts">Drafts</TabsTrigger>
        </TabsList>

        <TabsContent value="pending">
          <Card>
            <CardHeader>
              <CardTitle>Pending Jobs</CardTitle>
            </CardHeader>
            <CardContent>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Broadcast Name</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Date</TableHead>
                    <TableHead>Actions</TableHead>
                    <TableHead>View</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {renderJobs(pendingJobs || [], "pending", isLoadingPending)}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="completed">
          <Card>
            <CardHeader>
              <CardTitle>Overall Jobs</CardTitle>
            </CardHeader>
            <CardContent>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Broadcast Name</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Date</TableHead>
                    <TableHead>Actions</TableHead>
                    <TableHead>View</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {renderJobs(
                    broadcastHistory?.data || [],
                    "completed",
                    isLoadingHistory,
                  )}
                </TableBody>
              </Table>
              {/* Pagination */}
              {/* <div className="flex justify-between mt-4">
                <Button
                  disabled={completedPage === 1}
                  onClick={() => setCompletedPage(completedPage - 1)}
                >
                  Previous
                </Button>

                <span>Page {completedPage} of {completedTotalPages}</span>

                <Button
                  disabled={completedPage === completedTotalPages}
                  onClick={() => setCompletedPage(completedPage + 1)}
                >
                  Next
                </Button> 
              </div> */}
              {/* PAGINATION */}
              {broadcastHistory && ( // Changed from completedJobs
                <div className="flex items-center gap-4 justify-center py-4">
                  {/* FIRST PAGE */}
                  <Button
                    variant="outline"
                    disabled={page === 1 || isLoadingHistory} // Changed from isLoading
                    onClick={() => setPage(1)}
                  >
                    First
                  </Button>

                  {/* PREVIOUS */}
                  <Button
                    variant="outline"
                    disabled={page === 1 || isLoadingHistory} // Changed from isLoading
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                  >
                    Prev
                  </Button>

                  {/* PAGE INFO */}
                  <span className="text-sm text-gray-600">
                    Page <strong>{page}</strong> of{" "}
                    <strong>{broadcastHistory?.meta?.totalPages || 1}</strong>
                  </span>

                  {/* NEXT */}
                  <Button
                    variant="outline"
                    disabled={
                      isLoadingHistory ||
                      page >= (broadcastHistory?.meta?.totalPages || 1)
                    }
                    onClick={() => setPage((p) => p + 1)}
                  >
                    Next
                  </Button>

                  {/* LAST PAGE */}
                  <Button
                    variant="outline"
                    disabled={
                      isLoadingHistory ||
                      page >= (broadcastHistory?.meta?.totalPages || 1)
                    }
                    onClick={() =>
                      setPage(broadcastHistory?.meta?.totalPages || 1)
                    }
                  >
                    Last
                  </Button>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="failed">
          <Card>
            <CardHeader>
              <CardTitle>Failed Jobs</CardTitle>
            </CardHeader>
            <CardContent>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Broadcast Name</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Date</TableHead>
                    <TableHead>Actions</TableHead>
                    <TableHead>View</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {/*{renderJobs(failedJobs, "failed")}*/}
                  {renderJobs(failedPaginated, "failed", isLoadingFailed)}
                </TableBody>
              </Table>
              {/* Pagination */}
              <div className="flex justify-between mt-4">
                <Button
                  disabled={failedPage === 1}
                  onClick={() => setFailedPage(failedPage - 1)}
                >
                  Previous
                </Button>

                <span>
                  Page {failedPage} of {failedTotalPages}
                </span>

                <Button
                  disabled={failedPage === failedTotalPages}
                  onClick={() => setFailedPage(failedPage + 1)}
                >
                  Next
                </Button>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="drafts">
          <Card>
            <CardHeader>
              <CardTitle>Draft Jobs</CardTitle>
            </CardHeader>
            <CardContent>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Broadcast Name</TableHead>
                    <TableHead>Created</TableHead>
                    <TableHead>Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {/*{renderDrafts(drafts)}*/}
                  {renderDrafts(drafts?.data, "drafts", isLoadingDrafts)}
                </TableBody>
              </Table>
              {/* Pagination */}
              {drafts?.data && (
                <div className="flex items-center gap-4 justify-center py-4">
                  {/* FIRST PAGE */}
                  <Button
                    variant="outline"
                    disabled={draftPage === 1 || isLoadingDrafts}
                    onClick={() => setDraftPage(1)}
                  >
                    First
                  </Button>

                  {/* PREVIOUS */}
                  <Button
                    variant="outline"
                    disabled={draftPage === 1 || isLoadingDrafts}
                    onClick={() => setDraftPage((p) => Math.max(1, p - 1))}
                  >
                    Prev
                  </Button>

                  {/* PAGE INFO */}
                  <span className="text-sm text-gray-600">
                    Page <strong>{draftPage}</strong> of{" "}
                    <strong>{drafts?.meta?.totalPages || 1}</strong>
                  </span>

                  {/* NEXT */}
                  <Button
                    variant="outline"
                    disabled={
                      isLoadingDrafts ||
                      draftPage >= (drafts?.meta?.totalPages || 1)
                    }
                    onClick={() => setDraftPage((p) => p + 1)}
                  >
                    Next
                  </Button>

                  {/* LAST PAGE */}
                  <Button
                    variant="outline"
                    disabled={
                      isLoadingDrafts ||
                      draftPage >= (drafts?.meta?.totalPages || 1)
                    }
                    onClick={() => setDraftPage(drafts?.meta?.totalPages || 1)}
                  >
                    Last
                  </Button>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
};
