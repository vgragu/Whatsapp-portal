"use client";
import { useEffect, useRef, useState } from "react";
import { useParams } from "next/navigation";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  MessageSquare,
  Users,
  TrendingUp,
  Clock,
  Settings,
  ExternalLink,
} from "lucide-react";
import Link from "next/link";
import { toast } from "sonner";
import { Separator } from "@/components/ui/separator";
import api from "@/lib/api";
import { BackButton } from "@/components/ui/backbutton";
import useRedirectOnTenantChange from "@/hooks/useRedirectOnTenantChange";
import { useSelectedBotStore } from "@/app/store/useSelectedBotStore";

interface Flow {
  id: string;
  flowName: string;
  flowJson: any;
  status: boolean;
}

const page = () => {
  const { id } = useParams();
  const [flows, setFlows] = useState<Flow[]>([]);
  const [loading, setLoading] = useState(true);
  const { selectedBot } = useSelectedBotStore();

  useRedirectOnTenantChange("/bots");

  useEffect(() => {
    const fetchBotData = async () => {
      try {
        const [botRes, flowsRes] = await Promise.all([
          api.get(`/bots/${id}`),
          api.get(`/bot-flows/${id}`),
        ]);
        setFlows(flowsRes.data.flows);
      } catch (err: any) {
        if (err?.response?.status == 401) {
          toast.error("You don't have access.");
        }
        toast.error("Error fetching bot data");
      } finally {
        setLoading(false);
      }
    };

    fetchBotData();
  }, [id]);

  if (loading) {
    return (
      <div className="flex items-center justify-center h-full">
        <div className="text-muted-foreground">Loading bot overview...</div>
      </div>
    );
  }
  return (
    <div className="flex-1 overflow-auto">
      <div className="border-b border-border p-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-3">
            <div>
              <BackButton />
            </div>

            <Separator
              orientation="vertical"
              className="mx-2 data-[orientation=vertical]:h-4"
            />
            <h1 className="text-lg font-semibold">Bot Overview</h1>
            <p className="text-xs text-muted-foreground">
              Monitor your bot's performance and manage its configuration
            </p>
          </div>

          <div className="flex items-center space-x-3">
            <Link href={`/bots/${id}/settings`}>
              <Button variant="outline" size="sm" className="cursor-pointer">
                <Settings className="w-4 h-4 mr-2" />
                Configure
              </Button>
            </Link>
          </div>
        </div>
      </div>

      <div className="p-6 space-y-6">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          <Card className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-muted-foreground text-sm">Total Messages</p>
                <p className="text-2xl font-bold text-foreground">1,234</p>
                <p className="text-green-500 text-sm">↗ +12% from last week</p>
              </div>
              <MessageSquare className="w-8 h-8 text-primary" />
            </div>
          </Card>

          <Card className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-muted-foreground text-sm">Active Users</p>
                <p className="text-2xl font-bold text-foreground">324</p>
                <p className="text-green-500 text-sm">↗ +8% from last week</p>
              </div>
              <Users className="w-8 h-8 text-green-500" />
            </div>
          </Card>

          <Card className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-muted-foreground text-sm">Success Rate</p>
                <p className="text-2xl font-bold text-foreground">94.2%</p>
                <p className="text-green-500 text-sm">↗ +2% from last week</p>
              </div>
              <TrendingUp className="w-8 h-8 text-purple-500" />
            </div>
          </Card>

          <Card className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-muted-foreground text-sm">
                  Avg Response Time
                </p>
                <p className="text-2xl font-bold text-foreground">1.2s</p>
                <p className="text-red-500 text-sm">↘ +0.2s from last week</p>
              </div>
              <Clock className="w-8 h-8 text-orange-500" />
            </div>
          </Card>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <Card className="p-6 gap-2">
            <h3 className="text-lg font-semibold text-foreground">
              Bot Information
            </h3>
            <div className="space-y-4">
              <div className="flex justify-between">
                <span className="text-muted-foreground">Name</span>
                <span className="text-foreground">{selectedBot?.name}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Status</span>
                <Badge variant={selectedBot?.status ? "default" : "destructive"}>
                  {selectedBot?.status ? "Active" : "Inactive"}
                </Badge>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Created</span>
                <span className="text-foreground">
                  {selectedBot?.createdAt
                    ? new Date(selectedBot?.createdAt).toLocaleDateString()
                    : "N/A"}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Last Updated</span>
                <span className="text-foreground">
                  {selectedBot?.updatedAt
                    ? new Date(selectedBot?.updatedAt).toLocaleDateString()
                    : "N/A"}
                </span>
              </div>
            </div>
          </Card>

          <Card className="p-6 gap-2">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-semibold text-foreground">
                Conversation Flows
              </h3>
              <Link href={`/bots/${id}/builder`}>
                <Button
                  variant="ghost"
                  size="sm"
                  className="text-primary cursor-pointer"
                >
                  <ExternalLink className="w-4 h-4 mr-2" />
                  View All
                </Button>
              </Link>
            </div>
            <div className="space-y-3">
              {flows.slice(0, 3).map((flow) => (
                <div
                  key={flow.id}
                  className="flex items-center justify-between py-2"
                >
                  <span className="text-foreground">{flow.flowName}</span>
                  <Badge
                    variant={flow.status ? "default" : "destructive"}
                    className="text-xs"
                  >
                    {flow.status ? "Active" : "Inactive"}
                  </Badge>
                </div>
              ))}
              {flows.length === 0 && (
                <div className="text-muted-foreground text-center py-4">
                  No flows configured yet
                </div>
              )}
            </div>
          </Card>
        </div>

        <Card className="p-6">
          <h3 className="text-lg font-semibold text-foreground">
            Recent Activity
          </h3>
          <div className="space-y-4">
            <div className="flex items-center space-x-4 py-3 border-b border-border">
              <div className="w-2 h-2 bg-green-500 rounded-full"></div>
              <div className="flex-1">
                <p className="text-foreground text-sm">
                  User started conversation
                </p>
                <p className="text-muted-foreground text-xs">2 minutes ago</p>
              </div>
            </div>
            <div className="flex items-center space-x-4 py-3 border-b border-border">
              <div className="w-2 h-2 bg-primary rounded-full"></div>
              <div className="flex-1">
                <p className="text-foreground text-sm">
                  Flow "Welcome Message" triggered
                </p>
                <p className="text-muted-foreground text-xs">5 minutes ago</p>
              </div>
            </div>
            <div className="flex items-center space-x-4 py-3">
              <div className="w-2 h-2 bg-orange-500 rounded-full"></div>
              <div className="flex-1">
                <p className="text-foreground text-sm">
                  Bot configuration updated
                </p>
                <p className="text-muted-foreground text-xs">1 hour ago</p>
              </div>
            </div>
          </div>
        </Card>
      </div>
    </div>
  );
};

export default page;
