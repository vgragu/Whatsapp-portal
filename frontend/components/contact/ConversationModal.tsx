"use client";

import { useState, useRef, useEffect, useMemo } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area"; // ensure this exists in your shadcn exports
import api from "@/lib/api";
import { useRouter } from "next/navigation";

interface Message {
  id: string | number;
  time?: string;
  text: string;
  direction?: "inbound" | "outbound" | "unknown";
  mediaUrl?: string | null;
  mediaType?: string | null;
  [k: string]: any;
}

interface ConversationMinimal {
  id?: string | number;
  topic?: string;
  raw?: any;
}

interface Props {
  open: boolean;
  onClose: () => void;
  userName?: string;
  conversation?: ConversationMinimal | null;
}

export default function ConversationModal({
  open,
  onClose,
  userName,
  conversation,
}: Props) {
  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [autoScroll, setAutoScroll] = useState(true);
  const [messages, setMessages] = useState<Message[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [usedFetch, setUsedFetch] = useState<string | null>(null);
  const router = useRouter();

  const scrollToBottom = (behavior: ScrollBehavior = "smooth") => {
    if (!autoScroll) return;
    messagesEndRef.current?.scrollIntoView({ behavior });
  };

  const normalizeDigits = (raw?: string) => {
    if (!raw) return "";
    return String(raw).replace(/\D/g, "");
  };

  async function tryFetchSequentially(
    urls: { url: string; label: string }[],
    signal: AbortSignal,
  ) {
    for (const u of urls) {
      try {
        const res = await api.get(u.url, { signal });
        if (!res.data) continue;
        const data = await res.data;
        setUsedFetch(u.label);
        return data;
      } catch (err: any) {
        if (err.name === "AbortError") throw err;
        continue;
      }
    }
    throw new Error("All fetch attempts failed");
  }

  function extractTextAndTime(rawMsg: any) {
    let textCandidate =
      rawMsg.text ?? rawMsg.body ?? rawMsg.message ?? rawMsg.content ?? "";
    let timeCandidate =
      rawMsg.createdAt ??
      rawMsg.created_at ??
      rawMsg.time ??
      rawMsg.sentAt ??
      rawMsg.timestamp ??
      rawMsg.ts ??
      undefined;

    if (typeof textCandidate === "string") {
      const trimmed = textCandidate.trim();
      if (
        (trimmed.startsWith("{") && trimmed.endsWith("}")) ||
        trimmed.startsWith("[")
      ) {
        try {
          const parsed = JSON.parse(trimmed);
          if (parsed && typeof parsed === "object") {
            const pText =
              parsed.content ??
              parsed.body ??
              parsed.message ??
              parsed.text ??
              undefined;
            if (typeof pText === "string" && pText.trim().length > 0) {
              textCandidate = pText;
            } else {
              const firstString = Object.values(parsed).find(
                (v) => typeof v === "string" && String(v).trim().length > 0,
              );
              if (firstString) textCandidate = String(firstString);
            }

            if (
              parsed.createdAt ||
              parsed.created_at ||
              parsed.timestamp ||
              parsed.ts ||
              parsed.sentAt
            ) {
              timeCandidate =
                parsed.createdAt ??
                parsed.created_at ??
                parsed.timestamp ??
                parsed.ts ??
                parsed.sentAt;
            }
          }
        } catch (e) {
          // leave as-is
        }
      }
    }

    if (typeof textCandidate !== "string")
      textCandidate = String(textCandidate ?? "");
    if (timeCandidate !== undefined && timeCandidate !== null)
      timeCandidate = String(timeCandidate);
    return { text: textCandidate, time: timeCandidate };
  }

  function formatTimeShort(raw?: string | number) {
    if (!raw && raw !== 0) return "";
    const asNum = typeof raw === "number" ? raw : Number(raw);
    let d: Date | null = null;
    if (!Number.isNaN(asNum) && String(raw).trim().length > 0) {
      const ts = asNum > 1e12 ? asNum : asNum * 1000;
      d = new Date(ts);
    } else {
      const parsed = Date.parse(String(raw));
      if (!Number.isNaN(parsed)) d = new Date(parsed);
    }
    if (!d || isNaN(d.getTime())) return String(raw ?? "");
    return d.toLocaleTimeString(undefined, {
      hour: "2-digit",
      minute: "2-digit",
      hour12: true,
    });
  }

  function dayKey(raw?: string | number) {
    if (!raw && raw !== 0) return "";
    const d = typeof raw === "number" ? new Date(raw) : new Date(String(raw));
    if (!d || isNaN(d.getTime())) return "";
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, "0");
    const day = String(d.getDate()).padStart(2, "0");
    return `${y}-${m}-${day}`;
  }

  function formatDateChip(raw?: string | number) {
    if (!raw && raw !== 0) return "";
    const d = typeof raw === "number" ? new Date(raw) : new Date(String(raw));
    if (!d || isNaN(d.getTime())) return String(raw ?? "");
    return d.toLocaleDateString(undefined, {
      day: "2-digit",
      month: "short",
      year: "numeric",
    });
  }

  useEffect(() => {
    if (!open) return;

    setMessages([]);
    setError(null);
    setUsedFetch(null);

    if (!conversation) {
      setError("No conversation selected.");
      return;
    }

    let aborted = false;
    const controller = new AbortController();
    const signal = controller.signal;

    async function fetchMessages() {
      if (!conversation) {
        console.log("❌ No conversation passed to modal");
        setMessages([]);
        setError("No conversation selected.");
        setLoading(false);
        return;
      }

      setLoading(true);

      try {
        console.log("🟢 Fetching messages for conversation:", conversation);

        const convId = conversation.id ? String(conversation.id) : "";
        const raw = (conversation as any).raw ?? {};

        const customerId =
          raw.customerId ?? raw.customer?.id ?? raw.phone ?? "";

        const phoneFromTopic = conversation.topic ?? "";

        const phoneCandidate = normalizeDigits(
          String(customerId || phoneFromTopic || ""),
        );

        console.log("📌 Extracted identifiers:", {
          convId,
          customerId,
          phoneFromTopic,
          phoneCandidate,
        });

        const attempts: { url: string; label: string }[] = [];

        // Conversation ID based
        if (convId) {
          attempts.push({
            url: `/conversations/${encodeURIComponent(convId)}/messages`,
            label: `conversations/${convId}/messages`,
          });
        }

        // Phone number based
        if (phoneCandidate) {
          attempts.push({
            url: `/conversations/?phoneNumber=${encodeURIComponent(
              phoneCandidate,
            )}`,
            label: `conversations?phoneNumber=${phoneCandidate}`,
          });
          attempts.push({
            url: `/messages?phoneNumber=${encodeURIComponent(phoneCandidate)}`,
            label: `messages?phoneNumber=${phoneCandidate}`,
          });
        }

        // CustomerId based
        if (customerId) {
          attempts.push({
            url: `/messages?customerId=${encodeURIComponent(customerId)}`,
            label: `messages?customerId=${customerId}`,
          });
          attempts.push({
            url: `/conversations/?customerId=${encodeURIComponent(customerId)}`,
            label: `conversations?customerId=${customerId}`,
          });
        }

        console.log("📝 All attempts (before dedupe):", attempts);

        // Remove duplicates
        const uniqueAttempts = attempts.filter(
          (v, i, a) => a.findIndex((x) => x.url === v.url) === i,
        );

        console.log("📝 Unique attempts:", uniqueAttempts);

        if (uniqueAttempts.length === 0)
          throw new Error("No valid identifiers to fetch messages.");

        console.log("🚀 Starting sequential fetches...");

        const data = await tryFetchSequentially(uniqueAttempts, signal);

        if (aborted) {
          console.log("⚠️ Fetch aborted.");
          return;
        }

        console.log("📥 Raw data fetched from server:", data);

        let rawMessages: any[] = [];

        if (Array.isArray(data)) rawMessages = data;
        else if (Array.isArray(data.messages)) rawMessages = data.messages;
        else if (Array.isArray(data.data)) rawMessages = data.data;
        else if (Array.isArray(data.result)) rawMessages = data.result;
        else if (data && typeof data === "object") {
          rawMessages = Object.values(data).find((v) => Array.isArray(v)) || [];
        }

        console.log("📨 Extracted rawMessages:", rawMessages);

        if (!Array.isArray(rawMessages) || rawMessages.length === 0) {
          throw new Error("No messages returned from server.");
        }

        // Normalize
        const normalized: Message[] = rawMessages
          .map((m: any, idx: number) => {
            const id = m.id ?? m._id ?? m.messageId ?? idx;
            const { text, time } = extractTextAndTime(m);

            const rawDir =
              (m.direction && String(m.direction).toLowerCase()) ||
              (m.msgDirection && String(m.msgDirection).toLowerCase()) ||
              null;

            let direction: "inbound" | "outbound" | "unknown" = "unknown";

            if (rawDir) {
              if (rawDir.includes("in")) direction = "inbound";
              else if (rawDir.includes("out")) direction = "outbound";
            } else {
              const fromVal = (m.from || m.sender || "")
                .toString()
                .toLowerCase();

              if (
                fromVal &&
                /(bot|system|server|business|owner|me|me@)/.test(fromVal)
              )
                direction = "outbound";
              else if (
                fromVal &&
                /(user|customer|client|phone|whatsapp:)/.test(fromVal)
              )
                direction = "inbound";
            }

            let mediaUrl = m.mediaUrl || m.media_url || null;
            if (mediaUrl && typeof mediaUrl === "string") {
              // specific fix for uploads not showing: prepend badckend URL if relative
              if (!mediaUrl.startsWith("http") && !mediaUrl.startsWith("//")) {
                // If it's just a filename (no slash), assume it's in /uploads
                // But check if it already has /uploads prefix
                const baseUrl = process.env.NEXT_PUBLIC_API_URL || "";

                // strip trailing slash from base
                const cleanBase = baseUrl.replace(/\/+$/, "");

                // strip leading slash from mediaUrl
                const cleanPath = mediaUrl.replace(/^\/+/, "");

                if (cleanPath.startsWith("uploads/")) {
                  mediaUrl = `${cleanBase}/${cleanPath}`;
                } else {
                  // if just filename like "abc.jpg", user said it's in "uplods" folder (served at /uploads)
                  mediaUrl = `${cleanBase}/uploads/${cleanPath}`;
                }
              }
            }

            console.log("🧹 Normalizing message:", {
              id,
              text,
              time,
              direction,
              raw: m,
              mediaUrl,
            });

            return {
              id,
              text: text ?? "",
              time: time === undefined ? undefined : String(time),
              direction,
              mediaUrl,
              mediaType: m.mediaType || m.media_type || null,
              raw: m,
            };
          })
          .filter((m) => (m.text && m.text.trim().length > 0) || m.mediaUrl);

        console.log("📦 Normalized messages:", normalized);

        if (normalized.length === 0)
          throw new Error("No usable messages returned from server.");

        // Sorting
        normalized.sort((a, b) => {
          const ta = a.time ? Date.parse(String(a.time)) : 0;
          const tb = b.time ? Date.parse(String(b.time)) : 0;
          return (ta || 0) - (tb || 0);
        });

        const last50 = normalized.slice(-50);

        setMessages(last50);
        setError(null);

        setTimeout(() => scrollToBottom("auto"), 50);
      } catch (err: any) {
        if (err.name === "AbortError") {
        } else {
          setError(err?.message || "Failed to fetch messages.");
          setMessages([]);
        }
      } finally {
        if (!aborted) {
          setLoading(false);
        }
      }
    }

    fetchMessages();
    return () => {
      aborted = true;
      controller.abort();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, conversation?.id, conversation?.raw]);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const onScroll = () => {
      const distanceFromBottom =
        el.scrollHeight - el.scrollTop - el.clientHeight;
      if (distanceFromBottom > 40) setAutoScroll(false);
      else setAutoScroll(true);
    };
    el.addEventListener("scroll", onScroll, { passive: true });
    return () => el.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    if (autoScroll) scrollToBottom();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [messages, autoScroll]);

  const grouped = useMemo(() => {
    const out: Array<{ key: string; items: Message[] }> = [];
    let currentKey = "";
    let bucket: Message[] = [];
    for (const m of messages) {
      const k = dayKey(m.time) || "";
      if (k !== currentKey) {
        if (bucket.length) out.push({ key: currentKey, items: bucket });
        bucket = [m];
        currentKey = k;
      } else {
        bucket.push(m);
      }
    }
    if (bucket.length) out.push({ key: currentKey, items: bucket });
    return out;
  }, [messages]);

  return (
    <Dialog open={open} onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="max-w-3xl my-5 overflow-hidden text-white border rounded-2xl shadow-2xl">
        <DialogHeader className="text-center sticky top-0 bg-transparent pt-4 z-10">
          <DialogTitle className="text-xl font-semibold">
            WhatsApp Conversation
          </DialogTitle>
          <p className="text-sm text-gray-400 mt-1">
            {new Date().toLocaleDateString("en-GB", {
              day: "2-digit",
              month: "short",
              year: "numeric",
            })}
          </p>
          <p className="text-xs text-gray-400 mt-1">
            {conversation?.topic ?? ""}
          </p>
        </DialogHeader>
        <ScrollArea
          className="rounded-lg p-3 h-[50vh] bg-accent"
          ref={containerRef}
        >
          <div className="min-h-[200px]">
            {loading && (
              <div className="text-center text-gray-200 text-sm py-8">
                Loading messages…
              </div>
            )}
            {error && !loading && (
              <div className="text-center text-red-400 text-sm py-4">
                {error}
              </div>
            )}
            {!loading && messages.length === 0 && !error && (
              <div className="text-center text-gray-300 text-sm py-8">
                No messages found.
              </div>
            )}

            <div className="space-y-4">
              {grouped.map((group) => (
                <div key={group.key || Math.random()}>
                  {group.key && (
                    <div className="flex justify-center mb-2">
                      <div className="inline-block bg-white/90 text-[#3b3d45] text-[12px] px-4 py-1 rounded-full shadow-sm">
                        {formatDateChip(group.items[0].time)}
                      </div>
                    </div>
                  )}

                  <div className="space-y-2 px-2">
                    {group.items.map((msg) => {
                      const isOutbound = msg.direction === "outbound";
                      return (
                        <div
                          key={msg.id}
                          className={`flex ${
                            isOutbound ? "justify-end" : "justify-start"
                          } mb-1`}
                        >
                          <div
                            className={`max-w-[78%] px-4 py-3 rounded-xl break-words whitespace-pre-wrap shadow-sm ${
                              isOutbound ? "self-end" : "self-start"
                            }`}
                            style={
                              {
                                background: isOutbound
                                  ? "linear-gradient(180deg,#daf5d9,#cfe8d1)"
                                  : "white",
                                color: "#0b0b0b",
                              } as React.CSSProperties
                            }
                          >
                            <div className="text-sm leading-relaxed">
                              {msg.mediaUrl && (
                                <div className="mb-2">
                                  {msg.mediaType === "IMAGE" ||
                                  msg.mediaType === "image" ? (
                                    <img
                                      src={msg.mediaUrl}
                                      alt="Media"
                                      className="max-w-full h-auto rounded-lg"
                                    />
                                  ) : msg.mediaType === "VIDEO" ||
                                    msg.mediaType === "video" ? (
                                    <video
                                      src={msg.mediaUrl}
                                      controls
                                      className="max-w-full h-auto rounded-lg"
                                    />
                                  ) : msg.mediaType === "AUDIO" ||
                                    msg.mediaType === "audio" ? (
                                    <audio
                                      src={msg.mediaUrl}
                                      controls
                                      className="w-full"
                                    />
                                  ) : (
                                    <a
                                      href={msg.mediaUrl}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      className="text-blue-500 underline break-all"
                                    >
                                      {msg.mediaType === "DOCUMENT" ||
                                      msg.mediaType === "document"
                                        ? "View Document"
                                        : "View Media"}
                                    </a>
                                  )}
                                </div>
                              )}
                              {msg.text}
                            </div>
                            {/* timestamp moved below text to prevent overlap/collapse */}
                            <div className="text-[11px] text-gray-500 mt-2 text-right">
                              {formatTimeShort(msg.time)}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>

            <div ref={messagesEndRef} />
          </div>
        </ScrollArea>
        <DialogFooter className="mt-3 bg-transparent">
          {conversation && (
            <Button
              className="w-full font-semibold py-2"
              onClick={() =>
                router.push(`/twoway?conversationId=${conversation.id}`)
              }
            >
              View Conversation
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
