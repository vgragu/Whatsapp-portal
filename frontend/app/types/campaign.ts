export interface Campaign {
  id: string;
  name: string;
  description?: string;
  status: 'draft' | 'scheduled' | 'running' | 'completed' | 'cancelled';
  scheduledAt?: string | null;
  createdAt: string;
  updatedAt: string;
  messages?: CampaignMessage[];
}

export interface CampaignMessage {
  id: string;
  campaignId: string;
  phone: string;
  status: 'pending' | 'sent' | 'delivered' | 'read' | 'failed';
  error?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface CampaignSendResult {
  message: string;
}
