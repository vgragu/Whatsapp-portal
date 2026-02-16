"use client";

import { useQuery } from "@tanstack/react-query";
import { useParams, useRouter } from "next/navigation";
import { useState } from "react";

import {
  Table,
  TableHeader,
  TableHead,
  TableRow,
  TableBody,
  TableCell,
} from "@/components/ui/table";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

import {
  getBroadcastContacts,
  retryRecipient,
  bulkRetryRecipients,
} from "@/app/api/broadcastApi";

import { toast } from "sonner";

export default function BroadcastViewPage() {
  const router = useRouter();
  const params = useParams();
  const id = params.id as string;

  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [selected, setSelected] = useState<string[]>([]);

  const { data, isLoading, refetch } = useQuery({
    queryKey: ["broadcastContacts", id, page, search, status],
    queryFn: () => getBroadcastContacts(id, page, 20, search, status),
    enabled: !!id,
  });

  const contacts = data?.items ?? [];
  const totalPages = data?.totalPages ?? 1;
  
  // --------------------------------------
  // Name Rendering (Correct Logic)
  // --------------------------------------
  const getDisplayName = (c: any) => {
    if (c.contact?.firstName || c.contact?.lastName) {
      return `${c.contact.firstName ?? ""} ${c.contact.lastName ?? ""}`.trim();
    }
    return "-";
  };

  // --------------------------------------
  // CSV Export
  // --------------------------------------
  const exportCSV = () => {
    const rows = contacts.map((c: any) => ({
      name: getDisplayName(c),
      phone: c.contact?.phone ?? c.phone,
      status: c.status,
      attempts: c.attemptCount,
      lastError: c.lastError ?? "",
    }));

    const csv = [
      ["Name", "Phone", "Status", "Attempts", "Error"],
      ...rows.map((r) => [r.name, r.phone, r.status, r.attempts, r.lastError]),
    ]
      .map((row) => row.join(","))
      .join("\n");

    const blob = new Blob([csv], { type: "text/csv" });
    const link = document.createElement("a");
    link.href = window.URL.createObjectURL(blob);
    link.download = `broadcast_${id}_contacts.csv`;
    link.click();
  };

  // --------------------------------------
  // Retry Single
  // --------------------------------------
  const handleRetry = async (rid: string) => {
    try {
      await retryRecipient(rid);
      toast.success("Retry triggered");
      refetch();
    } catch {
      toast.error("Retry failed");
    }
  };

  // --------------------------------------
  // Bulk Select + Retry
  // --------------------------------------
  const toggleSelect = (rid: string) => {
    setSelected((prev) =>
      prev.includes(rid)
        ? prev.filter((i) => i !== rid)
        : [...prev, rid]
    );
  };

  const retrySelected = async () => {
    if (selected.length === 0) return toast.error("No recipients selected");

    try {
      await bulkRetryRecipients(selected);
      toast.success("Bulk retry launched");
      setSelected([]);
      refetch();
    } catch {
      toast.error("Bulk retry failed");
    }
  };

  const goToDashboardPage = () => {
    router.push(`/broadcast`);
  };

  // --------------------------------------
  // UI Rendering
  // --------------------------------------
  return (
    <div className="p-6 space-y-6 text-white">
      <div className="flex gap-4 items-center">
      <h2 className="text-xl font-semibold w-64">Broadcast Recipients</h2>
      <button
        onClick={() => goToDashboardPage()}
        className="ml-auto bg-white-200 hover:bg-white-300 text-white px-4 py-2 rounded-md shadow-sm transition cursor-pointer"
      >
        ← Back to Dashboard
      </button>
      </div>
      {/* Filters */}
      <div className="flex gap-4 items-center">

        <Input
          placeholder="Search phone number..."
          className="w-64 bg-[#0f172a] border border-gray-700 text-white placeholder-gray-400"
          value={search}
          onChange={(e) => {
            setPage(1);
            setSearch(e.target.value);
          }}
        />

        <select
          className="bg-[#0f172a] border border-gray-700 text-white p-2 rounded"
          value={status}
          onChange={(e) => {
            setPage(1);
            setStatus(e.target.value);
          }}
        >
          <option value="">All Status</option>
          <option value="pending">Pending</option>
          <option value="sent">Completed</option>
          <option value="failed">Failed</option>
        </select>

        <Button className="bg-blue-600 hover:bg-blue-700 hidden" onClick={refetch}>
          Search
        </Button>

        <Button
          className="ml-auto bg-green-600 hover:bg-green-700"
          onClick={exportCSV}
        >
          Export CSV
        </Button>

        <Button
          className="bg-orange-600 hover:bg-orange-700"
          disabled={selected.length === 0}
          onClick={retrySelected}
        >
          Retry Selected ({selected.length})
        </Button>
      </div>

      {/* TABLE */}
      <div className="border border-gray-700 rounded-lg overflow-hidden bg-[#0f172a]">
        <Table>

          {/* FIXED HEADER SECTION */}
          <TableHeader>
            <TableRow className="bg-[#1e293b] border-b border-gray-700">

              <TableHead className="text-white font-semibold">Select</TableHead>
              <TableHead className="text-white font-semibold">Name</TableHead>
              <TableHead className="text-white font-semibold">Phone</TableHead>
              <TableHead className="text-white font-semibold">Status</TableHead>
              <TableHead className="text-white font-semibold">Attempt</TableHead>
              <TableHead className="text-white font-semibold">Error</TableHead>
              <TableHead className="text-white font-semibold">Actions</TableHead>

            </TableRow>
          </TableHeader>

          {/* BODY */}
          <TableBody>

            {contacts.length === 0 && (
              <TableRow>
                <TableCell
                  colSpan={7}
                  className="text-center py-6 text-gray-400"
                >
                  No recipients found
                </TableCell>
              </TableRow>
            )}

            {contacts.map((c: any) => (
              <TableRow
                key={c.id}
                className="hover:bg-[#1a2332] transition border-b border-gray-800"
              >
                <TableCell>
                  <input
                    type="checkbox"
                    className="h-4 w-4 accent-blue-500"
                    checked={selected.includes(c.id)}
                    onChange={() => toggleSelect(c.id)}
                  />
                </TableCell>

                <TableCell>{getDisplayName(c)}</TableCell>

                <TableCell>{c.contact?.phone ?? c.phone}</TableCell>

                <TableCell className="capitalize font-semibold">
                  {c.status === "failed" && (
                    <span className="text-red-400">Failed</span>
                  )}
                  {c.status === "sent" && (
                    <span className="text-green-400">Completed</span>
                  )}
                  {c.status === "pending" && (
                    <span className="text-yellow-400">Pending</span>
                  )}
                </TableCell>

                <TableCell>{c.attemptCount}</TableCell>

                <TableCell className="text-red-500 text-sm">
                  {c.lastError}
                </TableCell>

                <TableCell>
                  {c.status === "failed" ? (
                    <Button
                      size="sm"
                      className="bg-blue-600 hover:bg-blue-700"
                      onClick={() => handleRetry(c.id)}
                    >
                      Retry
                    </Button>
                  ) : (
                    <span className="text-gray-500">-</span>
                  )}
                </TableCell>

              </TableRow>
            ))}

          </TableBody>

        </Table>
      </div>

      {/* Pagination */}
      <div className="flex justify-between mt-4">

        <Button
          disabled={page === 1}
          className="bg-blue-600 disabled:opacity-40"
          onClick={() => setPage(page - 1)}
        >
          Previous
        </Button>

        <span className="text-gray-300">
          Page {page} of {totalPages}
        </span>

        <Button
          disabled={page === totalPages}
          className="bg-blue-600 disabled:opacity-40"
          onClick={() => setPage(page + 1)}
        >
          Next
        </Button>

      </div>
    </div>
  );
}
