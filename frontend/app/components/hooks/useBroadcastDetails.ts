import { useQuery } from "@tanstack/react-query";
import { getBroadcastById } from "../../api/broadcastApi";

export const useBroadcastDetails = (broadcastId?: string) => {
  return useQuery({
    queryKey: ["broadcast", broadcastId],
    queryFn: () => getBroadcastById(broadcastId!),
    enabled: !!broadcastId,
    staleTime: 5 * 60 * 1000,
  });
};
