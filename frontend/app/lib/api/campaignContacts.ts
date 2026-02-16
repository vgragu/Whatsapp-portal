// app/lib/api/campaignContacts.ts
import axios, { AxiosResponse } from "axios";

const API_BASE =
  process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:3300/api";

/**
 * Shared campaign contact type definition.
 */
export interface CampaignContactPayload {
  id?: string;
  campaignId: string;
  contactId: string;
  status?: string;
  lastSentAt?: string | null;
  createdAt?: string;
  updatedAt?: string;
  campaign?: {
    id: string;
    name?: string;
  };
  contact?: {
    id: string;
    name?: string;
    phone?: string;
    email?: string;
  };
}

/**
 * ✅ Fetch all subscribers (campaign contacts) for a given campaign
 */
export async function fetchSubscribers(
  campaignId: string
): Promise<CampaignContactPayload[]> {
  try {
    const response: AxiosResponse<CampaignContactPayload[]> = await axios.get(
      `${API_BASE}/campaign-contacts/campaign/${campaignId}`
    );
    return response.data;
  } catch (error: any) {
    console.error("❌ Failed to fetch subscribers:", error);
    throw new Error(
      error?.response?.data?.message || "Failed to fetch subscribers"
    );
  }
}

/**
 * ✅ Add multiple subscribers to a campaign (batch-safe)
 * - Tries `/batch` endpoint first
 * - Falls back to posting individually
 */
export async function addSubscribers(
  campaignId: string,
  contactIds: string[]
) {
  try {
    // Try using a batch endpoint if the backend supports it
    const response: AxiosResponse<any> = await axios.post(
      `${API_BASE}/campaign-contacts/batch`,
      { campaignId, contactIds }
    );
    return response.data;
  } catch (err) {
    console.warn("⚠️ Batch endpoint unavailable, posting individually...");
    const results: any[] = [];
    for (const contactId of contactIds) {
      const r: AxiosResponse<any> = await axios.post(
        `${API_BASE}/campaign-contacts`,
        {
          campaignId,
          contactId,
        }
      );
      results.push(r.data);
    }
    return results;
  }
}

/**
 * ✅ Remove a single subscriber from a campaign
 */
export async function removeSubscriber(id: string) {
  try {
    const response: AxiosResponse<any> = await axios.delete(
      `${API_BASE}/campaign-contacts/${id}`
    );
    return response.data;
  } catch (error: any) {
    console.error("❌ Failed to remove subscriber:", error);
    throw new Error(
      error?.response?.data?.message || "Failed to remove subscriber"
    );
  }
}

/**
 * ✅ Remove all subscribers for a campaign
 */
export async function removeSubscribersByCampaign(campaignId: string) {
  try {
    const response: AxiosResponse<any> = await axios.delete(
      `${API_BASE}/campaign-contacts/campaign/${campaignId}`
    );
    return response.data;
  } catch (error: any) {
    console.error("❌ Failed to remove all subscribers:", error);
    throw new Error(
      error?.response?.data?.message ||
        "Failed to remove all subscribers for this campaign"
    );
  }
}

/**
 * ✅ Update subscriber status (optional)
 */
export async function updateSubscriber(
  id: string,
  payload: Partial<CampaignContactPayload>
) {
  try {
    const response: AxiosResponse<CampaignContactPayload> = await axios.patch(
      `${API_BASE}/campaign-contacts/${id}`,
      payload
    );
    return response.data;
  } catch (error: any) {
    console.error("❌ Failed to update subscriber:", error);
    throw new Error(
      error?.response?.data?.message || "Failed to update subscriber"
    );
  }
}
