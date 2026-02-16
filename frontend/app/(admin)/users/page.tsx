"use client";

import { useState, useEffect } from "react";
import Secondsidebar from "@/components/contact/SecondSidebar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { MoreHorizontal, Search, Download } from "lucide-react";
import { useRouter } from "next/navigation";
import api from "@/lib/api";
import { useTenantStore } from "@/app/store/tenantStore";

interface User {
  id: string;
  image: string;
  name: string;
  phone: string;
  email: string;
  joinedOn: string;
  lastActive: string;
  channels: string;
  account: string;
  webPage: string;
  webUrl: string;
}

interface ExportRecord {
  _id?: string;
  id?: string;
  tenant?: string;
  userId?: string;
  phone?: string;
  filename?: string;
  recordCount?: number;
  status?: string;
  createdAt?: string;
  updatedAt?: string;
  fileUrl?: string;
  handledBy?: string;
  conversationId?: string;
}

export default function UsersPage() {
  const [activeTab, setActiveTab] = useState<"users" | "export">("users");
  const { selectedTenant } = useTenantStore();
  const [users, setUsers] = useState<User[]>([]);
  const [filteredUsers, setFilteredUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const router = useRouter();

  const [userPage, setUserPage] = useState(1);
  const USERS_PAGE_SIZE = 10;

  const [exportHistory, setExportHistory] = useState<ExportRecord[]>([]);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [exportPage, setExportPage] = useState(1);
  const EXPORT_PAGE_SIZE = 10;

  function escapeCsv(value: any) {
    if (value === null || value === undefined) return "";
    const s = String(value);
    if (/[,"\n]/.test(s)) {
      return `"${s.replace(/"/g, '""')}"`;
    }
    return s;
  }

  function arrayToCsv(rows: Record<string, any>[], columns?: string[]) {
    if (!rows || rows.length === 0) return "";
    const cols = columns ?? Object.keys(rows[0]);
    const header = cols.join(",");
    const lines = rows.map((row) =>
      cols.map((c) => escapeCsv(row[c])).join(","),
    );
    return header + "\n" + lines.join("\n");
  }

  function downloadBlob(content: string, filename: string) {
    const blob = new Blob([content], { type: "text/csv;charset=utf-8;" });
    const urlObj = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = urlObj;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(urlObj);
  }

  async function fetchConversationsAsJson(userIdOrPhone?: string) {
    const phone = userIdOrPhone ?? "";
    const businessId = selectedTenant?.id ?? "";
    const url = `/conversations/?phoneNumber=${encodeURIComponent(
      phone ?? "",
    )} &businessId=${encodeURIComponent(businessId)}`.replace(" ", "");

    const res = await api.get(url);
    if (!res || (res.status && res.status !== 200 && res.status !== 201)) {
      throw new Error(
        `Failed to fetch conversations: ${res?.status || "unknown"}`,
      );
    }
    return res.data ?? [];
  }

  async function fetchMessagesForCustomer(customerId?: string) {
    if (!customerId) return [];
    try {
      const businessId = selectedTenant?.id ?? "";
      const url = `/messages?customerId=${encodeURIComponent(customerId)}${
        businessId ? `&businessId=${encodeURIComponent(businessId)}` : ""
      }`;
      const res = await api.get(url);
      if (!res || (res.status && res.status !== 200 && res.status !== 201)) {
        throw new Error(
          `Failed to fetch messages for ${customerId}: ${
            res?.status || "unknown"
          }`,
        );
      }
      return res.data ?? [];
    } catch (err) {
      console.error("fetchMessagesForCustomer error:", err);
      return [];
    }
  }

  function chunkArray<T>(arr: T[], size: number): T[][] {
    const chunks: T[][] = [];
    for (let i = 0; i < arr.length; i += size) {
      chunks.push(arr.slice(i, i + size));
    }
    return chunks;
  }

  async function fetchConversationsWithMessages(
    userIdOrPhone?: string,
    concurrency = 5,
  ) {
    const conversations: any[] = await fetchConversationsAsJson(userIdOrPhone);

    if (!Array.isArray(conversations) || conversations.length === 0) {
      return [];
    }
    const needFetchFor: { conv: any; customerId: string }[] = [];

    for (const conv of conversations) {
      const hasMessages =
        Array.isArray(conv.messages) ||
        Array.isArray(conv.msgs) ||
        Array.isArray(conv.messagesList);

      if (!hasMessages) {
        const customerId =
          conv.customerId ??
          conv.customer_id ??
          conv.customer ??
          conv._id ??
          conv.id ??
          "";
        if (customerId) {
          needFetchFor.push({ conv, customerId: String(customerId) });
        } else {
          needFetchFor.push({ conv, customerId: String(conv.id ?? "") });
        }
      } else {
        if (!Array.isArray(conv.messages)) {
          conv.messages = conv.msgs ?? conv.messagesList ?? [];
        }
      }
    }

    const chunks = chunkArray(needFetchFor, concurrency);
    for (const chunk of chunks) {
      const promises = chunk.map(async ({ conv, customerId }) => {
        try {
          const msgs = await fetchMessagesForCustomer(customerId);
          const normalized = Array.isArray(msgs) ? msgs : (msgs?.data ?? []);
          conv.messages = Array.isArray(normalized) ? normalized : [];
        } catch (err) {
          console.error(
            "Failed to fetch messages for conversation:",
            conv,
            err,
          );
          conv.messages = [];
        }
      });

      await Promise.all(promises);
    }

    return conversations;
  }

  async function recordExportOnServer(payload: {
    tenant: string;
    userId?: string;
    phone?: string;
    filename: string;
    recordCount?: number;
    status?: string;
    meta?: any;
  }) {
    try {
      await api.post("/export-history", payload);
    } catch (err) {
      console.error("Failed to record export history:", err);
    }
  }

  function formatDate(d?: string) {
    if (!d) return "-";
    try {
      const dt = new Date(d);
      if (Number.isNaN(dt.getTime())) return "-";
      return dt.toLocaleString();
    } catch {
      return "-";
    }
  }

  function humanizeText(s: string) {
    if (!s) return s;
    return s
      .replace(/[-_]+/g, " ")
      .replace(/\s+/g, " ")
      .trim()
      .replace(/\b\w/g, (c) => c.toUpperCase());
  }

  function getCleanDisplayName(fileName?: string, groupName?: string) {
    if (groupName && String(groupName).trim()) {
      return humanizeText(String(groupName));
    }
    if (!fileName) return "Unknown";

    const base = fileName.replace(/\.[^.]+$/, "");
    const withoutTs = base.replace(/(\b\d{10,}\b)$/, "").replace(/[-_]+$/, "");
    const cleaned = withoutTs
      .replace(/^group[-_]/i, "")
      .replace(/^\d+[-_]/, "")
      .trim();
    const finalClean = cleaned.replace(/[-_]*\d+$/i, "").trim();
    const human = humanizeText(finalClean || base);
    return human;
  }

  async function downloadExportRecord(idOrRecord: any, maybeFileUrl?: string) {
    const rec = typeof idOrRecord === "object" ? idOrRecord : null;
    try {
      const id = rec ? (rec._id ?? rec.id) : idOrRecord;
      const filename = rec ? rec.filename : undefined;
      const fileUrl = rec ? rec.fileUrl : maybeFileUrl;

      if (fileUrl) {
        const a = document.createElement("a");
        a.href = fileUrl;
        a.target = "_blank";
        a.rel = "noreferrer";
        a.download = filename || "";
        document.body.appendChild(a);
        a.click();
        a.remove();
        return;
      }

      const res = await api.get(
        `/export-history/download?id=${encodeURIComponent(id)}`,
        {
          responseType: "blob",
        },
      );

      const blob = new Blob([res.data]);
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;

      const cd =
        (res as any).headers?.["content-disposition"] ||
        (typeof (res as any).headers?.get === "function" &&
          (res as any).headers.get("content-disposition"));
      let inferredName = filename || `export-${id}.csv`;
      if (cd) {
        const match = String(cd).match(
          /filename\*?=(?:UTF-8'')?["']?([^;"']+)/i,
        );
        if (match && match[1]) inferredName = decodeURIComponent(match[1]);
      }
      a.download = inferredName;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
    } catch (err) {
      console.error("Download failed", err);
      alert("Download failed. Check console for details.");
    }
  }

  useEffect(() => {
    async function fetchUsers() {
      try {
        setLoading(true);
        const res = await api.get(`/contacts?tenant=${selectedTenant?.id}`);
        const data = res.data ?? [];

        const transformedUsers: User[] = (data ?? []).map((contact: any) => ({
          id:
            contact.id || contact._id || String(contact.phone || Math.random()),
          image: `${contact.firstName?.charAt(0)?.toUpperCase() || ""}${
            contact.lastName?.charAt(0)?.toUpperCase() || ""
          }`,
          name: `${contact.firstName || ""} ${contact.lastName || ""}`.trim(),
          phone: contact.phone || "-",
          email: contact.email || "-",
          joinedOn: contact.createdAt
            ? new Date(contact.createdAt).toLocaleDateString()
            : "-",
          lastActive: contact.updateAt
            ? new Date(contact.updateAt).toLocaleDateString()
            : "-",
          channels: "WhatsApp",
          account: "-",
          webPage: "-",
          webUrl: "-",
        }));

        setUsers(transformedUsers);
        setFilteredUsers(transformedUsers);
        setUserPage(1);
      } catch (error) {
        console.error("Failed to fetch users:", error);
      } finally {
        setLoading(false);
      }
    }

    if (selectedTenant?.id) {
      fetchUsers();
    }
  }, [selectedTenant]);

  async function fetchExportHistory() {
    if (!selectedTenant?.id) return;
    try {
      setHistoryLoading(true);
      const res = await api.get(
        `/group/export-history?tenant=${selectedTenant.id}`,
      );
      setExportHistory(res.data ?? []);
      setExportPage(1);
    } catch (err) {
      console.error("Failed to fetch export history:", err);
    } finally {
      setHistoryLoading(false);
    }
  }

  useEffect(() => {
    if (activeTab === "export") {
      fetchExportHistory();
    }
  }, [activeTab, selectedTenant]);

  const searchedUsers = filteredUsers.filter(
    (user) =>
      (user.name ?? "").toLowerCase().includes(searchQuery.toLowerCase()) ||
      (user.email ?? "").toLowerCase().includes(searchQuery.toLowerCase()),
  );

  useEffect(() => {
    setUserPage(1);
  }, [searchQuery, filteredUsers]);

  const userTotal = searchedUsers.length;
  const userTotalPages = Math.max(1, Math.ceil(userTotal / USERS_PAGE_SIZE));
  const userStartIndex = (userPage - 1) * USERS_PAGE_SIZE;
  const paginatedUsers = searchedUsers.slice(
    userStartIndex,
    userStartIndex + USERS_PAGE_SIZE,
  );

  const filteredExportHistory = exportHistory.filter(
    (item: any) => item.conversationId && String(item.conversationId).trim(),
  );

  const exportTotal = filteredExportHistory.length;
  const exportTotalPages = Math.max(
    1,
    Math.ceil(exportTotal / EXPORT_PAGE_SIZE),
  );

  useEffect(() => {
    if (exportPage > exportTotalPages) setExportPage(exportTotalPages);
  }, [exportTotalPages, exportPage]);

  const exportStartIndex = (exportPage - 1) * EXPORT_PAGE_SIZE;
  const filteredExportData = filteredExportHistory.slice(
    exportStartIndex,
    exportStartIndex + EXPORT_PAGE_SIZE,
  );

  const downloadUserConversationsCsv = async (userId: string, name: string) => {
    if (!userId) {
      alert("Missing user id");
      return;
    }

    try {
      const tenant =
        (selectedTenant && (selectedTenant as any).id) || undefined;
      const url = `group/${encodeURIComponent(userId)}/export-conversations`;
      const params = tenant ? { tenant } : undefined;

      const resp = await api.get(url, {
        params,
        responseType: "blob",
        headers: {
          Accept: "text/csv",
        },
      });

      const contentType = resp.headers["content-type"] || "";
      if (contentType.includes("application/json")) {
        const errText = await resp.data.text();
        let errJson;
        try {
          errJson = JSON.parse(errText);
        } catch {
          console.error("Export returned JSON but could not parse:", errText);
          alert("Export failed — see console for details.");
          return;
        }
        console.error("Export error:", errJson);
        alert(`Export failed: ${errJson.message || JSON.stringify(errJson)}`);
        return;
      }

      const contentDisposition =
        resp.headers["content-disposition"] ||
        resp.headers["Content-Disposition"] ||
        "";
      let filename = "";
      if (contentDisposition) {
        const match = /filename\*?=(?:UTF-8'')?["']?([^;"']+)["']?/.exec(
          contentDisposition,
        );
        if (match && match[1]) {
          try {
            filename = decodeURIComponent(match[1]);
          } catch {
            filename = match[1];
          }
        }
      }

      if (!filename) {
        filename = `${name.replace(/\s+/g, "-")}.csv`;
      }

      const blob = new Blob([resp.data], { type: contentType || "text/csv" });
      const urlBlob = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = urlBlob;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => window.URL.revokeObjectURL(urlBlob), 1000);
    } catch (err: any) {
      console.error("Failed to download user conversations:", err);
      if (err?.response) {
        const status = err.response.status;
        const data = err.response.data;
        console.error("Server error:", status, data);
        alert(`Export failed: ${status} ${err.response.statusText || ""}`);
      } else {
        alert(
          "Failed to download user conversations. Check console for details.",
        );
      }
    }
  };

  return (
    <div className="flex min-h-screen text-white">
      <Secondsidebar currentTab={"users"} />

      <main className="flex-1 p-8">
        <div className="mb-6">
          <h1 className="text-3xl font-bold">Users</h1>
          <p className="mt-2">
            Use Contacts to upload lists and broadcast them a WhatsApp template
            message. If the contacts reply to the message or interact with the
            business, they will be added to the Users List.
          </p>
        </div>

        <div className="flex space-x-6 mb-6 border-b">
          {[
            { key: "users", label: "User List" },
            { key: "export", label: "Export History" },
          ].map((tab) => (
            <button
              key={tab.key}
              className={`pb-2 ${
                activeTab === tab.key
                  ? "font-semibold border-b-2 border-white"
                  : ""
              }`}
              onClick={() => setActiveTab(tab.key as "users" | "export")}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {activeTab === "users" && (
          <>
            <div className="flex justify-between items-center mb-6">
              <div className="relative w-80">
                <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 h-4 w-4" />
                <input
                  type="text"
                  placeholder="Search users..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full pl-10 pr-4 py-2 bg-gray-800 border border-gray-700 rounded-lg text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                />
              </div>
              <div />
            </div>

            {loading ? (
              <p>Loading users...</p>
            ) : (
              <div className="rounded-lg shadow overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="min-w-full divide-y divide-gray-700">
                    <thead className="bg-gray-800">
                      <tr>
                        {[
                          "Image",
                          "Name",
                          "Phone",
                          "Joined On",
                          "Channels",
                          "Actions",
                        ].map((header) => (
                          <th
                            key={header}
                            className="px-6 py-3 text-left text-xs font-medium uppercase tracking-wider text-gray-300"
                          >
                            {header}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="bg-gray-900 divide-y divide-gray-700">
                      {paginatedUsers.map((user) => (
                        <tr
                          key={String(user.id ?? Math.random())}
                          className="hover:bg-gray-800 transition-colors"
                        >
                          <td className="px-6 py-4 whitespace-nowrap">
                            <div className="w-8 h-8 rounded-full flex items-center justify-center bg-gray-700">
                              <span className="text-xs font-medium">
                                {String(user.image ?? "")}
                              </span>
                            </div>
                          </td>

                          <td className="px-6 py-4 text-sm font-medium">
                            {String(user.name ?? "")}
                          </td>

                          <td className="px-6 py-4 text-sm text-gray-300">
                            {String(user.phone ?? "")}
                          </td>

                          <td className="px-6 py-4 text-sm text-gray-300">
                            {String(user.joinedOn ?? "")}
                          </td>

                          <td className="px-6 py-4 text-sm text-gray-300">
                            {String(user.channels ?? "")}
                          </td>

                          <td className="px-6 py-4">
                            <DropdownMenu>
                              <DropdownMenuTrigger asChild>
                                <button className="p-2 rounded-full hover:bg-gray-700 transition-colors">
                                  <MoreHorizontal className="h-4 w-4" />
                                </button>
                              </DropdownMenuTrigger>
                              <DropdownMenuContent className="bg-gray-800 border border-gray-700 text-white">
                                <DropdownMenuItem
                                  onClick={() =>
                                    downloadUserConversationsCsv(
                                      user.id,
                                      user.name,
                                    )
                                  }
                                  className="cursor-pointer hover:bg-gray-700 focus:bg-gray-700"
                                >
                                  Download Conversations
                                </DropdownMenuItem>
                                <DropdownMenuItem
                                  onClick={() =>
                                    router.push(`/users/${user.id}`)
                                  }
                                  className="cursor-pointer hover:bg-gray-700 focus:bg-gray-700"
                                >
                                  View Conversations
                                </DropdownMenuItem>
                              </DropdownMenuContent>
                            </DropdownMenu>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <div className="px-6 py-4 bg-gray-800 border-t border-gray-700 flex items-center justify-between">
                  <p className="text-sm text-gray-300">
                    Results: {userTotal === 0 ? 0 : userStartIndex + 1} -{" "}
                    {Math.min(userStartIndex + USERS_PAGE_SIZE, userTotal)} of{" "}
                    {userTotal}
                  </p>

                  <div className="flex items-center gap-3">
                    <button
                      onClick={() => setUserPage((p) => Math.max(1, p - 1))}
                      disabled={userPage === 1}
                      className="px-3 py-2 rounded bg-gray-700 hover:bg-gray-600 disabled:opacity-50 text-sm text-gray-200"
                    >
                      Prev
                    </button>

                    <span className="text-sm text-gray-300">
                      Page {userPage} of {userTotalPages}
                    </span>

                    <button
                      onClick={() =>
                        setUserPage((p) => Math.min(userTotalPages, p + 1))
                      }
                      disabled={userPage === userTotalPages}
                      className="px-3 py-2 rounded bg-gray-700 hover:bg-gray-600 disabled:opacity-50 text-sm text-gray-200"
                    >
                      Next
                    </button>
                  </div>
                </div>
              </div>
            )}
          </>
        )}

        {activeTab === "export" && (
          <div className="rounded-lg shadow overflow-hidden">
            <div className="">
              <h2 className="text-xl font-semibold mb-4">Export History</h2>

              <div className="overflow-x-auto rounded-lg">
                <table className="min-w-full divide-y divide-gray-700">
                  <thead className="bg-gray-800">
                    <tr>
                      <th className="px-6 py-3 text-left text-xs font-medium uppercase text-gray-300">
                        Name
                      </th>
                      <th className="px-6 py-3 text-left text-xs font-medium uppercase text-gray-300">
                        Export Time
                      </th>
                      <th className="px-6 py-3 text-left text-xs font-medium uppercase text-gray-300">
                        Exported By
                      </th>
                      <th className="px-6 py-3 text-left text-xs font-medium uppercase text-gray-300">
                        Status
                      </th>
                    </tr>
                  </thead>
                  <tbody className="bg-gray-900 divide-y divide-gray-700">
                    {filteredExportData.length > 0 ? (
                      filteredExportData.map((item: any) => (
                        <tr
                          key={String(item._id ?? item.id ?? Math.random())}
                          className="hover:bg-gray-800 transition-colors"
                        >
                          <td className="px-6 py-4 text-sm text-gray-300 font-medium">
                            {String(item.fileName ?? "")}
                          </td>
                          <td className="px-6 py-4 text-sm text-gray-300">
                            {formatDate(String(item.createdAt ?? ""))}
                          </td>
                          <td className="px-6 py-4 text-sm text-gray-300">
                            {(() => {
                              const exporter =
                                (item as any).handledBy ??
                                (item as any).exportedBy;

                              if (exporter && typeof exporter === "object") {
                                return (
                                  exporter.fullName ||
                                  exporter.email ||
                                  "Unknown"
                                );
                              }
                              return String(exporter || "N/A");
                            })()}
                          </td>
                          <td className="px-6 py-4 text-sm text-green-400">
                            {String(item.status ?? "Completed")}
                          </td>
                        </tr>
                      ))
                    ) : (
                      <tr>
                        <td colSpan={4} className="py-12">
                          {" "}
                          {/* Changed from 5 to 4 */}
                          <div className="flex flex-col items-center justify-center gap-2 text-center text-neutral-400">
                            <div className="text-sm font-medium text-gray-300 mt-2">
                              No export history found.
                            </div>
                          </div>
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>

              <div className="flex items-center justify-between px-6 py-3 bg-gray-800 border-t border-gray-700 mt-4 rounded-b-md">
                <div className="flex items-center gap-2 text-sm text-gray-300">
                  <p className="text-sm text-gray-300">
                    Results: {exportTotal === 0 ? 0 : exportStartIndex + 1} -{" "}
                    {exportTotal === 0
                      ? 0
                      : Math.min(
                          exportStartIndex + EXPORT_PAGE_SIZE,
                          exportTotal,
                        )}{" "}
                    of {exportTotal}
                  </p>
                </div>

                <div className="flex items-center gap-3">
                  <div className="inline-flex items-center gap-2">
                    <button
                      onClick={() => setExportPage((p) => Math.max(1, p - 1))}
                      disabled={exportPage === 1 || exportTotal === 0}
                      className="px-3 py-2 rounded bg-gray-700 hover:bg-gray-600 disabled:opacity-50 text-sm text-gray-200"
                    >
                      Prev
                    </button>

                    <span className="text-sm text-gray-300 px-2">
                      Page {exportPage} of {exportTotalPages}
                    </span>

                    <button
                      onClick={() =>
                        setExportPage((p) => Math.min(exportTotalPages, p + 1))
                      }
                      disabled={
                        exportPage === exportTotalPages || exportTotal === 0
                      }
                      className="px-3 py-2 rounded bg-gray-700 hover:bg-gray-600 disabled:opacity-50 text-sm text-gray-200"
                    >
                      Next
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
