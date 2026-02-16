import axios, { AxiosResponse } from 'axios';
import { Campaign, CampaignSendResult } from '../../types/campaign';

const API_BASE = process.env.NEXT_PUBLIC_API_URL ?? 'https://whatsappportalapi.eliteelevators.click/api';

export async function fetchCampaigns(): Promise<Campaign[]> {
  const response: AxiosResponse<Campaign[]> = await axios.get(`${API_BASE}/campaigns`);
  return response.data;
}

export async function createCampaign(payload: {
  name: string;
  description?: string;
  scheduledAt?: string;
}): Promise<Campaign> {
  const response: AxiosResponse<Campaign> = await axios.post(`${API_BASE}/campaigns`, payload);
  return response.data;
}

export async function sendCampaignMessages(campaignId: string): Promise<CampaignSendResult> {
  const response: AxiosResponse<CampaignSendResult> = await axios.post(`${API_BASE}/campaign-messages/send/${campaignId}`);
  return response.data;
}
