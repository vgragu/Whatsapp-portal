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

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

import { toast } from "sonner";

// const socket = io("http://localhost:3300");
const socket = io("http://localhost:3300", { transports: ["websocket"] });

interface BroadcastListProps {
  setShowForm: React.Dispatch<React.SetStateAction<boolean>>;
}

export const BroadcastList: React.FC<BroadcastListProps> = ({ setShowForm }) => {
  const queryClient = useQueryClient();

  // Store progress per job
  const [progress, setProgress] = useState<{
    [jobId: string]: { processed: number; total: number };
  }>({});

  const [broadcastDetails, setBroadcastDetails] = useState<
    Record<string, any>
  >({});

  // Queries
  const { data: stats } = useQuery({
    queryKey: ["stats"],
    queryFn: getQueueStats,
  });

  const { data: pendingJobs } = useQuery({
    queryKey: ["pendingJobs"],
    queryFn: getPendingJobs,
  });

  const { data: completedJobs } = useQuery({
    queryKey: ["completedJobs"],
    queryFn: getCompletedJobs,
  });

  const { data: failedJobs } = useQuery({
    queryKey: ["failedJobs"],
    queryFn: getFailedJobs,
  });

  const { data: drafts } = useQuery({
    queryKey: ["drafts"],
    queryFn: getfetchDrafts,
  });

  // SOCKET LISTENER - BROADCAST PROGRESS
  useEffect(() => {
    const handleProgress = (data: any) => {
      console.log("🔥 Frontend received:", data);

      setProgress((prev) => ({
        ...prev,
        [data.jobId]: {
          processed: data.processed,
          total: data.total,
        },
      }));
    };

    socket.on("broadcastProgress", handleProgress);

    return () => {
      socket.off("broadcastProgress", handleProgress);
    };
  }, []);

  // SOCKET LISTENERS FOR JOB EVENTS
  useEffect(() => {
    const invalidateAll = () =>
      queryClient.invalidateQueries([
        "stats",
        "pendingJobs",
        "completedJobs",
        "failedJobs",
        "drafts",
      ]);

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
      socket.off("broadcastProgress");
    };
  }, [queryClient]);

  // ACTIONS
  const handleRetry = async (id: string) => {
    await retryJob(id);
    queryClient.invalidateQueries([
      "pendingJobs",
      "failedJobs",
      "stats",
      "drafts",
    ]);
    toast.success("Retry started");
  };

  const handleRemove = async (id: string) => {
    await removeJob(id);
    queryClient.invalidateQueries([
      "pendingJobs",
      "failedJobs",
      "completedJobs",
      "stats",
      "drafts",
    ]);
    toast.success("Job removed");
  };

  const handleCleanCompleted = async () => {
    await cleanCompleted();
    queryClient.invalidateQueries(["completedJobs", "stats", "drafts"]);
    toast.success("Completed jobs cleared");
  };

  const handleCleanFailed = async () => {
    await cleanFailed();
    queryClient.invalidateQueries(["failedJobs", "stats", "drafts"]);
    toast.success("Failed jobs cleared");
  };

  const handledeleteDraft = async (id: string) => {
    if (!confirm("Do you really want to delete this draft?")) return;

    await deleteBroadcastDraft(id);
    queryClient.invalidateQueries([
      "pendingJobs",
      "failedJobs",
      "stats",
      "drafts",
    ]);

    toast.success("Deleted this draft");
  };

  // Combine all jobs
  const allJobs = [
    ...(pendingJobs || []),
    ...(completedJobs || []),
    ...(failedJobs || []),
    ...(drafts || []),
  ];

  // LOAD BROADCAST EXTRA DETAILS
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
        } catch (e) {
          results[broadcastId] = null;
        }
      }

      setBroadcastDetails(results);
    };

    loadBroadcasts();
  }, [pendingJobs, completedJobs, failedJobs, drafts]);

  // RENDER JOB ROWS
  const renderJobs = (
    jobs: any[],
    type: "pending" | "completed" | "failed"
  ) =>
    jobs?.length ? (
      jobs.map((job: any) => {
        const jobProgress = progress[job.id];
        const broadcastId = job.data?.broadcastId;
        const crtBroadcast = broadcastDetails[broadcastId];

        return (
          <TableRow key={job.id}>
            <TableCell>
              {crtBroadcast?.name ??
                job.data?.message ??
                "Broadcast"}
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

              {/* Progress Bar */}
              {type === "pending" && jobProgress && (
                <div className="mt-2 w-full bg-gray-200 rounded-full h-4 overflow-hidden">
                  <div
                    className="bg-blue-600 h-4 text-xs text-white px-2 transition-all duration-300"
                    style={{
                      width: `${
                        (jobProgress.processed / jobProgress.total) * 100
                      }%`,
                    }}
                  >
                    {jobProgress.processed}/{jobProgress.total}
                  </div>
                </div>
              )}
            </TableCell>

            {type === "failed" && (
              <TableCell className="space-x-2">
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => handleRetry(job.id)}
                >
                  Retry
                </Button>

                <Button
                  size="sm"
                  variant="destructive"
                  onClick={() => handleRemove(job.id)}
                >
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
          <TableCell>
            {new Date(job.createdAt).toLocaleString()}
          </TableCell>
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
          No draft jobs
        </TableCell>
      </TableRow>
    );

  return (
    <div className="space-y-6 mt-10">
      {/* SUMMARY CARDS */}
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

      {/* ADMIN BUTTONS */}
      <div className="flex gap-4">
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
            } catch {
              toast.error("Failed to clean jobs");
            }
          }}
        >
          Clean ALL Jobs & Cron
        </Button>
      </div>

      {/* PENDING JOBS */}
      <Card>
        <CardHeader>
          <CardTitle>Pending Jobs</CardTitle>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Message</TableHead>
                <TableHead>Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {renderJobs(pendingJobs, "pending")}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {/* COMPLETED JOBS */}
      <Card>
        <CardHeader>
          <CardTitle>Completed Jobs</CardTitle>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Message</TableHead>
                <TableHead>Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {renderJobs(completedJobs, "completed")}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {/* FAILED JOBS */}
      <Card>
        <CardHeader>
          <CardTitle>Failed Jobs</CardTitle>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Message</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>{renderJobs(failedJobs, "failed")}</TableBody>
          </Table>
        </CardContent>
      </Card>

      {/* DRAFTS */}
      <Card>
        <CardHeader>
          <CardTitle>Drafts</CardTitle>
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
            <TableBody>{renderDrafts(drafts)}</TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
};
