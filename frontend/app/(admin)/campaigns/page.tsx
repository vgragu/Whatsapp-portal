"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import toast from "react-hot-toast";
import { MoreHorizontal } from "lucide-react";

import { Button } from "@/components/ui/button";
import api from "@/lib/api";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Card, CardContent } from "@/components/ui/card";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

import CreateStepModal from "@/components/campaigns/CreateStepModal";
import { DelayDisplay } from "./helpers";
import { useCampaignStore } from "@/app/store/campaignStore";

/* ======================================================
   HELPERS
====================================================== */

function decodeHtml(html?: string | null): string {
  if (!html) return "";
  const txt = document.createElement("textarea");
  txt.innerHTML = html;
  return txt.value;
}

function truncate(text: string, max = 30) {
  return text.length > max ? text.slice(0, max) + "..." : text;
}

/* ======================================================
   READ MORE CELL
====================================================== */

function ReadMoreCell({ content }: { content: string }) {
  const [expanded, setExpanded] = useState(false);

  const decoded = decodeHtml(content);
  const plainText = decoded.replace(/<[^>]*>/g, "");
  const isLong = plainText.length > 30;

  const displayText = expanded ? plainText : truncate(plainText, 30);

  return (
    <div className="space-y-1">
      {/* {isLong && (
        <button
          type="button"
          className="text-xs text-purple-400 hover:underline"
          onClick={() => setExpanded((v) => !v)}
        >
          {expanded ? "Read less" : "Read more"}
        </button>
      )} */}

      <div className="text-sm text-gray-200 break-words">{displayText}</div>
    </div>
  );
}

/* ======================================================
   MAIN PAGE
====================================================== */

export default function ViewCampaignsPage() {
  const router = useRouter();
  const { setSelectedCampaign, setSelectedStep } = useCampaignStore();

  const [steps, setSteps] = useState<any[]>([]);
  const [loadingSteps, setLoadingSteps] = useState(true);
  const [openCreateStep, setOpenCreateStep] = useState(false);

  // ✅ Pagination
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  // Search
  const [searchQuery, setSearchQuery] = useState("");

  /* ---------------- TENANT ---------------- */

  const getTenantId = () => {
    try {
      const raw = sessionStorage.getItem("tenant-storage");
      return JSON.parse(raw!)?.state?.selectedTenant?.id ?? null;
    } catch {
      return null;
    }
  };

  /* ---------------- FETCH STEPS ---------------- */

  const fetchSteps = async () => {
    try {
      const tenantId = getTenantId();
      if (!tenantId) return;

      setLoadingSteps(true);
      const res = await api.get(`/campaign-steps/tenant/${tenantId}`);
      const data = res.data;
      setSteps(data);
    } catch {
      toast.error("Failed to load steps");
    } finally {
      setLoadingSteps(false);
    }
  };

  useEffect(() => {
    fetchSteps();
  }, []);

  // Reload on tenant change
  useEffect(() => {
    let prev = getTenantId();
    const interval = setInterval(() => {
      const curr = getTenantId();
      if (curr !== prev) {
        prev = curr;
        fetchSteps();
      }
    }, 1200);

    return () => clearInterval(interval);
  }, []);

  /* ---------------- ACTIONS ---------------- */

  const handleDeleteStep = async (campaignId: string) => {
    await api.delete(`/campaigns/${campaignId}`);
    fetchSteps();
  };

  const handleOpenStatus = (step: any) => {
    setSelectedCampaign({
      id: step.campaign.id,
      name: step.campaign.name,
    });

    setSelectedStep({
      id: step.id,
      campaignId: step.campaignId,
      order: step.order,
    });

    router.push("/campaigns/status");
  };

  // Filter by campaign name
  const filteredSteps = steps.filter((step) =>
    step?.campaign?.name
      ?.toLowerCase()
      .includes(searchQuery.trim().toLowerCase()),
  );

  // Pagination
  const total = filteredSteps.length;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));

  const pageData = filteredSteps.slice((page - 1) * pageSize, page * pageSize);

  useEffect(() => {
    setPage(1);
  }, [steps, pageSize, searchQuery]);

  const getPageNumbers = () => {
    const pages: (number | "...")[] = [];

    if (totalPages <= 7) {
      // Small page count → show all
      for (let i = 1; i <= totalPages; i++) pages.push(i);
      return pages;
    }

    pages.push(1); // Always show first

    if (page > 4) pages.push("...");

    const start = Math.max(2, page - 1);
    const end = Math.min(totalPages - 1, page + 1);

    for (let i = start; i <= end; i++) {
      pages.push(i);
    }

    if (page < totalPages - 3) pages.push("...");

    pages.push(totalPages); // Always show last

    return pages;
  };

  /* ======================================================
     RENDER
  ====================================================== */

  return (
    <div className="flex min-h-screen">
      <main className="flex-1 p-8">
        {/* Header */}
        <div className="flex justify-between items-center mb-6">
          <h1 className="text-3xl font-bold">Campaign Lists</h1>
          <Button onClick={() => setOpenCreateStep(true)}>
            + Create Campaign
          </Button>
        </div>
        {/* Search */}
        <div className="mb-4 max-w-sm">
          <input
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search by Campaign Name..."
            className="w-full border border-neutral-700 rounded px-3 py-2 bg-transparent text-white"
          />
        </div>

        {/* Table */}
        <Card>
          <CardContent className="p-6">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Campaign Name</TableHead>
                  <TableHead>Type</TableHead>
                  {/*<TableHead>Content</TableHead>*/}
                  <TableHead>Delay</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>

              <TableBody>
                {pageData.length === 0 && (
                  <TableRow>
                    <TableCell
                      colSpan={4}
                      className="text-center text-gray-400 py-6"
                    >
                      No campaigns found
                    </TableCell>
                  </TableRow>
                )}
                {pageData.map((step) => (
                  <TableRow key={step.id}>
                    <TableCell>{step?.campaign?.name}</TableCell>

                    <TableCell>
                      {step.type === "path" ? "Bot Flow" : step.type}
                    </TableCell>

                    {/* <TableCell>
                      <ReadMoreCell content={step.content} />
                    </TableCell> */}

                    <TableCell>
                      <DelayDisplay delay={step.delay} />
                    </TableCell>

                    <TableCell className="text-right">
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button variant="ghost">
                            <MoreHorizontal />
                          </Button>
                        </DropdownMenuTrigger>

                        <DropdownMenuContent>
                          <DropdownMenuItem
                            onClick={() => handleOpenStatus(step)}
                          >
                            View Status
                          </DropdownMenuItem>

                          <DropdownMenuItem
                            className="text-red-500"
                            onClick={() => handleDeleteStep(step.campaignId)}
                          >
                            Delete
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
        {/* Pagination */}
        <div className="flex justify-between items-center mt-4 text-gray-500 text-sm">
          <div className="flex items-center gap-3">
            <span>Rows:</span>
            <select
              value={pageSize}
              onChange={(e) => setPageSize(Number(e.target.value))}
              className="border border-neutral-700 rounded px-2 py-1 bg-transparent"
            >
              {[5, 10, 20, 50].map((n) => (
                <option key={n} value={n}>
                  {n}
                </option>
              ))}
            </select>

            <span>
              {total === 0
                ? "Showing 0 of 0"
                : `Showing ${(page - 1) * pageSize + 1}–${Math.min(
                    page * pageSize,
                    total,
                  )} of ${total}`}
            </span>
          </div>
          <div className="flex items-center gap-1">
            {/* Prev */}
            <Button
              className="border border-amber-50 text-white"
              variant="ghost"
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
            >
              Prev
            </Button>

            {/* Page Numbers */}
            {getPageNumbers().map((p, idx) =>
              p === "..." ? (
                <span key={`dots-${idx}`} className="px-2 text-gray-400">
                  ...
                </span>
              ) : (
                <button
                  key={p}
                  onClick={() => setPage(p)}
                  className={`px-3 py-1 rounded text-sm border border-amber-50 text-white ${
                    page === p
                      ? "bg-primary text-white"
                      : "hover:bg-neutral-800 text-gray-300"
                  }`}
                >
                  {p}
                </button>
              ),
            )}

            {/* Next */}
            <Button
              className="border border-amber-50 text-white"
              variant="ghost"
              disabled={page >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            >
              Next
            </Button>
          </div>

          {/*<div className="flex items-center gap-2">
            <Button
              className="border border-amber-50 bg-transparent text-white hover:bg-amber-500 hover:text-accent-foreground"
              variant="ghost"
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
            >
              Prev
            </Button>

            <span>
              Page {page} / {totalPages}
            </span>

            <Button
              className="border border-amber-50 text-white"
              variant="ghost"
              disabled={page >= totalPages}
              onClick={() =>
                setPage((p) => Math.min(totalPages, p + 1))
              }
            >
              Next
            </Button>
          </div> */}
        </div>
      </main>

      {/* Create Modal */}
      <CreateStepModal
        open={openCreateStep}
        setOpen={setOpenCreateStep}
        onSuccess={fetchSteps}
      />
    </div>
  );
}
