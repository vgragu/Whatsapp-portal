"use client";

import React, { useEffect } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import io from "socket.io-client";
import {
  getQueueStats,
  getPendingJobs,
  getCompletedJobs,
  getFailedJobs,
  retryJob,
  removeJob,
  cleanCompleted,
  cleanFailed,
} from "../api/broadcastApi";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";

const socket = io("http://localhost:3300");

export const BroadcastDashboard: React.FC = () => {
  const queryClient = useQueryClient();

  // Queries
  const { data: stats } = useQuery({ queryKey: ["stats"], queryFn: getQueueStats });
  const { data: pendingJobs } = useQuery({ queryKey: ["pendingJobs"], queryFn: getPendingJobs });
  const { data: completedJobs } = useQuery({ queryKey: ["completedJobs"], queryFn: getCompletedJobs });
  const { data: failedJobs } = useQuery({ queryKey: ["failedJobs"], queryFn: getFailedJobs });

  // Socket listeners
  useEffect(() => {
    const invalidateAll = () => queryClient.invalidateQueries(["stats", "pendingJobs", "completedJobs", "failedJobs"]);

    socket.on("jobPending", invalidateAll);
    socket.on("jobCompleted", () => { invalidateAll(); toast.success("Job completed ✅"); });
    socket.on("jobFailed", () => { invalidateAll(); toast.error("Job failed ❌"); });

    return () => {
      socket.off("jobPending");
      socket.off("jobCompleted");
      socket.off("jobFailed");
    };
  }, [queryClient]);

  // Action handlers
  const handleRetry = async (id: string) => {
    await retryJob(id);
    queryClient.invalidateQueries(["pendingJobs", "failedJobs", "stats"]);
    toast.success(`Job ${id} retried 🔁`);
  };

  const handleRemove = async (id: string) => {
    await removeJob(id);
    queryClient.invalidateQueries(["pendingJobs", "failedJobs", "completedJobs", "stats"]);
    toast.success(`Job ${id} removed 🗑️`);
  };

  const handleCleanCompleted = async () => {
    await cleanCompleted();
    queryClient.invalidateQueries(["completedJobs", "stats"]);
    toast.success("Completed jobs cleared 🗑️");
  };

  const handleCleanFailed = async () => {
    await cleanFailed();
    queryClient.invalidateQueries(["failedJobs", "stats"]);
    toast.success("Failed jobs cleared 🗑️");
  };
  //console.log(pendingJobs);
  // Render job rows
  const renderJobs = (jobs: any[], type: "pending" | "completed" | "failed") =>
    jobs?.length ? ( 
      jobs.map((job: any) => (
        <TableRow key={job.id}>
          {/*<TableCell>{job.id}</TableCell>*/}
          <TableCell>{job.data?.messageText || job.data?.message || "N/A"}</TableCell>
          <TableCell>
            <Badge
              variant={
                type === "pending" ? "secondary" :
                type === "completed" ? "success" :
                "destructive"
              }
            >
              {type.charAt(0).toUpperCase() + type.slice(1)}
            </Badge>
          </TableCell>
          {type === "failed" && (
            <TableCell className="space-x-2">
              <Button size="sm" variant="outline" onClick={() => handleRetry(job.data.recipientId)}>Retry</Button>
              <Button size="sm" variant="destructive" onClick={() => handleRemove(job.id)}>Remove</Button>
            </TableCell>
          )}
        </TableRow>
      ))
    ) : (
      <TableRow>
        <TableCell colSpan={type === "failed" ? 4 : 3} className="text-center">
          {type === "pending" ? "No pending jobs 🚀" :
           type === "completed" ? "No completed jobs yet" :
           "No failed jobs 🎉"}
        </TableCell>
      </TableRow>
    );

  return (
    <div className="space-y-6 mt-10">
      {/* Stats cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <Card>
          <CardHeader><CardTitle>Pending</CardTitle></CardHeader>
          <CardContent><p className="text-2xl font-bold text-yellow-600">{stats?.pending ?? 0}</p></CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle>Completed</CardTitle></CardHeader>
          <CardContent><p className="text-2xl font-bold text-green-600">{stats?.completed ?? 0}</p></CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle>Failed</CardTitle></CardHeader>
          <CardContent><p className="text-2xl font-bold text-red-600">{stats?.failed ?? 0}</p></CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle>Total</CardTitle></CardHeader>
          <CardContent><p className="text-2xl font-bold">{stats?.total ?? 0}</p></CardContent>
        </Card>
      </div>

      {/* Clean buttons */}
      <div className="flex gap-4">
        <Button variant="destructive" onClick={handleCleanFailed}>Clean Failed Jobs</Button>
        <Button variant="secondary" onClick={handleCleanCompleted}>Clean Completed Jobs</Button>
      </div>

      {/* Jobs tables */}
      <Card>
        <CardHeader><CardTitle>📥 Pending Jobs</CardTitle></CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                {/*<TableHead>ID</TableHead>*/}
                <TableHead>Message</TableHead>
                <TableHead>Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>{renderJobs(pendingJobs, "pending")}</TableBody>
          </Table>
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle>✅ Completed Jobs</CardTitle></CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                {/*<TableHead>ID</TableHead>*/}
                <TableHead>Message</TableHead>
                <TableHead>Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>{renderJobs(completedJobs, "completed")}</TableBody>
          </Table>
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle>❌ Failed Jobs</CardTitle></CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                {/*<TableHead>ID</TableHead>*/}
                <TableHead>Message</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>{renderJobs(failedJobs, "failed")}</TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
};
