"use client";

import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";

import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";

import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";

import {
  Select,
  SelectTrigger,
  SelectValue,
  SelectContent,
  SelectItem,
} from "@/components/ui/select";

import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";

import {
  Popover,
  PopoverTrigger,
  PopoverContent,
} from "@/components/ui/popover";

import { Calendar } from "@/components/ui/calendar";
import { CalendarIcon } from "lucide-react";
import api from "@/lib/api";

const API_BASE = process.env.NEXT_PUBLIC_API_URL;

type MessageType = "message" | "template";

interface ContactGroup {
  id: string;
  name: string;
  count: number;
}

interface CreateStepModalProps {
  open: boolean;
  setOpen: (val: boolean) => void;
  onSuccess: () => void;
}

interface Errors {
  campaignName?: string;
  contactGroupId?: string;
  description?: string;
  delay?: string;
  templateId?: string;
  templateParams?: string;
}

const getTenantId = () => {
  try {
    const tenantData = sessionStorage.getItem("tenant-storage");
    if (!tenantData) return null;
    return JSON.parse(tenantData)?.state?.selectedTenant?.id || null;
  } catch {
    return null;
  }
};
export default function CreateStepModal({
  open,
  setOpen,
  onSuccess,
}: CreateStepModalProps) {
  const editorRef = useRef<HTMLDivElement>(null);

  const [campaignName, setCampaignName] = useState("");
  const [contactGroups, setContactGroups] = useState<ContactGroup[]>([]);
  const [selectedGroupId, setSelectedGroupId] = useState("");

  const [templates, setTemplates] = useState<any[]>([]);
  const [templateId, setTemplateId] = useState("");
  const [selectedTemplate, setSelectedTemplate] = useState<any | null>(null);

  const [messageType, setMessageType] = useState<MessageType>("template");

  const [description, setDescription] = useState("");

  const [sendAfter, setSendAfter] = useState<"immediately" | "delay">(
    "immediately",
  );
  const [selectedDateTime, setSelectedDateTime] = useState<Date | null>(null);

  const [errors, setErrors] = useState<Errors>({});
  const [loading, setLoading] = useState(false);

  const [templateVariables, setTemplateVariables] = useState<
    Record<string, any>
  >({});
  const [isUploadingMedia, setIsUploadingMedia] = useState(false);

  const isEmptyText = (html: string | undefined) =>
    !html || html.replace(/<[^>]*>/g, "").trim() === "";

  const extractPlaceholders = (text: string): string[] => {
    if (!text) return [];
    const matches = text.match(/{{\d+}}/g) || [];
    return matches.map((m) => m.replace("{{", "").replace("}}", ""));
  };

  const handleMediaUpload = async (
    e: React.ChangeEvent<HTMLInputElement>,
    type: "IMAGE" | "VIDEO" | "DOCUMENT",
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;

    // Validation
    let maxSize = 0;
    let allowedTypes: string[] = [];

    if (type === "IMAGE") {
      maxSize = 5 * 1024 * 1024; // 5MB
      allowedTypes = ["image/png", "image/jpeg", "image/jpg"];
    } else if (type === "VIDEO") {
      maxSize = 15 * 1024 * 1024; // 15MB
      allowedTypes = ["video/mp4"];
    } else if (type === "DOCUMENT") {
      maxSize = 25 * 1024 * 1024; // 25MB
      allowedTypes = ["application/pdf"];
    }

    if (!allowedTypes.includes(file.type)) {
      toast.error(`Invalid file type. Allowed: ${allowedTypes.join(", ")}`);
      return;
    }

    if (file.size > maxSize) {
      toast.error(
        `File too large. Maximum size for ${type.toLowerCase()} is ${maxSize / (1024 * 1024)}MB`,
      );
      return;
    }

    setIsUploadingMedia(true);

    try {
      const formData = new FormData();
      formData.append("file", file);

      const res = await api.post("/uploads", formData, {
        headers: { "Content-Type": "multipart/form-data" },
      });

      const uploadedUrl = res.data.file.serverUrl;
      setTemplateVariables((prev) => ({
        ...prev,
        header_media_url: uploadedUrl,
      }));
      toast.success(`${type.toLowerCase()} uploaded successfully!`);
    } catch (err: any) {
      console.error(err);
      toast.error("Upload failed");
    } finally {
      setIsUploadingMedia(false);
    }
  };

  const loadContactGroups = async () => {
    const tenantId = getTenantId();
    if (!tenantId) {
      setContactGroups([]);
      return;
    }

    try {
      const res = await api.get(`/group?tenant=${tenantId}`);

      const data = res.data;

      const formatted: ContactGroup[] = data.map((g: any) => ({
        id: g.id,
        name: g.name,
        count: g._count?.contacts ?? 0,
      }));

      setContactGroups(formatted);
    } catch (error) {
      console.error(error);
      setContactGroups([]);
    }
  };

  const renderTemplateVariableInputs = () => {
    if (!selectedTemplate) return null;

    return (
      <div className="space-y-4">
        {selectedTemplate.components?.map((c: any, compIdx: number) => {
          const compKey = `comp-${compIdx}`;

          if (c.type === "HEADER") {
            const format = c.format;
            if (format === "TEXT") {
              const placeholders = extractPlaceholders(c.text || "");
              if (placeholders.length === 0) return null;

              return (
                <div key={compKey} className="space-y-3">
                  <Label className="text-sm font-semibold text-purple-400">
                    Header Variables
                  </Label>
                  {placeholders.map((p) => (
                    <div key={`${compKey}-hvar-${p}`} className="space-y-1">
                      <Label className="text-xs text-gray-400">
                        Variable {"{{"}
                        {p}
                        {"}}"}
                      </Label>
                      <Input
                        placeholder={`Value for {{${p}}}`}
                        value={templateVariables[`header_${p}`] || ""}
                        onChange={(e) =>
                          setTemplateVariables((prev) => ({
                            ...prev,
                            [`header_${p}`]: e.target.value,
                          }))
                        }
                      />
                    </div>
                  ))}
                </div>
              );
            }

            if (["IMAGE", "VIDEO", "DOCUMENT"].includes(format)) {
              return (
                <div key={compKey} className="space-y-2">
                  <Label className="text-sm font-semibold text-purple-400">
                    Header {format}
                  </Label>
                  <Input
                    type="file"
                    accept={
                      format === "IMAGE"
                        ? "image/*"
                        : format === "VIDEO"
                          ? "video/*"
                          : ".pdf"
                    }
                    onChange={(e) => handleMediaUpload(e, format)}
                    disabled={isUploadingMedia}
                  />
                  {isUploadingMedia && (
                    <p className="text-xs text-blue-400 animate-pulse">
                      Uploading...
                    </p>
                  )}
                  {templateVariables["header_media_url"] && (
                    <p className="text-xs text-green-400 truncate">
                      Uploaded: {templateVariables["header_media_url"]}
                    </p>
                  )}
                </div>
              );
            }
          }

          if (c.type === "BODY") {
            const placeholders = extractPlaceholders(c.text || "");
            if (placeholders.length === 0) return null;

            return (
              <div key={compKey} className="space-y-3 mt-4">
                <Label className="text-sm font-semibold text-purple-400">
                  Body Variables
                </Label>
                {placeholders.map((p) => (
                  <div key={`${compKey}-bvar-${p}`} className="space-y-1">
                    <Label className="text-xs text-gray-400">
                      Variable {"{{"}
                      {p}
                      {"}}"}
                    </Label>
                    <Input
                      placeholder={`Value for {{${p}}}`}
                      value={templateVariables[`body_${p}`] || ""}
                      onChange={(e) =>
                        setTemplateVariables((prev) => ({
                          ...prev,
                          [`body_${p}`]: e.target.value,
                        }))
                      }
                    />
                  </div>
                ))}
              </div>
            );
          }

          return null;
        })}
      </div>
    );
  };

  const loadTemplates = async () => {
    try {
      const tenantId = getTenantId();
      const res = await api.get(`/template-db/business/${tenantId}`);
      const data = res.data;
      setTemplates(data);
    } catch (error) {
      console.error(error);
      toast.error("Failed to load templates");
      setTemplates([]);
    }
  };

  const refreshTenantData = async () => {
    await loadContactGroups();
  };

  const resetForm = () => {
    setCampaignName("");
    setSelectedGroupId("");
    setMessageType("template");
    setTemplateId("");
    setSelectedTemplate(null);
    setDescription("");
    setSendAfter("immediately");
    setSelectedDateTime(null);
    setTemplateVariables({});
    setErrors({});
    if (editorRef.current) editorRef.current.innerHTML = "";
  };

  // Initial load on open
  useEffect(() => {
    if (open) {
      refreshTenantData();
      loadTemplates();
    } else {
      resetForm();
    }
  }, [open]);

  // Detect tenant change
  useEffect(() => {
    let previousTenant = getTenantId();

    const interval = setInterval(() => {
      const currentTenant = getTenantId();
      if (currentTenant !== previousTenant) {
        previousTenant = currentTenant;
        resetForm();
        refreshTenantData();
      }
    }, 1000);

    return () => clearInterval(interval);
  }, []);

  /* --------- TEMPLATE HANDLING --------- */

  const handleTemplateChange = (val: string) => {
    setTemplateId(val);
    const tmpl = templates.find((t) => t.id === val) || null;
    setSelectedTemplate(tmpl);

    const bodyText =
      tmpl?.components?.find((c: any) => c.type === "BODY")?.text || "";
    setDescription(bodyText);

    if (editorRef.current) {
      editorRef.current.innerHTML = bodyText
        ? bodyText.replace(/\n/g, "<br>")
        : "";
    }
  };

  /* --------- SUBMIT LOGIC --------- */

  const handleSubmit = async () => {
    const newErrors: Errors = {};
    const trimmedName = campaignName.trim();

    // Campaign name
    if (!trimmedName) {
      newErrors.campaignName = "Please enter a campaign name.";
    } else if (trimmedName.length < 3 || trimmedName.length > 30) {
      newErrors.campaignName =
        "Campaign name must be between 3 and 30 characters.";
    }

    // Contact group
    if (!selectedGroupId) {
      newErrors.contactGroupId = "Please select a contact Group.";
    }

    // Per type validation

    if (messageType === "message") {
      if (
        !description ||
        description.trim() === "" ||
        isEmptyText(description)
      ) {
        newErrors.description = "Message content cannot be empty";
      }
    }

    if (messageType === "template") {
      if (!templateId) {
        newErrors.templateId = "Please select a Template.";
      }
    }

    if (sendAfter === "delay" && !selectedDateTime) {
      newErrors.delay = "Choose date & time.";
    }

    setErrors(newErrors);
    if (Object.keys(newErrors).length > 0) return;

    const tenantId = getTenantId();
    if (!tenantId) {
      toast.error("Tenant not found. Please select a tenant again.");
      return;
    }

    let delayTotal = 0;
    if (sendAfter === "delay" && selectedDateTime) {
      const diff = selectedDateTime.getTime() - Date.now();
      const mins = Math.floor(diff / 60000);

      if (mins <= 0) {
        setErrors({ delay: "Time must be in Future." });
        return;
      }

      delayTotal = mins;
    }

    try {
      setLoading(true);

      /* -------------------- 1. CREATE CAMPAIGN -------------------- */
      const createCampaignRes = await api.post(`/campaigns`, {
        name: trimmedName,
        tenantId,
      });

      const campaignId = createCampaignRes.data?.data?.id;
      if (!campaignId) throw new Error("Campaign creation failed");

      console.log("Campaign ID:", campaignId);

      /* -------------------- 2. ADD SUBSCRIBERS -------------------- */
      await api.post(`/campaigns/add-subscribers-from-group`, {
        campaignId,
        contactGroupId: selectedGroupId,
        tenantId,
      });

      /* -------------------- 3. CREATE STEP -------------------- */
      const rawHtml = description ?? "";
      const cleanText = rawHtml.replace(/<[^>]*>/g, "").trim();

      const stepPayload = {
        campaignId,
        type: messageType,
        order: 1,
        sendAfter,
        delay: delayTotal,
        content: messageType === "message" ? cleanText : "",
        templateId: messageType === "template" ? templateId : null,
        templateData:
          messageType === "template"
            ? selectedTemplate?.components?.map((c: any) => {
                if (c.type === "HEADER") {
                  const format = c.format;
                  if (
                    format === "IMAGE" ||
                    format === "VIDEO" ||
                    format === "DOCUMENT"
                  ) {
                    return {
                      ...c,
                      example: {
                        ...c.example,
                        header_handle: [
                          templateVariables["header_media_url"] ||
                            c.example?.header_handle?.[0] ||
                            "",
                        ],
                      },
                    };
                  }
                  if (format === "TEXT") {
                    const placeholders = extractPlaceholders(c.text || "");
                    if (placeholders.length > 0) {
                      const header_text = placeholders.map(
                        (p) => templateVariables[`header_${p}`] || "",
                      );
                      return {
                        ...c,
                        example: {
                          ...c.example,
                          header_text: [header_text],
                        },
                      };
                    }
                  }
                }
                if (c.type === "BODY") {
                  const placeholders = extractPlaceholders(c.text || "");
                  if (placeholders.length > 0) {
                    const body_text = placeholders.map(
                      (p) => templateVariables[`body_${p}`] || "",
                    );
                    return {
                      ...c,
                      example: {
                        ...c.example,
                        body_text: [body_text],
                      },
                    };
                  }
                }
                return c;
              }) || []
            : null,
      };

      const stepRes = await api.post(`/campaigns/campaign-steps`, stepPayload);

      const stepId = stepRes.data?.data?.id;
      if (!stepId) throw new Error("Step creation failed");

      console.log("Step ID:", stepId);

      /* -------------------- 4. RUN OR SCHEDULE -------------------- */
      if (sendAfter === "immediately") {
        await api.post(`/campaigns/run-step`, {
          campaignId,
          stepId,
        });
      } else {
        await api.post(`/campaigns/schedule-step`, {
          campaignId,
          stepId,
          delayMinutes: delayTotal,
          sendOn: "any",
        });
      }

      /* -------------------- SUCCESS -------------------- */
      toast.success("Campaign created successfully");
      setOpen(false);
      onSuccess();
    } catch (err: any) {
      console.error("Campaign creation failed:", err);

      const message =
        err?.response?.data?.message ||
        err?.message ||
        "Campaign creation failed";

      toast.error(message);
    } finally {
      setLoading(false);
    }
  };

  /* --------- RENDER --------- */

  // Helper: find body text (for preview)
  const bodyText =
    selectedTemplate?.components?.find((c: any) => c.type === "BODY")?.text ||
    "";

  const headerComponent = selectedTemplate?.components?.find(
    (c: any) => c.type === "HEADER" && c.format === "TEXT",
  );
  const headerText = headerComponent?.text || "";
  const CAMPAIGN_NAME_MAX = 30;
  const MESSAGE_MAX = 1024;

  const decodeHtmlEntities = (text: string) => {
    if (!text) return "";
    const textarea = document.createElement("textarea");
    textarea.innerHTML = text;
    return textarea.value;
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent className="w-full max-w-lg max-h-[85vh] overflow-y-auto overflow-x-hidden break-words no-scrollbar">
        <DialogHeader className="border-b border-zinc-800 pb-4 mb-4">
          <DialogTitle className="text-2xl font-bold">
            Create Campaign
          </DialogTitle>
        </DialogHeader>

        <form
          className="space-y-6"
          onSubmit={(e) => {
            e.preventDefault();
            //handleSubmit();
          }}
        >
          {/* Campaign Name */}
          <div>
            <Label htmlFor="campaignName">Campaign Name</Label>
            <Input
              id="campaignName"
              value={campaignName}
              maxLength={CAMPAIGN_NAME_MAX}
              onChange={(e) => setCampaignName(e.target.value)}
              placeholder="Enter Campaign Name"
              className="mt-2 placeholder:text-gray-500 hover:border-purple-500 focus:ring-purple-500 transition-colors"
            />
            {errors.campaignName && (
              <p className="text-red-500 text-sm mt-1">{errors.campaignName}</p>
            )}
          </div>

          {/* Contact Group */}
          <div>
            <Label>Select Contact Group</Label>
            <Select value={selectedGroupId} onValueChange={setSelectedGroupId}>
              <SelectTrigger className="mt-2">
                <SelectValue placeholder="Choose a Group" />
              </SelectTrigger>
              <SelectContent className="max-h-60 overflow-y-auto">
                {contactGroups.map((g) => (
                  <SelectItem key={g.id} value={g.id}>
                    {g.name} ({g.count})
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {errors.contactGroupId && (
              <p className="text-red-500 text-sm mt-1">
                {errors.contactGroupId}
              </p>
            )}
          </div>

          {/* Message Type */}
          <div>
            <Label>Message Type</Label>
            <RadioGroup
              value={messageType}
              onValueChange={(v) => {
                setMessageType(v as MessageType);
                // reset type-specific errors
                setErrors((prev) => ({
                  ...prev,
                  description: undefined,
                  templateId: undefined,
                  templateParams: undefined,
                }));
              }}
              className="flex flex-wrap gap-4 mt-2"
            >
              <div className="flex items-center gap-2">
                <RadioGroupItem value="template" />
                <Label>WhatsApp Template</Label>
              </div>
              <div className="flex items-center gap-2">
                <RadioGroupItem value="message" />
                <Label>Text Message</Label>
              </div>
            </RadioGroup>
          </div>

          {/* TEXT MODE */}
          {messageType === "message" && (
            <>
              <Label>Message</Label>

              <div
                ref={editorRef}
                contentEditable
                className="border border-zinc-700 p-2 mt-2 rounded min-h-[100px] break-words overflow-hidden"
                onInput={() => {
                  if (!editorRef.current) return;

                  const text = editorRef.current.innerText;

                  // Enforce max length
                  if (text.length > MESSAGE_MAX) {
                    editorRef.current.innerText = text.slice(0, MESSAGE_MAX);

                    // Move cursor to end
                    const range = document.createRange();
                    const sel = window.getSelection();
                    range.selectNodeContents(editorRef.current);
                    range.collapse(false);
                    sel?.removeAllRanges();
                    sel?.addRange(range);
                  }

                  setDescription(editorRef.current.innerHTML);
                }}
              />

              <p className="text-xs text-gray-400 mt-1">
                {description.replace(/<[^>]*>/g, "").length}/{MESSAGE_MAX}{" "}
                characters
              </p>

              {errors.description && (
                <p className="text-red-500 text-sm mt-1">
                  {errors.description}
                </p>
              )}
            </>
          )}

          {/* TEMPLATE MODE */}
          {messageType === "template" && (
            <>
              {/* Template Select */}
              <div>
                <Label>Select WhatsApp Template</Label>
                <Select value={templateId} onValueChange={handleTemplateChange}>
                  <SelectTrigger className="mt-2">
                    <SelectValue placeholder="Select Template" />
                  </SelectTrigger>
                  <SelectContent className="max-h-60 overflow-y-auto">
                    {templates.map((t) => (
                      <SelectItem key={t.id} value={t.id}>
                        {t.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {errors.templateId && (
                  <p className="text-red-500 text-sm mt-1">
                    {errors.templateId}
                  </p>
                )}
              </div>

              {/* Variable Inputs */}
              {selectedTemplate && (
                <div className="mt-4">{renderTemplateVariableInputs()}</div>
              )}

              {/* Template Preview */}
              {selectedTemplate && (
                <div className="mt-4 p-4 rounded space-y-4 border border-zinc-700">
                  <h3 className="text-lg font-semibold text-purple-400">
                    Template Preview
                  </h3>

                  {/* HEADER */}
                  {selectedTemplate.components?.some(
                    (c: any) => c.type === "HEADER",
                  ) && (
                    <div>
                      <p className="text-gray-400 text-sm mb-1">Header</p>
                      {(() => {
                        const h = selectedTemplate.components.find(
                          (c: any) => c.type === "HEADER",
                        );

                        if (h.format === "TEXT") {
                          let txt = h.text || "";
                          const placeholders = extractPlaceholders(txt);
                          placeholders.forEach((p) => {
                            const val =
                              templateVariables[`header_${p}`] || `{{${p}}}`;
                            txt = txt.replace(`{{${p}}}`, val);
                          });
                          return (
                            <div className="p-2 rounded border border-zinc-700 mb-2 font-semibold">
                              {txt}
                            </div>
                          );
                        }

                        if (h.format === "IMAGE") {
                          const img =
                            templateVariables["header_media_url"] ||
                            h.example?.header_handle?.[0];
                          return (
                            <>
                              {img ? (
                                <img
                                  src={img}
                                  alt="header-img"
                                  className="w-full max-h-48 object-cover rounded border border-zinc-700"
                                />
                              ) : (
                                <div className="w-full h-32 bg-zinc-800 rounded border border-zinc-700 flex items-center justify-center text-gray-500">
                                  No Image Uploaded
                                </div>
                              )}
                              <p className="text-xs text-gray-400 mt-1">
                                This image will be used as template header.
                              </p>
                            </>
                          );
                        }

                        if (h.format === "VIDEO") {
                          const vid =
                            templateVariables["header_media_url"] ||
                            h.example?.header_handle?.[0];
                          return (
                            <>
                              {vid ? (
                                <video
                                  src={vid}
                                  controls
                                  className="w-full max-h-48 object-cover rounded border border-zinc-700"
                                />
                              ) : (
                                <div className="w-full h-32 bg-zinc-800 rounded border border-zinc-700 flex items-center justify-center text-gray-500">
                                  No Video Uploaded
                                </div>
                              )}
                            </>
                          );
                        }

                        if (h.format === "DOCUMENT") {
                          const doc =
                            templateVariables["header_media_url"] ||
                            h.example?.header_handle?.[0];
                          return (
                            <div className="p-2 rounded border border-zinc-700 mb-2 flex items-center gap-2">
                              <span className="text-xl">📄</span>
                              <span className="text-xs truncate">
                                {doc
                                  ? doc.split("/").pop()
                                  : "No Document Uploaded"}
                              </span>
                            </div>
                          );
                        }

                        return null;
                      })()}
                    </div>
                  )}

                  {/* BODY */}
                  {selectedTemplate.components?.some(
                    (c: any) => c.type === "BODY",
                  ) && (
                    <div>
                      <p className="text-gray-400 text-sm mb-1">Body</p>
                      <div className="p-3 rounded whitespace-pre-wrap break-words border border-zinc-700">
                        {(() => {
                          let txt = bodyText || "";
                          const placeholders = extractPlaceholders(txt);
                          placeholders.forEach((p) => {
                            const val =
                              templateVariables[`body_${p}`] || `{{${p}}}`;
                            txt = txt.replace(`{{${p}}}`, val);
                          });
                          return decodeHtmlEntities(txt);
                        })()}
                      </div>
                    </div>
                  )}

                  {/* BUTTONS */}
                  {selectedTemplate.components?.some(
                    (c: any) => c.type === "BUTTONS",
                  ) && (
                    <div>
                      <p className="text-gray-400 text-sm mb-1">Buttons</p>
                      <div className="flex flex-wrap gap-2 break-words">
                        {selectedTemplate.components
                          .find((c: any) => c.type === "BUTTONS")
                          .buttons.map((btn: any, idx: number) => (
                            <div
                              key={idx}
                              className="px-3 py-1 rounded border border-zinc-700 text-sm"
                            >
                              {btn.text}
                            </div>
                          ))}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </>
          )}

          {/* Send After */}
          <div>
            <Label>Send After</Label>
            <RadioGroup
              value={sendAfter}
              onValueChange={(v) => setSendAfter(v as any)}
              className="flex gap-6 mt-2"
            >
              <div className="flex items-center gap-2">
                <RadioGroupItem value="immediately" />
                <Label>Immediately</Label>
              </div>

              <div className="flex items-center gap-2">
                <RadioGroupItem value="delay" />
                <Label>Delay</Label>
              </div>
            </RadioGroup>
          </div>

          {/* Delay Picker */}
          {sendAfter === "delay" && (
            <div className="space-y-1">
              <Label>Pick Date & Time</Label>

              <Popover>
                <PopoverTrigger asChild>
                  <button
                    type="button"
                    className="flex items-center justify-between w-full p-2 rounded border border-zinc-700 "
                  >
                    <span>
                      {selectedDateTime
                        ? selectedDateTime.toLocaleString()
                        : "Select date & time"}
                    </span>
                    <CalendarIcon className="h-5 w-5 text-gray-400" />
                  </button>
                </PopoverTrigger>

                <PopoverContent className="rounded p-4 w-auto">
                  <Calendar
                    selected={selectedDateTime ?? undefined}
                    onSelect={(d) => {
                      if (!d) return;
                      const updated = selectedDateTime ?? new Date();
                      updated.setFullYear(d.getFullYear());
                      updated.setMonth(d.getMonth());
                      updated.setDate(d.getDate());
                      setSelectedDateTime(new Date(updated));
                    }}
                  />

                  <div className="grid grid-cols-2 gap-3 mt-4">
                    <select
                      className="bg-zinc-800 border border-zinc-700 p-2 rounded"
                      value={selectedDateTime?.getHours() ?? ""}
                      onChange={(e) => {
                        const updated = selectedDateTime ?? new Date();
                        updated.setHours(Number(e.target.value));
                        setSelectedDateTime(new Date(updated));
                      }}
                    >
                      {Array.from({ length: 24 }).map((_, i) => (
                        <option key={i} value={i}>
                          {i.toString().padStart(2, "0")}
                        </option>
                      ))}
                    </select>

                    <select
                      className="bg-zinc-800 border border-zinc-700 p-2 rounded"
                      value={selectedDateTime?.getMinutes() ?? ""}
                      onChange={(e) => {
                        const updated = selectedDateTime ?? new Date();
                        updated.setMinutes(Number(e.target.value));
                        setSelectedDateTime(new Date(updated));
                      }}
                    >
                      {Array.from({ length: 60 }).map((_, i) => (
                        <option key={i} value={i}>
                          {i.toString().padStart(2, "0")}
                        </option>
                      ))}
                    </select>
                  </div>
                </PopoverContent>
              </Popover>

              {errors.delay && (
                <p className="text-red-500 text-sm mt-1">{errors.delay}</p>
              )}
            </div>
          )}

          {/* Footer */}
          <DialogFooter className="border-t border-zinc-800 pt-5 flex justify-end gap-3">
            <Button
              type="button"
              variant="outline"
              onClick={() => setOpen(false)}
              disabled={loading}
            >
              Cancel
            </Button>

            <Button type="submit" disabled={loading} onClick={handleSubmit}>
              {loading ? "Saving..." : "Save"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
