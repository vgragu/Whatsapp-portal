import axios, { AxiosResponse } from 'axios';
import { CampaignMessage } from '../../types/campaign';

const API_BASE = process.env.NEXT_PUBLIC_API_URL ?? 'https://whatsappportalapi.eliteelevators.click/api';

export async function fetchCampaignMessages(campaignId: string): Promise<CampaignMessage[]> {
  try {
    const response: AxiosResponse<CampaignMessage[]> = await axios.get(`${API_BASE}/campaign-messages/campaign/${campaignId}`);
    return response.data;
  } catch (err: unknown) {
    if (err instanceof Error) throw new Error(err.message);
    throw new Error('Failed to fetch campaign messages');
  }
}

export async function retryMessage(messageId: string): Promise<CampaignMessage> {
  try {
    const response: AxiosResponse<CampaignMessage> = await axios.patch(`${API_BASE}/campaign-messages/retry/${messageId}`);
    return response.data;
  } catch (err: unknown) {
    if (err instanceof Error) throw new Error(err.message);
    throw new Error('Failed to retry message');
  }
}