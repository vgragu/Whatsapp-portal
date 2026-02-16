"use client";
import React, { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Upload, FileText, Image, FileVideo, FileAudio } from "lucide-react";
import { Textarea } from "@/components/ui/textarea";
import { validateFile } from "@/lib/media-utils";
import api from "@/lib/api";
import { useTenantStore } from "@/app/store/tenantStore";
import { toast } from "sonner";
import { getMediaUrl } from "@/lib/media-utils";

interface MediaNodeEditorProps {
  data: {
    url?: string;
    caption?: string;
    media_id?: string;
  };
  onChange: (field: string, value: any) => void;
  label: string;
}

const MediaNodeEditor: React.FC<MediaNodeEditorProps> = ({
  data,
  onChange,
  label,
}) => {
  const [uploading, setUploading] = useState(false);
  const [previewUrl, setPreviewUrl] = useState<string | null>(data.url || null);
  const { selectedTenant } = useTenantStore();
  const tenantId = selectedTenant?.id || "";

  useEffect(() => {
    if (!data.media_id) {
      setPreviewUrl(null);
      return;
    }

    // If we already have a blob preview (from upload), keep it.
    // Otherwise fetch from proxy.
    if (previewUrl?.startsWith("blob:")) return;

    const loadProxy = async () => {
      try {
        const proxy = await getMediaUrl(data.media_id!, tenantId);
        setPreviewUrl(proxy);
      } catch (err) {
        console.error("Failed to load media preview", err);
        setPreviewUrl(null);
      }
    };

    loadProxy();
  }, [data.media_id, tenantId, previewUrl]);

  const handleFileUpload = async (
    event: React.ChangeEvent<HTMLInputElement>,
  ) => {
    const file = event.target.files?.[0];
    if (!file) {
      return;
    }
    const error = validateFile(file, label);
    if (error) {
      toast.error(error);
      return;
    }
    setUploading(true);
    try {
      const formData = new FormData();
      formData.append("file", file);
      formData.append("label", label);

      const res = await api.post(
        `/media/upload/?tenantId=${selectedTenant?.id}`,
        formData,
        {
          headers: { "Content-Type": "multipart/form-type" },
        },
      );

      const { media_id, remoteUrl } = res.data;
      setPreviewUrl(URL.createObjectURL(file));
      onChange("url", remoteUrl || "");
      onChange("media_id", media_id);
    } catch {
      toast.error("Upload failed. Check server and Meta configuration.");
    } finally {
      setUploading(false);
    }
  };

  const getFileIcon = () => {
    switch (label.toLowerCase()) {
      case "image":
        return <Image className="w-5 h-5 mr-2 text-primary" />;
      case "video":
        return <FileVideo className="w-5 h-5 mr-2 text-primary" />;
      case "audio":
        return <FileAudio className="w-5 h-5 mr-2 text-primary" />;
      default:
        return <FileText className="w-5 h-5 mr-2 text-primary" />;
    }
  };

  return (
    <div className="p-4 space-y-5">
      <h3 className="font-semibold text-base flex items-center">
        {getFileIcon()} {label} Node
      </h3>
      <div className="border border-dashed border-muted-foreground/40 rounded-lg p-4 flex flex-col items-center justify-center text-center bg-muted/20">
        {previewUrl ? (
          <div className="w-full space-y-2 mb-3">
            {label.toLowerCase() === "image" && (
              <img
                src={previewUrl}
                alt="Preview"
                className="w-full rounded-md object-cover max-h-56"
              />
            )}
            {label.toLowerCase() === "video" && (
              <video
                src={previewUrl}
                controls
                className="w-full rounded-md max-h-56"
              />
            )}
            {label.toLowerCase() === "audio" && (
              <audio src={previewUrl} controls className="w-full" />
            )}
            {label.toLowerCase() === "document" && (
              <a
                href={previewUrl}
                target="_blank"
                className="text-sm underline text-primary"
                rel="noopener"
              >
                View Document
              </a>
            )}
          </div>
        ) : (
          <>
            <Upload className="w-8 h-8 mb-2 text-muted-foreground" />
            <p className="text-sm text-muted-foreground">
              Upload {label.toLowerCase()} to WhatsApp Cloud
            </p>
          </>
        )}

        <input
          id="metaUploadInput"
          type="file"
          accept={
            label.toLowerCase() === "image"
              ? "image/*"
              : label.toLowerCase() === "video"
                ? "video/*"
                : label.toLowerCase() === "audio"
                  ? "audio/*"
                  : ".pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.txt"
          }
          onChange={handleFileUpload}
          className="hidden"
        />

        <Button
          variant="outline"
          size="sm"
          className="mt-3"
          onClick={() => document.getElementById("metaUploadInput")?.click()}
          disabled={uploading}
        >
          {uploading
            ? "Uploading..."
            : previewUrl
              ? "Replace File"
              : "Upload File"}
        </Button>
      </div>

      <div className="space-y-2">
        <label className="block text-sm font-medium">Caption</label>
        <Textarea
          value={data.caption || ""}
          onChange={(e) => onChange("caption", e.target.value)}
          placeholder="Enter caption (optional)"
          className="w-full border rounded px-2 py-1"
        />
      </div>

      {data.media_id && (
        <div className="text-xs text-muted-foreground">
          <span className="font-mono text-primary">{data.media_id}</span>
        </div>
      )}
    </div>
  );
};

export default MediaNodeEditor;
