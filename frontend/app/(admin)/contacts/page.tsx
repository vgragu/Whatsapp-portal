"use client";

import { useState, useEffect } from "react";
import Secondsidebar from "@/components/contact/SecondSidebar";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Card, CardContent } from "@/components/ui/card";
import ImportContactModal from "@/components/contact/ImportContactModal";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { MoreHorizontal } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import api from "@/lib/api";
import { useTenantStore } from "@/app/store/tenantStore";
import { useRouter } from "next/navigation";

interface ContactList {
  id: string;
  name: string;
  createdAt: string;
  updatedAt: string;
  contacts: number;
  importedBy?: string | { name?: string; email?: string };
}

interface HistoryItem {
  id: string;
  fileName: string;
  displayFileName?: string;
  groupName?: string;
  createdAt: string;
  size?: number;
  status?: string;
  exportedBy?: string | any;
  importedBy?: string;
  gpoupId?: string;
}

const formatFileSize = (bytes?: number): string => {
  if (!bytes || bytes === 0) return "0 Bytes";
  const k = 1024;
  const sizes = ["Bytes", "KB", "MB", "GB"];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + " " + sizes[i];
};

// ---------- Helper: humanize & sanitize filename (returns only clean name) ----------
function humanizeText(s: string) {
  if (!s) return s;
  return s
    .replace(/[-_]+/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

function getCleanDisplayName(fileName?: string, groupName?: string) {
  // prefer explicit groupName if provided
  if (groupName && String(groupName).trim()) {
    return humanizeText(String(groupName));
  }
  if (!fileName) return "Unknown";

  // remove extension
  const base = fileName.replace(/\.[^.]+$/, "");

  // if trailing timestamp (10+ digits) exists, remove it
  const withoutTs = base.replace(/(\b\d{10,}\b)$/, "").replace(/[-_]+$/, "");

  // remove common prefixes like 'group-'
  const cleaned = withoutTs
    .replace(/^group[-_]/i, "")
    .replace(/^\d+[-_]/, "")
    .trim();

  // remove trailing numbers/dashes
  const finalClean = cleaned.replace(/[-_]*\d+$/i, "").trim();

  const human = humanizeText(finalClean || base);
  return human;
}

// ------------------- Component -------------------
export default function ContactsPage() {
  const [open, setOpen] = useState(false);
  const [contactLists, setContactLists] = useState<ContactList[]>([]);
  const [loading, setLoading] = useState(true);
  const { selectedTenant } = useTenantStore();
  const [activeTab, setActiveTab] = useState<"list" | "export" | "import">(
    "list",
  );

  const [exportHistory, setExportHistory] = useState<HistoryItem[]>([]);
  const [importHistory, setImportHistory] = useState<HistoryItem[]>([]);

  const [users, setUsers] = useState<any[]>([]);

  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<ContactList | null>(null);

  const [renameOpen, setRenameOpen] = useState(false);
  const [renameTarget, setRenameTarget] = useState<ContactList | null>(null);
  const [newName, setNewName] = useState("");
  const router = useRouter();

  const [page, setPage] = useState(1);
  const pageSize = 10;

  // pagination for export & import tabs
  const [exportPage, setExportPage] = useState(1);
  const [importPage, setImportPage] = useState(1);

  // per-row exporting indicator
  const [exportingListId, setExportingListId] = useState<string | null>(null);

  // helpers: normalize user id & display name from user object
  const extractId = (u: any): string | null => {
    if (!u && u !== 0) return null;
    if (typeof u === "string") return u;
    if (typeof u === "number") return String(u);
    if (u._id && typeof u._id === "object" && u._id.$oid)
      return String(u._id.$oid);
    if (u._id && (typeof u._id === "string" || typeof u._id === "number"))
      return String(u._id);
    if (u.id && (typeof u.id === "string" || typeof u.id === "number"))
      return String(u.id);
    if (u.$oid) return String(u.$oid);
    return null;
  };

  const extractUserDisplayName = (u: any): string | null => {
    if (!u) return null;
    if (typeof u === "string") return u;
    if (u.fullName) return u.fullName;
    if (u.fullname) return u.fullname;
    if (u.name) return u.name;
    if (u.email) return u.email;
    return null;
  };

  const userMap: Record<string, string> = users.reduce(
    (acc, u) => {
      const id = extractId(u);
      const name = extractUserDisplayName(u) ?? "";
      if (id) acc[id] = name;
      return acc;
    },
    {} as Record<string, string>,
  );

  const resolveUserNameFromRef = (ref: any): string | null => {
    if (!ref) return null;
    if (typeof ref === "string") {
      return userMap[ref] ?? ref;
    }
    const id = extractId(ref);
    if (id && userMap[id]) return userMap[id];
    const name = extractUserDisplayName(ref);
    if (name) return name;
    return null;
  };

  // helper: infer filename from content-disposition header (robust)
  function filenameFromContentDisposition(res: any, fallback: string) {
    const headers = (res as any).headers;
    const cd =
      headers?.["content-disposition"] ||
      (headers?.get &&
        typeof headers.get === "function" &&
        headers.get("content-disposition"));
    if (!cd) return fallback;
    const match = String(cd).match(/filename\*?=(?:UTF-8'')?["']?([^;"']+)/i);
    if (match && match[1]) {
      try {
        return decodeURIComponent(match[1]);
      } catch {
        return match[1];
      }
    }
    return fallback;
  }

  const fetchAllData = async () => {
    if (!selectedTenant?.id) return;

    try {
      setLoading(true);

      // fetch users for mapping
      try {
        const usersRes = await api.get(`/users?tenant=${selectedTenant?.id}`);
        const usersData: any[] = usersRes.data;
        setUsers(Array.isArray(usersData) ? usersData : []);
      } catch (err) {
        console.error("Failed to fetch users:", err);
        setUsers([]);
      }

      // fetch groups
      try {
        const groupRes = await api.get(`/group?tenant=${selectedTenant?.id}`);
        const groupData: any[] = groupRes.data;
        const groups = Array.isArray(groupData) ? groupData : [];
        setContactLists(
          groups.map((g) => {
            return {
              id: g.id,
              name: g.name,
              createdAt: new Date(g.createdAt).toLocaleString(),
              updatedAt: new Date(g.updateAt).toLocaleString(),
              contacts: g._count?.contacts ?? 0,
              importedBy: g.createdById, // Keep raw ID/Reference
            } as ContactList;
          }),
        );
      } catch (err) {
        console.warn("Failed to fetch groups:", err);
        setContactLists([]);
      }
      console.log("contactLists", contactLists);

      // export history — add displayFileName (clean name only)
      try {
        const exportRes = await api.get(
          `/group/export-history?tenant=${selectedTenant?.id}`,
        );
        const exportData: any[] = exportRes.data;
        const normalizedExport = Array.isArray(exportData) ? exportData : [];
        const groupExportsOnly = normalizedExport.filter(
          (it) => it.groupName && String(it.groupName).trim(),
        );

        setExportHistory(
          groupExportsOnly.map((it) => ({
            ...it,
            displayFileName: getCleanDisplayName(it.fileName, it.groupName),
            // Keep raw reference for resolution at render time
            exportedBy: it.exportedBy ?? null,
          })),
        );
      } catch (err) {
        console.warn("Failed to fetch export history:", err);
        setExportHistory([]);
      }

      // import history — add displayFileName (clean name only)
      try {
        const importRes = await api.get(
          `/group/import-history?tenant=${selectedTenant?.id}`,
        );
        const importData: any[] = importRes.data;
        console.log(importRes.data, "importRes.data");
        const normalizedImport = Array.isArray(importData) ? importData : [];
        setImportHistory(
          normalizedImport.map((it) => ({
            ...it,
            displayFileName: getCleanDisplayName(it.fileName, it.groupName),
            // Keep raw reference
            importedBy: it.importedBy ?? null,
          })),
        );
      } catch (err) {
        console.warn("Failed to fetch import history:", err);
        setImportHistory([]);
      }
    } catch (err) {
      console.error("Error fetching data:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (selectedTenant) {
      fetchAllData();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedTenant]);

  const totalPages = Math.ceil(contactLists.length / pageSize) || 1;
  const paginatedData = contactLists.slice(
    (page - 1) * pageSize,
    page * pageSize,
  );

  const handleRenameSave = async () => {
    if (!newName.trim() || !renameTarget?.id) return;

    try {
      const res = await api.patch(`/group/${renameTarget.id}`, {
        name: newName,
      });
      if (res.status < 200 || res.status >= 300)
        throw new Error("Failed to rename group");

      const updatedGroup = res.data;

      setContactLists((prev) =>
        prev.map((g) =>
          g.id === updatedGroup.id
            ? {
                ...g,
                name: updatedGroup.name,
                updatedAt: new Date(updatedGroup.updateAt).toLocaleString(),
              }
            : g,
        ),
      );

      setRenameOpen(false);
      setNewName("");
      setRenameTarget(null);
    } catch (err) {
      console.error("Rename error:", err);
      alert("Rename failed!");
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget?.id) return;

    try {
      const res = await api.delete(`/group/${deleteTarget.id}`);
      if (res.status < 200 || res.status >= 300)
        throw new Error("Failed to delete group");

      setContactLists((prev) => prev.filter((g) => g.id !== deleteTarget.id));

      setDeleteOpen(false);
      setDeleteTarget(null);
    } catch (err) {
      console.error("Delete error:", err);
      alert("Delete failed!");
    }
  };

  // Updated handleExport: sets exportingListId, infers filename from headers, downloads blob, refreshes data
  const handleExport = async (groupId: string, groupName: string) => {
    if (!selectedTenant?.id) {
      alert("Please select a tenant before exporting.");
      return;
    }

    try {
      setExportingListId(groupId);

      const res = await api.get(
        `/group/${groupId}/export?tenant=${selectedTenant?.id}`,
        {
          responseType: "blob",
        },
      );

      if (res.status < 200 || res.status >= 300) {
        throw new Error("Failed to export group");
      }

      // infer filename from response headers (Content-Disposition) with fallback
      const inferredName = filenameFromContentDisposition(
        res,
        `${groupName}.csv`,
      );

      const blob = new Blob([res.data], { type: "text/csv" });
      const url = URL.createObjectURL(blob);

      const link = document.createElement("a");
      link.href = url;
      link.setAttribute("download", inferredName);
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);

      // refresh data (export history + groups)
      await fetchAllData();
    } catch (err) {
      console.error("Export error:", err);
      alert("Export failed. Check console for details.");
    } finally {
      setExportingListId(null);
    }
  };

  const handleImportSuccess = async () => {
    setOpen(false);
    await fetchAllData();
  };

  // Export/Import pagination computations
  const exportTotalPages = Math.max(
    1,
    Math.ceil(exportHistory.length / pageSize),
  );
  const importTotalPages = Math.max(
    1,
    Math.ceil(importHistory.length / pageSize),
  );

  useEffect(() => {
    if (exportPage > exportTotalPages) setExportPage(exportTotalPages);
  }, [exportHistory.length, exportTotalPages]);

  useEffect(() => {
    if (importPage > importTotalPages) setImportPage(importTotalPages);
  }, [importHistory.length, importTotalPages]);

  const paginatedExportData = exportHistory.slice(
    (exportPage - 1) * pageSize,
    exportPage * pageSize,
  );

  const filteredExportData = paginatedExportData;

  const paginatedImportData = importHistory.slice(
    (importPage - 1) * pageSize,
    importPage * pageSize,
  );

  return (
    <div className="flex min-h-screen text-white">
      <Secondsidebar currentTab={""} />
      <main className="flex-1 p-8">
        <div className="flex justify-between items-center mb-6">
          <h1 className="text-3xl font-bold">Contacts</h1>
          <Button
            className="text-white font-semibold py-2 px-5 rounded-lg shadow-lg transition-all duration-300 ease-in-out"
            onClick={() => setOpen(true)}
          >
            Import Contact List
          </Button>
        </div>

        <Tabs
          value={activeTab}
          onValueChange={(value) =>
            setActiveTab(value as "list" | "export" | "import")
          }
          className="w-full"
        >
          <TabsList className="rounded-xl p-1 mb-6 inline-flex">
            <TabsTrigger
              value="list"
              className="text-white data-[state=active]:text-white rounded-lg px-4 py-2 text-sm font-medium transition-colors duration-200"
            >
              Contact List
            </TabsTrigger>
            <TabsTrigger
              value="export"
              className="text-white data-[state=active]:text-white rounded-lg px-4 py-2 text-sm font-medium transition-colors duration-200"
            >
              Export History
            </TabsTrigger>
            <TabsTrigger
              value="import"
              className="text-white data-[state=active]:text-white rounded-lg px-4 py-2 text-sm font-medium transition-colors duration-200"
            >
              Import History
            </TabsTrigger>
          </TabsList>

          {/* ----------------- Contact List Tab ----------------- */}
          <TabsContent value="list">
            <Card className="rounded-2xl shadow-xl border border-neutral-700">
              <CardContent className="p-6">
                {loading ? (
                  <p className="p-4 text-neutral-400">
                    Loading contact lists...
                  </p>
                ) : (
                  <>
                    <Table>
                      <TableHeader className="[&_tr]:border-b [&_tr]:border-neutral-700">
                        <TableRow>
                          <TableHead className="text-neutral-400 font-medium text-sm">
                            Group Name
                          </TableHead>
                          <TableHead className="text-neutral-400 font-medium text-sm">
                            Created On
                          </TableHead>
                          <TableHead className="text-neutral-400 font-medium text-sm">
                            Created By
                          </TableHead>
                          <TableHead className="text-neutral-400 font-medium text-sm">
                            Contacts
                          </TableHead>
                          <TableHead className="text-right text-neutral-400 font-medium text-sm">
                            Actions
                          </TableHead>
                        </TableRow>
                      </TableHeader>

                      <TableBody>
                        {paginatedData.map((list) => (
                          <TableRow
                            key={list.id}
                            className="border-b border-neutral-800 last:border-b-0 hover:transition-colors duration-150"
                          >
                            <TableCell className="font-medium text-white py-3">
                              {list.name}
                            </TableCell>

                            <TableCell className="text-neutral-300 py-3">
                              {list.createdAt}
                            </TableCell>

                            <TableCell className="text-neutral-300 py-3">
                              {/* handle either string or object for importedBy */}
                              {resolveUserNameFromRef(list.importedBy) || "N/A"}
                            </TableCell>

                            <TableCell className="text-neutral-300 py-3">
                              {list.contacts}
                            </TableCell>

                            <TableCell className="text-right py-3">
                              <DropdownMenu>
                                <DropdownMenuTrigger asChild>
                                  <Button
                                    variant="ghost"
                                    className="h-8 w-8 p-0 text-neutral-400 rounded-md"
                                  >
                                    <MoreHorizontal className="h-4 w-4" />
                                  </Button>
                                </DropdownMenuTrigger>

                                <DropdownMenuContent
                                  align="end"
                                  className="border border-neutral-700 rounded-lg shadow-xl text-white"
                                >
                                  <DropdownMenuItem
                                    onClick={() => {
                                      setRenameTarget(list);
                                      setNewName(list.name);
                                      setRenameOpen(true);
                                    }}
                                    className="text-white rounded-md px-3 py-2 text-sm cursor-pointer"
                                  >
                                    Rename List
                                  </DropdownMenuItem>

                                  <DropdownMenuItem
                                    onClick={() =>
                                      handleExport(list.id, list.name)
                                    }
                                    className="text-white rounded-md px-3 py-2 text-sm cursor-pointer flex items-center gap-2"
                                  >
                                    {exportingListId === list.id ? (
                                      <>
                                        <svg
                                          className="animate-spin h-4 w-4"
                                          viewBox="0 0 24 24"
                                          fill="none"
                                        >
                                          <circle
                                            className="opacity-25"
                                            cx="12"
                                            cy="12"
                                            r="10"
                                            stroke="currentColor"
                                            strokeWidth="4"
                                          />
                                          <path
                                            className="opacity-75"
                                            fill="currentColor"
                                            d="M4 12a8 8 0 018-8v4a4 4 0 00-4 4H4z"
                                          />
                                        </svg>
                                        Exporting...
                                      </>
                                    ) : (
                                      "Export List"
                                    )}
                                  </DropdownMenuItem>

                                  <DropdownMenuItem
                                    onClick={() => {
                                      setDeleteTarget(list);
                                      setDeleteOpen(true);
                                    }}
                                    className="hover:bg-red-700 focus:bg-red-700 text-red-400 hover:text-white rounded-md px-3 py-2 text-sm cursor-pointer"
                                  >
                                    Delete List
                                  </DropdownMenuItem>

                                  <DropdownMenuItem
                                    onClick={() =>
                                      router.push(
                                        `/broadcast?groupId=${list.id}`,
                                      )
                                    }
                                    className="text-white rounded-md px-3 py-2 text-sm cursor-pointer"
                                  >
                                    Run Broadcast
                                  </DropdownMenuItem>
                                </DropdownMenuContent>
                              </DropdownMenu>
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>

                    {/* Pagination for Contact List */}
                    <div className="flex justify-between items-center mt-6 px-2 text-neutral-400">
                      <p className="text-sm">
                        Results{" "}
                        {contactLists.length === 0
                          ? 0
                          : Math.min(
                              (page - 1) * pageSize + 1,
                              contactLists.length,
                            )}{" "}
                        - {Math.min(page * pageSize, contactLists.length)} of{" "}
                        {contactLists.length}
                      </p>
                      <div className="flex gap-3">
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={page === 1}
                          onClick={() => setPage((p) => p - 1)}
                          className="border-neutral-700 text-white hover:text-white rounded-md px-4 py-2 transition-colors duration-200 disabled:opacity-50 disabled:cursor-not-allowed"
                        >
                          Prev
                        </Button>
                        <span className="text-sm flex items-center">
                          Page {page} of {totalPages || 1}
                        </span>
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={page === totalPages}
                          onClick={() => setPage((p) => p + 1)}
                          className="border-neutral-700 text-white hover:text-white rounded-md px-4 py-2 transition-colors duration-200 disabled:opacity-50 disabled:cursor-not-allowed"
                        >
                          Next
                        </Button>
                      </div>
                    </div>
                  </>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          {/* ----------------- Export History Tab (Group column removed) ----------------- */}
          <TabsContent value="export">
            <Card className="rounded-2xl shadow-xl border border-neutral-700">
              <CardContent className="p-6">
                <Table>
                  <TableHeader className="[&_tr]:border-b [&_tr]:border-neutral-700">
                    <TableRow>
                      <TableHead className="text-neutral-400 font-medium text-sm">
                        File Name
                      </TableHead>
                      <TableHead className="text-neutral-400 font-medium text-sm">
                        Export Time
                      </TableHead>
                      <TableHead className="text-neutral-400 font-medium text-sm">
                        Exported By
                      </TableHead>
                      <TableHead className="text-neutral-400 font-medium text-sm">
                        Status
                      </TableHead>
                    </TableRow>
                  </TableHeader>

                  <TableBody>
                    {filteredExportData.length > 0 ? (
                      filteredExportData.map((item) => (
                        <TableRow
                          key={item.id}
                          className="border-b border-neutral-800 last:border-b-0 hover:transition-colors duration-150"
                        >
                          <TableCell className="font-medium text-white py-3">
                            {item.displayFileName ??
                              getCleanDisplayName(
                                item.fileName,
                                item.groupName,
                              )}
                          </TableCell>
                          <TableCell className="text-neutral-300 py-3">
                            {new Date(item.createdAt).toLocaleString()}
                          </TableCell>
                          <TableCell className="text-neutral-300 py-3">
                            {resolveUserNameFromRef(item.exportedBy) ??
                              (typeof item.exportedBy === "string"
                                ? item.exportedBy
                                : "N/A")}
                          </TableCell>
                          <TableCell className="text-green-400 font-medium py-3">
                            {item.status || "Completed"}
                          </TableCell>
                        </TableRow>
                      ))
                    ) : (
                      <TableRow className="border-b border-neutral-800 last:border-b-0">
                        <TableCell
                          colSpan={4}
                          className="text-neutral-400 py-6 text-center"
                        >
                          No export history found
                        </TableCell>
                      </TableRow>
                    )}
                  </TableBody>
                </Table>

                <div className="flex justify-between items-center mt-6 px-2 text-neutral-400">
                  <p className="text-sm">
                    Results{" "}
                    {exportHistory.length === 0
                      ? 0
                      : Math.min(
                          (exportPage - 1) * pageSize + 1,
                          exportHistory.length,
                        )}{" "}
                    - {Math.min(exportPage * pageSize, exportHistory.length)} of{" "}
                    {exportHistory.length}
                  </p>
                  <div className="flex gap-3">
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={exportPage === 1}
                      onClick={() => setExportPage((p) => Math.max(1, p - 1))}
                      className="border-neutral-700 text-white hover:text-white rounded-md px-4 py-2 transition-colors duration-200 disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      Prev
                    </Button>
                    <span className="text-sm flex items-center">
                      Page {exportPage} of {exportTotalPages}
                    </span>
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={
                        exportPage === exportTotalPages ||
                        exportHistory.length === 0
                      }
                      onClick={() =>
                        setExportPage((p) => Math.min(exportTotalPages, p + 1))
                      }
                      className="border-neutral-700 text-white hover:text-white rounded-md px-4 py-2 transition-colors duration-200 disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      Next
                    </Button>
                  </div>
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          {/* ----------------- Import History Tab ----------------- */}
          <TabsContent value="import">
            <Card className="rounded-2xl shadow-xl border border-neutral-700">
              <CardContent className="p-6">
                <Table>
                  <TableHeader className="[&_tr]:border-b [&_tr]:border-neutral-700">
                    <TableRow>
                      <TableHead className="text-neutral-400 font-medium text-sm">
                        File Name
                      </TableHead>
                      <TableHead className="text-neutral-400 font-medium text-sm">
                        Import Time
                      </TableHead>
                      <TableHead className="text-neutral-400 font-medium text-sm">
                        Imported By
                      </TableHead>
                      <TableHead className="text-neutral-400 font-medium text-sm">
                        Status
                      </TableHead>
                    </TableRow>
                  </TableHeader>

                  <TableBody>
                    {paginatedImportData.length > 0 ? (
                      paginatedImportData.map((item) => (
                        <TableRow
                          key={item.id}
                          className="border-b border-neutral-800 last:border-b-0 hover:transition-colors duration-150"
                        >
                          <TableCell className="font-medium text-white py-3">
                            {item.displayFileName ??
                              getCleanDisplayName(
                                item.fileName,
                                item.groupName,
                              )}
                          </TableCell>
                          <TableCell className="text-neutral-300 py-3">
                            {new Date(item.createdAt).toLocaleString()}
                          </TableCell>
                          <TableCell className="text-neutral-300 py-3">
                            {/* show resolved importedBy name when available */}
                            {resolveUserNameFromRef(item.importedBy) || "N/A"}
                          </TableCell>
                          <TableCell className="text-green-400 font-medium py-3">
                            {item.status || "Completed"}
                          </TableCell>
                        </TableRow>
                      ))
                    ) : (
                      <TableRow className="border-b border-neutral-800 last:border-b-0">
                        <TableCell
                          colSpan={4}
                          className="text-neutral-400 py-6 text-center"
                        >
                          No import history found
                        </TableCell>
                      </TableRow>
                    )}
                  </TableBody>
                </Table>

                <div className="flex justify-between items-center mt-6 px-2 text-neutral-400">
                  <p className="text-sm">
                    Results{" "}
                    {importHistory.length === 0
                      ? 0
                      : Math.min(
                          (importPage - 1) * pageSize + 1,
                          importHistory.length,
                        )}{" "}
                    - {Math.min(importPage * pageSize, importHistory.length)} of{" "}
                    {importHistory.length}
                  </p>
                  <div className="flex gap-3">
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={importPage === 1}
                      onClick={() => setImportPage((p) => Math.max(1, p - 1))}
                      className="border-neutral-700 text-white hover:text-white rounded-md px-4 py-2 transition-colors duration-200 disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      Prev
                    </Button>
                    <span className="text-sm flex items-center">
                      Page {importPage} of {importTotalPages}
                    </span>
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={
                        importPage === importTotalPages ||
                        importHistory.length === 0
                      }
                      onClick={() =>
                        setImportPage((p) => Math.min(importTotalPages, p + 1))
                      }
                      className="border-neutral-700 text-white hover:text-white rounded-md px-4 py-2 transition-colors duration-200 disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      Next
                    </Button>
                  </div>
                </div>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </main>

      <ImportContactModal
        open={open}
        setOpen={setOpen}
        onSuccess={handleImportSuccess}
      />

      <Dialog open={renameOpen} onOpenChange={setRenameOpen}>
        <DialogContent className="text-white rounded-2xl p-6 shadow-2xl border border-neutral-700 max-w-md">
          <DialogHeader>
            <DialogTitle className="text-2xl font-bold text-white mb-4">
              Rename List
            </DialogTitle>
          </DialogHeader>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleRenameSave();
            }}
          >
            <Input
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              className="border border-neutral-700 text-white placeholder-neutral-500 focus:ring-2 focus:ring-purple-600 focus:border-transparent rounded-lg p-3 w-full"
              placeholder="Enter new list name"
            />
            <DialogFooter className="flex justify-end gap-3 mt-6">
              <Button
                type="button"
                variant="outline"
                onClick={() => setRenameOpen(false)}
                className="bg-neutral-700 text-white hover:bg-neutral-600 border-neutral-600 rounded-lg px-5 py-2 transition-colors duration-200"
              >
                Cancel
              </Button>
              <Button
                type="submit"
                className="bg-purple-600 hover:bg-purple-700 text-white font-semibold rounded-lg px-5 py-2 transition-colors duration-200"
              >
                Save
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={deleteOpen} onOpenChange={setDeleteOpen}>
        <DialogContent className="text-white rounded-2xl p-6 shadow-2xl border border-neutral-700 max-w-md">
          <DialogHeader>
            <DialogTitle className="text-2xl font-bold text-red-500 mb-4">
              Confirm Deletion
            </DialogTitle>
          </DialogHeader>
          <p className="text-neutral-300 mb-6">
            Are you sure you want to delete the contact list "
            <span className="font-semibold text-white">
              {deleteTarget?.name}
            </span>
            "? This action cannot be undone.
          </p>
          <DialogFooter className="flex justify-end gap-3 mt-4">
            <Button
              type="button"
              variant="outline"
              onClick={() => setDeleteOpen(false)}
              className="bg-neutral-700 text-white hover:bg-neutral-600 border-neutral-600 rounded-lg px-5 py-2 transition-colors duration-200"
            >
              Cancel
            </Button>
            <Button
              type="button"
              onClick={handleDelete}
              className="bg-red-600 hover:bg-red-700 text-white font-semibold rounded-lg px-5 py-2 transition-colors duration-200"
            >
              Delete
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
