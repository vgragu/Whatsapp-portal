"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Card, CardContent } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import Conversationmodal from "@/components/contact/ConversationModal";
import { useRouter } from "next/navigation";
import api from "@/lib/api";
import { useTenantStore } from "@/app/store/tenantStore";

interface Contact {
  id: string;
  firstName: string;
  lastName?: string;
  phone?: string;
  email?: string;
  city?: string;
  country?: string;
  createdAt?: string;
  primaryLanguage?: string;
  timezone?: string;
  lastActiveOn?: string;
  joinedOn?: string;
  title?: string;
  account?: string;
  userFeedback?: string;
  resolutionTime?: string;
  platform?: string;
  channel?: string;
  channelUserId?: string;
  userId?: string;
  lastQuery?: string;
  webpage?: string;
  webUrl?: string;
  userName?: string;
}

interface Conversation {
  id: string;
  topic: string;
  createdDate: string;
  channel: string;
  status: string;
  handledBy: string;
  resolvedOn: string;
  lastUpdatedOn: string;
  raw?: any;
}

export default function UserDetailsPage() {
  const { id } = useParams();
  const router = useRouter();
  const [contact, setContact] = useState<Contact | null>(null);
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedConversation, setSelectedConversation] =
    useState<Conversation | null>(null);
  const [openModal, setOpenModal] = useState(false);
  const { selectedTenant } = useTenantStore();
  // helper: normalizes phone by stripping non-digits
  const normalizePhone = (raw?: string) => {
    if (!raw) return "";
    const digits = raw.replace(/\D/g, "");
    return digits;
  };

  useEffect(() => {
    async function fetchData() {
      try {
        setLoading(true);

        // 1) Fetch contact data
        const contactRes = await api.get(`/contacts/${id}`);
        if (!contactRes.data) throw new Error("Failed to fetch contact");
        const contactData: Contact = await contactRes.data;
        setContact(contactData);

        // 2) Derive phone candidate(s) from contact fields
        const candidatePhone =
          contactData.phone ||
          contactData.channelUserId ||
          contactData.userId ||
          "";
        const phone = normalizePhone(candidatePhone);

        // 3) If phone exists, fetch conversations by phoneNumber query param
        if (phone && selectedTenant?.id) {
          const convRes = await api.get(
            `/conversations/?phoneNumber=${encodeURIComponent(
              phone
            )}&businessId=${selectedTenant.id}`
          );
          if (convRes.data) {
            const rawData = convRes.data;

            // rawData is expected to be an array of objects like your sample.
            // Map into the Conversation interface used by the component.
            const mapped: Conversation[] = Array.isArray(rawData)
              ? rawData.map((item: any) => {
                  // some items have + prefix in customerId - normalize for display but keep raw
                  const created = item.createdAt
                    ? new Date(item.createdAt)
                    : null;
                  const updated = item.updatedAt
                    ? new Date(item.updatedAt)
                    : null;

                  return {
                    id: item.id ?? item._id ?? String(Math.random()),
                    topic:
                      item.customerName &&
                      String(item.customerName).trim() !== ""
                        ? item.customerName
                        : item.customerId ?? "Unknown",
                    createdDate: created
                      ? created.toLocaleString("en-GB", {
                          day: "2-digit",
                          month: "short",
                          year: "numeric",
                          hour: "2-digit",
                          minute: "2-digit",
                          second: "2-digit",
                        })
                      : "-",
                    channel: "WhatsApp", // your domain appears WhatsApp-based; change if needed
                    status: item.status ?? "-",
                    handledBy: "-",
                    resolvedOn: updated
                      ? updated.toLocaleString("en-GB", {
                          day: "2-digit",
                          month: "short",
                          year: "numeric",
                          hour: "2-digit",
                          minute: "2-digit",
                          second: "2-digit",
                        })
                      : "-",
                    lastUpdatedOn: updated
                      ? updated.toLocaleString("en-GB", {
                          day: "2-digit",
                          month: "short",
                          year: "numeric",
                          hour: "2-digit",
                          minute: "2-digit",
                          second: "2-digit",
                        })
                      : "-",
                    raw: item,
                  };
                })
              : [];

            setConversations(mapped);
          } else {
            console.warn("Conversations fetch failed, status:", convRes.status);
            setConversations([]); // will fall back to mock below if needed
          }
        } else {
          // no usable phone -> warn and leave conversations empty
          console.warn(
            "No phone available on contact to fetch conversations by phoneNumber"
          );
          setConversations([]);
        }
      } catch (err) {
        console.error("Error fetching data:", err);
      } finally {
        setLoading(false);
      }
    }

    if (id) fetchData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, selectedTenant]);

  // Mock data fallback (keeps your UI from being empty during dev)
  useEffect(() => {
    if (!loading && conversations.length === 0) {
      setConversations([
        {
          id: "1",
          topic: "WhatsApp conversation",
          createdDate: "09/10/2025, 10:24:55",
          channel: "WhatsApp",
          status: "-",
          handledBy: "BOT",
          resolvedOn: "09/10/2025, 10:27:48",
          lastUpdatedOn: "09/10/2025, 10:27:48",
        },
      ]);
    }
  }, [loading, conversations.length]);

  if (loading) return <p className="text-gray-400 p-6">Loading...</p>;
  if (!contact) return <p className="text-gray-400 p-6">Contact not found.</p>;

  const handleViewConversation = (conversation: Conversation) => {
    // pass full conversation object to modal (modal fetches messages by conversation.id)
    setSelectedConversation(conversation);
    setOpenModal(true);
  };

  return (
    <div className="flex min-h-screen bg-[#1e1f24]">
      {/* Main Content */}
      <div className="flex-1 text-gray-200 p-6 space-y-4">
        <div className="flex justify-between items-center">
          <h1 className="text-2xl font-bold text-white">Nibav Lifts</h1>
          <Button
            variant="outline"
            size="sm"
            className="border-gray-600 bg-[#2b2d33] text-gray-300 hover:bg-[#2b2d33] hover:text-white"
            onClick={() => router.back()}
          >
            ← Back
          </Button>
        </div>

        <div className="flex justify-between items-center">
          <h2 className="text-xl font-semibold text-gray-300">User's</h2>
        </div>

        {/* User Info Header Section */}
        <Card className="bg-[#2b2d33] border border-gray-700 shadow-md rounded-xl">
          <CardContent className="p-6">
            <div className="flex items-start justify-between">
              <div className="flex items-start space-x-4">
                {/* User Avatar/Initial */}
                <div className="w-12 h-12 bg-blue-600 rounded-full flex items-center justify-center">
                  <span className="text-white font-bold text-lg">
                    {contact.firstName?.charAt(0).toUpperCase() || "U"}
                  </span>
                </div>

                {/* User Details */}
                <div className="space-y-1">
                  <h3 className="text-lg font-semibold text-white">
                    {contact.firstName} {contact.lastName || ""}
                  </h3>
                  <p className="text-gray-400 text-sm">
                    {contact.phone || "shravana@9901958452.gaim.com"}
                  </p>
                  <div className="flex items-center space-x-2">
                    <Badge className="bg-green-900/20 text-green-300 border-green-700">
                      {contact.channel || "WhatsApp"}
                    </Badge>
                  </div>
                </div>
              </div>

              {/* Additional actions or info can go here */}
              <div className="text-right">
                <p className="text-gray-400 text-sm">Last Active</p>
                <p className="text-gray-300 text-sm">
                  {contact.lastActiveOn || "09/10/2025, 10:27:48"}
                </p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="bg-[#2b2d33] border border-gray-700 shadow-md rounded-xl">
          <CardContent className="p-6">
            <Tabs defaultValue="conversations" className="w-full">
              <TabsList className="bg-[#1f2024] mb-4 rounded-lg border border-gray-700">
                <TabsTrigger
                  value="profile"
                  className="data-[state=active]:bg-[#3b3d45] data-[state=active]:text-white"
                >
                  Profile
                </TabsTrigger>
                <TabsTrigger
                  value="conversations"
                  className="data-[state=active]:bg-[#3b3d45] data-[state=active]:text-white"
                >
                  Conversations
                </TabsTrigger>
              </TabsList>

              <TabsContent value="profile">
                <div className="space-y-6">
                  {/* Profile Section */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div className="space-y-4">
                      <div className="flex items-start gap-3">
                        <span className="font-semibold text-gray-400 min-w-[140px]">
                          Primary Language
                        </span>
                        <span className="text-gray-100">
                          {contact.primaryLanguage || "-"}
                        </span>
                      </div>
                      <div className="flex items-start gap-3">
                        <span className="font-semibold text-gray-400 min-w-[140px]">
                          Timezone
                        </span>
                        <span className="text-gray-100">
                          {contact.timezone || "-"}
                        </span>
                      </div>
                      <div className="flex items-start gap-3">
                        <span className="font-semibold text-gray-400 min-w-[140px]">
                          Last Active On
                        </span>
                        <span className="text-gray-100">
                          {contact.lastActiveOn || "09/10/2025, 10:27:48"}
                        </span>
                      </div>
                      <div className="flex items-start gap-3">
                        <span className="font-semibold text-gray-400 min-w-[140px]">
                          Joined On
                        </span>
                        <span className="text-gray-100">
                          {contact.joinedOn || "09/10/2025, 10:24:55"}
                        </span>
                      </div>
                    </div>

                    <div className="space-y-4">
                      <div className="flex items-start gap-3">
                        <span className="font-semibold text-gray-400 min-w-[140px]">
                          Title
                        </span>
                        <span className="text-gray-100">
                          {contact.title || "-"}
                        </span>
                      </div>
                      <div className="flex items-start gap-3">
                        <span className="font-semibold text-gray-400 min-w-[140px]">
                          Account
                        </span>
                        <span className="text-gray-100">
                          {contact.account || "-"}
                        </span>
                      </div>
                      <div className="flex items-start gap-3">
                        <span className="font-semibold text-gray-400 min-w-[140px]">
                          User Feedback
                        </span>
                        <span className="text-gray-100">
                          {contact.userFeedback || "-"}
                        </span>
                      </div>
                      <div className="flex items-start gap-3">
                        <span className="font-semibold text-gray-400 min-w-[140px]">
                          Resolution Time
                        </span>
                        <span className="text-gray-100">
                          {contact.resolutionTime || "-"}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              </TabsContent>

              <TabsContent value="conversations">
                <div className="space-y-4">
                  <div className="flex justify-between items-center">
                    <div className="text-sm text-gray-400">
                      Results: {conversations.length} of {conversations.length}
                    </div>
                    <div className="flex space-x-2"></div>
                  </div>

                  <div className="border border-gray-700 rounded-lg overflow-hidden">
                    <Table>
                      <TableHeader className="bg-[#1f2024] border-b border-gray-700">
                        <TableRow className="hover:bg-[#1f2024] border-gray-700">
                          <TableHead className="text-gray-400 font-medium border-r border-gray-700">
                            Topic
                          </TableHead>
                          <TableHead className="text-gray-400 font-medium border-r border-gray-700">
                            Created Date
                          </TableHead>
                          <TableHead className="text-gray-400 font-medium border-r border-gray-700">
                            Channel
                          </TableHead>
                          <TableHead className="text-gray-400 font-medium border-r border-gray-700">
                            Status
                          </TableHead>
                          <TableHead className="text-gray-400 font-medium border-r border-gray-700">
                            Handled By
                          </TableHead>
                          <TableHead className="text-gray-400 font-medium border-r border-gray-700">
                            Resolved On
                          </TableHead>
                          <TableHead className="text-gray-400 font-medium border-r border-gray-700">
                            Last Updated On
                          </TableHead>
                          <TableHead className="text-gray-400 font-medium">
                            Actions
                          </TableHead>
                        </TableRow>
                      </TableHeader>

                      <TableBody>
                        {conversations.map((conversation) => (
                          <TableRow
                            key={conversation.id}
                            className="border-b border-gray-700 hover:bg-[#32343a]"
                          >
                            <TableCell className="font-medium text-white border-r border-gray-700">
                              {conversation.topic}
                            </TableCell>
                            <TableCell className="text-gray-300 border-r border-gray-700">
                              {conversation.createdDate}
                            </TableCell>
                            <TableCell className="border-r border-gray-700">
                              <Badge
                                variant="outline"
                                className="bg-blue-900/20 text-blue-300 border-blue-700"
                              >
                                {conversation.channel}
                              </Badge>
                            </TableCell>
                            <TableCell className="text-gray-300 border-r border-gray-700">
                              {conversation.status}
                            </TableCell>
                            <TableCell className="border-r border-gray-700">
                              <Badge className="bg-green-900/20 text-green-300 border-green-700">
                                {conversation.handledBy}
                              </Badge>
                            </TableCell>
                            <TableCell className="text-gray-300 border-r border-gray-700">
                              {conversation.resolvedOn}
                            </TableCell>
                            <TableCell className="text-gray-300 border-r border-gray-700">
                              {conversation.lastUpdatedOn}
                            </TableCell>
                            <TableCell>
                              <Button
                                variant="ghost"
                                size="sm"
                                className="text-blue-400 hover:text-blue-300 hover:bg-blue-900/20"
                                onClick={() =>
                                  handleViewConversation(conversation)
                                }
                              >
                                View Conversation
                              </Button>
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>
                </div>
              </TabsContent>
            </Tabs>
          </CardContent>
        </Card>
      </div>
      <Conversationmodal
        open={openModal}
        onClose={() => setOpenModal(false)}
        userName={contact.firstName}
        conversation={selectedConversation}
      />
    </div>
  );
}
