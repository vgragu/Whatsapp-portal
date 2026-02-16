"use client";
import React, { useState, useRef, useEffect } from "react";
import { FaFilePdf,FaReply, FaLink, FaPhone } from "react-icons/fa";
import { useRouter } from "next/navigation";
import axios from "axios";
import BodyEditor from "@/components/template/BodyEditor";
import { toast } from "sonner";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { useTenantStore } from "@/app/store/tenantStore";
import api from "@/lib/api";
type Purpose = "MARKETING" | "OTP" | "NOTIFICATIONS";
type HeaderType = "TEXT" | "IMAGE" | "VIDEO" | "DOCUMENT";
type ButtonType = "QUICK_REPLY" | "URL" | "PHONE_NUMBER";
interface ButtonItem {
  phone_number: string | undefined;
  text: string;
  id: string;
  type: ButtonType;
  label: string;
  url?: string;
  phone?: string;
  quickReply?: string;
}
interface ContentState {
  headerType?: HeaderType;
  headerText?: string;
  headerFile?: File | null;
  headerFilePreview?: { name: string; size: number; mimetype: string } | null;
  body?: string;
  footer?: string;
  buttons: ButtonItem[];
  optOut?: boolean;
}
interface MetaState {
  name: string;
  language: string;
  purpose: Purpose;
  contentType: "TEXT_ONLY" | "TEXT_MEDIA";
  sections: {
    header: boolean;
    body: boolean;
    footer: boolean;
    buttons: boolean;
  };
  requiredfield: {
    header: boolean;
    body: boolean;
    footer: boolean;
    buttons: boolean;
  };
}
const uid = (prefix = "") => prefix + Math.random().toString(36).slice(2, 9);
export default function TemplateWizard() {
  const [bodyEditor, setBodyEditor] = useState<any>(null);
  const [step, setStep] = useState<1 | 2>(1);
  const [open, setOpen] = useState(false);
  const [businessId, setBusinessId] = useState("68f0c99567d62b6b877cf00c");
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);
  const router = useRouter();
  const { selectedTenant } = useTenantStore();
  const [isCheckingName, setIsCheckingName] = useState(false);
  const [step2Errors, setStep2Errors] = useState<{
    header?: string;
    body?: string;
    footer?: string;
    buttons?: string;
  }>({});

  const [sampleErrors, setSampleErrors] = useState<{ [key: string]: string }>(
    {}
  );

  useEffect(() => {
    setBusinessId(selectedTenant?.id || "68f0c99567d62b6b877cf00c");
    console.log(businessId);
    console.log("businessId");
  }, [selectedTenant]);

  const [meta, setMeta] = useState<MetaState>({
    name: "",
    language: "",
    purpose: "MARKETING",
    contentType: "TEXT_MEDIA",
    sections: {
      header: false,
      body: true,
      footer: false,
      buttons: false,
    },
    requiredfield: {
      header: false,
      body: true,
      footer: false,
      buttons: false,
    },
  });

  const [content, setContent] = useState<ContentState>({
    headerType: undefined,
    headerText: "",
    headerFile: null,
    headerFilePreview: null,
    body: "",
    footer: "",
    buttons: [],
    optOut: false,
  });

  const [values, setValues] = useState<{ [key: string]: string }>({});

  useEffect(() => {
    if (!meta.sections.header) {
      setContent((c) => ({
        ...c,
        headerType: undefined,
        headerText: "",
        headerFile: null,
        headerFilePreview: null,
      }));
    }
  }, [meta.sections.header]);

  // Extract placeholders with prefixes for each section
  const extractPlaceholders = (text: string, component: string) => {
    const matches = text.match(/{{\d+}}/g) || [];
    return [...new Set(matches)].map((p) => `${component}_${p}`);
  };

  const placeholders = [
    ...extractPlaceholders(content.headerText || "", "header"),
    ...extractPlaceholders(content.body || "", "body"),
    ...extractPlaceholders(content.footer || "", "footer"),
    ...content.buttons.flatMap((b, idx) =>
      extractPlaceholders(b.label || "", `button${idx}`)
    ),
  ];

  const bodyTextareaRef = useRef<HTMLTextAreaElement | null>(null);
  const headerInputRef = useRef<HTMLInputElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Step 1 handlers
  const updateMeta = (patch: Partial<MetaState>) =>
    setMeta((m) => ({ ...m, ...patch }));

  const updateSections = (
    section: keyof typeof meta.sections,
    val: boolean
  ) => {
    setMeta((m) => ({
      ...m,
      sections: { ...m.sections, [section]: val },
    }));
  };
  const clearHeaderContent = () => {
    setContent((c) => ({
      ...c,
      headerType: undefined,
      headerText: "",
      headerFile: null,
      headerFilePreview: null,
    }));
  };

  // Content handlers
  const updateContent = (patch: Partial<ContentState>) =>
    setContent((c) => ({ ...c, ...patch }));

  const handleFileChange = async (file?: File | null) => {
    if (!file) {
      updateContent({ headerFile: null, headerFilePreview: null });
      return;
    }

    if (content.headerType === "TEXT") {
      // alert("Text headers do not require file uploads.");
      toast.error("Text headers do not require file uploads.");
      return;
    }

    const allowedTypes = {
      IMAGE: ["image/jpeg", "image/png"],
      VIDEO: ["video/mp4"],
      DOCUMENT: ["application/pdf"],
    }[content.headerType as "IMAGE" | "VIDEO" | "DOCUMENT"];

    const maxSizes = {
      IMAGE: 5 * 1024 * 1024, // 5 MB
      VIDEO: 16 * 1024 * 1024, // 16 MB
      DOCUMENT: 25 * 1024 * 1024, // 32 MB
    }[content.headerType as "IMAGE" | "VIDEO" | "DOCUMENT"];

    if (!allowedTypes.includes(file.type)) {
      // alert(
      //   `Invalid file type for ${
      //     content.headerType
      //   }. Allowed: ${allowedTypes.join(", ")}`
      // );
      // toast.error('Invalid file type');
      toast.error(
        `Invalid file type for ${
          content.headerType
        }. Allowed: ${allowedTypes.join(", ")}`
      );
      return;
    }
    if (file.size > maxSizes) {
      // alert(`File size is too large.`);
      toast.error("File size is too large.");
      return;
    }
    try {
      const formData = new FormData();
      formData.append("file", file);
      const response = await api.post(
        `${process.env.NEXT_PUBLIC_API_URL}/uploads`,
        formData,
        { headers: { "Content-Type": "multipart/form-data" } }
      );
      console.log("Upload response:", JSON.stringify(response.data, null, 2));
      let serverPath: string;
      let mimetype: string;
      let size: number;

      if (response.data.file?.serverUrl) {
        serverPath = response.data.file.serverUrl;
        mimetype = response.data.file.mimetype;
        size = response.data.file.size;
      } else if (response.data.path) {
        serverPath = response.data.path;
        mimetype = file.type;
        size = file.size;
      } else {
        throw new Error("Unexpected response structure from /upload/file");
      }

      // Validate required fields before updating state
      if (!serverPath || !mimetype || !size) {
        throw new Error(
          `Missing required fields in upload response: serverPath=${serverPath}, mimetype=${mimetype}, size=${size}`
        );
      }
      updateContent({
        headerFile: file,
        headerFilePreview: { name: serverPath, size, mimetype },
      });
    } catch (error: any) {
      console.error(
        "File upload failed:",
        JSON.stringify(error.response?.data || error.message, null, 2)
      );
      // alert(
      //   "File upload failed: " +
      //     (error.response?.data?.error ||
      //       error.message ||
      //       "Unknown error occurred")
      // );
      toast.error(
        "File upload failed: " +
          (error.response?.data?.error ||
            error.message ||
            "Unknown error occurred")
      );
    }
  };

  const addVariableToBody = () => {
    if (!bodyEditor) {
      console.log("Editor not ready");
      return;
    }

    const existing = content.body?.match(/{{(\d+)}}/g) || [];
    const numbers = existing.map((v) => Number(v.replace(/[{}]/g, "")));
    const next = numbers.length ? Math.max(...numbers) + 1 : 1;

    const insertion = `{{${next}}}`;

    bodyEditor.chain().focus().insertContent(insertion).run();

    updateContent({ body: bodyEditor.getHTML() });
  };

  const addVariableToHeaderText = () => {
    const existing = content.headerText?.match(/{{(\d+)}}/g) || [];
    const numbers = existing.map((v) => Number(v.replace(/[{}]/g, "")));
    const next = numbers.length ? Math.max(...numbers) + 1 : 1;
    const insertion = `{{${next}}}`;
    updateContent({ headerText: (content.headerText || "") + insertion });
  };

  // Buttons handling
  const addButton = (type: ButtonType = "QUICK_REPLY") => {
    const quick = content.buttons.filter(
      (b) => b.type === "QUICK_REPLY"
    ).length;
    const cta = content.buttons.filter(
      (b) => b.type === "URL" || b.type === "PHONE_NUMBER"
    ).length;

    if (type === "QUICK_REPLY" && quick >= 3) {
      //alert("Maximum 3 Quick Reply buttons allowed.");
      toast.error("Maximum 3 Quick Reply buttons allowed.");
      return;
    }
    if ((type === "URL" || type === "PHONE_NUMBER") && cta >= 2) {
      //alert("Maximum 2 Call-to-action (URL/Phone) buttons allowed.");
      toast.error("Maximum 2 Call-to-action (URL/Phone) buttons allowed.");
      return;
    }

    const newBtn: ButtonItem = {
      id: uid("btn_"),
      type,
      label: "",
      url: type === "URL" ? "" : undefined,
      phone: type === "PHONE_NUMBER" ? "" : undefined,
      phone_number: undefined,
      text: "",
    };
    updateContent({ buttons: [...content.buttons, newBtn] });
  };

  const updateButton = (id: string, patch: Partial<ButtonItem>) => {
    updateContent({
      buttons: content.buttons.map((b) =>
        b.id === id ? { ...b, ...patch } : b
      ),
    });
  };

  const removeButton = (id: string) =>
    updateContent({ buttons: content.buttons.filter((b) => b.id !== id) });

  const validateTemplateName = (name: string): string | null => {
    if (!name || !name.trim()) return "Template name is required.";
    if (!/^[a-z0-9_]+$/.test(name))
      return "Template name can only contain lowercase letters, numbers, and underscores.";
    if (name.length < 3) return "Template name must be at least 3 characters.";
    if (name.length > 30) return "Template name cannot exceed 30 characters.";
    return null;
  };

  // const validateBody = (body: string): string | null => {
  //   if (!body || !body.trim()) return "Body is required.";
  //   if (body.length > 1024) return "Body cannot exceed 1024 characters.";
  //   return null;
  // };

  const [nameError, setNameError] = useState<string | null>(null);
  // const [bodyError, setBodyError] = useState<string | null>(null);

  // Validate before submit
  // const validateBeforeSubmit = () => {
  //   if (meta.sections.body && (!content.body || !content.body.trim())) {
  //     toast.error("Body text is required when Body is selected.");
  //     return false;
  //   }
  //   if (meta.sections.header) {
  //     if (
  //       content.headerType === "TEXT" &&
  //       (!content.headerText || !content.headerText.trim())
  //     ) {
  //       toast.error("Header text is required for TEXT header.");
  //       return false;
  //     }
  //     if (
  //       (content.headerType === "IMAGE" ||
  //         content.headerType === "VIDEO" ||
  //         content.headerType === "DOCUMENT") &&
  //       !content.headerFilePreview
  //     ) {
  //       toast.error("Please upload a file for the selected header media.");
  //       return false;
  //     }
  //   }
  //   if (content.footer && content.footer.length > 60) {
  //     toast.error("Footer must be 60 characters or fewer.");
  //     return false;
  //   }
  //   for (const b of content.buttons) {
  //     if (!b.label || !b.label.trim()) {
  //       toast.error("All buttons require a label.");
  //       return false;
  //     }
  //     if (b.type === "URL" && (!b.url || !b.url.trim())) {
  //       toast.error("URL button requires a URL.");
  //       return false;
  //     }
  //     if (b.type === "PHONE_NUMBER" && (!b.phone || !b.phone.trim())) {
  //       toast.error("Phone button requires a phone number.");
  //       return false;
  //     }
  //   }
  //   return true;
  // };

  // const fileToBase64 = (file: File): Promise<string> => {
  //   return new Promise((resolve, reject) => {
  //     const reader = new FileReader();
  //     reader.readAsDataURL(file);
  //     reader.onload = () => resolve(reader.result as string);
  //     reader.onerror = (error) => reject(error);
  //   });
  // };

  // const handleSubmit = async () => {
  //   try {
  //     // Extract placeholders from text
  //     const extractPlaceholders = (text: string) =>
  //       text.match(/\{\{(\d+)\}\}/g)?.map((ph) => ph.replace(/[{}]/g, "")) ||
  //       [];

  //     const headerPlaceholders = extractPlaceholders(content.headerText || "");
  //     const bodyPlaceholders = extractPlaceholders(content.body || "");
  //     const footerPlaceholders = extractPlaceholders(content.footer || "");

  //     const getExampleValues = (component: string, placeholders: string[]) =>
  //       placeholders.map(
  //         (ph) => values[`${component}_{{${ph}}}`] || `MissingValue${ph}`
  //       );

  //     // Construct the components array
  //     const components: any[] = [];

  //     // HEADER
  //     if (content.headerType === "TEXT" && content.headerText) {
  //       components.push({
  //         type: "HEADER",
  //         format: "TEXT",
  //         text: content.headerText,
  //         example: {
  //           header_text: getExampleValues("header", headerPlaceholders),
  //         },
  //       });
  //     } else if (content.headerType !== "TEXT" && content.headerFilePreview) {
  //       // MEDIA header (IMAGE / VIDEO / DOCUMENT)
  //       components.push({
  //         type: "HEADER",
  //         format: content.headerType, // IMAGE, VIDEO, DOCUMENT
  //         example: { header_handle: [content.headerFilePreview.name] }, // Or media handle from WhatsApp API
  //       });
  //     }
  //         // BODY
  //     if (content.body) {
  //       components.push({
  //         type: "BODY",
  //         text: content.body,
  //         example: { body_text: getExampleValues("body", bodyPlaceholders) },
  //       });
  //     }

  //     // FOOTER
  //     if (content.footer) {
  //       components.push({
  //         type: "FOOTER",
  //         text: content.footer,
  //         example:
  //           footerPlaceholders.length > 0
  //             ? { footer_text: getExampleValues(footerPlaceholders) }
  //             : undefined,
  //       });
  //     }

  //     // BUTTONS
  //     if (content.buttons && content.buttons.length > 0) {
  //       components.push({
  //         type: "BUTTONS",
  //         buttons: content.buttons.map((b) => ({
  //           type: b.type,
  //           text: b.label,
  //           url: b.type === "URL" ? b.url : "",
  //           phone_number: b.type === "PHONE_NUMBER" ? b.phone : "",
  //         })),
  //       });
  //     }

  //     // Final payload
  //     const payload = {
  //       name: meta.name,
  //       language: meta.language,
  //       category: meta.purpose,
  //       components,
  //     };

  //     console.log("Template payload:", JSON.stringify(payload, null, 2));

  //     // Submit to backend
  //     const response = await api.post(
  //       `${process.env.NEXT_PUBLIC_API_URL}/upload/template`,
  //       payload,
  //       { headers: { "Content-Type": "application/json" } }
  //     );

  //     console.log("Template submission response:", response.data);
  //     alert("Template submitted successfully!");
  //   } catch (err: any) {
  //     console.error(
  //       "Template submission failed:",
  //       err.response?.data || err.message
  //     );
  //     alert(
  //       "Template submission failed: " +
  //         (err.response?.data?.message || err.message)
  //     );
  //   }
  // };

  function htmlToPlainText(html: string): string {
  return html
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/p>/gi, '\n')
    .replace(/<p[^>]*>/gi, '') // handles <p class="...">
    .replace(/<[^>]+>/g, '')   // remove any remaining tags
    .replace(/\n{3,}/g, '\n\n') // prevent extra blank lines
    .trim();
}

  const handleSubmit = async () => {
    try {
      setOpen(false);
      setLoading(true);
      setSuccess(false);
      // Helper to extract placeholders from text
      const extractPlaceholders = (text: string = "") =>
        text.match(/\{\{(\d+)\}\}/g)?.map((ph) => ph.replace(/[{}]/g, "")) ||
        [];

      const headerPlaceholders = extractPlaceholders(content.headerText);
      const bodyPlaceholders = extractPlaceholders(content.body);
      const footerPlaceholders = extractPlaceholders(content.footer);

      // Helper to get example values
      const getExampleValues = (component: string, placeholders: string[]) =>
        placeholders.map(
          (ph) => values[`${component}_{{${ph}}}`] || `MissingValue${ph}`
        );

      // Construct components array
      const components: any[] = [];
      console.log("header1 :", content.headerType);
      // HEADER
      // HEADER (TEXT)
      // HEADER (TEXT)
      if (
        meta.sections.header &&
        content.headerType === "TEXT" &&
        content.headerText?.trim()
      ) {
        components.push({
          type: "HEADER",
          format: "TEXT",
          text: content.headerText,
          ...(headerPlaceholders.length > 0 && {
            example: {
              header_text: getExampleValues("header", headerPlaceholders),
            },
          }),
        });
      }

      // HEADER (MEDIA)
      else if (
        meta.sections.header &&
        typeof content.headerType === "string" &&
        ["IMAGE", "VIDEO", "DOCUMENT"].includes(content.headerType)
      ) {
        if (!content.headerFilePreview?.name) {
          throw new Error("Missing media file info for header");
        }

        components.push({
          type: "HEADER",
          format: content.headerType,
          example: {
            header_handle: [content.headerFilePreview.name],
          },
        });
      }

      console.log("header2");
      // BODY
      if (content.body) {
        const plainBody = htmlToPlainText(content.body);
        components.push({
          type: "BODY",
          text: plainBody || "Body", // fallback
          ...(bodyPlaceholders.length > 0 && {
            example: {
              body_text: getExampleValues("body", bodyPlaceholders),
            },
          }),
        });
      }

      // FOOTER
      if (content.footer) {
        components.push({
          type: "FOOTER",
          text: content.footer || "Footer", // fallback
          example:
            footerPlaceholders.length > 0
              ? { footer_text: getExampleValues("footer", footerPlaceholders) }
              : undefined,
        });
      }

      // BUTTONS
      if (Array.isArray(content.buttons) && content.buttons.length > 0) {
        components.push({
          type: "BUTTONS",
          buttons: content.buttons.map((b) => ({
            type: b.type,
            text: b.label || b.text || "Button",
            url: b.type === "URL" ? b.url || "" : undefined,
            phone_number:
              b.type === "PHONE_NUMBER"
                ? b.phone_number || b.phone || ""
                : undefined,
          })),
        });
      }

      // Final payload
      const payload = {
        name: meta.name || "TemplateName",
        language: meta.language || "en_US",
        businessId: businessId,
        category: meta.purpose || "MARKETING",
        components,
      };
      // const payloadfb = {
      //   name: meta.name || "TemplateName",
      //   language: meta.language || "en_US",
      //   category: meta.purpose || "MARKETING",
      //   components,
      // };

      console.log("Template payload:", JSON.stringify(payload, null, 2));

      // Submit to backend
      // const response = await api.post(
      //   `${process.env.NEXT_PUBLIC_API_URL}/upload/template`,
      //   payload,
      //   { headers: { "Content-Type": "application/json" } }
      // );
      const response = await api.post(
        `${process.env.NEXT_PUBLIC_API_URL}/template-db`,
        payload,
        { headers: { "Content-Type": "application/json" } }
      );
      console.log("Template submission response:", response.data);
      setSuccess(true);
      setTimeout(() => {
        router.push("/template"); // redirect after 2s
      }, 2000);
      //alert("Template submitted successfully!");
    } catch (err: any) {
      setOpen(false);
      setSuccess(false);
      setLoading(false);
      console.error(
        "Template submission failed:",
        err.response?.data || err.message
      );
      toast.error(
        "Template submission failed: " +
          (err.response?.data?.message || err.message)
      );
    }
  };
  const renderTextWithPlaceholders = (text?: string) => {
    if (!text) return null;
    const parts = text.split(/({{\d+}})/g).filter(Boolean);
    return parts.map((part, i) =>
      /{{\d+}}/.test(part) ? (
        <span
          key={i}
          className="bg-yellow-100 text-gray-900 px-1 rounded text-sm"
        >
          {part}
        </span>
      ) : (
        <span key={i} className="text-gray-900">
          {part}
        </span>
      )
    );
  };

  const renderWithValues = (component: string, text?: string) =>
    (text || "").replace(/{{\d+}}/g, (match) => {
      const key = `${component}_${match}`;
      return values[key] || match;
    });

  const triggerFileSelect = () => {
    fileInputRef.current?.click();
  };

const isValidPhone = (number: string) => {
  if (!number) return false;

  // ❌ Reject if contains letters, spaces, or special characters (except +)
  if (!/^\+\d+$/.test(number)) {
    return false;
  }

  // Remove +
  let cleaned = number.substring(1);

  // Extract country code (1–3 digits)
  const possibleCodes = ["1", "91", "44", "971", "61", "65"];
  let countryCode = "";
  let subscriber = "";

  for (let code of possibleCodes) {
    if (cleaned.startsWith(code)) {
      countryCode = code;
      subscriber = cleaned.substring(code.length);
      break;
    }
  }

  if (!countryCode) return false;

  // Country rules
  const rules: Record<string, number[]> = {
    "91": [10], // India
    "1": [10],  // USA/Canada
    "44": [10], // UK
    "971": [9], // UAE
    "61": [9],  // Australia
    "65": [8],  // Singapore
  };

  const allowedLengths = rules[countryCode];
  if (!allowedLengths) return false;

  return allowedLengths.includes(subscriber.length);
};

  const isValidUrl = (url: string) => {
    try {
      const u = new URL(url);
      return u.protocol === "http:" || u.protocol === "https:";
    } catch {
      return false;
    }
  };

  const BUTTON_LABEL_REGEX = /^[A-Za-z0-9]+(?: [A-Za-z0-9]+)*$/;

  const validateButtonLabel = (label: string): string | null => {
    if (!label || !label.trim()) {
      return "Button label is required.";
    }

    if (label.length > 20) {
      return "Button label cannot exceed 20 characters.";
    }

    if (/{{\d+}}/.test(label)) {
      return "Variables are not allowed in button labels.";
    }

    if (!BUTTON_LABEL_REGEX.test(label)) {
      return "Button label can contain only letters, numbers, and single spaces.";
    }

    return null;
  };

  const validateSampleValue = (value: string): string | null => {
    if (!value || !value.trim()) {
      return "Sample value is required.";
    }

    if (/{{\d+}}/.test(value)) {
      return "Sample value cannot contain variables.";
    }

    if (/<[^>]*>/.test(value)) {
      return "HTML is not allowed in sample values.";
    }

    if (value.length > 100) {
      return "Sample value cannot exceed 100 characters.";
    }

    return null;
  };

  const validateStep2 = () => {
    const errors: any = {};

    // Helper: strip HTML and nbsp and trim
    const toPlain = (html?: string) =>
      (html || "")
        .replace(/<[^>]*>/g, "")
        .replace(/&nbsp;/g, " ")
        .replace(/\s+/g, " ")
        .trim();

    // Helper: extract placeholders like {{1}}
    const extractNumericPlaceholders = (text: string) =>
      (text.match(/{{\d+}}/g) || []).map((ph) =>
        parseInt(ph.replace(/[{}]/g, ""), 10)
      );

    // --------- HEADER ----------
    if (meta.sections.header) {
      if (!content.headerType) {
        errors.header = "Please select a header type.";
      }
      if (content.headerType === "TEXT") {
  const text = (content.headerText || "").trim();

  if (!text) {
    errors.header = "Header text is required.";
  } else {
    // Match all variables {{number}}
    const variables = text.match(/{{\d+}}/g) || [];

    // ❌ Only ONE variable allowed
    if (variables.length > 1) {
      errors.header = "Only one variable is allowed in the header.";
    }

    // ❌ If variable exists, it MUST be {{1}}
    if (variables.length === 1 && variables[0] !== "{{1}}") {
      errors.header = "Only {{1}} is allowed as the header variable.";
    }

    // ❌ Length check (including {{1}})
    if (text.length > 60) {
      errors.header = "Header cannot exceed 60 characters.";
    }
  }
}


      if (
        (content.headerType === "IMAGE" ||
          content.headerType === "VIDEO" ||
          content.headerType === "DOCUMENT") &&
        !content.headerFilePreview
      ) {
        errors.header = "A media file is required for header.";
      }
    }

    // --------- BODY ----------
    if (meta.sections.body) {
      const plainBody = toPlain(content.body);
      // length
      if (!plainBody) {
        errors.body = "Body text is required.";
      } else if (plainBody.length > 1024) {
        errors.body = "Body text cannot exceed 1024 characters.";
      } else {
        const trimmedBody = plainBody.trim();

        // starts with {{number}}
        if (/^{{\d+}}/.test(trimmedBody)) {
          errors.body = "Body must not start with a variable.";
        }

        // ends with {{number}}
        if (/{{\d+}}$/.test(trimmedBody)) {
          errors.body = "Body must not end with a variable.";
        }
        // Validate placeholders format and sequence
        const allPlaceholders = content.body?.match(/{{\d+}}/g) || [];
        const nums = allPlaceholders.map((p) =>
          parseInt(p.replace(/[{}]/g, ""), 10)
        );
        if (allPlaceholders.length) {
          // ensure numeric and sequential starting at 1
          nums.sort((a, b) => a - b);
          for (let i = 0; i < nums.length; i++) {
            if (nums[i] !== i + 1) {
              errors.body =
                "Variables must be sequential: {{1}}, {{2}}, {{3}}, ...";
              break;
            }
          }
        }

        // Reject greeting-only bodies like "hi" / "hello"
        // Remove placeholders and punctuation, then test remaining words
        const withoutPlaceholders = plainBody
          .replace(/{{\d+}}/g, "")
          .replace(/[^\w\s]|_/g, "")
          .trim()
          .toLowerCase();
        if (withoutPlaceholders) {
          // If remaining text is only a greeting word -> invalid
          const GREETINGS = /^(hi|hello|hey|hii|helo|greetings)$/i;
          if (GREETINGS.test(withoutPlaceholders)) {
            errors.body =
              "Body must contain meaningful content, not just a greeting.";
          }
        } else {
          // If after removing placeholders there's nothing (content only placeholders),
          // ensure there is at least some text or example usage allowed. We allow only-placeholders,
          // but if you want to reject that, uncomment the next line:
          // errors.body = "Body should include some static text, not only placeholders.";
        }
      }
    }

    // --------- FOOTER ----------
    if (meta.sections.footer) {
      if (!content.footer?.trim()) {
        errors.footer = "Footer text is required.";
      } else if (content.footer.length > 60) {
        errors.footer = "Footer cannot exceed 60 characters.";
      }
    }

    // --------- BUTTONS ----------
    // --------- BUTTONS ----------
    if (meta.sections.buttons) {
      if (!content.buttons || content.buttons.length === 0) {
        errors.buttons = "Please add at least one button.";
      } else {
        for (let i = 0; i < content.buttons.length; i++) {
          const b = content.buttons[i];
          // LABEL VALIDATION
          const labelError = validateButtonLabel(b.label);
          if (labelError) {
            errors.buttons = `Button ${i + 1}: ${labelError}`;
            break;
          }

          // URL BUTTON
          if (b.type === "URL") {
            if (!b.url?.trim()) {
              errors.buttons = `Button ${i + 1}: URL is required.`;
              break;
            }

            if (!isValidUrl(b.url)) {
              errors.buttons = `Button ${
                i + 1
              }: Enter a valid URL (https://...)`;
              break;
            }
          }

          // PHONE BUTTON
          if (b.type === "PHONE_NUMBER") {
            if (!b.phone?.trim()) {
              errors.buttons = `Button ${i + 1}: Phone number is required.`;
              break;
            }

            if (!isValidPhone(b.phone)) {
              errors.buttons = `Button ${
                i + 1
              }: Phone number must be in format +44123456789`;
              break;
            }
          }
        }
      }
    }

    setStep2Errors(errors);
    return Object.keys(errors).length === 0;
  };
  function renderPreview(html: string) {
    if (!html) return null;

    // highlight placeholders {{1}}, {{2}}, etc.
    const replaced = html.replace(/{{(\d+)}}/g, (match) => {
      return `<span class="bg-yellow-200 text-black px-1 rounded">${match}</span>`;
    });

    return (
      <div
        className="whitespace-pre-wrap text-sm text-black"
        dangerouslySetInnerHTML={{ __html: replaced }}
      />
    );
  }
  const handleOptOutToggle = (checked: boolean) => {
    updateContent({ optOut: checked });

    if (checked) {
      // ✅ Enable buttons section
      updateMeta({
        sections: {
          ...meta.sections,
          buttons: true,
        },
      });

      const exists = content.buttons?.some(
        (b) => b.quickReply === "STOP_PROMOTIONS"
      );

      if (!exists) {
        const optOutButton: ButtonItem = {
          id: crypto.randomUUID(),
          type: "QUICK_REPLY",
          label: "Stop Promotions",
          quickReply: "STOP_PROMOTIONS",
          phone_number: undefined,
          text: "",
        };

        updateContent({
          buttons: [...(content.buttons || []), optOutButton],
        });
      }
    } else {
      updateContent({
        buttons: (content.buttons || []).filter(
          (b) => b.quickReply !== "STOP_PROMOTIONS"
        ),
      });
    }
  };

  const handleOptOutToggleold = (checked: boolean) => {
    updateContent({ optOut: checked });

    if (checked) {
      // Add only if not already added
      const exists = content.buttons?.some(
        (b) => b.quickReply === "STOP_PROMOTIONS"
      );

      if (!exists) {
        const optOutButton: ButtonItem = {
          id: crypto.randomUUID(),
          type: "QUICK_REPLY",
          label: "Stop Promotions",
          quickReply: "STOP_PROMOTIONS",
          phone_number: undefined,
          text: "",
        };

        updateContent({
          buttons: [...(content.buttons || []), optOutButton],
        });
      }
    } else {
      // Remove opt-out button
      updateContent({
        buttons: (content.buttons || []).filter(
          (b) => b.quickReply !== "STOP_PROMOTIONS"
        ),
      });
    }
  };
  const dynamicVarRegex = /{{\s*[^}]+\s*}}/;

  return (
    <div className="min-h-screen p-6">
      <div className="max-w-7xl mx-auto grid grid-cols-12 gap-6">
        {/* Left: Form (8 cols) */}
        <div className="col-span-8 rounded-lg shadow p-6 space-y-6 bg-card border">
          {/* Step indicator */}
          <div className="flex items-center gap-4">
            <div
              className={`px-5 py-2 rounded-tr-lg rounded-tl-lg font-semibold ${
                step === 1
                  ? "bg-[#3677E1] text-white"
                  : "bg-gray-200 text-gray-600"
              }`}
            >
              Step 1: Define your Template
            </div>
            <div
              className={`px-5 py-2 rounded-tr-lg rounded-tl-lg font-semibold ${
                step === 2
                  ? "bg-[#3677E1] text-white"
                  : "bg-gray-200 text-gray-600"
              }`}
            >
              Step 2: Add Content
            </div>
          </div>

          {step === 1 && (
            <div className="space-y-4">
              <label className="block font-medium">Template Name</label>
              <input
                className="w-full border rounded p-2 m-0"
                value={meta.name}
                onChange={(e) => {
                  const value = e.target.value;

                  if (!value.trim()) {
                    updateMeta({ name: "", language: "" });
                  } else {
                    updateMeta({ name: value });
                  }

                  setNameError(validateTemplateName(value));
                }}
                placeholder="Enter template name"
              />
              {nameError && (
                <p className="text-red-600 text-sm mt-1">{nameError}</p>
              )}

              <label className="block font-medium">Language</label>
              <select
                value={meta.language}
                disabled={!meta.name.trim()}
                className="w-full border p-2 rounded bg-card"
                onChange={async (e) => {
                  const newLanguage = e.target.value;
                  updateMeta({ language: newLanguage });

                  // ❌ Do NOT set any language error
                  // ❌ Do NOT show error under language

                  // ✅ Only check duplicate if name exists
                  if (!meta.name.trim()) return;

                  setIsCheckingName(true);

                  try {
                    const res = await api.get(
                      `${process.env.NEXT_PUBLIC_API_URL}/template-db/check-name`,
                      { params: { name: meta.name, language: newLanguage, businessId :businessId } }
                    );

                    if (res.data.exists) {
                      // ✅ Error shown ONLY under template name
                      setNameError(
                        "This template name already exists for this language."
                      );
                    } else {
                      setNameError(null);
                    }
                  } catch (error) {
                    console.error("Language validation failed:", error);
                  } finally {
                    setIsCheckingName(false);
                  }
                }}
              >
                <option value="">Select Language</option>
                <option value="en_US">English</option>
                {/* <option value="fr_FR">French</option>
                <option value="es_ES">Spanish</option> */}
              </select>

              {/* {nameError && (
                <p className="text-red-600 text-sm mt-1">{nameError}</p>
              )} */}
              {isCheckingName && (
                <p className="text-gray-500 text-xs mt-1">Checking...</p>
              )}

              <div>
                <p className="font-medium mb-2">Purpose of your Template</p>
                <div className="grid grid-cols-3 gap-3">
                  {[
                    { key: "MARKETING", label: "Marketing" },
                    // { key: "OTP", label: "OTP/Authentication" },
                    // { key: "NOTIFICATIONS", label: "Notifications/Utility" },
                  ].map((p) => (
                    <div
                      key={p.key}
                      onClick={() => updateMeta({ purpose: p.key as Purpose })}
                      className={`p-4 border rounded cursor-pointer text-center ${
                        meta.purpose === p.key
                          ? "bg-[#3677E1]"
                          : "border-gray-200"
                      }`}
                    >
                      <div className="text-sm font-semibold">{p.label}</div>
                    </div>
                  ))}
                </div>
              </div>
              <div>
                <label className="block font-medium mb-2">Select content</label>
                <select
                  className="w-full border p-2 rounded bg-card"
                  value={meta.contentType}
                  onChange={(e) =>
                    updateMeta({
                      contentType: e.target.value as "TEXT_ONLY" | "TEXT_MEDIA",
                    })
                  }
                >
                  <option value="TEXT_MEDIA">Text & Media</option>
                </select>
              </div>
              <div>
                <p className="font-medium mb-2">Sections</p>
                <div className="grid grid-cols-2 gap-2">
                  {(
                    [
                      "header",
                      "body",
                      "footer",
                      "buttons",
                    ] as (keyof typeof meta.sections)[]
                  ).map((s) => (
                    <label key={s} className="flex items-center gap-2">
                      <input
                        type="checkbox"
                        disabled={meta.requiredfield[s]}
                        checked={meta.sections[s]}
                        onChange={(e) => updateSections(s, e.target.checked)}
                      />
                      <span className="capitalize">{s}</span>
                    </label>
                  ))}
                </div>
              </div>
              <div className="flex justify-end gap-2">
                <button
                  className="px-4 py-2 bg-gray-300 rounded text-black"
                  onClick={() => {
                    setMeta({
                      name: "",
                      language: "en_US",
                      purpose: "MARKETING",
                      contentType: "TEXT_MEDIA",
                      sections: {
                        header: false,
                        body: true,
                        footer: false,
                        buttons: false,
                      },
                      requiredfield: {
                        header: false,
                        body: true,
                        footer: false,
                        buttons: false,
                      },
                    });
                    setContent({
                      headerType: undefined,
                      headerText: "",
                      headerFile: null,
                      headerFilePreview: null,
                      body: "",
                      footer: "",
                      buttons: [],
                      optOut: false,
                    });
                    setValues({});
                  }}
                >
                  Reset
                </button>
                <button
                  disabled={
                    !meta.name.trim() ||
                    !meta.language.trim() ||
                    isCheckingName ||
                    nameError !== null
                  }
                  className={`px-4 py-2 rounded text-white transition ${
                    !meta.name.trim() ||
                    !meta.language.trim() ||
                    isCheckingName ||
                    nameError
                      ? "bg-gray-400 cursor-not-allowed"
                      : "bg-[#3677E1] cursor-pointer"
                  }`}
                  onClick={() => {
                    const error = validateTemplateName(meta.name);
                    setNameError(error);
                    if (error || isCheckingName) return;
                    setStep(2);
                  }}
                >
                  {isCheckingName ? "Checking..." : "Continue"}
                </button>
              </div>
            </div>
          )}
          {step === 2 && (
            <div className="space-y-6">
              {/* HEADER */}
              {meta.sections.header && (
                <div className="border rounded p-4">
                  <div className="flex justify-between items-center mb-2">
                    <h4 className="font-semibold">Header</h4>
                    <div
                      className="text-sm cursor-pointer text-red-500"
                      onClick={clearHeaderContent}
                    >
                      Clear
                    </div>
                  </div>
                  <div className="flex gap-4 items-center mb-3">
                    {(
                      ["IMAGE", "VIDEO", "TEXT", "DOCUMENT"] as HeaderType[]
                    ).map((t) => (
                      <label key={t} className="flex items-center gap-2">
                        <input
                          type="radio"
                          name="headerType"
                          value={t}
                          checked={content.headerType === t}
                          onChange={(e) =>
                            updateContent({
                              headerType: e.target.value as HeaderType,
                              headerFile: null,
                              headerFilePreview: null,
                            })
                          }
                        />
                        <span className="text-sm">{t}</span>
                      </label>
                    ))}
                  </div>

                  {content.headerType === "TEXT" && (
                    <>
                      <input
                        ref={headerInputRef}
                        className="w-full border p-2 rounded"
                        placeholder="Header text (can include variables)"
                        value={content.headerText || ""}
                        onChange={(e) =>
                          updateContent({ headerText: e.target.value })
                        }
                      />
                      <p className="text-xs text-gray-500 pt-1">
                        Add up to 60 characters and only 1 variable.
                      </p>

                      <div className="mt-2 flex gap-2">
                        <button
                          type="button"
                          className={`px-2 py-1 rounded ${
                            content.headerText?.includes("{{")
                              ? "bg-gray-400 cursor-not-allowed"
                              : "bg-[#3677E1]"
                          }`}
                          disabled={content.headerText?.includes("{{")}
                          onClick={addVariableToHeaderText}
                        >
                          + Add Variable
                        </button>
                      </div>
                    </>
                  )}

                  {(content.headerType === "IMAGE" ||
                    content.headerType === "VIDEO" ||
                    content.headerType === "DOCUMENT") && (
                    <>
                      <div className="flex gap-2 items-center">
                        <input
                          ref={fileInputRef}
                          type="file"
                          style={{ display: "none" }}
                          accept={
                            content.headerType === "IMAGE"
                              ? "image/*"
                              : content.headerType === "VIDEO"
                              ? "video/*"
                              : ".pdf,.doc,.docx"
                          }
                          onChange={(e) =>
                            handleFileChange(
                              e.target.files ? e.target.files[0] : undefined
                            )
                          }
                        />

                        <button
                          type="button"
                          className="border px-5.5 py-2 bg-gray-300 rounded-2xl text-black"
                          onClick={triggerFileSelect}
                        >
                          Browse
                        </button>
                        {content.headerType === "IMAGE" && (
                          <p className="text-xs text-gray-500 block w-full">
                            Only file types up to 5 MB and in JPG, JPEG, and PNG
                            format are allowed. 1125px by 600px image resolution
                            is recommended.
                          </p>
                        )}
                        {content.headerType === "VIDEO" && (
                          <p className="text-xs text-gray-500 block w-full">
                            Only mp4 file type is allowed. Maximum allowed file
                            size post-processing is 16 MB.
                          </p>
                        )}
                        {content.headerType === "DOCUMENT" && (
                          <p className="text-xs text-gray-500 block w-full">
                            Only PDF file types are supported. Maximum allowed
                            post-processing size is 25MB.
                          </p>
                        )}
                      </div>

                      {content.headerFilePreview && (
                        <div className="mt-2">
                          {content.headerType === "IMAGE" && (
                            <img
                              src={URL.createObjectURL(content.headerFile!)}
                              alt="preview"
                              className="max-h-40 rounded"
                            />
                          )}
                          {content.headerType === "VIDEO" && (
                            <video
                              src={URL.createObjectURL(content.headerFile!)}
                              controls
                              className="max-h-40 rounded"
                            />
                          )}
                          {content.headerType === "DOCUMENT" && (
                            <div className="p-2 border rounded text-sm">
                              {content.headerFile?.name}
                            </div>
                          )}
                        </div>
                      )}
                    </>
                  )}
                  {step2Errors.header && (
                    <p className="text-red-500 text-sm mt-1">
                      {step2Errors.header}
                    </p>
                  )}
                </div>
              )}

              {/* BODY */}
              {meta.sections.body && (
                <BodyEditor
                  content={content.body || ""}
                  updateContent={updateContent}
                  addVariableToBody={addVariableToBody}
                  error={step2Errors.body}
                  onEditorReady={setBodyEditor}
                />
              )}

              {/* FOOTER */}
              {meta.sections.footer && (
                <div className="border rounded p-4">
                  <h4 className="font-semibold mb-1">Footer</h4>
                  <input
                    className="w-full border p-2 rounded"
                    placeholder="Footer (max 60 chars)"
                    maxLength={60}
                    value={content.footer}
                    onChange={(e) => {
                      const value = e.target.value;

                      if (dynamicVarRegex.test(value)) {
                        setStep2Errors((prev) => ({
                          ...prev,
                          footer:
                            "Footer cannot contain dynamic variables like {{1}}",
                        }));
                        return;
                      }

                      setStep2Errors((prev) => ({
                        ...prev,
                        footer: "",
                      }));

                      updateContent({ footer: value });
                    }}
                  />
                  {step2Errors.footer && (
                    <p className="text-red-500 text-sm mt-1">
                      {step2Errors.footer}
                    </p>
                  )}
                </div>
              )}

              {/* BUTTONS */}
              {meta.sections.buttons && (
                <div className="border rounded p-4">
                  <h4 className="font-semibold mb-2">Buttons</h4>
                  {content.buttons.map((b) => (
                    <div key={b.id} className="border rounded p-3 mb-3">
                      <div className="flex gap-2 mb-2">
                        <input
                          className="flex-1 border p-2 rounded"
                          placeholder="Button label"
                          value={b.label}
                          onChange={(e) =>
                            updateButton(b.id, { label: e.target.value })
                          }
                        />
                        <select
                          value={b.type}
                          onChange={(e) =>
                            updateButton(b.id, {
                              type: e.target.value as ButtonType,
                            })
                          }
                          className="border p-2 rounded bg-[#1E293B]"
                        >
                          <option value="QUICK_REPLY">Quick Reply</option>
                          <option value="URL">URL</option>
                          <option value="PHONE_NUMBER">Phone Number</option>
                        </select>
                      </div>

                      {b.type === "URL" && (
                        <input
                          className="w-full border p-2 rounded mb-2"
                          placeholder="https://..."
                          value={b.url || ""}
                          onChange={(e) =>
                            updateButton(b.id, { url: e.target.value })
                          }
                        />
                      )}
                      {b.type === "PHONE_NUMBER" && (
                        <input
                          className="w-full border p-2 rounded mb-2"
                          placeholder="+44123456789"
                          value={b.phone || ""}
                          onChange={(e) =>
                            updateButton(b.id, { phone: e.target.value })
                          }
                        />
                      )}

                      <div className="flex justify-between items-center">
                        {/* <div className="text-sm text-gray-500">ID: {b.id}</div> */}
                        <button
                          className="text-red-600"
                          onClick={() => removeButton(b.id)}
                        >
                          Delete
                        </button>
                      </div>
                    </div>
                  ))}

                  <div className="flex gap-2">
                    <button
                      type="button"
                      className="px-3 py-1 bg-[#3677E1] rounded"
                      onClick={() => addButton("QUICK_REPLY")}
                    >
                      + Quick Reply
                    </button>
                    <button
                      type="button"
                      className="px-3 py-1 bg-[#3677E1] rounded"
                      onClick={() => addButton("URL")}
                    >
                      + URL
                    </button>
                    <button
                      type="button"
                      className="px-3 py-1 bg-[#3677E1] rounded"
                      onClick={() => addButton("PHONE_NUMBER")}
                    >
                      + Phone
                    </button>
                  </div>
                </div>
              )}
              {step2Errors.buttons && (
                <p className="text-red-500 text-sm mt-1">
                  {step2Errors.buttons}
                </p>
              )}

              {/* Opt-out */}
              <div className="flex items-center gap-3">
                <label className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={!!content.optOut}
                    onChange={(e) => handleOptOutToggle(e.target.checked)}
                  />

                  <span>Enable opt-out</span>
                </label>
              </div>

              <div className="flex justify-between">
                <button
                  className="px-4 py-2 bg-gray-300 text-black rounded"
                  onClick={() => setStep(1)}
                >
                  Previous
                </button>
                <div className="flex gap-2">
                  <button
                    className="px-4 py-2 bg-[#3677E1] text-white rounded"
                    onClick={() => {
                      if (!validateStep2()) return; // ✅ block open if fields missing
                      setOpen(true);
                    }}
                  >
                    Request Approval
                  </button>
                </div>
              </div>

              <Dialog open={open} onOpenChange={setOpen}>
                <DialogContent className="sm:max-w-[900px]">
                  <DialogHeader>
                    <DialogTitle>Add Sample Values</DialogTitle>
                    <p className="text-sm text-gray-500">
                      Provide example values for placeholders. These are
                      required for Meta approval.
                    </p>
                  </DialogHeader>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    {/* LEFT: Dynamic Input Fields */}
                    <div className="space-y-6">
                      {placeholders.length > 0 && (
                        <div className=" h-[450px] overflow-y-auto">
                          <h3 className="font-semibold mb-2">Variables</h3>
                          {placeholders.map((ph) => (
                            <div key={ph} className="mb-2">
                              <label className="block text-sm font-medium">
                                {ph}:
                              </label>
                              <Input
                                value={values[ph] || ""}
                                onChange={(e) => {
                                  const val = e.target.value;
                                  setValues((prev) => ({ ...prev, [ph]: val }));

                                  // live validation
                                  const err = validateSampleValue(val);
                                  setSampleErrors((prev) => ({
                                    ...prev,
                                    [ph]: err || "",
                                  }));
                                }}
                                placeholder={`Enter value for ${ph}`}
                              />

                              {sampleErrors[ph] && (
                                <p className="text-red-500 text-xs mt-1">
                                  {sampleErrors[ph]}
                                </p>
                              )}
                            </div>
                          ))}
                        </div>
                      )}

                      <button
                        className="px-4 py-2 bg-[#3677E1] text-white rounded"
                        onClick={() => {
                          const errors: Record<string, string> = {};

                          placeholders.forEach((ph) => {
                            const err = validateSampleValue(values[ph] || "");
                            if (err) {
                              errors[ph] = err;
                            }
                          });

                          setSampleErrors(errors);

                          // 🚫 Block submit if any error
                          if (Object.keys(errors).length > 0) return;

                          handleSubmit();
                        }}
                      >
                        Request Approval
                      </button>
                    </div>

                    {/* RIGHT: WhatsApp Preview */}
                    <div className="w-full max-w-[360px] bg-[#f0e9df] rounded-xl shadow-lg overflow-hidden mx-auto">
                      <div className="bg-[#075E54] text-white px-4 py-2 flex items-center gap-3">
                        <div className="w-8 h-8 rounded-full bg-white/20" />
                        <div className="flex-1 text-center font-semibold">
                          Nibav Lifts
                        </div>
                      </div>
                      <div className="p-4">
                        <div className="bg-white p-3 rounded shadow-sm h-[300px] overflow-y-scroll">
                          {meta.sections.header &&
                            content.headerType === "TEXT" &&
                            content.headerText && (
                              <div className="font-semibold mb-2 text-black">
                                {renderWithValues("header", content.headerText)}
                              </div>
                            )}
                          {meta.sections.header &&
                            content.headerType === "IMAGE" &&
                            content.headerFilePreview && (
                              <img
                                src={URL.createObjectURL(content.headerFile!)}
                                alt="header"
                                className="w-full rounded mb-2 h-[236px] object-contain"
                              />
                            )}
                          {meta.sections.header &&
                            content.headerType === "VIDEO" &&
                            content.headerFilePreview && (
                              <video
                                src={URL.createObjectURL(content.headerFile!)}
                                controls
                                className="w-full rounded mb-2"
                              />
                            )}
                          {meta.sections.header &&
                            content.headerType === "DOCUMENT" &&
                            content.headerFilePreview && (
                              <div className="p-2 border rounded text-sm text-black">
                                {content.headerFile?.name}
                              </div>
                            )}
                          {meta.sections.body && content.body && (
                            <div className="mb-2 text-sm break-words">
                              {/* {renderTextWithPlaceholders(content.body)} */}
                              {renderPreview(content.body)}
                            </div>
                          )}
                          {meta.sections.footer && content.footer && (
                            <div className="border-t pt-2 text-gray-500 text-xs mb-2">
                              {renderWithValues("footer", content.footer)}
                            </div>
                          )}
                          {meta.sections.buttons &&
                            content.buttons.length > 0 && (
                              <div className="mt-2 border-t pt-2 flex flex-col gap-2">
                                {content.buttons.map((b) => (
                                  <button
                                    key={b.id}
                                    className="text-blue-600 text-left"
                                  >
                                    {renderWithValues(
                                      `button${content.buttons.indexOf(b)}`,
                                      b.label
                                    )}
                                  </button>
                                ))}
                              </div>
                            )}
                        </div>
                      </div>
                      <div className="p-3">
                        <input
                          className="w-full border rounded p-2"
                          placeholder="Type a message"
                        />
                      </div>
                    </div>
                  </div>
                </DialogContent>
              </Dialog>
            </div>
          )}
        </div>

        {/* Right: Live Preview (4 cols) */}
        <div className="col-span-4">
          <div className="sticky top-6">
            <h3 className="font-semibold mb-3">Template Preview</h3>
            <div className="w-full max-w-[360px] bg-[#f0e9df] rounded-xl shadow-lg overflow-hidden">
              <div className="bg-[#075E54] text-white px-4 py-2 flex items-center gap-3">
                <div className="w-8 h-8 rounded-full bg-white/20" />
                <div className="flex-1 text-center font-semibold">
                  Nibav Lifts
                </div>
              </div>
              <div className="p-4 break-words whitespace-normal">
                <div className="bg-white p-3 rounded shadow-sm">
                  {meta.sections.header &&
                    content.headerType === "TEXT" &&
                    content.headerText && (
                      <div className="font-semibold mb-2">
                        {renderTextWithPlaceholders(content.headerText)}
                      </div>
                    )}
                  {meta.sections.header &&
                    content.headerType === "IMAGE" &&
                    content.headerFilePreview && (
                      <img
                        src={URL.createObjectURL(content.headerFile!)}
                        alt="header"
                        className="w-full rounded mb-2 h-[250px] object-contain"
                      />
                    )}
                  {meta.sections.header &&
                    content.headerType === "VIDEO" &&
                    content.headerFilePreview && (
                      <video
                        src={URL.createObjectURL(content.headerFile!)}
                        controls
                        className="w-full rounded mb-2"
                      />
                    )}
                  {meta.sections.header &&
                    content.headerType === "DOCUMENT" &&
                    content.headerFilePreview && (
                      <div className="p-2 border rounded text-sm text-black flex items-center gap-2">
                        <FaFilePdf className="text-red-600" size={80} />
                        <span>{content.headerFile?.name}</span>
                      </div>
                    )}

                  {meta.sections.body && content.body && (
                    <div className="mb-2 text-sm h-[300px] overflow-y-scroll">
                      {/* {renderTextWithPlaceholders(content.body)} */}
                      {renderPreview(content.body)}
                    </div>
                  )}
                  {meta.sections.footer && content.footer && (
                    <div className="border-t pt-2 text-gray-500 text-xs mb-2">
                      {content.footer}
                    </div>
                  )}
                  {meta.sections.buttons && content.buttons.length > 0 && (
                    <div className="mt-2 border-t pt-2 flex flex-col gap-2">
                      {content.buttons.map((b) => (
                        <button key={b.id} className="text-blue-600 text-left">
                          {b.label || "(label)"}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </div>
              <div className="p-3">
                <input
                  className="w-full border rounded p-2 text-gray-600"
                  placeholder="Type a message"
                />
              </div>
            </div>
          </div>
        </div>
      </div>
      {/* Loading Spinner */}
      {loading && (
        <div className="fixed inset-0 flex items-center justify-center bg-black/40 z-50">
          <div className="w-16 h-16 border-4 border-blue-600 border-t-transparent rounded-full animate-spin"></div>
        </div>
      )}

      {/* Success Popup */}
      {success && (
        <div className="fixed top-1/3 left-1/2 -translate-x-1/2 bg-green-500 text-white px-6 py-3 rounded-lg shadow-lg transition-all">
          ✅ Template submitted for approval It takes up to 24 hours for
          templates to get approved by WhatsApp. Refresh the page to view the
          updated status of templates.
        </div>
      )}
    </div>
  );
}
