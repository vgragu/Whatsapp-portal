"use client";

import React, { useEffect, useLayoutEffect, useRef, useState } from "react";
import io, { Socket } from "socket.io-client";
import api, { getConversations, getMessages } from "@/lib/api";
import EmojiPicker from "emoji-picker-react";
import { Theme } from "emoji-picker-react";
import { useTenantStore } from "@/app/store/tenantStore";
import { useAuthStore } from "@/app/store/useAuthStore"; // ✅ ADDED
import { encryptPayload } from "@/lib/crypto"; // ✅ ADDED
import axios from "axios";
import { toast } from "sonner";
import WhatsAppAudio from "@/app/components/WhatsAppAudio";

const BASE_URL =
  process.env.NEXT_PUBLIC_API_URL || "https://dev-wa-api.nibavlifts.com/api";

function dedupeConversations(list: any[]) {
  const map = new Map<string, any>();

  for (const c of list) {
    const key = c.id;
    if (!map.has(key)) map.set(key, c);
  }

  return Array.from(map.values());
}

export default function TwoWayPage() {
  const { selectedTenant } = useTenantStore();

  function displayPhone(phone?: string) {
    if (!phone) return "";
    return phone.replace(/\D/g, "");
  }

  function parseAxiosError(err: any): string {
    if (axios.isAxiosError(err)) {
      const data = err.response?.data;

      if (!data) return "Something went wrong. Please try again.";

      const message =
        typeof data === "string"
          ? data
          : typeof data.message === "string"
            ? data.message
            : Array.isArray(data.message)
              ? data.message.join(", ")
              : "";

      if (message.includes("image/webp")) {
        return "WEBP images are not supported. Please upload JPG or PNG images.";
      }

      return message || "Request failed. Please check your input.";
    }

    if (err instanceof Error) return err.message;

    return "Unexpected error occurred.";
  }

  function linkifyText(text: string) {
    const urlRegex = /(https?:\/\/[^\s]+)/g;

    return text.split(urlRegex).map((part, index) => {
      if (part.match(urlRegex)) {
        return (
          <a
            key={index}
            href={part}
            target="_blank"
            rel="noreferrer"
            onClick={(e) => e.stopPropagation()}
            className="text-blue-400 underline break-all"
          >
            {part}
          </a>
        );
      }
      return part;
    });
  }

  function fixUrl(url: string | null): string {
    if (!url) return "";

    // if already full http/https link (ngrok or external), return it
    if (url.startsWith("http")) return url;

    // else local backend (stripping /api from BASE_URL)
    const host = BASE_URL.replace(/\/api$/, "");
    return `${host}${url}`;
  }
  function getFileIcon(file: string = "") {
    const lower = file.toLowerCase();

    if (lower.endsWith(".pdf")) return "📕";
    if (lower.endsWith(".doc") || lower.endsWith(".docx")) return "📘";
    if (lower.endsWith(".xls") || lower.endsWith(".xlsx")) return "📗";
    if (lower.endsWith(".ppt") || lower.endsWith(".pptx")) return "📙";
    if (lower.endsWith(".csv")) return "📊";
    if (lower.endsWith(".txt")) return "📄";
    if (
      lower.endsWith(".zip") ||
      lower.endsWith(".rar") ||
      lower.endsWith(".7z") ||
      lower.endsWith(".tar") ||
      lower.endsWith(".gz")
    )
      return "🗂️";

    return "📁";
  }

  const [conversations, setConversations] = useState<any[]>([]);
  const [searchPhone, setSearchPhone] = useState("");
  const [reloadConversations, setReloadConversations] = useState(0);
  const [selected, setSelected] = useState<any | null>(null);
  const [messages, setMessages] = useState<any[]>([]);
  const [text, setText] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [showEmojiPicker, setShowEmojiPicker] = useState(false); // <-- ADD THIS
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [agentId, setAgentId] = useState<string | null>(null);
  const [typing, setTyping] = useState(false);
  const [unreadTotal, setUnreadTotal] = useState(0);
  const [showPreviewModal, setShowPreviewModal] = useState(false);
  const [caption, setCaption] = useState("");
  const [showAttachmentMenu, setShowAttachmentMenu] = useState(false);
  const [showTemplatePicker, setShowTemplatePicker] = useState(false);
const [templates, setTemplates] = useState<any[]>([]);


  const [activeTab, setActiveTab] = useState<
    "new" | "active" | "unassigned" | "all"
  >("all");
  const [isMobileListOpen, setIsMobileListOpen] = useState(true); // ✅ For mobile responsiveness
  const filteredConversations = conversations.filter((c) => {
    // 1️⃣ TAB FILTER
    if (activeTab === "new" && (c.unreadCount ?? 0) === 0) return false;
    if (activeTab === "active" && c.status !== "ACTIVE") return false;
    if (activeTab === "unassigned" && c.assignedTo) return false;

    // 2️⃣ PHONE SEARCH FILTER
    if (searchPhone) {
      const phone = (c.phoneNumber || "").replace(/\D/g, "");
      if (!phone.includes(searchPhone)) return false;
    }

    return true;
  });

  const selectedRef = useRef<any>(selected);
  const socketRef = useRef<Socket | null>(null);
  const joinedRoomRef = useRef<string | null>(null); // <-- ADD THIS
  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const [previewImage, setPreviewImage] = useState<string | null>(null);
  const [previewFilename, setPreviewFilename] = useState<string | null>(null);

  const inboundTypingTimerRef = useRef<ReturnType<typeof setTimeout> | null>(
    null,
  );
  const outboundTypingTimerRef = useRef<ReturnType<typeof setTimeout> | null>(
    null,
  );
  const sidebarTypingTimerRefs = useRef<
    Record<string, ReturnType<typeof setTimeout> | null>
  >({});

  const emojiRef = useRef<HTMLDivElement | null>(null);
  const [showNewConversationModal, setShowNewConversationModal] =
    useState(false);
  const [newChannel, setNewChannel] = useState("WhatsApp");
  const [newPhone, setNewPhone] = useState("");
  const [newName, setNewName] = useState("");

useEffect(() => {
  if (!selectedTenant?.id) return;

  api.get(`/template-db/business/${selectedTenant.id}`)
    .then((res) => {
      console.log("PRESALES Templates:", res.data);
      setTemplates(res.data?.data || res.data || []);
    })
    .catch((err) => {
      console.log("TEMPLATE ERROR:", err.response);
      toast.error("Failed to load templates");
    });
}, [selectedTenant?.id]);






  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (
        emojiRef.current &&
        !emojiRef.current.contains(event.target as Node)
      ) {
        setShowEmojiPicker(false);
      }
    }

    document.addEventListener("mousedown", handleClickOutside);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, []);

  useEffect(() => {
    selectedRef.current = selected;
  }, [selected]);

  const scrollToBottom = () => {
    requestAnimationFrame(() => {
      messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
    });
  };

  useLayoutEffect(() => {
    // first scroll after DOM renders
    scrollToBottom();

    // second scroll after media fully loads
    const timer = setTimeout(() => scrollToBottom(), 150);

    return () => clearTimeout(timer);
  }, [messages]);

  useEffect(() => {
    // Sync agentId from Auth Store user if available
    const authUser = useAuthStore.getState().user;
    if (authUser?.id) {
      setAgentId(authUser.id);
    } else {
      const stored = localStorage.getItem("agentId");
      if (stored) setAgentId(stored);
      else {
        const newAgent = "agent_123";
        localStorage.setItem("agentId", newAgent);
        setAgentId(newAgent);
      }
    }
  }, []);

  useEffect(() => {
    if (typeof window !== "undefined" && "Notification" in window) {
      Notification.requestPermission().catch(() => {});
    }
  }, []);

  const attachmentRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (
        attachmentRef.current &&
        !attachmentRef.current.contains(event.target as Node)
      ) {
        setShowAttachmentMenu(false);
      }
    }

    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  // ---------- socket setup ----------
  useEffect(() => {
    if (socketRef.current && socketRef.current.connected) return;
    const s = io("wss://dev-wa-api.nibavlifts.com", {
      transports: ["websocket", "polling"],
    });

    socketRef.current = s;

    console.log("🧩 Connecting socket...");

    s.on("connect", () => {
      console.log("✅ Socket connected:", s.id);

      // 👉 CHANGE 4: Rejoin only the active conversation once
      const toJoin = selectedRef.current?.id;
      if (toJoin && joinedRoomRef.current !== toJoin) {
        s.emit("joinConversation", { conversationId: toJoin });
        joinedRoomRef.current = toJoin;
      }

      const tId = useTenantStore.getState().selectedTenant?.id;
      if (tId) {
        s.emit("joinTenant", { tenantId: tId });
        console.log("🏢 Socket: Joined tenant room", tId);
      }
    });

    s.on("disconnect", () => console.log("❌ Socket disconnected"));

    // NEW MESSAGE HANDLER with fast fake typing for inbound
    const handleNewMessage = async (data: any) => {
      console.log("🧩 Socket: New Message Received", data);
      const conversationId = data?.conversationId;
      const message = data?.message;
      if (!conversationId || !message) return;

      const isInbound = message.direction === "INBOUND";
      const phone = message.phoneNumber;
      const messageTs = message.createdAt || new Date().toISOString();

      // FAST fake typing (show instantly for 300ms, then message appears)
      if (isInbound) {
        setConversations((prev) =>
          prev.map((c) =>
            c.id === conversationId ? { ...c, isTyping: true } : c,
          ),
        );

        if (selectedRef.current?.id === conversationId) {
          setTyping(true);
        }

        setTimeout(() => {
          setTyping(false);
          setConversations((prev) =>
            prev.map((c) =>
              c.id === conversationId ? { ...c, isTyping: false } : c,
            ),
          );
        }, 300);
      }

      // Add message to chat window (only if currently selected)
      setMessages((prev) => {
        if (selectedRef.current?.id !== conversationId) return prev;
        if (message?.id && prev.some((m) => m.id === message.id)) return prev;
        return [...prev, message];
      });

      let shouldIncreaseUnread = false;

      // Update conversation list
      setConversations((prev) => {
        const index = prev.findIndex((c) => c.id === conversationId);
        const isActive = selectedRef.current?.id === conversationId;

        if (index === -1) {
          // Conversation not yet in sidebar → ignore
          return prev;
        }

        const updated = {
          ...prev[index],
          lastMessage: cleanMessage(message.content),

          lastMessageTime: messageTs,
          unreadCount:
            isInbound && !isActive
              ? (prev[index].unreadCount ?? 0) + 1
              : prev[index].unreadCount,
          isTyping: false,
        };

        const newList = [...prev];
        newList.splice(index, 1); // remove old position
        return [updated, ...newList];
      });

      if (shouldIncreaseUnread) {
        setUnreadTotal((prev) => {
          const total = prev + 1;
          document.title = `(${total}) New Messages`;
          return total;
        });
      }

      if (selectedRef.current?.id === conversationId) scrollToBottom();
    };

    // typing handler — agent typing events (senderId required)
    const handleTyping = (data: any) => {
      const { conversationId, typing: isTyping, senderId } = data;
      if (!conversationId) return;

      // ignore if typing is from me (agent)
      if (senderId && senderId === agentId) return;

      setConversations((prev) =>
        prev.map((c) =>
          c.id === conversationId ? { ...c, isTyping: isTyping } : c,
        ),
      );

      if (sidebarTypingTimerRefs.current[conversationId]) {
        clearTimeout(sidebarTypingTimerRefs.current[conversationId]!);
      }

      sidebarTypingTimerRefs.current[conversationId] = setTimeout(() => {
        setConversations((prev) =>
          prev.map((c) =>
            c.id === conversationId ? { ...c, isTyping: false } : c,
          ),
        );
      }, 2500);

      if (selectedRef.current?.id === conversationId) {
        if (isTyping) {
          setTyping(true);

          if (inboundTypingTimerRef.current)
            clearTimeout(inboundTypingTimerRef.current);

          inboundTypingTimerRef.current = setTimeout(() => {
            setTyping(false);
            inboundTypingTimerRef.current = null;
          }, 1800);
        } else {
          setTyping(false);
        }
      }
    };

    const handleStatusUpdate = (data: any) => {
      const { messageId, status } = data;
      if (!messageId) return;
      setMessages((prev) =>
        prev.map((m) => (m.id === messageId ? { ...m, status } : m)),
      );
    };

    s.on("newMessage", handleNewMessage);
    s.on("typing", handleTyping);
    s.on("statusUpdate", handleStatusUpdate);

    return () => {
      s.off("newMessage", handleNewMessage);
      s.off("typing", handleTyping);
      s.off("statusUpdate", handleStatusUpdate);
      s.disconnect();
      socketRef.current = null;
    };
  }, [agentId]);

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  useEffect(() => {
    if (!selectedTenant?.id) return;

    (async () => {
      try {
        const data = await getConversations(selectedTenant.id);
        const deduped = dedupeConversations(data);

        const sorted = deduped.sort(
          (a, b) =>
            new Date(b.lastMessageTime || b.updatedAt).getTime() -
            new Date(a.lastMessageTime || a.updatedAt).getTime(),
        );

        setConversations(sorted);

        // ✅ DO NOT override selected if already exists
        setSelected((prev: any | null) => prev ?? sorted[0] ?? null);
      } catch (err) {
        console.error("Failed to load conversations:", err);
      }
    })();
  }, [selectedTenant?.id, reloadConversations]);

  // RESET UI WHEN TENANT CHANGES
  useEffect(() => {
    if (!selectedTenant?.id) return;

    setSelected(null);
    setMessages([]);
    setConversations([]);
    setIsMobileListOpen(true); // ✅ Reset to list view on mobile

    if (selectedTenant?.id) {
      socketRef.current?.emit("joinTenant", { tenantId: selectedTenant.id });
      console.log("🏢 Socket: Joined tenant room on switch", selectedTenant.id);
    }
  }, [selectedTenant?.id]);

  useEffect(() => {
    if (showPreviewModal) {
      setShowAttachmentMenu(false);
    }
  }, [showPreviewModal]);

  useEffect(() => {
    if (!selected?.id) return;

    socketRef.current?.emit("joinConversation", {
      conversationId: selected.id,
    });

    (async () => {
      try {
        const msgs = await getMessages(selected.id);
        const processed = msgs
          .map((m: any) => {
            if (
              typeof m.content === "string" &&
              m.content.startsWith("/uploads/")
            ) {
              const url = m.content.toLowerCase();

              let mediaType = "document";
              if (url.match(/\.(png|jpg|jpeg|gif|webp)$/)) mediaType = "image";
              else if (url.match(/\.(mp4|mov|avi|mkv|webm)$/))
                mediaType = "video";
              else if (url.match(/\.(mp3|wav|ogg)$/)) mediaType = "audio";

              return {
                ...m,
                mediaUrl: m.content,
                mediaType,
                filename: m.content.split("/").pop(),
                content: "", // empty text so UI does not render the path string
              };
            }

            return m;
          })
          .sort(
            (a: any, b: any) =>
              new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime(),
          );

        setMessages(processed);

        scrollToBottom();

        setConversations((prev) =>
          prev.map((c) =>
            c.id === selected.id
              ? { ...c, unreadCount: 0, isTyping: false }
              : c,
          ),
        );

        setUnreadTotal(0);
      } catch (err) {
        console.error("Failed to load messages:", err);
      }
    })();
  }, [selected]);

  // ---------------- file helpers ----------------
  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0];
    if (!f) return;

    // ✅ outbound upload validation only
    if (f.type.startsWith("image/")) {
      if (!["image/jpeg", "image/png"].includes(f.type)) {
        toast.error("Only JPG or PNG images are allowed for sending.");
        e.target.value = "";
        return;
      }
    }

    if (f.type.startsWith("video/")) {
      if (!["video/mp4", "video/3gpp"].includes(f.type)) {
        toast.error("Only MP4 or 3GPP videos are allowed.");
        e.target.value = "";
        return;
      }
    }

    setFile(f);
    const url = URL.createObjectURL(f);
    setPreviewUrl(url);
    setShowPreviewModal(true);
  }

  function clearFile() {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setPreviewUrl(null);
    setFile(null);
  }

  async function startConversation() {
    if (!newPhone.trim()) return;

    const body = {
      phoneNumber: newPhone,
      customerName: newName || null,
      businessId: selectedTenant?.id,
      status: "OPEN",
    };

    try {
      const res = await api.post(`${BASE_URL}/conversations`, body, {
        headers: {
          "Content-Type": "application/json",
        },
      });

      const raw = res.data;

      const newConv = {
        ...raw,
        phoneNumber: raw.phoneNumber || raw.phone || raw.customerId,
      };

      setShowNewConversationModal(false);
      setNewPhone("");
      setNewName("");

      // 🔥 trigger re-fetch from backend
      setReloadConversations((prev) => prev + 1);

      // optional: optimistically select
      setSelected(newConv);

      // Close modal
      setShowNewConversationModal(false);

      // Reset fields
      setNewPhone("");
      setNewName("");
    } catch (err: any) {
      toast.error(parseAxiosError(err));
    }
  }

  // send message (supports file upload)
  // send message (supports file upload)

  async function handleSend() {
    if ((!text.trim() && !file) || !selected || !agentId) return;

    if (!selected.phoneNumber) {
      toast.warning("Phone number is missing for this conversation.");
      return;
    }

    setUploading(true);

    let mediaId: string | null = null;
    let mediaUrl: string | null = null;
    let mediaType: "image" | "video" | "audio" | "document" | null = null;
    let filename: string | null = null;

    try {
      // ===============================
      // 1️⃣ Upload to your server
      // ===============================
      if (file) {
        const form = new FormData();
        form.append("file", file);

        const uploadRes = await api.post(`${BASE_URL}/uploads`, form, {
          headers: { "Content-Type": "multipart/form-data" },
        });

        const uploaded = uploadRes.data.file;

        // ✅ ORIGINAL FILE NAME
        filename = uploaded.originalName;

        // ===============================
        // 2️⃣ Upload to WhatsApp
        // ===============================
        const waRes = await api.post(
          `${BASE_URL}/uploads/whatsapp-media`,
          {
            businessId: selected.businessId,
            filePath: uploaded.serverUrl,
            mimeType: uploaded.mimetype,
          },
          {
            headers: { "Content-Type": "application/json" },
          },
        );

        mediaUrl = uploaded.serverUrl;
        mediaId = waRes.data.mediaId;

        // ✅ WhatsApp media mapping
        if (uploaded.mimetype.startsWith("image/")) {
          mediaType = "image";
        } else if (uploaded.mimetype.startsWith("video/")) {
          mediaType = "video";
        } else if (
          uploaded.mimetype === "audio/ogg" ||
          uploaded.mimetype === "audio/mpeg"
        ) {
          mediaType = "audio";
        } else {
          mediaType = "document";
        }
      }

      // ===============================
      // 3️⃣ Send WhatsApp (Encrypted)
      // ===============================
      const payload = {
        to: selected.phoneNumber,
        bodyText: text || "",
        businessId: selected.businessId,
        mediaUrl,
        mediaId,
        mediaType,
        filename,
        senderId: agentId,
      };

      const encrypted = await encryptPayload(JSON.stringify(payload));

      const res = await api.post(`${BASE_URL}/sendWhatsapp`, {
        payload: encrypted,
      });

      if (res.data?.success && res.data?.message) {
        const newMsg = res.data.message;

        // 1️⃣ Add to messages list immediately
        setMessages((prev) => {
          if (prev.some((m) => m.id === newMsg.id)) return prev;
          return [...prev, newMsg];
        });

        // 2️⃣ Update conversation list (last message)
        setConversations((prev) => {
          const index = prev.findIndex((c) => c.id === selected.id);
          if (index === -1) return prev;

          const updated = {
            ...prev[index],
            lastMessage: cleanMessage(newMsg.content),
            lastMessageTime: newMsg.createdAt,
            isTyping: false,
          };

          const newList = [...prev];
          newList.splice(index, 1);
          return [updated, ...newList];
        });

        scrollToBottom();
      }

      // ===============================
      // 4️⃣ Clear UI
      // ===============================
      setText("");
      clearFile();
    } catch (err: any) {
      toast.error(parseAxiosError(err));
    } finally {
      setUploading(false);
    }
  }

async function sendTemplate(templateId: string) {
  if (!selected || !agentId) return;

  try {
    const template = templates.find(t => t.id === templateId);

    let customComponents: any[] = [];

    // 🔥 Check if template has HEADER media
    const header = template?.components?.find(
      (c: any) => c.type === "HEADER"
    );

    if (
      header &&
      header.format !== "TEXT" &&
      template.sendMediaId
    ) {
      customComponents.push({
        type: "header",
        parameters: [
          {
            type: header.format.toLowerCase(),
            [header.format.toLowerCase()]: {
              id: template.sendMediaId,
            },
          },
        ],
      });
    }

    const res = await api.post(`${BASE_URL}/sendWhatsapp/template`, {
      to: selected.phoneNumber,
      templateId,
      businessId: selected.businessId,
      contact: {
        firstName: selected.customerName || "",
        phone: selected.phoneNumber,
      },
      senderId: agentId,
      customComponents, // 👈 IMPORTANT
    });

    if (res.data?.message) {
      setMessages((prev) => [...prev, res.data.message]);
    }

    setShowTemplatePicker(false);
  } catch (err: any) {
    toast.error(parseAxiosError(err));
  }
}



  function handleTypingChange(e: React.ChangeEvent<HTMLInputElement>) {
    const val = e.target.value;
    setText(val);

    if (!selected?.id || !socketRef.current || !agentId) return;

    socketRef.current.emit("typing", {
      conversationId: selected.id,
      typing: true,
      senderId: agentId,
    });

    if (outboundTypingTimerRef.current)
      clearTimeout(outboundTypingTimerRef.current);

    outboundTypingTimerRef.current = setTimeout(() => {
      socketRef.current?.emit("typing", {
        conversationId: selected.id,
        typing: false,
        senderId: agentId,
      });
      outboundTypingTimerRef.current = null;
    }, 1000);
  }
  function cleanMessage(content?: string) {
    if (!content) return "";

    // remove HTML tags
    return content
      .replace(/<!--[\s\S]*?-->/g, "") // remove comments
      .replace(/<[^>]*>/g, "") // remove tags
      .trim();
  }

  function handleSelect(conv: any) {
    setSelected(conv);
    setTyping(false);
    setIsMobileListOpen(false); // ✅ Close list on mobile when selected

    joinedRoomRef.current = conv.id; // ✅ ADD THIS

    setConversations((prev) =>
      prev.map((c) => (c.id === conv.id ? { ...c, unreadCount: 0 } : c)),
    );

    setUnreadTotal(0);

    socketRef.current?.emit("joinConversation", {
      conversationId: conv.id,
    });
  }

  return (
    <main className="h-screen flex bg-[#0B1220] text-gray-200 font-sans overflow-hidden">
      <aside
        className={`
        ${isMobileListOpen ? "flex w-full" : "hidden"} 
        md:flex md:w-80 border-r border-slate-700 bg-[#111827] flex-col
      `}
      >
        <div className="p-4 border-b border-slate-700 bg-[#0F172A]">
          <div className="flex items-center justify-between mb-3">
            <h2 className="font-semibold text-lg text-white">
              {selectedTenant?.name || "Chats"}
            </h2>
            {/* Start New Conversation Button */}
            <div className="flex items-center justify-between mt-3 px-2">
              <button
                title="Start New Conversation"
                onClick={() => setShowNewConversationModal(true)}
                className="bg-gray-600 hover:bg-blue-700 text-white rounded-full p-2 shadow-md"
              >
                +
              </button>
            </div>
          </div>

          {/* --- TAB HEADER --- */}
          <div className="grid grid-cols-3 text-sm font-medium text-gray-400">
            <button
              onClick={() => setActiveTab("new")}
              className={`${
                activeTab === "new"
                  ? "text-blue-400 border-b-2 border-blue-500"
                  : ""
              }`}
            >
              New (
              {conversations.filter((c) => (c.unreadCount ?? 0) > 0).length})
            </button>

            <button
              onClick={() => setActiveTab("active")}
              className={`${
                activeTab === "active"
                  ? "text-white border-b-2 border-purple-500"
                  : ""
              }`}
            >
              Active (
              {conversations.filter((c) => c.status === "ACTIVE").length})
            </button>

            {/* <button
              onClick={() => setActiveTab("unassigned")}
              className={`${
                activeTab === "unassigned"
                  ? "text-white border-b-2 border-purple-500"
                  : ""
              }`}
            >
              Unassigned ({conversations.filter((c) => !c.assignedTo).length})
            </button> */}

            <button
              onClick={() => setActiveTab("all")}
              className={`${
                activeTab === "all"
                  ? "text-white border-b-2 border-purple-500"
                  : ""
              }`}
            >
              All ({conversations.length})
            </button>
          </div>
          <div className="relative mt-3 px-1">
            {/* Search Icon */}
            <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400">
              🔍
            </span>

            <input
              type="text"
              value={searchPhone}
              onChange={(e) => {
                const digits = e.target.value.replace(/\D/g, "");
                setSearchPhone(digits);
              }}
              placeholder="Search by phone number"
              className="w-full rounded-full bg-[#1E293B] text-white text-sm
               pl-9 pr-9 py-2 placeholder-gray-400
               outline-none focus:ring-2 focus:ring-blue-500"
            />

            {/* Clear Button */}
            {searchPhone && (
              <button
                onClick={() => setSearchPhone("")}
                className="absolute right-3 top-1/2 -translate-y-1/2
                 text-gray-400 hover:text-white"
              >
                ✕
              </button>
            )}
          </div>
        </div>

        <div className="flex-1 overflow-y-auto">
          {filteredConversations.map((conv) => (
            <div
              key={conv.id}
              onClick={() => handleSelect(conv)}
              className={`px-4 py-3 cursor-pointer flex items-center gap-3
              hover:bg-[#1E293B] rounded-lg mx-2 my-1 ${
                selected?.id === conv.id ? "bg-[#27375c]" : ""
              }`}
            >
              <div className="w-10 h-10 rounded-full bg-gray-600 text-white flex items-center justify-center font-bold">
                {(() => {
                  if (conv.customerName && !conv.customerName.startsWith("+")) {
                    return conv.customerName.charAt(0).toUpperCase();
                  }

                  const digits = displayPhone(conv.phoneNumber).replace(
                    /\D/g,
                    "",
                  );

                  // remove country code 91
                  const local = digits.startsWith("91")
                    ? digits.slice(2)
                    : digits;

                  // show first number after 91
                  return local.charAt(0) || "?";
                })()}
              </div>

              <div className="flex-1 min-w-0">
                <div className="flex justify-between items-center">
                  <span className="font-semibold text-sm text-white truncate">
                    {conv.customerName || displayPhone(conv.phoneNumber)}
                  </span>
                  {conv.lastMessageTime && (
                    <span className="text-xs text-gray-400">
                      {new Date(conv.lastMessageTime).toLocaleTimeString([], {
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </span>
                  )}
                </div>

                {conv.opportunityId && (
                  <div className="text-[10px] text-purple-400 font-medium">
                    ID: {conv.opportunityId}
                  </div>
                )}

                <div className="text-sm text-gray-400 truncate">
                  {conv.isTyping ? (
                    <span className="text-green-400 italic animate-pulse">
                      typing...
                    </span>
                  ) : conv.lastMessage?.startsWith("/uploads/") ? (
                    <>
                      {conv.lastMessage.match(/\.(png|jpg|jpeg|gif|webp)$/i)
                        ? "📷 Photo"
                        : conv.lastMessage.match(/\.(mp4|mov|avi|mkv)$/i)
                          ? "🎥 Video"
                          : conv.lastMessage.match(/\.(mp3|wav|ogg)$/i)
                            ? "🔊 Audio"
                            : conv.lastMessage.match(
                                  /\.(pdf|doc|docx|xls|xlsx|ppt|pptx|txt|csv|zip)$/i,
                                )
                              ? "📄 Document"
                              : "📁 File"}
                    </>
                  ) : (
                    cleanMessage(conv.lastMessage)
                  )}
                </div>
              </div>

              {conv.unreadCount > 0 && (
                <span className="bg-gray-600 text-white text-xs px-2 py-1 rounded-full">
                  {conv.unreadCount}
                </span>
              )}
            </div>
          ))}
        </div>
      </aside>

      <section
        className={`
        ${!isMobileListOpen ? "flex" : "hidden"} 
        md:flex flex-1 flex flex-col bg-[#121212]
      `}
      >
        {selected ? (
          <>
            <header className="p-3 md:p-4 border-b border-slate-700 bg-[#0F172A] flex items-center gap-3">
              {/* Back Button for Mobile */}
              <button
                onClick={() => setIsMobileListOpen(true)}
                className="md:hidden p-2 -ml-2 text-gray-400 hover:text-white"
              >
                <svg
                  width="24"
                  height="24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.5"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M15 19l-7-7 7-7"
                  />
                </svg>
              </button>

              <div className="flex-1 min-w-0">
                <div className="font-semibold text-white text-base truncate">
                  {selected.opportunityName || selected.customerName}
                </div>
                <div className="flex flex-wrap gap-2 text-xs text-gray-400 mt-1">
                  {selected.opportunityId && (
                    <span className="text-purple-400 font-medium">
                      Opp ID: {selected.opportunityId}
                    </span>
                  )}
                  <span>•</span>
                  <span>Assigned to: {selected.assignedAgent || agentId}</span>
                </div>
                {typing && (
                  <div className="text-xs text-green-400 mt-1 animate-pulse">
                    Typing...
                  </div>
                )}
              </div>
            </header>

           <div className="flex-1 p-4 pb-32 overflow-y-auto flex flex-col space-y-3">
  {messages.map((m, i) => (
    <div
      key={m.id || i}
      className={`flex ${
        m.direction === "OUTBOUND" ? "justify-end" : "justify-start"
      }`}
    >
      <div
        className={`max-w-[70%] px-4 py-2 rounded-2xl text-sm shadow-md ${
          m.direction === "OUTBOUND"
            ? "bg-gray-600 text-white rounded-br-none"
            : "bg-[#2A2A2A] text-gray-100 rounded-bl-none"
        }`}
      >
        {/* 📍 LOCATION MESSAGE — INBOUND ONLY */}
        {m.direction === "INBOUND" &&
          m.mediaType === "location" &&
          typeof m.latitude === "number" &&
          typeof m.longitude === "number" && (
            <a
              href={`https://www.google.com/maps?q=${m.latitude},${m.longitude}`}
              target="_blank"
              rel="noreferrer"
              className="block rounded-xl overflow-hidden border border-slate-700 bg-[#1e293b] hover:bg-[#334155] transition mb-1 min-w-[240px]"
            >
              <img
                src={`https://maps.googleapis.com/maps/api/staticmap?center=${m.latitude},${m.longitude}&zoom=16&size=400x200&markers=color:red%7C${m.latitude},${m.longitude}`}
                className="w-full h-[160px] object-cover"
                alt="Location"
              />

              <div className="p-3">
                <div className="font-medium text-white text-sm">
                  {m.locationName || "Shared Location"}
                </div>

                {m.locationAddress && (
                  <div className="text-xs text-gray-400 mt-1">
                    {m.locationAddress}
                  </div>
                )}
              </div>
            </a>
          )}

        {/* Media + Caption */}
        {m.mediaUrl && (
          <>
            {m.mediaType === "image" && (
  <img
    src={
      fixUrl(
        m.mediaUrl ||
        (m.mediaId
          ? `${process.env.NEXT_PUBLIC_API_URL?.replace("/api","")}/uploads/whatsapp-media/${m.mediaId}`
          : "")
      )
    }
    alt={m.filename}
    className="rounded-lg w-full max-w-[260px] cursor-pointer hover:opacity-80 transition"
    onClick={() => {
      const imgSrc =
        fixUrl(
          m.mediaUrl ||
          (m.mediaId
            ? `${process.env.NEXT_PUBLIC_API_URL?.replace("/api","")}/uploads/whatsapp-media/${m.mediaId}`
            : "")
        );

      setPreviewImage(imgSrc);
      setPreviewFilename(m.filename);
    }}
  />
)}


            {m.mediaType === "video" && (
              <video
                controls
                src={fixUrl(m.mediaUrl)}
                className="rounded-lg max-w-full mb-1"
              />
            )}

            {m.mediaType === "audio" && (
              <WhatsAppAudio
                src={fixUrl(m.mediaUrl)}
                isInbound={m.direction === "INBOUND"}
              />
            )}

            {m.mediaType === "document" && (
              <a
                href={fixUrl(m.mediaUrl)}
                target="_blank"
                rel="noreferrer"
                className="flex items-center gap-3 bg-[#1e293b] hover:bg-[#334155] px-4 py-3 rounded-xl text-sm border border-slate-700 transition-colors group mb-1 min-w-[240px]"
              >
                <div className="w-12 h-12 flex items-center justify-center bg-slate-800 rounded-lg text-2xl group-hover:scale-110 transition-transform">
                  {getFileIcon(m.filename || m.mediaUrl || "")}
                </div>

                <div className="flex flex-col flex-1 overflow-hidden">
                  <span className="text-gray-100 font-medium truncate">
                    {m.filename || "Document"}
                  </span>
                  <span className="text-xs text-gray-400">
                    {m.filename?.split(".").pop()?.toUpperCase() || "FILE"} • Tap
                    to Download
                  </span>
                </div>
              </a>
            )}
          </>
        )}

        {/* Caption below media */}
        {m.content && (
          <div
            className="mt-1 text-sm"
            dangerouslySetInnerHTML={{ __html: m.content }}
          ></div>
        )}

        {/* Time */}
        <div className="text-[10px] opacity-70 text-right mt-1">
          {m.createdAt &&
            new Date(m.createdAt).toLocaleTimeString([], {
              hour: "2-digit",
              minute: "2-digit",
            })}
        </div>
      </div>
    </div>
  ))}
  <div ref={messagesEndRef} />
</div>


            {previewImage && (
              <div className="fixed inset-0 z-[9999] bg-black bg-opacity-95 flex flex-col">
                {/* HEADER */}
                <div className="flex items-center justify-between p-4 text-white">
                  <button
                    onClick={() => setPreviewImage(null)}
                    className="text-xl"
                  >
                    ✕
                  </button>

                  <span className="text-sm opacity-80 truncate">
                    {previewFilename}
                  </span>

                  {/* DOWNLOAD */}
                  <a
                    href={previewImage}
                    download
                    target="_blank"
                    rel="noreferrer"
                    className="text-sm underline"
                  >
                    Download
                  </a>
                </div>

                {/* IMAGE */}
                <div className="flex-1 flex items-center justify-center">
                  <img
                    src={previewImage}
                    className="max-h-[90vh] max-w-[95vw] object-contain"
                  />
                </div>
              </div>
            )}

            {/* ===== FULL SCREEN PREVIEW MODAL ===== */}
            {file && previewUrl && showPreviewModal && (
              <div className="fixed inset-0 bg-black bg-opacity-90 z-50 flex flex-col p-4">
                {/* header */}
                <div className="flex justify-between items-center text-white text-lg mb-4">
                  <button
                    onClick={() => {
                      clearFile();
                      setShowPreviewModal(false);
                    }}
                  >
                    ✖
                  </button>
                  <span className="text-sm opacity-70">{file.name}</span>
                  <span></span>
                </div>

                {/* Center Preview */}
                <div className="flex-1 flex items-center justify-center">
                  {file.type.startsWith("image/") ? (
                    <img
                      src={previewUrl}
                      className="max-h-[75vh] object-contain rounded-lg"
                    />
                  ) : file.type.startsWith("video/") ? (
                    <video
                      src={previewUrl}
                      controls
                      className="max-h-[75vh] rounded-lg"
                    />
                  ) : (
                    <div className="text-center text-gray-300">
                      <div className="text-7xl mb-4">📄</div>
                      <p>No Preview Available</p>
                    </div>
                  )}
                </div>

                {/* Caption input */}
                <div className="flex items-center bg-[#1F2937] rounded-full px-4 py-3">
                  <input
                    value={text}
                    onChange={(e) => setText(e.target.value)}
                    className="flex-1 bg-transparent outline-none text-white text-sm"
                    placeholder="Type a message"
                  />
                </div>

                {/* SEND BUTTON */}
                <div className="flex justify-end mt-4">
                  <button
                    onClick={handleSend}
                    className="bg-green-600 hover:bg-green-700 text-white rounded-full p-4"
                  >
                    <svg
                      width="28"
                      height="28"
                      fill="currentColor"
                      viewBox="0 0 24 24"
                    >
                      <path d="M2 21l21-9L2 3v7l15 2-15 2v7z" />
                    </svg>
                  </button>
                </div>
              </div>
            )}

            {/* ===== BOTTOM INPUT BAR ===== */}
            <div className="p-4 border-t border-slate-700 bg-[#0F172A] relative">
              <div className="flex items-center bg-[#2A2A2A] rounded-full px-4 py-2 gap-3 relative">
                {/* Emoji button */}
                <button
                  className="text-white hover:text-green-400 flex-shrink-0"
                  onClick={() => setShowEmojiPicker(!showEmojiPicker)}
                >
                  <svg
                    width="24"
                    height="24"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.2"
                  >
                    <circle cx="12" cy="12" r="10" />
                    <path d="M8 15s1.5 2 4 2 4-2 4-2" />
                    <path d="M9 9h.01" />
                    <path d="M15 9h.01" />
                  </svg>
                </button>

                {/* Input */}
                <input
                  value={text}
                  onChange={handleTypingChange}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      handleSend();
                    }
                  }}
                  placeholder="Type a message"
                  className="flex-1 bg-transparent text-white outline-none text-sm"
                />
                {/* TEMPLATE BUTTON */}
<button
  onClick={() => setShowTemplatePicker(true)}
  className="text-white hover:text-purple-400 flex-shrink-0"
  title="Send Template"
>
  {/* template icon */}
  <svg width="24" height="24" fill="none" stroke="currentColor" strokeWidth="2">
    <rect x="3" y="4" width="18" height="16" rx="2"/>
    <path d="M7 8h10M7 12h6M7 16h8"/>
  </svg>
</button>

                {/* Attachment button */}
                <button
                  onClick={() => setShowAttachmentMenu(!showAttachmentMenu)}
                  className="text-white hover:text-green-400 relative"
                >
                  <svg
                    width="26"
                    height="26"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.2"
                  >
                    <path d="M21.44 11.05L12.5 20.5a5 5 0 1 1-7.07-7.07L13 5" />
                  </svg>
                </button>

                {showAttachmentMenu && (
                  <div
                    id="wa-menu"
                    ref={attachmentRef}
                    className="
  absolute
  bottom-full
  right-4
  mb-4
  z-50
  flex
  flex-col
  gap-3
  animate-slide-up
"
                  >
                    {/* DOCUMENT */}
                    <label
                      htmlFor="attach-doc"
                      className="flex items-center gap-3 cursor-pointer"
                    >
                      <div className="w-12 h-12 rounded-full bg-[#8e66ff] flex items-center justify-center shadow-md">
                        <svg
                          fill="white"
                          width="26"
                          height="26"
                          viewBox="0 0 24 24"
                        >
                          <path
                            d="M14 2H6a2 2 0 0 0-2 2v16c0 1.1.9 2 2 2h12a2 
          2 0 0 0 2-2V8l-6-6zM14 9V3.5L18.5 8H15a1 1 
          0 0 1-1-1z"
                          />
                        </svg>
                      </div>
                      <span className="text-white text-[15px]">Document</span>
                    </label>
                    <input
                      id="attach-doc"
                      type="file"
                      accept=".pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.txt,.csv,.zip"
                      className="hidden"
                      onChange={handleFileChange}
                    />

                    {/* CAMERA */}
                    {/* <label
                      htmlFor="attach-camera"
                      className="flex items-center gap-3 cursor-pointer"
                    >
                      <div className="w-12 h-12 rounded-full bg-[#ff5364] flex items-center justify-center shadow-md">
                        <svg
                          fill="white"
                          width="26"
                          height="26"
                          viewBox="0 0 24 24"
                        >
                          <path
                            d="M12 17a4 4 0 1 0 0-8 4 4 0 0 0 0 8zm5-11h-1.2L14 4H10L8.2 6H7a3 3 0 
          0 0-3 3v8a3 3 0 0 0 3 3h10a3 3 0 0 0 3-3V9a3 3 0 
          0 0-3-3z"
                          />
                        </svg>
                      </div>
                      <span className="text-white text-[15px]">Camera</span>
                    </label>
                    <input
                      id="attach-camera"
                      type="file"
                      accept="image/*"
                      capture="environment"
                      className="hidden"
                      onChange={handleFileChange}
                    /> */}

                    {/* PHOTOS & VIDEOS */}
                    <label
                      htmlFor="attach-media"
                      className="flex items-center gap-3 cursor-pointer"
                    >
                      <div className="w-12 h-12 rounded-full bg-[#00a884] flex items-center justify-center shadow-md">
                        <svg
                          fill="white"
                          width="26"
                          height="26"
                          viewBox="0 0 24 24"
                        >
                          <path
                            d="M21 19V5a2 2 0 0 0-2-2H5a2 2 0 
          0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 
          0 0 0 2-2zM8.5 12.5l2 2.5 3-4 4.5 6H6l2.5-4.5z"
                          />
                        </svg>
                      </div>
                      <span className="text-white text-[15px]">
                        Photos & Videos
                      </span>
                    </label>
                    <input
                      id="attach-media"
                      type="file"
                      accept="image/jpeg,image/png,video/mp4,video/3gpp"
                      className="hidden"
                      onChange={handleFileChange}
                    />

                    {/* AUDIO */}
                    <label
                      htmlFor="attach-audio"
                      className="flex items-center gap-3 cursor-pointer"
                    >
                      <div className="w-12 h-12 rounded-full bg-[#ffbc38] flex items-center justify-center shadow-md">
                        <svg
                          fill="white"
                          width="26"
                          height="26"
                          viewBox="0 0 24 24"
                        >
                          <path
                            d="M12 3v10.55A4 4 0 1 0 14 
          17V7h4V3h-6z"
                          />
                        </svg>
                      </div>
                      <span className="text-white text-[15px]">Audio</span>
                    </label>
                    <input
                      id="attach-audio"
                      type="file"
                      accept="audio/*"
                      className="hidden"
                      onChange={handleFileChange}
                    />

                    {/* CONTACT */}
                    {/* <div className="flex items-center gap-3 cursor-pointer">
                      <div className="w-12 h-12 rounded-full bg-[#00a7f7] flex items-center justify-center shadow-md">
                        <svg
                          fill="white"
                          width="26"
                          height="26"
                          viewBox="0 0 24 24"
                        >
                          <path
                            d="M12 12a5 5 0 1 0-5-5 5 
          5 0 0 0 5 5zm0 2c-3.33 0-10 1.67-10 
          5v3h20v-3c0-3.33-6.67-5-10-5z"
                          />
                        </svg>
                      </div>
                      <span className="text-white text-[15px]">Contact</span>
                    </div> */}
                  </div>
                )}

                {/* Send icon when typing */}
                {text && (
                  <button
                    onClick={handleSend}
                    className="text-green-500 hover:text-green-600 font-semibold"
                  >
                    Send
                  </button>
                )}

                {/* Emoji Picker popup */}
                {showEmojiPicker && (
                  <div
                    ref={emojiRef}
                    className="absolute bottom-20 left-10 z-50"
                  >
                    <EmojiPicker
                      theme={Theme.DARK}
                      onEmojiClick={(emojiData: any) =>
                        setText((prev) => prev + emojiData.emoji)
                      }
                    />
                  </div>
                )}
              </div>
            </div>
          </>
        ) : (
          <div className="flex-1 flex items-center justify-center text-gray-500">
            Select a conversation to start chatting
          </div>
        )}
      </section>
      {/* ================= NEW CONVERSATION MODAL ================= */}
      {showNewConversationModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-[9999]">
          <div className="bg-white rounded-2xl w-[420px] p-6 shadow-xl text-gray-800 animate-fade-in">
            {/* Header */}
            <div className="flex justify-between items-center mb-5">
              <h2 className="text-xl font-semibold">Start New Conversation</h2>
              <button
                onClick={() => setShowNewConversationModal(false)}
                className="text-gray-500 hover:text-gray-700"
              >
                ✖
              </button>
            </div>

            {/* Select Channel */}
            <label className="text-sm font-medium text-gray-600">
              Select Channel
            </label>
            <select
              value={newChannel}
              onChange={(e) => setNewChannel(e.target.value)}
              className="w-full border rounded-lg px-3 py-2 mt-1 mb-4"
            >
              <option value="WhatsApp">WhatsApp</option>
            </select>

            {/* Phone Number */}
            <label className="text-sm font-medium text-gray-600">
              Phone Number
            </label>
            <div className="flex gap-2 mt-1 mb-4">
              <select className="border rounded-lg px-2 py-2">
                <option>+91</option>
                <option>+44</option>
                <option>+1</option>
                {/* add more as needed */}
              </select>

              <input
                value={newPhone}
                onChange={(e) => {
                  // Allow only digits
                  const cleaned = e.target.value.replace(/\D/g, "");

                  // Limit to 10 digits (for India)
                  if (cleaned.length <= 10) {
                    setNewPhone(cleaned);
                  }
                }}
                maxLength={10}
                placeholder="Enter phone number"
                className={`flex-1 border rounded-lg px-3 py-2 ${
                  newPhone.length === 10 ? "border-green-500" : "border-red-400"
                }`}
              />
            </div>

            {/* Name */}
            <label className="text-sm font-medium text-gray-600">Name</label>
            <input
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="Enter name (optional)"
              className="w-full border rounded-lg px-3 py-2 mt-1 mb-5"
            />

            {/* Buttons */}
            <div className="flex justify-end gap-3">
              <button
                onClick={() => setShowNewConversationModal(false)}
                className="px-4 py-2 rounded-lg border text-gray-700"
              >
                Cancel
              </button>

              <button
                disabled={newPhone.length !== 10}
                onClick={startConversation}
                className={`px-4 py-2 rounded-lg text-white ${
                  newPhone.length === 10
                    ? "bg-purple-600 hover:bg-purple-700"
                    : "bg-gray-400 cursor-not-allowed"
                }`}
              >
                Continue
              </button>
            </div>
          </div>
        </div>
      )}
   {showTemplatePicker && (
  <div className="fixed inset-0 z-[99999] bg-black/70 flex items-center justify-center">
    <div className="bg-[#111827] w-[420px] max-h-[70vh] rounded-xl shadow-xl flex flex-col">

      {/* HEADER */}
      <div className="flex justify-between items-center p-4 border-b border-slate-700">
        <h3 className="text-white font-semibold">Templates</h3>
        <button
          onClick={() => setShowTemplatePicker(false)}
          className="text-gray-400 hover:text-white"
        >
          ✕
        </button>
      </div>

      {/* TEMPLATE LIST */}
      <div className="flex-1 overflow-y-auto p-4">
        {templates.length === 0 && (
          <div className="text-gray-400 text-sm">No templates found</div>
        )}

        {templates.map((tpl: any) => {
          const body = tpl.components?.find(
            (c: any) => c.type === "BODY"
          );

          return (
            <div
              key={tpl.id}
              onClick={() => sendTemplate(tpl.id)}
              className="p-3 rounded-lg bg-[#1E293B] hover:bg-[#27375c] cursor-pointer mb-2 transition"
            >
              <div className="text-sm font-semibold text-white">
                📄 {tpl.name}
              </div>

              <div className="text-xs text-gray-400 line-clamp-2">
                {body?.text || tpl.category}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  </div>
)}


    </main>
  );
}
