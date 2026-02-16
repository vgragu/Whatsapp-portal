import api from "@/lib/api";
//import axios from "axios";

// const api = axios.create({
//   //baseURL: "http://localhost:3300/api",
//   baseURL: `${process.env.NEXT_PUBLIC_API_URL}`, // 👈 Your NestJS backend URL
// });

// Create Broadcast
/*export const createBroadcast = async (payload: any) =>
  (await api.post("/broadcasts", payload)).data;*/
export const createBroadcast = async (data: any) =>
  (await api.post("/broadcasts", data)).data;

// Get Broadcasts (History)
export const getBroadcastHistory = async (tenantId?: string, page = 1, limit = 10) =>
  (await api.get(`/broadcasts`, {
    params: { tenantId, page, limit }
  })).data;

// Get Broadcast by ID
export const getBroadcastById = async (id: string) =>
  (await api.get(`/broadcasts/${id}`)).data;

// Get Stats for a Broadcast
export const getBroadcastStats = async (id: string) =>
  (await api.get(`/broadcasts/${id}/stats`)).data;

// Monitor Jobs
export const getPendingJobs = async (tenantId?: string) =>
  (await api.get(`/broadcast/monitor/pending?tenantId=${tenantId}`)).data;
export const getFailedJobs = async (tenantId?: string) =>
  (await api.get(`/broadcast/monitor/failed?tenantId=${tenantId}`)).data;
/*export const getCompletedJobs = async (tenantId?: string) =>
  (await api.get(`/broadcast/monitor/completed?tenantId=${tenantId}`)).data;*/
export const getCompletedJobs = async (tenantId?: string, page = 1, limit = 10) =>
  (await api.get(`/broadcast/monitor/completed`, {
    params: { tenantId, page, limit }
  })).data;
export const getQueueStats = async (tenantId?: string) =>
  (await api.get(`/broadcast/monitor/stats?tenantId=${tenantId}`)).data;

// Retry / Remove / Clean
export const retryJob = async (id: string) =>
  (await api.post(`/broadcast/monitor/retry/${id}`)).data;
export const removeJob = async (id: string) =>
  (await api.post(`/broadcast/monitor/remove/${id}`)).data;
export const cleanCompleted = async (tenantId?: string) =>
  (await api.post(`/broadcast/monitor/clean/completed?tenantId=${tenantId}`)).data;
export const cleanFailed = async () =>
  (await api.post("/broadcast/monitor/clean/failed")).data;
export const cleanAllJobs = async () =>
  (await api.post("/broadcast/monitor/clean/all")).data;

// Save draft
export const saveBroadcastDraft = async (formData: any) => {
  const draftId = localStorage.getItem("draft_id");

  const payload = {
    name: formData.name,
    tenantId: formData.tenantId,
    createdBy: formData.createdBy,
    payload: formData, // save entire form structure
  };

  // -------------------------------
  // UPDATE EXISTING DRAFT
  // -------------------------------
  if (draftId) {
    const res = await api.patch(`/broadcasts/drafts/${draftId}`, payload);
    return res.data;
  }

  // -------------------------------
  // CREATE NEW DRAFT
  // -------------------------------
  const res = await api.post(`/broadcasts/drafts`, payload);
  return res.data;
};
export const deleteBroadcastDraft = async (id: string) => {
  return api.delete(`/broadcasts/drafts/${id}`);
};
export const getfetchDrafts = async (tenantId?: string, page = 1, limit = 10) =>
  (await api.get(`/broadcasts/drafts?tenantId=${tenantId}&page=${page}&limit=${limit}`)).data;

export const getBroadcastContacts = async (
  broadcastId: string,
  page = 1,
  limit = 20,
  search = "",
  status = ""
) => {
  return (
    await api.get(
      `/broadcasts/${broadcastId}/contacts?page=${page}&limit=${limit}&search=${search}&status=${status}`
    )
  ).data;
};
// Retry a single failed recipient
export const retryRecipient = async (recipientId: string) =>
  (await api.post(`/broadcasts/recipient/retry/${recipientId}`)).data;
export const bulkRetryRecipients = async (ids: string[]) =>
  (await api.post(`/broadcasts/recipient/retry/bulk`, { ids })).data;
