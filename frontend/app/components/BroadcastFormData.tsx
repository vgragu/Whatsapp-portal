"use client";

import React, { useEffect, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { createBroadcast, saveBroadcastDraft } from "../api/broadcastApi";
import { useSearchParams } from "next/navigation";
import { toast } from "sonner";
import {
  Select,
  SelectTrigger,
  SelectValue,
  SelectContent,
  SelectItem,
} from "@/components/ui/select";
import { useTenantStore } from "../store/tenantStore";
import api from "@/lib/api";

type Template = {
  id: string;
  _id: string;
  name: string;
  language: string;
  category: string;
  status: string;
  components: Array<{
    type: string;
    format?: string;
    text?: string;
    example?: Record<string, any>;
  }>;
};

interface TemplateComponent {
  type: "HEADER" | "BODY" | "FOOTER" | "BUTTONS";
  format?: string;
  text?: string;
  example?: any;
  buttons?: TemplateButton[];
}

interface TemplateButton {
  type: "PHONE_NUMBER" | "URL" | "QUICK_REPLY";
  text: string;
  phone_number?: string;
  url?: string;
  payload?: string;
}

interface WAParameterText {
  type: "text";
  text: string;
}

interface WAParameterPayload {
  type: "payload";
  payload: string;
}

interface WAComponent {
  type: "body" | "footer" | "button";
  sub_type?: "quick_reply" | "url" | "phone_number";
  index?: string;
  parameters?: Array<WAParameterText | WAParameterPayload>;
}

interface Group {
  id: string;
  name: string;
  contacts: number;
}

interface Contact {
  id: string;
  phone: string;
}

type BroadcastFormDataProps = {
  showForm: boolean;
  setShowForm: React.Dispatch<React.SetStateAction<boolean>>;
};

export const BroadcastFormData: React.FC<BroadcastFormDataProps> = ({
  showForm,
  setShowForm,
}) => {
  const queryClient = useQueryClient();
  const { selectedTenant } = useTenantStore();
  const [templates, setTemplates] = useState<Template[]>([]);
  const [selectedTemplate, setSelectedTemplate] = useState<Template | null>(
    null,
  );
  const [availableGroups, setAvailableGroups] = useState<Group[]>([]);
  const searchParams = useSearchParams();
  const [selectedTemplateName, setSelectedTemplateName] = useState<
    string | null
  >(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [templateVariables, setTemplateVariables] = useState<
    Record<string, string>
  >({});
  const [isUploadingMedia, setIsUploadingMedia] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);

  const [form, setForm] = useState<{
    name: string;
    tenantId: string | undefined;
    targetChannel: string;
    broadcastType: string;
    messageText: string;
    mediaUrl: string;
    caption: string;
    templateId: string;
    templateComponents: string;
    userGroup: string;
    targetList: string;
    segmentList: string;
    autoRetry: boolean;
    retryInterval: string;
    retryCount: number;
    excludeOptOut: boolean;
    scheduleType: string;
    scheduledDate: string;
    scheduledHour: string;
    scheduledMinute: string;
    scheduledPeriod: string;
    contacts: Contact[];
    createdBy: string;
    audienceType: string;
    interval: number;
    cron: string;
  }>({
    name: "",
    tenantId: selectedTenant?.id,
    targetChannel: "",
    broadcastType: "",
    messageText: "",
    mediaUrl: "",
    caption: "",
    templateId: "",
    templateComponents: "",
    userGroup: "contactList",
    targetList: "",
    segmentList: "",
    autoRetry: false,
    retryInterval: "4h",
    retryCount: 3,
    excludeOptOut: false,
    scheduleType: "none",
    scheduledDate: "",
    scheduledHour: "12",
    scheduledMinute: "00",
    scheduledPeriod: "AM",
    contacts: [],
    createdBy: "admin123",
    audienceType: "group",
    interval: 300000,
    cron: "",
  });

  const mutation = useMutation({
    mutationFn: createBroadcast,
    onSuccess: () => {
      toast.success("Broadcast created successfully!");
      queryClient.invalidateQueries({ queryKey: ["broadcasts", "stats"] });
      setForm({
        name: "",
        tenantId: selectedTenant?.id,
        targetChannel: "",
        broadcastType: "",
        messageText: "",
        mediaUrl: "",
        caption: "",
        templateId: "",
        templateComponents: "",
        userGroup: "contactList",
        targetList: "",
        segmentList: "",
        autoRetry: false,
        retryInterval: "4h",
        retryCount: 3,
        excludeOptOut: false,
        scheduleType: "none",
        scheduledDate: "",
        scheduledHour: "12",
        scheduledMinute: "00",
        scheduledPeriod: "AM",
        contacts: [],
        createdBy: "admin123",
        audienceType: "group",
        interval: 300000,
        cron: "",
      });
    },
    onError: (err: any) => {
      toast.error(err.message || "❌ Failed to create broadcast");
    },
  });

  useEffect(() => {
    const gid = searchParams.get("groupId");
    if (gid && availableGroups.length > 0) {
      setForm((prev) => ({
        ...prev,
        targetList: gid,
      }));

      // 2) Manually trigger your function
      handleTargetListChange({
        target: {
          name: "targetList",
          value: gid,
          type: "select-one",
          checked: false,
        },
      } as any);
    }
  }, [searchParams, availableGroups]);

  useEffect(() => {
    const saved = localStorage.getItem("draft_to_load");
    if (!saved) return;

    try {
      const draft = JSON.parse(saved);
      console.log("Auto loaded draft:", draft);

      setForm((prev) => ({
        ...prev,
        ...draft,
        contacts: draft.contacts || prev.contacts,
        templateComponents: draft.templateComponents || "",
      }));

      // Load template preview if templateId exists
      if (draft.templateId) {
        const tpl = templates.find(
          (t) =>
            (t as any).id === draft.templateId || t._id === draft.templateId,
        );
        setSelectedTemplate(tpl || null);
      }

      // Clear auto-load so it doesn’t reload every time
      localStorage.removeItem("draft_to_load");
    } catch (err) {
      console.error("Failed to auto-load draft:", err);
    }
  }, [templates]);

  //
  async function deleteIfLoadedFromDraft() {
    const draftId = localStorage.getItem("draft_id");
    const loaded = localStorage.getItem("draft_loaded");
    // not loaded → skip
    if (!draftId || !loaded) return;

    try {
      await api.delete(
        `${process.env.NEXT_PUBLIC_API_URL}/broadcasts/drafts/${draftId}`,
      );

      toast.info("Draft removed after submit");

      // clear
      localStorage.removeItem("draft_id");
      localStorage.removeItem("draft_to_load");
      localStorage.removeItem("draft_loaded");

      // tell dashboard to refresh
      window.dispatchEvent(new Event("drafts-updated"));
    } catch (err) {
      console.error("Delete draft failed:", err);
    }
  }

  async function handleTargetListChange(
    e: React.ChangeEvent<
      HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement
    >,
  ) {
    const { name, value, type } = e.target;
    const checked =
      type === "checkbox" && e.target instanceof HTMLInputElement
        ? e.target.checked
        : false;
    const groupId = value;

    try {
      const res = await api.get(
        `${process.env.NEXT_PUBLIC_API_URL}/group/${groupId}`,
      );
      const resData = res.data.contacts;

      const contacts: any[] = [];

      resData.forEach((list: any, index: number) => {
        const formattedPhone = list.contact.phone;
        contacts.push({
          id: String(index + 1),
          phone: formattedPhone,
        });
      });

      setForm((prev) => ({
        ...prev,
        [name]: type === "checkbox" ? checked : value,
        contacts: contacts,
      }));

      // Clear errors once contacts are successfully loaded
      setErrors((prevErrors) => {
        const nextErrors = { ...prevErrors };
        delete nextErrors.targetList;
        return nextErrors;
      });

      console.log("Updated Contacts:", contacts);
    } catch (err) {
      console.error("group fetch error:", err);
    }
  }

  /*const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    const { name, value, type, checked } = e.target;
    setForm({ ...form, [name]: type === "checkbox" ? checked : value });
    
    // when selecting template
    if (name === "templateId") {
      const found = templates.find((tpl: any) => tpl.id === value);
      setSelectedTemplate(found || null);
      if (e.target instanceof HTMLSelectElement) {
          const selectedText = e.target.selectedOptions[0]?.text || ""; // ← option text
          setSelectedTemplateName(selectedText || null);
      }
    }
  };*/
  const handleChange = (
    e: React.ChangeEvent<
      HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement
    >,
  ) => {
    const { name, value, type } = e.target;
    const checked =
      type === "checkbox" && e.target instanceof HTMLInputElement
        ? e.target.checked
        : false;

    // 1️⃣ Build next form state
    const nextForm = {
      ...form,
      [name]: type === "checkbox" ? checked : value,
    };

    if (name === "userGroup") {
      if (value === "manual-selection") {
        nextForm.contacts = [{ id: crypto.randomUUID(), phone: "" }];
        nextForm.audienceType = "manual-selection";
      } else if (value === "contactList") {
        nextForm.targetList = "";
        nextForm.contacts = [];
        nextForm.audienceType = "group";
      }
    }

    setForm(nextForm);

    // 2️⃣ Template logic: Immediate update for better UI response
    if (name === "templateId") {
      setTemplateVariables({});
      const found = templates.find(
        (t) =>
          String(t.id) === String(value) || String(t._id) === String(value),
      );
      if (found) {
        setSelectedTemplate(found);
        setSelectedTemplateName(found.name);
      } else {
        setSelectedTemplate(null);
        setSelectedTemplateName(null);
      }
    }

    // 3️⃣ Validate using nextForm (NOT form)
    const newErrors: Record<string, string> = {};

    if (!nextForm.name?.trim()) {
      newErrors.name = "Broadcast name is required";
    }

    if (!nextForm.targetChannel) {
      newErrors.targetChannel = "Target channel is required";
    }

    if (!nextForm.broadcastType) {
      newErrors.broadcastType = "Broadcast type is required";
    }

    if (
      nextForm.broadcastType === "free-text" &&
      !nextForm.messageText?.trim()
    ) {
      newErrors.messageText = "Message text is required";
    }

    if (
      nextForm.broadcastType !== "free-text" &&
      nextForm.broadcastType !== "template" &&
      !nextForm.mediaUrl?.trim()
    ) {
      newErrors.mediaUrl = "Media URL is required";
    }

    if (nextForm.broadcastType === "template" && !nextForm.templateId) {
      newErrors.templateId = "Please select a template";
    }

    if (nextForm.userGroup === "manual-selection") {
      if (nextForm.contacts.length === 0) {
        newErrors.contacts = "At least one contact is required";
      } else {
        nextForm.contacts.forEach((c, i) => {
          if (!c.phone?.trim()) {
            newErrors[`contacts.${i}`] = "Phone number is required";
          }
        });
      }
    }

    if (nextForm.userGroup === "contactList") {
      if (!nextForm.targetList) {
        newErrors.targetList = "Please select a contact list";
      } else if (nextForm.contacts.length === 0) {
        newErrors.targetList = "The selected contact list is empty";
      } else {
        nextForm.contacts.forEach((c, i) => {
          if (!c.phone?.trim()) {
            newErrors.targetList =
              "Some contacts in the list are missing phone numbers";
          }
        });
      }
    }

    if (nextForm.scheduleType === "cron") {
      if (!nextForm.scheduledDate) newErrors.scheduledDate = "Date is required";
      if (!nextForm.scheduledHour) newErrors.scheduledHour = "Hour is required";
      if (!nextForm.scheduledMinute)
        newErrors.scheduledMinute = "Minute is required";
      if (!nextForm.scheduledPeriod)
        newErrors.scheduledPeriod = "AM/PM is required";
    }

    // 4️⃣ Update errors
    setErrors(newErrors);
  };

  const handlePhoneChange = (index: number, value: string) => {
    const contacts = [...form.contacts];
    contacts[index].phone = value;
    setForm({ ...form, contacts });

    if (!validateForm()) {
      return; // stop submission
    }
  };

  const removeContact = (index: number) => {
    setForm((prev) => ({
      ...prev,
      contacts: prev.contacts.filter((_, i) => i !== index),
    }));
  };

  // const addContact = () => {
  //   setForm({
  //     ...form,
  //     contacts: [...form.contacts, { id: String(form.contacts.length + 1), phone: "91" }],
  //   });
  // };

  const addContact = () => {
    setForm((prev) => ({
      ...prev,
      contacts: [
        ...prev.contacts,
        {
          id: crypto.randomUUID(),
          //phone: "91",
          phone: "",
        },
      ],
    }));
  };

  // Automatically generate cron when date or time changes
  React.useEffect(() => {
    const { scheduledDate, scheduledHour, scheduledMinute, scheduledPeriod } =
      form;

    if (!scheduledDate || !scheduledHour || scheduledMinute === "") return;

    const hour = parseInt(scheduledHour, 10);
    const minute = parseInt(scheduledMinute, 10);

    // Convert 12h → 24h
    let hour24 = hour;
    if (scheduledPeriod === "PM" && hour !== 12) hour24 = hour + 12;
    if (scheduledPeriod === "AM" && hour === 12) hour24 = 0;

    // Use split instead of new Date() to avoid UTC rollover issues
    const [year, monthStr, dayStr] = scheduledDate.split("-");
    const day = parseInt(dayStr, 10);
    const month = parseInt(monthStr, 10);

    const cronExp = `${minute} ${hour24} ${day} ${month} *`;

    if (form.cron !== cronExp) {
      setForm((prev) => ({ ...prev, cron: cronExp }));
    }
  }, [
    form.scheduledDate,
    form.scheduledHour,
    form.scheduledMinute,
    form.scheduledPeriod,
  ]);

  // Fetch all templates (only APPROVED)
  useEffect(() => {
    const businessId = selectedTenant?.id;
    api
      .get<Template[]>(
        `${process.env.NEXT_PUBLIC_API_URL}/template-db/business/${businessId}`,
      )
      .then((res) => {
        console.log(res);
        const approved = res.data.filter((t) => t.status === "APPROVED");
        setTemplates(approved);
      })
      .catch((err) => console.error("Template fetch error:", err));
  }, [selectedTenant?.id]);

  // Fetch all groups
  useEffect(() => {
    api
      .get<any[]>(
        `${process.env.NEXT_PUBLIC_API_URL}/group?tenant=${selectedTenant?.id}`,
      )
      .then((res) => {
        const groupData = res.data;
        const fetchedGroups = Array.isArray(groupData) ? groupData : [];
        setAvailableGroups(
          fetchedGroups.map((g) => ({
            id: g.id,
            name: g.name,
            contacts: g._count?.contacts || 0,
          })),
        );
      })
      .catch((err) => console.error("Group fetch error:", err));
  }, [selectedTenant]);

  // When template changes, fetch its full details
  /*const handleTemplateChange = async (e: React.ChangeEvent<HTMLSelectElement>) => {
    const id = e.target.value;
    if (!id) {
      setSelectedTemplate(null);
      return;
    }

    try {
      const res = await axios.get<Template>(
        `${process.env.NEXT_PUBLIC_API_URL}/template-db/${id}`
      );
      setSelectedTemplate(res.data);
    } catch (err) {
      console.error("Error fetching template details:", err);
    }
  };

  // Extract parts for preview
  const header = selectedTemplate?.components.find((c) => c.type === "HEADER");
  const body = selectedTemplate?.components.find((c) => c.type === "BODY");
  const footer = selectedTemplate?.components.find((c) => c.type === "FOOTER");
  const buttons = selectedTemplate?.components.filter((c) => c.type === "BUTTONS");*/

  const extractPlaceholders = (text: string): string[] => {
    if (!text) return [];
    const matches = text.match(/{{\d+}}/g) || [];
    return matches.map((m) => m.replace("{{", "").replace("}}", ""));
  };

  const handleMediaUpload = async (
    e: React.ChangeEvent<HTMLInputElement>,
    type: "IMAGE" | "VIDEO" | "DOCUMENT",
    isTemplate: boolean = true,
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
    setUploadError(null);

    try {
      const formData = new FormData();
      formData.append("file", file);

      const res = await api.post("/uploads", formData, {
        headers: { "Content-Type": "multipart/form-data" },
      });

      const uploadedUrl = res.data.file.serverUrl;
      if (isTemplate) {
        setTemplateVariables((prev) => ({
          ...prev,
          header_media_url: uploadedUrl,
        }));
      } else {
        setForm((prev) => ({
          ...prev,
          mediaUrl: uploadedUrl,
        }));
      }
      toast.success(`${type.toLowerCase()} uploaded successfully!`);
    } catch (err: any) {
      console.error("Upload error:", err);
      const msg = err.response?.data?.message || "Upload failed";
      setUploadError(msg);
      toast.error(msg);
    } finally {
      setIsUploadingMedia(false);
    }
  };

  // Sync selectedTemplate when ID or templates change (critical for drafts/initial load)
  useEffect(() => {
    if (form.templateId && templates.length > 0) {
      const found = templates.find(
        (t) =>
          String(t.id) === String(form.templateId) ||
          String(t._id) === String(form.templateId),
      );
      if (found && (!selectedTemplate || selectedTemplate._id !== found._id)) {
        setSelectedTemplate(found);
        setSelectedTemplateName(found.name);
      }
    } else if (!form.templateId && selectedTemplate) {
      setSelectedTemplate(null);
      setSelectedTemplateName(null);
    }
  }, [form.templateId, templates, selectedTemplate]);

  const buildWhatsAppComponents = (
    components: TemplateComponent[],
  ): WAComponent[] => {
    const output: WAComponent[] = [];

    components.forEach((component) => {
      // -------------------------------------
      // BODY → use example.body_text values
      // -------------------------------------
      if (component.type === "BODY") {
        const values = component.example?.body_text || [];

        const parameters: WAParameterText[] = values.map((value: string) => ({
          type: "text",
          text: value,
        }));

        output.push({
          type: "body",
          parameters,
        });
      }

      // -------------------------------------
      // FOOTER → use example.footer_text values
      // -------------------------------------
      if (component.type === "FOOTER") {
        const values = (component.example as any)?.footer_text || [];

        let parameters;

        if (values.length > 0) {
          parameters = values.map(
            (value: string) =>
              ({
                type: "text",
                text: value,
              }) as WAParameterText,
          );
        } else {
          // If no example text provided → use static footer text
          parameters = [
            {
              type: "text" as const,
              text: component.text || "",
            },
          ];
        }

        output.push({
          type: "footer",
          parameters,
        });
      }

      // -------------------------------------
      // BUTTONS
      // -------------------------------------
      if (component.type === "BUTTONS" && component.buttons) {
        component.buttons.forEach((btn, index) => {
          if (btn.type === "PHONE_NUMBER") {
            output.push({
              type: "button",
              sub_type: "phone_number",
              index: index.toString(),
              parameters: [
                {
                  type: "payload",
                  payload: btn.phone_number || "",
                } as WAParameterPayload,
              ],
            });
          }

          if (btn.type === "URL") {
            output.push({
              type: "button",
              sub_type: "url",
              index: index.toString(),
              parameters: [
                {
                  type: "payload",
                  payload: btn.url || "",
                } as WAParameterPayload,
              ],
            });
          }

          if (btn.type === "QUICK_REPLY") {
            output.push({
              type: "button",
              sub_type: "quick_reply",
              index: index.toString(),
              parameters: [
                {
                  type: "payload",
                  payload: btn.payload || "",
                } as WAParameterPayload,
              ],
            });
          }
        });
      }
    });

    return output;
  };

  useEffect(() => {
    if (!selectedTemplate) return;

    const components = selectedTemplate.components as TemplateComponent[];

    const waComponents = buildWhatsAppComponents(components);

    setForm((prev) => ({
      ...prev,
      templateComponents: JSON.stringify(waComponents, null, 2),
    }));
  }, [selectedTemplate]);

  // ✅ WhatsApp Preview Renderer
  /*const renderWhatsAppPreview = (components: any[]) => (
    <div className="w-full max-w-[360px] bg-[#f0e9df] rounded-xl shadow-lg overflow-hidden mx-auto mt-4">
      <div className="bg-[#075E54] text-white px-4 py-2 flex items-center gap-3">
        <div className="w-8 h-8 rounded-full bg-white/20" />
        <div className="flex-1 text-center font-semibold">Nibav Lifts</div>
      </div>

      <div className="border w-80 rounded-lg bg-white shadow-md text-sm font-sans mt-6 mx-2">
        {components.map((c, idx) => {
          if (c.type === "HEADER") {
            if (c.format === "IMAGE" && c.example?.header_handle?.[0]) {
              return (
                <Image
                  key={idx}
                  src={c.example.header_handle[0]}
                  alt="Header"
                  width={360}
                  height={180}
                  unoptimized
                  className="w-full rounded-t-lg"
                />
              );
            }
            if (c.format === "TEXT") {
              return (
                <div key={idx} className="font-semibold mb-2 px-3 pt-5">
                  {c.text}
                </div>
              );
            }
          }

          if (c.type === "BODY") {
            return (
              <div
                key={idx}
                className="p-3 text-gray-900"
                dangerouslySetInnerHTML={{ __html: c.text }}
              />
            );
          }

          if (c.type === "FOOTER") {
            return (
              <div key={idx} className="px-3 pb-2 text-gray-500 text-xs">
                {c.text}
              </div>
            );
          }

          if (c.type === "BUTTONS" && c.buttons) {
            return (
              <div key={idx} className="border-t flex flex-col">
                {c.buttons.map((b: any, bi: number) => (
                  <button
                    key={bi}
                    className="text-green-600 font-medium px-3 py-2 text-left hover:bg-gray-100"
                  >
                    {b.text}
                  </button>
                ))}
              </div>
            );
          }
          return null;
        })}
      </div>
      <div className="p-3">
        <input
          className="w-full border rounded p-2 text-sm"
          placeholder="Type a message"
        />
      </div>
    </div>
  );*/
  // ✅ Template Variable Inputs
  const renderTemplateVariableInputs = () => {
    if (!selectedTemplate) return null;

    const components = (selectedTemplate.components ||
      []) as TemplateComponent[];
    if (components.length === 0) return null;

    // Filter out components that actually have variables to avoid empty title
    const hasVariables = components.some((c) => {
      if (
        c.type === "HEADER" &&
        ["IMAGE", "VIDEO", "DOCUMENT", "TEXT"].includes(
          c.format?.toUpperCase() || "",
        )
      ) {
        if (c.format?.toUpperCase() === "TEXT")
          return extractPlaceholders(c.text || "").length > 0;
        return true;
      }
      if (c.type === "BODY")
        return extractPlaceholders(c.text || "").length > 0;
      return false;
    });

    if (!hasVariables) return null;

    return (
      <div className="space-y-4 p-4 bg-[#1e293b] rounded-lg border border-gray-700">
        <h3 className="text-sm font-semibold text-gray-300 mb-2">
          Template Variables
        </h3>

        {components.map((c, idx) => {
          const compKey = `vcomp-${idx}`;
          if (c.type === "HEADER") {
            const format = c.format?.toUpperCase();
            if (["IMAGE", "VIDEO", "DOCUMENT"].includes(format || "")) {
              return (
                <div key={compKey} className="space-y-1">
                  <label className="text-xs text-gray-400">
                    Header {c.format} (Max{" "}
                    {format === "IMAGE"
                      ? "5MB"
                      : format === "VIDEO"
                        ? "15MB"
                        : "25MB"}
                    )
                  </label>
                  <div className="flex flex-col gap-2">
                    <input
                      type="file"
                      accept={
                        format === "IMAGE"
                          ? "image/png,image/jpeg"
                          : format === "VIDEO"
                            ? "video/mp4"
                            : "application/pdf"
                      }
                      onChange={(e) => handleMediaUpload(e, format as any)}
                      disabled={isUploadingMedia}
                      className="w-full bg-[#0f172a] text-gray-200 border border-gray-700 rounded px-3 py-1.5 text-sm outline-none focus:ring-1 focus:ring-primary file:mr-4 file:py-1 file:px-4 file:rounded file:border-0 file:text-xs file:font-semibold file:bg-gray-700 file:text-white hover:file:bg-gray-600 disabled:opacity-50"
                    />
                    {isUploadingMedia && (
                      <span className="text-xs text-blue-400 animate-pulse">
                        Uploading...
                      </span>
                    )}
                    {templateVariables["header_media_url"] &&
                      !isUploadingMedia && (
                        <div className="flex items-center gap-2">
                          <span className="text-xs text-green-400 truncate max-w-[200px]">
                            File uploaded:{" "}
                            {templateVariables["header_media_url"]
                              .split("/")
                              .pop()}
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              setTemplateVariables((prev) => ({
                                ...prev,
                                header_media_url: "",
                              }))
                            }
                            className="text-xs text-red-400 hover:text-red-300"
                          >
                            Remove
                          </button>
                        </div>
                      )}
                  </div>
                </div>
              );
            }
            if (format === "TEXT") {
              const placeholders = extractPlaceholders(c.text || "");
              if (placeholders.length === 0) return null;
              return (
                <div key={compKey} className="space-y-3">
                  {placeholders.map((p) => (
                    <div key={`${compKey}-hvar-${p}`} className="space-y-1">
                      <label className="text-xs text-gray-400">
                        Header Variable {"{{"}
                        {p}
                        {"}}"}
                      </label>
                      <input
                        type="text"
                        placeholder={`Value for {{${p}}}`}
                        value={templateVariables[`header_${p}`] || ""}
                        onChange={(e) =>
                          setTemplateVariables((prev) => ({
                            ...prev,
                            [`header_${p}`]: e.target.value,
                          }))
                        }
                        className="w-full bg-[#0f172a] text-gray-200 border border-gray-700 rounded px-3 py-1.5 text-sm outline-none focus:ring-1 focus:ring-primary"
                      />
                    </div>
                  ))}
                </div>
              );
            }
          }

          if (c.type === "BODY") {
            const placeholders = extractPlaceholders(c.text || "");
            if (placeholders.length === 0) return null;

            return (
              <div key={compKey} className="space-y-3">
                {placeholders.map((p) => (
                  <div key={`${compKey}-bvar-${p}`} className="space-y-1">
                    <label className="text-xs text-gray-400">
                      Variable {"{{"}
                      {p}
                      {"}}"}
                    </label>
                    <input
                      type="text"
                      placeholder={`Value for {{${p}}}`}
                      value={templateVariables[`body_${p}`] || ""}
                      onChange={(e) =>
                        setTemplateVariables((prev) => ({
                          ...prev,
                          [`body_${p}`]: e.target.value,
                        }))
                      }
                      className="w-full bg-[#0f172a] text-gray-200 border border-gray-700 rounded px-3 py-1.5 text-sm outline-none focus:ring-1 focus:ring-primary"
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

  // ✅ Full WhatsApp Style UI
  const renderWhatsAppPreview = (components: any[]) => {
    return (
      <div className="w-full max-w-[380px] bg-[#efeae2] rounded-2xl shadow-2xl overflow-hidden mx-auto mt-4 border border-gray-300">
        {/* HEADER */}
        <div className="bg-[#005d4b] text-white px-4 py-4 flex items-center relative">
          {/* Profile circle placeholder */}
          <div className="w-10 h-10 rounded-full bg-white/20"></div>

          {/* Centered Name */}
          <div className="absolute left-0 right-0 flex justify-center pointer-events-none">
            <span className="font-bold text-lg">Nibav Lifts</span>
          </div>
        </div>

        {/* CHAT AREA */}
        <div className="p-4 h-[440px] overflow-y-auto flex flex-col items-center">
          {/* Main Content Card (as per image) */}
          <div className="relative w-full bg-white rounded-xl border border-gray-300 shadow-sm p-4 flex flex-col min-h-[360px]">
            {/* Scroll Indicators (Mockup as seen in image) */}
            <div className="absolute right-1 top-2 text-gray-400 text-[10px] select-none">
              ▲
            </div>
            <div className="absolute right-1 bottom-2 text-gray-400 text-[10px] select-none">
              ▼
            </div>

            <div className="flex-1 overflow-hidden">
              {/* Render Template Components */}
              {components.map((c, i) => {
                const format = c.format?.toUpperCase();
                const mediaUrl =
                  templateVariables["header_media_url"] ||
                  c.example?.header_handle?.[0];

                if (c.type === "HEADER") {
                  if (format === "IMAGE" && mediaUrl) {
                    return (
                      <img
                        key={i}
                        src={mediaUrl}
                        className="w-full rounded-lg mb-3"
                        alt="header"
                      />
                    );
                  }
                  if (format === "VIDEO" && mediaUrl) {
                    return (
                      <video
                        key={i}
                        src={mediaUrl}
                        controls
                        className="w-full rounded-lg mb-3"
                      ></video>
                    );
                  }
                  if (format === "DOCUMENT" && mediaUrl) {
                    try {
                      const fileUrl = String(mediaUrl);

                      // get filename without query parameters
                      const fileName =
                        fileUrl.split("/").pop()?.split("?")[0] || "Document";

                      // detect extension correctly
                      const ext =
                        fileName.split(".").pop()?.toLowerCase() || "";

                      // Icon per file type
                      const fileIcons = {
                        pdf: "📕",
                        doc: "📝",
                        docx: "📝",
                        xls: "📊",
                        xlsx: "📊",
                        zip: "🗂️",
                        rar: "🗂️",
                      };
                      const fileIcon =
                        fileIcons[ext as keyof typeof fileIcons] || "📄";

                      return (
                        <div
                          key={i}
                          className="mb-3 flex gap-3 p-2 border rounded-md bg-gray-50 hover:bg-gray-100 cursor-pointer text-sm"
                          onClick={() => window.open(fileUrl, "_blank")}
                        >
                          <div className="w-8 h-8 flex items-center justify-center text-xl">
                            {fileIcon}
                          </div>
                          <div className="flex flex-col justify-center flex-1 overflow-hidden">
                            <p className="font-semibold text-gray-800 truncate">
                              {fileName}
                            </p>
                          </div>
                        </div>
                      );
                    } catch (err) {
                      console.error("Error rendering document preview:", err);
                      return null;
                    }
                  }
                  if (format === "TEXT") {
                    let headerText = c.text || "";
                    const placeholders = extractPlaceholders(headerText);
                    placeholders.forEach((p) => {
                      const val =
                        templateVariables[`header_${p}`] || `{{${p}}}`;
                      headerText = headerText.replace(`{{${p}}}`, val);
                    });
                    return (
                      <div key={i} className="font-bold mb-2 text-gray-900">
                        {headerText}
                      </div>
                    );
                  }
                }

                if (c.type === "BODY") {
                  let bodyText = c.text || "";
                  const placeholders = extractPlaceholders(bodyText);
                  placeholders.forEach((p) => {
                    const val =
                      templateVariables[`body_${p}`] ||
                      (c.example?.body_text?.[0]?.[parseInt(p) - 1] ??
                        `{{${p}}}`);
                    bodyText = bodyText.replace(`{{${p}}}`, val);
                  });

                  return (
                    <div
                      key={i}
                      className="text-gray-800 whitespace-pre-wrap text-[15px] leading-relaxed"
                      dangerouslySetInnerHTML={{ __html: bodyText }}
                    />
                  );
                }

                if (c.type === "FOOTER") {
                  return (
                    <div
                      key={i}
                      className="mt-2 text-gray-500 text-[12px] italic"
                    >
                      {c.text}
                    </div>
                  );
                }

                if (c.type === "BUTTONS") {
                  return (
                    <div key={i} className="mt-4 pt-3 border-t border-gray-100">
                      {c.buttons.map((b: any, bi: number) => (
                        <div
                          key={bi}
                          className="mb-2 text-center py-2 bg-gray-50 rounded border border-gray-200 text-green-700 font-semibold cursor-default"
                        >
                          {b.text}
                        </div>
                      ))}
                    </div>
                  );
                }

                return null;
              })}
            </div>
          </div>
        </div>

        {/* CHAT INPUT AREA (Styled exactly as mocked image) */}
        <div className="px-5 pb-8 bg-[#efeae2]">
          <div className="w-full bg-[#eeeae3] rounded-lg border border-gray-400 px-4 h-14 flex items-center shadow-inner">
            <span className="text-white text-[17px] opacity-100">
              Type a message
            </span>
          </div>
        </div>
      </div>
    );
  };

  /*const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    mutation.mutate(form);
  };*/

  const handleSaveDraft = async () => {
    try {
      // VALIDATION: Broadcast Name is required
      // if (!form.name || form.name.trim() === "") {
      //   toast.error("Broadcast Name is required");
      //   return;
      // }
      if (!validateForm()) {
        return; // stop submission
      }

      const res = await saveBroadcastDraft({
        ...form,
        timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
      });
      toast.success("Draft saved successfully!");

      console.log("Draft Saved:", res);
      setShowForm(false);
      localStorage.removeItem("draft_id");
      localStorage.removeItem("draft_to_load");
      localStorage.removeItem("draft_loaded");
    } catch (err: any) {
      console.error(err);
      toast.error("Failed to save draft");
    }
  };

  function validateForm() {
    const newErrors: Record<string, string> = {};
    console.log(form);
    if (!form.name.trim()) {
      newErrors.name = "Broadcast name is required";
    }

    if (!form.targetChannel) {
      newErrors.targetChannel = "Target channel is required";
    }

    if (!form.broadcastType) {
      newErrors.broadcastType = "Broadcast type is required";
    }

    if (form.broadcastType === "free-text" && !form.messageText.trim()) {
      newErrors.messageText = "Message text is required";
    }

    if (
      form.broadcastType !== "free-text" &&
      form.broadcastType !== "template" &&
      !form.mediaUrl.trim()
    ) {
      newErrors.mediaUrl = "Media URL is required";
    }

    if (form.broadcastType === "template" && !form.templateId) {
      newErrors.templateId = "Please select a template";
    }

    if (form.userGroup === "manual-selection") {
      if (form.contacts.length === 0) {
        newErrors.contacts = "At least one contact is required";
      } else {
        form.contacts.forEach((c: Contact, i: number) => {
          if (!c.phone?.trim()) {
            newErrors[`contacts.${i}`] = "Phone number is required";
          }
        });
      }
    }

    if (form.userGroup === "contactList") {
      if (!form.targetList) {
        newErrors.targetList = "Please select a contact list";
      } else if (form.contacts.length === 0) {
        newErrors.targetList = "The selected contact list is empty";
      } else {
        form.contacts.forEach((c: Contact, i: number) => {
          if (!c.phone?.trim()) {
            newErrors.targetList =
              "Some contacts in the list are missing phone numbers";
          }
        });
      }
    }

    if (form.scheduleType === "cron") {
      if (!form.scheduledDate) newErrors.scheduledDate = "Date is required";
      if (!form.scheduledHour) newErrors.scheduledHour = "Hour is required";
      if (!form.scheduledMinute)
        newErrors.scheduledMinute = "Minute is required";
      if (!form.scheduledPeriod)
        newErrors.scheduledPeriod = "AM/PM is required";
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  }

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    if (!validateForm()) {
      return; // stop submission
    }

    // Map frontend form to backend payload
    const payload = {
      name: form.name,
      tenantId: selectedTenant?.id,
      sender: form.targetChannel, // map frontend targetChannel -> backend sender
      messageType: form.broadcastType, // map broadcastType -> messageType
      messageText: form.messageText,
      mediaUrl: form.mediaUrl,
      caption: form.caption,
      templateId: form.templateId,
      //templateComponents: form.templateComponents ? JSON.parse(form.templateComponents) : [],
      templateComponents:
        selectedTemplate?.components.map((c: any) => {
          if (c.type === "HEADER") {
            const format = c.format?.toUpperCase();
            if (
              templateVariables["header_media_url"] &&
              ["IMAGE", "VIDEO", "DOCUMENT"].includes(format)
            ) {
              return {
                ...c,
                example: {
                  ...c.example,
                  header_handle: [templateVariables["header_media_url"]],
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
                (p) =>
                  templateVariables[`body_${p}`] ||
                  (c.example?.body_text?.[0]?.[parseInt(p) - 1] ?? ""),
              );
              return {
                ...c,
                example: {
                  ...c.example,
                  body_text: [body_text], // Backend expects body_text[0] to be the array of params
                },
              };
            }
          }
          return c;
        }) ?? [],
      contacts: form.contacts,
      createdBy: form.createdBy,
      audienceType: form.audienceType,
      scheduleType: form.scheduleType,
      autoRetry: form.autoRetry,
      retryCount: Number(form.retryCount),
      interval: Number(form.interval),
      cron: form.cron,
      timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
    };
    console.log(payload);
    mutation.mutate(payload);
    deleteIfLoadedFromDraft();
    setShowForm(false);
  };

  return (
    <div
      className={
        form.broadcastType === "template"
          ? "grid grid-cols-1 lg:grid-cols-4 gap-8 p-6"
          : "grid grid-cols-1 p-6"
      }
    >
      <div
        className={`bg-[#0f172a] text-gray-100 p-8 rounded-xl shadow-lg border border-gray-800 space-y-4 ${
          form.broadcastType === "template" ? "lg:col-span-3" : "col-span-1"
        }`}
      >
        <h2 className="text-2xl font-semibold mb-6 text-white">
          {" "}
          Create Broadcast
        </h2>

        <form onSubmit={handleSubmit} className="space-y-6">
          {/* Broadcast Name */}
          <div>
            <label className="block text-sm font-medium text-gray-400 mb-1">
              Broadcast Name
            </label>
            <input
              type="text"
              name="name"
              value={form.name}
              maxLength={100}
              onChange={handleChange}
              placeholder="Enter name"
              className="w-full bg-[#1e293b] text-gray-200 border border-gray-700 rounded-lg px-3 py-2 focus:ring-2 focus:ring-white-600 focus:border-primary-600 outline-none"
            />
            {errors.name && (
              <p className="text-red-400 text-sm mt-1">{errors.name}</p>
            )}
          </div>

          {/* Target Channel */}
          <div>
            <label className="block text-sm font-medium text-gray-400 mb-1">
              Target Channel
            </label>
            <select
              name="targetChannel"
              value={form.targetChannel}
              onChange={handleChange}
              className="w-full bg-[#1e293b] text-gray-200 border border-gray-700 rounded-lg px-3 py-2 focus:ring-2 focus:ring-white-600 focus:border-primary-600 outline-none"
            >
              <option value="">Select Channel</option>
              <option value="whatsapp">WhatsApp</option>
              <option value="sms">SMS</option>
              <option value="email">Email</option>
            </select>
            {errors.targetChannel && (
              <p className="text-red-400 text-sm mt-1">
                {errors.targetChannel}
              </p>
            )}
          </div>

          {/* Broadcast Type */}
          <div>
            <label className="block text-sm font-medium text-gray-400 mb-1">
              Broadcast Type
            </label>
            <select
              name="broadcastType"
              value={form.broadcastType}
              onChange={handleChange}
              className="w-full bg-[#1e293b] text-gray-200 border border-gray-700 rounded-lg px-3 py-2 focus:ring-2 focus:ring-white-600 focus:border-primary-600 outline-none"
            >
              <option value="">Select Message Type</option>
              <option value="template">Send Template Message</option>
              <option value="free-text">Send Custom Message</option>
              {/* <option value="image">Image</option> */}
            </select>
            {errors.broadcastType && (
              <p className="text-red-400 text-sm mt-1">
                {errors.broadcastType}
              </p>
            )}
          </div>

          {/* Message Text */}
          {form.broadcastType === "free-text" && (
            <div>
              <label
                className="block text-sm font-medium text-gray-400 mb-1"
                htmlFor="messageText"
              >
                Message Text
              </label>
              <textarea
                id="messageText"
                name="messageText"
                placeholder="Enter your message"
                value={form.messageText}
                onChange={handleChange}
                // required={form.broadcastType === "free-text"}
                className="w-full bg-[#1e293b] text-gray-200 border border-gray-700 rounded-lg px-3 py-2 focus:ring-2 focus:ring-white-600 focus:border-primary-600 outline-none"
              />
              {errors.messageText && (
                <p className="text-red-400 text-sm mt-1">
                  {errors.messageText}
                </p>
              )}
            </div>
          )}

          {/* Media URL */}
          {form.broadcastType !== "free-text" &&
            form.broadcastType !== "template" &&
            (form.broadcastType as any) === "hide_backup" && (
              <div>
                <label
                  className="block text-sm font-medium text-gray-400 mb-1"
                  htmlFor="mediaUrl"
                >
                  {form.broadcastType.charAt(0).toUpperCase() +
                    form.broadcastType.slice(1)}{" "}
                  File (Max{" "}
                  {form.broadcastType === "image"
                    ? "5MB"
                    : form.broadcastType === "video"
                      ? "15MB"
                      : "25MB"}
                  )
                </label>
                <div className="flex flex-col gap-2">
                  <input
                    type="file"
                    accept={
                      form.broadcastType === "image"
                        ? "image/png,image/jpeg"
                        : form.broadcastType === "video"
                          ? "video/mp4"
                          : "application/pdf"
                    }
                    onChange={(e) =>
                      handleMediaUpload(
                        e,
                        form.broadcastType?.toUpperCase() as any,
                        false,
                      )
                    }
                    disabled={isUploadingMedia}
                    className="w-full bg-[#1e293b] text-gray-200 border border-gray-700 rounded-lg px-3 py-2 focus:ring-2 focus:ring-white-600 focus:border-primary-600 outline-none file:mr-4 file:py-1 file:px-4 file:rounded file:border-0 file:text-xs file:font-semibold file:bg-gray-700 file:text-white hover:file:bg-gray-600 disabled:opacity-50"
                  />
                  {isUploadingMedia && (
                    <span className="text-xs text-blue-400 animate-pulse">
                      Uploading...
                    </span>
                  )}
                  {form.mediaUrl && !isUploadingMedia && (
                    <div className="flex items-center gap-2">
                      <span className="text-xs text-green-400 truncate max-w-[200px]">
                        File uploaded: {form.mediaUrl.split("/").pop()}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          setForm((prev) => ({ ...prev, mediaUrl: "" }))
                        }
                        className="text-xs text-red-400 hover:text-red-300"
                      >
                        Remove
                      </button>
                    </div>
                  )}
                </div>
              </div>
            )}
          {/* Caption */}
          {form.broadcastType !== "free-text" &&
            form.broadcastType !== "template" &&
            (form.broadcastType as any) === "hide_backup" && (
              <div>
                <label
                  className="block text-sm font-medium text-gray-400 mb-1"
                  htmlFor="caption"
                >
                  Caption
                </label>
                <input
                  id="caption"
                  name="caption"
                  placeholder="Enter caption"
                  value={form.caption}
                  onChange={handleChange}
                  className="w-full bg-[#1e293b] text-gray-200 border border-gray-700 rounded-lg px-3 py-2 focus:ring-2 focus:ring-white-600 focus:border-primary-600 outline-none"
                />
              </div>
            )}

          {/* Template */}
          {form.broadcastType === "template" && (
            <div>
              <label className="block text-sm font-medium text-gray-400 mb-1">
                Select Template
              </label>
              <select
                name="templateId"
                value={form.templateId}
                onChange={(e) => {
                  handleChange(e); // updates your form state
                  //handleTemplateChange(e);   // updates the template preview
                }}
                className="w-full bg-[#1e293b] text-gray-200 border border-gray-700 rounded-lg px-3 py-2 focus:ring-2 focus:ring-white-600 focus:border-primary-600 outline-none"
              >
                <option value="">Select Template</option>
                {templates.map((tpl) => (
                  <option key={tpl.id || tpl._id} value={tpl.id || tpl._id}>
                    {tpl.name}
                  </option>
                ))}
              </select>
              {errors.templateId && (
                <p className="text-red-400 text-sm mt-1">{errors.templateId}</p>
              )}
            </div>
          )}

          {/* Template Variables */}
          {form.broadcastType === "template" && renderTemplateVariableInputs()}

          {/* Template Components */}
          {form.broadcastType === "template_backup" && (
            <div>
              <label className="block text-sm font-medium text-gray-400 mb-1">
                Template Components
              </label>
              <textarea
                name="templateComponents"
                value={form.templateComponents}
                onChange={handleChange}
                placeholder='[{"type":"body","parameters":[{"type":"text","text":"John"}]}]'
                className="w-full bg-[#1e293b] text-gray-200 border border-gray-700 rounded-lg px-3 py-2"
              />
            </div>
          )}

          {/* User Group */}
          <div>
            <label className="block text-sm font-medium text-gray-400 mb-2">
              User Group
            </label>
            <div className="flex items-center gap-6">
              <label className="flex items-center gap-2">
                <input
                  type="radio"
                  name="userGroup"
                  value="contactList"
                  checked={form.userGroup === "contactList"}
                  onChange={handleChange}
                  className="accent-primary-600"
                />
                <span>Contact List</span>
              </label>
              <label className="flex items-center gap-2 hidden">
                <input
                  type="radio"
                  name="userGroup"
                  value="segment"
                  checked={form.userGroup === "segment"}
                  onChange={handleChange}
                  className="accent-primary-600"
                />
                <span>Segment</span>
              </label>
              <label className="flex items-center gap-2">
                <input
                  type="radio"
                  name="userGroup"
                  value="manual-selection"
                  checked={form.userGroup === "manual-selection"}
                  onChange={handleChange}
                  className="accent-primary-600"
                />
                <span>Manual Selection</span>
              </label>
            </div>
          </div>

          {/* Contacts */}
          {form.userGroup === "manual-selection" && (
            <div>
              <label>Contacts</label>
              <div className="space-y-2">
                {form.contacts.map((c: Contact, i: number) => (
                  <div key={c.id}>
                    <div className="flex items-center gap-2">
                      <input
                        key={c.id}
                        type="tel"
                        className="w-full bg-[#1e293b] text-gray-200 border border-gray-700 rounded-lg px-3 py-2 focus:ring-2 focus:ring-white-600 focus:border-primary-600 outline-none"
                        placeholder="Phone number"
                        value={c.phone}
                        onChange={(e) => handlePhoneChange(i, e.target.value)}
                      />
                      <button
                        type="button"
                        disabled={form.contacts.length === 1}
                        onClick={() => removeContact(i)}
                        className={`px-3 py-2 rounded-lg transition ${
                          form.contacts.length === 1
                            ? "opacity-40 cursor-not-allowed"
                            : "bg-red-600/20 text-red-400 hover:bg-red-600/30"
                        }`}
                      >
                        ✕
                      </button>
                    </div>
                    {errors[`contacts.${i}`] && (
                      <p className="text-red-400 text-sm mt-1">
                        {errors[`contacts.${i}`]}
                      </p>
                    )}
                  </div>
                ))}
              </div>
              <button type="button" onClick={addContact} className="mt-2">
                ➕ Add Contact
              </button>
              {errors.targetList && (
                <p className="text-red-400 text-sm mt-1">{errors.targetList}</p>
              )}
            </div>
          )}

          {/* Target Contact List */}
          {form.userGroup === "contactList" && (
            <div>
              <label className="block text-sm font-medium text-gray-400 mb-1">
                Target Contact List
              </label>
              <select
                name="targetList"
                value={form.targetList}
                onChange={(e) => {
                  handleChange(e);
                  handleTargetListChange(e);
                }}
                className="w-full bg-[#1e293b] text-gray-200 border border-gray-700 rounded-lg px-3 py-2 focus:ring-2 focus:ring-white-600 focus:border-primary-600 outline-none"
              >
                <option value="">Select List</option>
                {availableGroups.map((grps) => (
                  <option key={grps.id} value={grps.id}>
                    {grps.name} ({grps.contacts})
                  </option>
                ))}
              </select>
              {errors.targetList && (
                <p className="text-red-400 text-sm mt-1">{errors.targetList}</p>
              )}
            </div>
          )}

          {/* Target segment List */}
          {form.userGroup === "segment_backup" && (
            <div>
              <label className="block text-sm font-medium text-gray-400 mb-1">
                Target Segment List
              </label>
              <select
                name="segmentList"
                value={form.segmentList}
                onChange={handleChange}
                className="w-full bg-[#1e293b] text-gray-200 border border-gray-700 rounded-lg px-3 py-2 focus:ring-2 focus:ring-white-600 focus:border-primary-600 outline-none"
              >
                <option value="">Select List</option>
                <option value="allusers">All Users</option>
              </select>
            </div>
          )}

          {/* Auto Retry */}
          <div className="pt-4 border-t border-gray-700">
            <label className="flex items-center justify-between mb-2">
              <span className="text-sm font-medium text-gray-300">
                Auto-Retry
              </span>
              <input
                type="checkbox"
                name="autoRetry"
                checked={form.autoRetry}
                onChange={handleChange}
                className="w-5 h-5 accent-primary-600"
              />
            </label>

            {form.autoRetry && (
              <div className="grid grid-cols-2 gap-4 mt-3">
                <div>
                  <label className="block text-sm text-gray-400">
                    Interval
                  </label>
                  <select
                    name="interval"
                    value={form.interval}
                    onChange={handleChange}
                    className="w-full bg-[#1e293b] text-gray-200 border border-gray-700 rounded-lg px-3 py-2 focus:ring-2 focus:ring-white-600 focus:border-primary-600 outline-none"
                  >
                    <option value="60000">1 minute</option>
                    <option value="300000">5 minutes</option>
                    <option value="900000">15 minutes</option>
                    <option value="1800000">30 minutes</option>
                    <option value="86400000">24 hours</option>
                    <option value="3600000">1 hour</option>
                    <option value="14400000">4 hours</option>
                    <option value="43200000">12 hours</option>
                  </select>
                </div>
                <div>
                  <label className="block text-sm text-gray-400">
                    No. of Retries
                  </label>
                  <select
                    name="retryCount"
                    value={form.retryCount}
                    onChange={handleChange}
                    className="w-full bg-[#1e293b] text-gray-200 border border-gray-700 rounded-lg px-3 py-2 focus:ring-2 focus:ring-white-600 focus:border-primary-600 outline-none"
                  >
                    <option value="3">3 times</option>
                    <option value="5">5 times</option>
                    <option value="10">10 times</option>
                  </select>
                </div>
                {errors.scheduledDate && (
                  <p className="text-red-400 text-sm mt-1">
                    {errors.scheduledDate}
                  </p>
                )}
              </div>
            )}
          </div>

          {/* Exclude Opt-Out */}
          <div className="flex items-center gap-3 hidden">
            <input
              type="checkbox"
              name="excludeOptOut"
              checked={form.excludeOptOut}
              onChange={handleChange}
              className="w-5 h-5 accent-primary-600"
            />
            <label className="text-sm font-medium text-gray-300">
              Exclude users who have opted out
            </label>
          </div>

          {/* Schedule */}
          <div>
            <label className="block text-sm font-medium text-gray-400 mb-2">
              Schedule
            </label>
            <div className="flex gap-6">
              <label className="flex items-center gap-2">
                <input
                  type="radio"
                  name="scheduleType"
                  value="none"
                  checked={form.scheduleType === "none"}
                  onChange={handleChange}
                  className="accent-primary-600"
                />
                <span>Send Now</span>
              </label>
              <label className="flex items-center gap-2">
                <input
                  type="radio"
                  name="scheduleType"
                  value="cron"
                  checked={form.scheduleType === "cron"}
                  onChange={handleChange}
                  className="accent-primary-600"
                />
                <span>Schedule</span>
              </label>
            </div>

            {form.scheduleType === "cron" && (
              <div className="mt-3 space-y-4">
                {/* ------------------------------- */}
                {/* ① DATE + TIME GRID  */}
                {/* ------------------------------- */}
                <div className="grid grid-cols-4 gap-4">
                  {/* DATE */}
                  <div className="col-span-1">
                    <label className="block text-sm text-gray-400 mb-1">
                      Date
                    </label>
                    <input
                      type="date"
                      name="scheduledDate"
                      value={form.scheduledDate}
                      onChange={handleChange}
                      min={new Date().toISOString().split("T")[0]}
                      className="w-full bg-[#1e293b] text-gray-200 border border-gray-700 rounded-lg px-3 py-2 focus:ring-2 focus:ring-white-600 outline-none"
                    />
                    {errors.scheduledDate && (
                      <p className="text-red-400 text-sm mt-1">
                        {errors.scheduledDate}
                      </p>
                    )}
                  </div>

                  {/* HOUR */}
                  <div className="col-span-1">
                    <label className="block text-sm text-gray-400 mb-1 flex items-center gap-2">
                      Hour
                      <span className="text-xs text-gray-500">⟶ 1 – 12</span>
                    </label>
                    <Select
                      value={form.scheduledHour}
                      onValueChange={(v) =>
                        setForm((p) => ({ ...p, scheduledHour: v }))
                      }
                      disabled={!form.scheduledDate}
                    >
                      <SelectTrigger className="bg-[#1e293b] text-gray-200 border border-gray-700">
                        <SelectValue placeholder="Hour" />
                      </SelectTrigger>
                      <SelectContent className="bg-[#1e293b] text-gray-200">
                        {Array.from({ length: 12 }, (_, i) => i + 1).map(
                          (h) => (
                            <SelectItem key={h} value={String(h)}>
                              {h}
                            </SelectItem>
                          ),
                        )}
                      </SelectContent>
                    </Select>
                    {errors.scheduledHour && (
                      <p className="text-red-400 text-sm mt-1">
                        {errors.scheduledHour}
                      </p>
                    )}
                  </div>

                  {/* MINUTE */}
                  <div className="col-span-1">
                    <label className="block text-sm text-gray-400 mb-1 flex items-center gap-2">
                      Minute
                      <span className="text-xs text-gray-500">⟶ 00 – 59</span>
                    </label>
                    <Select
                      value={form.scheduledMinute}
                      onValueChange={(v) =>
                        setForm((p) => ({ ...p, scheduledMinute: v }))
                      }
                      disabled={!form.scheduledDate}
                    >
                      <SelectTrigger className="bg-[#1e293b] text-gray-200 border border-gray-700">
                        <SelectValue placeholder="Minute" />
                      </SelectTrigger>
                      <SelectContent className="bg-[#1e293b] text-gray-200">
                        {Array.from({ length: 60 }, (_, i) =>
                          i < 10 ? `0${i}` : `${i}`,
                        ).map((m) => (
                          <SelectItem key={m} value={m}>
                            {m}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    {errors.scheduledMinute && (
                      <p className="text-red-400 text-sm mt-1">
                        {errors.scheduledMinute}
                      </p>
                    )}
                  </div>

                  {/* AM / PM */}
                  <div className="col-span-1">
                    <label className="block text-sm text-gray-400 mb-1">
                      AM / PM
                    </label>
                    <Select
                      value={form.scheduledPeriod}
                      onValueChange={(v) =>
                        setForm((p) => ({ ...p, scheduledPeriod: v }))
                      }
                      disabled={!form.scheduledDate}
                    >
                      <SelectTrigger className="bg-[#1e293b] text-gray-200 border border-gray-700">
                        <SelectValue placeholder="AM/PM" />
                      </SelectTrigger>
                      <SelectContent className="bg-[#1e293b] text-gray-200">
                        <SelectItem value="AM">AM</SelectItem>
                        <SelectItem value="PM">PM</SelectItem>
                      </SelectContent>
                    </Select>
                    {errors.scheduledPeriod && (
                      <p className="text-red-400 text-sm mt-1">
                        {errors.scheduledPeriod}
                      </p>
                    )}
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Buttons */}
          <div className="flex flex-wrap gap-3 pt-6 border-t border-gray-700">
            <button
              type="submit"
              disabled={mutation.isPending}
              className="cursor-pointer bg-primary text-white px-5 py-2 rounded-md font-medium transition"
            >
              {mutation.isPending ? "Scheduling..." : "Schedule Broadcast"}
            </button>
            <button
              type="button"
              disabled={mutation.isPending}
              onClick={handleSaveDraft}
              className="cursor-pointer bg-[#1e293b] border border-gray-700 text-gray-300 hover:text-white px-5 py-2 rounded-md transition"
            >
              {mutation.isPending ? "Saving..." : "Save Draft"}
            </button>
          </div>
        </form>
      </div>
      {/* RIGHT SIDE: PREVIEW (Visible ONLY for Templates) */}
      {form.broadcastType === "template" && (
        <div className="lg:col-span-1 flex flex-col items-center">
          {selectedTemplate ? (
            renderWhatsAppPreview(selectedTemplate.components || [])
          ) : (
            <div className="w-full max-w-[380px] bg-[#0f172a] rounded-2xl p-8 border border-dashed border-gray-700 text-gray-500 text-center flex items-center justify-center h-[500px]">
              Select a template to see preview
            </div>
          )}
        </div>
      )}
    </div>
  );
};
