'use client';

import { useEffect } from 'react';
import { io, Socket } from 'socket.io-client';

let socket: Socket;

export function useCampaignSocket(campaignId: string, onStatusUpdate: (msg: { messageId: string; status: string }) => void) {
  useEffect(() => {
    socket = io(process.env.NEXT_PUBLIC_API_URL?.replace('/api', '') || 'http://localhost:3300');

    socket.on(`campaign-${campaignId}`, (data) => {
      onStatusUpdate(data);
    });

    return () => {
      socket.disconnect();
    };
  }, [campaignId, onStatusUpdate]);
}
