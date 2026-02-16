import { useState, useRef, useEffect } from "react";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
  SheetClose,
} from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Send,
  RotateCcw,
  Video,
  Music,
  FileText,
  Image as ImageIcon,
} from "lucide-react";
import { Node, Edge } from "reactflow";
import { getMediaUrl, getMediaMetadata } from "@/lib/media-utils";
import { useTenantStore } from "@/app/store/tenantStore";

interface Message {
  id: string;
  type: "bot" | "user";
  content: string;
  timestamp: Date;
  messageType?:
  | "text"
  | "image"
  | "document"
  | "audio"
  | "video"
  | "carousel"
  | "options"
  | "decision"
  | "trigger"
  | "template";
  options?: Array<{ id: string; text: string; value?: string }>;
  mediaUrl?: string;
  mediaId?: number | string;
  caption?: string;
  carouselItems?: Array<any>;
  filename?: string;
}

interface FlowPreviewProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  nodes: Node[];
  edges: Edge[];
  flowName?: string;
  allFlows?: any[];
}

export default function FlowPreview({
  open,
  onOpenChange,
  nodes,
  edges,
  flowName,
  allFlows,
}: FlowPreviewProps) {
  const [messages, setMessages] = useState<Message[]>([]);
  const [userInput, setUserInput] = useState("");
  const [currentNodeId, setCurrentNodeId] = useState<string | null>("start");
  const [isTyping, setIsTyping] = useState(false);
  const [flowEnded, setFlowEnded] = useState(false);
  const [variables, setVariables] = useState<Record<string, string>>({});
  const { selectedTenant } = useTenantStore();
  const tenantId = selectedTenant?.id || "";
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const [videoPlayingMap, setVideoPlayingMap] = useState<Record<string, boolean>>({});

  const originalFlowRef = useRef<{ nodes: Node[]; edges: Edge[] }>({
    nodes,
    edges,
  });
  const activeFlowRef = useRef<{ nodes: Node[]; edges: Edge[] }>({
    nodes,
    edges,
  });
  const flowStackRef = useRef<
    { nodes: Node[]; edges: Edge[]; returnNodeId: string | null }[]
  >([]);

  useEffect(() => {
    if (!open) {
      originalFlowRef.current = { nodes, edges };
    }
  }, [nodes, edges, open]);

  useEffect(() => {
    if (!open) return;
    originalFlowRef.current = { nodes, edges };
    activeFlowRef.current = { nodes, edges };

    handleReset();
  }, [open]);

  useEffect(() => {
    if (!scrollRef.current) return;
    const t = setTimeout(() => {
      try {
        scrollRef.current!.scrollTop = scrollRef.current!.scrollHeight;
      } catch (e) { }
    }, 40);
    return () => clearTimeout(t);
  }, [messages, isTyping]);

  const parseTemplateWithVars = (
    text: string,
    vars: Record<string, string>
  ) => {
    if (!text) return "";
    return text.replace(/{{(.*?)}}/g, (_, key) => {
      const k = key.trim();
      return vars[k] ?? "";
    });
  };

  const parseTemplateComponent = (
    components: any[],
    vars: Record<string, string>
  ) => {
    const result: {
      headerType?: string;
      mediaUrl?: string;
      headerText?: string;
      body?: string;
      footer?: string;
      buttons?: any[];
    } = {};

    components.forEach((c) => {
      if (c.type === "HEADER") {
        result.headerType = c.format;

        if (c.format === "IMAGE") {
          const raw = c.example?.header_handle?.[0];
          result.mediaUrl = raw;
        }

        if (c.format === "TEXT") {
          result.headerText = c.text || "";
        }
      }

      if (c.type === "BODY") {
        let bodyText = c.text || "";

        bodyText = bodyText.replace(
          /{{(\d+)}}/g,
          (_: any, index: string | number) => {
            return vars[index] ?? "";
          }
        );

        bodyText = bodyText
          .replace(/<\/p>\s*<p>/g, "\n\n")
          .replace(/<p>/g, "")
          .replace(/<\/p>/g, "")
          .trim();

        result.body = bodyText;
      }

      if (c.type === "FOOTER") {
        result.footer = c.text || "";
      }

      if (c.type === "BUTTONS") {
        result.buttons = c.buttons || [];
      }
    });

    return result;
  };

  const formatTime = (date: Date) =>
    date.toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit" });

  const addBotMessage = async (
    data: Partial<Message>,
    vars: Record<string, string> = variables
  ) => {
    let media_url: string | undefined = data.mediaUrl;

    if (!media_url && data.mediaId) {
      try {
        media_url = await getMediaUrl(data.mediaId, tenantId);
      } catch (e) {
        console.warn("meta fetch failed", e);
      }
    }

    const newMessage: Message = {
      id: Date.now().toString() + Math.random().toString(36).slice(2, 6),
      type: "bot",
      content: parseTemplateWithVars(data.content || "", vars),
      timestamp: new Date(),
      messageType: data.messageType || "text",
      options: data.options,
      mediaUrl: media_url,
      mediaId: data.mediaId,
      caption: data.caption,
      carouselItems: data.carouselItems,
      filename: data.filename,
    };

    setMessages((prev) => [...prev, newMessage]);
  };

  const processNode = async (
    nodeId: string | null,
    vars: Record<string, string> = variables
  ) => {
    if (!nodeId) return;
    const node = activeFlowRef.current.nodes.find((n) => n.id === nodeId);
    if (!node) {
      setFlowEnded(true);
      return;
    }

    setIsTyping(true);
    const typingDelay = 450;

    setTimeout(async () => {
      setIsTyping(false);

      const type = (node.type || "").toString();

      const goNext = (nId: string, updatedVars: Record<string, string>) => {
        const nextEdge = activeFlowRef.current.edges.find(
          (e) => e.source === nId
        );

        if (!nextEdge) {
          if (flowStackRef.current.length > 0) {
            const previousFlow = flowStackRef.current.pop();

            activeFlowRef.current = {
              nodes: previousFlow!.nodes,
              edges: previousFlow!.edges,
            };

            const returnEdge = previousFlow!.edges.find(
              (e: any) => e.source === previousFlow!.returnNodeId
            );

            if (returnEdge) {
              setTimeout(() => processNode(returnEdge.target, updatedVars), 50);
              return;
            }
          }

          setFlowEnded(true);
          return;
        }

        setTimeout(() => processNode(nextEdge.target, updatedVars), 550);
      };

      if (type === "input") {
        goNext(nodeId, vars);
        return;
      }

      if (type === "message") {
        await addBotMessage(
          { content: node.data?.text || "Message", messageType: "text" },
          vars
        );
        goNext(nodeId, vars);
        return;
      }

      if (type === "decision") {
        const condition = node.data?.condition || "";
        const decision = safeEvalCondition(condition, vars);

        const nextEdge = activeFlowRef.current.edges.find(
          (e) =>
            e.source === nodeId &&
            e.sourceHandle === (decision ? "true" : "false")
        );

        if (!nextEdge) {
          setFlowEnded(true);
          return;
        }

        setTimeout(() => processNode(nextEdge.target, vars), 200);
        return;
      }

      if (type === "messageOptions" || type === "messageWithOptions") {
        await addBotMessage(
          {
            content: node.data?.text || "Choose an option:",
            messageType: "options",
            options: node.data?.options || [],
          },
          vars
        );
        setCurrentNodeId(nodeId);
        return;
      }

      if (type === "userInput") {
        await addBotMessage(
          {
            content: node.data?.label || "Please enter your response:",
            messageType: "text",
          },
          vars
        );
        setCurrentNodeId(nodeId);
        return;
      }

      if (
        type === "image" ||
        type === "document" ||
        type === "audio" ||
        type === "video"
      ) {
        const mediaId =
          node.data?.media_id ?? node.data?.mediaId ?? node.data?.id;
        const caption = node.data?.caption || node.data?.text || "";

        let mediaUrl: string | undefined;
        let filename: string | undefined;

        if (mediaId) {
          try {
            const meta = await getMediaMetadata(mediaId, selectedTenant?.id || "");
            mediaUrl = meta.url;
            filename = meta.filename;
          } catch (e) {
            console.warn("Failed to fetch media metadata", e);
          }
        }

        await addBotMessage(
          {
            content: caption,
            messageType: type as any,
            mediaId: mediaId,
            mediaUrl: mediaUrl,
            caption,
            filename,
          },
          vars
        );
        goNext(nodeId, vars);
        return;
      }

      if (type === "carousel") {
        await addBotMessage(
          {
            content: "Carousel",
            messageType: "carousel",
            carouselItems: node.data?.items || [],
          },
          vars
        );
        goNext(nodeId, vars);
        return;
      }

      if (type === "trigger") {
        const targetFlowId = node.data?.flowId ?? node.data?.flowData?.flowId;

        const targetFlow = allFlows?.find((f) => f.id === targetFlowId);

        if (targetFlow?.flowJson) {
          flowStackRef.current.push({
            nodes: activeFlowRef.current.nodes,
            edges: activeFlowRef.current.edges,
            returnNodeId: nodeId,
          });

          activeFlowRef.current = {
            nodes: (targetFlow.flowJson.nodes || []).map((n: any) => ({
              ...n,
            })),
            edges: (targetFlow.flowJson.edges || []).map((e: any) => ({
              ...e,
            })),
          };

          setCurrentNodeId("start");
          setTimeout(() => processNode("start", vars), 50);
          return;
        }

        goNext(nodeId, vars);
        return;
      }

      if (type === "template") {
        const template = node.data?.templateData;
        if (!template) {
          goNext(nodeId, vars);
          return;
        }

        const parsed = parseTemplateComponent(template.components || [], vars);

        await addBotMessage(
          {
            messageType: "template",
            content: parsed.body || "",
            caption: parsed.footer || "",
            mediaUrl: parsed.mediaUrl,
            options: parsed.buttons || [],
          },
          vars
        );

        goNext(nodeId, vars);
        return;
      }

      goNext(nodeId, vars);
    }, typingDelay);
  };

  const safeEvalCondition = (condition: string, vars: Record<string, any>) => {
    try {
      const fn = new Function(
        "vars",
        `
      with (vars) {
        return (${condition});
      }
    `
      );
      return fn(vars);
    } catch (e) {
      console.error("Decision eval failed:", e);
      return false;
    }
  };

  const handleReset = () => {
    setFlowEnded(false);
    setMessages([]);
    setUserInput("");
    setCurrentNodeId("start");
    setVariables({});
    flowStackRef.current = [];
    activeFlowRef.current = {
      nodes: originalFlowRef.current.nodes,
      edges: originalFlowRef.current.edges,
    };
    setTimeout(() => processNode("start", {}), 250);
  };

  const handleOptionClick = (option: {
    id: string;
    text: string;
    value?: string;
  }) => {
    const userMessage: Message = {
      id: Date.now().toString(),
      type: "user",
      content: option.text,
      timestamp: new Date(),
      messageType: "text",
    };
    setMessages((prev) => [...prev, userMessage]);

    const current = currentNodeId;
    if (!current) return;

    const nextEdge =
      activeFlowRef.current.edges.find(
        (e) =>
          e.source === current &&
          (e.sourceHandle === option.id || e.sourceHandle === option.value)
      ) || activeFlowRef.current.edges.find((e) => e.source === current);

    if (nextEdge) {
      setTimeout(() => processNode(nextEdge.target, variables), 300);
      setCurrentNodeId(null);
    }
  };

  const handleUserInput = (e?: any) => {
    if (e && e.preventDefault) e.preventDefault();
    if (!userInput.trim()) return;

    const userMessage: Message = {
      id: Date.now().toString(),
      type: "user",
      content: userInput.trim(),
      timestamp: new Date(),
      messageType: "text",
    };
    setMessages((prev) => [...prev, userMessage]);

    const current = currentNodeId;
    if (!current) return;

    const currentNode = activeFlowRef.current.nodes.find(
      (n) => n.id === current
    );
    let updatedVars = { ...variables };

    if (currentNode?.type === "userInput") {
      const fieldName = currentNode.data?.fieldName;
      if (fieldName) {
        updatedVars = {
          ...updatedVars,
          [fieldName]: userInput.trim(),
        };
        setVariables(updatedVars);
      }
    }

    setUserInput("");

    const nextEdge = activeFlowRef.current.edges.find(
      (edge) => edge.source === current
    );
    if (nextEdge) {
      setTimeout(() => processNode(nextEdge.target, updatedVars), 300);
      setCurrentNodeId(null);
    }
  };

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side="right"
        className="w-full sm:w-[420px] p-0 gap-0 flex flex-col border-l border-border bg-muted/30"
      >
        <SheetHeader className="p-4 border-b bg-sidebar">
          <div className="flex items-center justify-between">
            <div>
              <SheetTitle>Flow Preview</SheetTitle>
              <SheetDescription className="text-xs text-muted-foreground">
                {flowName || "Simulate your bot conversation"}
              </SheetDescription>
            </div>
            <SheetClose />
          </div>
        </SheetHeader>
        <div className={`flex-1 flex flex-col bg-background`}>
          <ScrollArea className="flex-1 px-4 py-4 overflow-y-auto">
            <div ref={scrollRef} className="flex flex-col space-y-4 h-80">
              {messages.map((m) => (
                <div
                  key={m.id}
                  className={`flex ${m.type === "user" ? "justify-end" : "justify-start"
                    }`}
                >
                  <div
                    className={`max-w-[80%] px-3 py-2 rounded-lg shadow-md relative ${m.type === "user"
                      ? "bg-[#005c4b] text-white rounded-br-none"
                      : "bg-[#202c33] text-[#e9edef] rounded-bl-none"
                      }`}
                  >
                    {m.type === "user" ? (
                      <div className="absolute -bottom-1 right-0 w-0 h-0 border-t-8 border-t-[#005c4b] border-l-8 border-l-transparent"></div>
                    ) : (
                      <div className="absolute -bottom-1 left-0 w-0 h-0 border-t-8 border-t-[#202c33] border-r-8 border-r-transparent"></div>
                    )}

                    {m.messageType === "text" && (
                      <p className="text-[15px] leading-snug whitespace-pre-line">
                        {m.content}
                      </p>
                    )}

                    {m.messageType === "image" && (
                      <div className="space-y-1">
                        {m.mediaUrl ? (
                          <img
                            src={m.mediaUrl}
                            className="rounded-xl max-h-72 w-full object-cover"
                          />
                        ) : (
                          <div className="rounded-xl bg-muted h-48 w-full flex items-center justify-center">
                            <ImageIcon className="w-50 h-12 text-muted-foreground" />
                          </div>
                        )}
                        {m.caption && (
                          <p className="text-[14px] whitespace-pre-line">
                            {m.caption}
                          </p>
                        )}
                      </div>
                    )}

                    {m.messageType === "video" && (
                      <div className="relative space-y-1">
                        <video
                          src={m.mediaUrl}
                          className="rounded-xl max-h-72 w-full object-cover"
                          playsInline
                          controls={videoPlayingMap[m.id]}
                          autoPlay={videoPlayingMap[m.id]}
                        />
                        {!videoPlayingMap[m.id] && (
                          <div
                            onClick={() =>
                              setVideoPlayingMap(prev => ({ ...prev, [m.id]: true }))
                            }
                            className="absolute inset-0 flex items-center justify-center cursor-pointer"
                          >
                            <div className="w-12 h-12 bg-white rounded-full flex items-center justify-center shadow-lg">
                              <Video className="w-6 h-6 text-black" />
                            </div>
                          </div>
                        )}
                        {m.caption && (
                          <p className="text-[14px] whitespace-pre-line">
                            {m.caption}
                          </p>
                        )}
                      </div>
                    )}

                    {m.messageType === "audio" && (
                      <div className="flex items-center gap-3 bg-gray-100 p-2 rounded-xl">
                        <Music className="w-5 h-5 text-primary" />
                        {m.mediaUrl ? (
                          <audio src={m.mediaUrl} controls className="w-full" />
                        ) : (
                          <div className="text-xs">No audio available</div>
                        )}
                      </div>
                    )}

                    {m.messageType === "document" && (
                      <div className="space-y-1">
                        <div className="flex items-center gap-3 bg-gray-100 p-3 rounded-xl">
                          <FileText className="w-8 h-8 text-red-500" />
                          <div className="flex flex-col">
                            <p className="text-sm font-medium truncate text-black">
                              {m.filename || m.mediaUrl?.split("/").pop() || "Document"}
                            </p>
                            {m.mediaUrl && (
                              <a
                                className="text-blue-600 text-xs underline"
                                href={m.mediaUrl}
                                target="_blank"
                                rel="noreferrer"
                              >
                                View / Download
                              </a>
                            )}
                          </div>
                        </div>
                        {m.caption && (
                          <p className="text-[14px] whitespace-pre-line">
                            {m.caption}
                          </p>
                        )}
                      </div>
                    )}

                    {m.messageType === "options" && (
                      <div
                        className={`${flowEnded ? "pointer-events-none" : ""}`}
                      >
                        <p className="text-sm mb-3">{m.content}</p>
                        <div className="space-y-2">
                          {m.options?.map((option) => (
                            <Button
                              key={option.id}
                              variant="outline"
                              size="sm"
                              onClick={() => handleOptionClick(option)}
                              className="w-full justify-start bg-card hover:bg-accent"
                            >
                              {option.text}
                            </Button>
                          ))}
                        </div>
                      </div>
                    )}

                    {m.messageType === "carousel" && (
                      <div>
                        <p className="text-sm mb-2">Carousel Items:</p>
                        <div className="space-y-2">
                          {m.carouselItems?.map((item: any, i: number) => (
                            <div
                              key={i}
                              className="border border-border rounded p-2 bg-card"
                            >
                              <p className="font-medium text-sm">
                                {item.title}
                              </p>
                              {item.description && (
                                <p className="text-xs text-muted-foreground">
                                  {item.description}
                                </p>
                              )}
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {m.messageType === "template" && (
                      <div className="space-y-2">
                        {m.mediaUrl && (
                          <img
                            src={m.mediaUrl}
                            className="rounded-xl max-h-72 w-full object-cover"
                          />
                        )}

                        {m.content && (
                          <p className="text-[15px] leading-snug whitespace-pre-line">
                            {m.content}
                          </p>
                        )}

                        {m.caption && (
                          <p className="text-xs opacity-80 whitespace-pre-line mt-1">
                            {m.caption}
                          </p>
                        )}

                        {m.options && m.options.length > 0 && (
                          <div className="space-y-1 mt-2">
                            {m.options.map((btn, i) => (
                              <Button
                                key={i}
                                variant="outline"
                                size="sm"
                                className="w-full justify-center bg-card hover:bg-accent"
                              >
                                {btn.text}
                              </Button>
                            ))}
                          </div>
                        )}
                      </div>
                    )}

                    <div className="flex items-center justify-end gap-1 mt-1 opacity-70">
                      <span className="text-[10px]">
                        {formatTime(m.timestamp)}
                      </span>
                    </div>
                  </div>
                </div>
              ))}

              {isTyping && (
                <div className="flex justify-start">
                  <div className="bg-muted text-muted-foreground rounded-2xl rounded-bl-none px-3 py-2 text-xs flex items-center space-x-1">
                    <div className="w-2 h-2 bg-muted-foreground/50 rounded-full animate-bounce"></div>
                    <div
                      className="w-2 h-2 bg-muted-foreground/50 rounded-full animate-bounce"
                      style={{ animationDelay: "0.15s" }}
                    ></div>
                    <div
                      className="w-2 h-2 bg-muted-foreground/50 rounded-full animate-bounce"
                      style={{ animationDelay: "0.3s" }}
                    ></div>
                  </div>
                </div>
              )}
            </div>
          </ScrollArea>

          {!flowEnded ? (
            <form
              onSubmit={handleUserInput}
              className="p-3 bg-sidebar border-t flex space-x-2"
            >
              <Input
                value={userInput}
                onChange={(e) =>
                  setUserInput((e.target as HTMLInputElement).value)
                }
                placeholder="Type your message..."
                className="flex-1 bg-background"
                disabled={isTyping}
              />
              <Button
                type="submit"
                size="icon"
                disabled={!userInput.trim() || isTyping}
              >
                <Send className="w-4 h-4" />
              </Button>
              <Button type="reset" size="icon" onClick={handleReset}>
                <RotateCcw className="w-4 h-4" />
              </Button>
            </form>
          ) : (
            <div className="p-3">
              <Button
                onClick={handleReset}
                variant="outline"
                className="w-full"
              >
                Start Again
              </Button>
            </div>
          )}
        </div>
      </SheetContent>
    </Sheet>
  );
}
