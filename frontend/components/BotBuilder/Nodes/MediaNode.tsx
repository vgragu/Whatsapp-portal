"use client";

import React, { useEffect, useState } from "react";
import { Handle, Position } from "reactflow";
import {
  FileText,
  FileAudio,
  FileVideo,
  Image as ImageIcon,
} from "lucide-react";
import { Card, CardContent, CardTitle } from "@/components/ui/card";
import api from "@/lib/api";
import { useTenantStore } from "@/app/store/tenantStore";
import { getMediaUrl } from "@/lib/media-utils";

interface MediaNodeProps {
  id: string;
  data: {
    type?: "image" | "document" | "audio" | "video";
    url?: string;
    caption?: string;
    media_id?: string;
  };
  selected?: boolean;
}

const MediaNode: React.FC<MediaNodeProps> = ({ id, data, selected }) => {
  const { selectedTenant } = useTenantStore();
  const tenantId = selectedTenant?.id || "";
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [proxyUrl, setProxyUrl] = useState<string | null>(null);

  const fileType = data.type?.toLowerCase?.() || "document";

  useEffect(() => {
    if (!data.media_id) {
      setProxyUrl(null);
      return;
    }

    const loadProxy = async () => {
      try {
        const proxy = await getMediaUrl(data.media_id!, tenantId);
        setProxyUrl(proxy);
      } catch (err) {
        console.error("Failed to load media", err);
        setProxyUrl(null);
      }
    };

    loadProxy();
  }, [data.media_id, tenantId]);

  const getFileIcon = () => {
    switch (fileType) {
      case "image":
        return <ImageIcon className="w-4 h-4 mr-2 text-primary" />;
      case "video":
        return <FileVideo className="w-4 h-4 mr-2 text-primary" />;
      case "audio":
        return <FileAudio className="w-4 h-4 mr-2 text-primary" />;
      default:
        return <FileText className="w-4 h-4 mr-2 text-primary" />;
    }
  };

  return (
    <Card
      className={`relative rounded-lg border p-3 shadow-md w-44 ${selected ? "ring-2 ring-primary" : ""
        }`}
    >
      <CardTitle className="flex items-center font-semibold text-sm mb-2">
        {getFileIcon()}
        {fileType.charAt(0).toUpperCase() + fileType.slice(1)} Node
      </CardTitle>

      <CardContent className="px-0 space-y-2 text-xs max-w-50">
        {!proxyUrl && (
          <div className="text-muted-foreground text-center text-xs italic">
            No media uploaded
          </div>
        )}

        {proxyUrl && fileType === "image" && (
          <img
            src={proxyUrl}
            className="w-full rounded-md max-h-40 object-cover"
          />
        )}

        {proxyUrl && fileType === "video" && (
          <video
            src={proxyUrl}
            controls
            className="w-full rounded-md max-h-40"
          />
        )}

        {proxyUrl && fileType === "audio" && (
          <audio src={proxyUrl} controls className="w-full" />
        )}

        {proxyUrl && fileType === "document" && (
          <a
            href={proxyUrl}
            target="_blank"
            className="text-primary underline text-xs"
          >
            View Document
          </a>
        )}
      </CardContent>

      <Handle type="target" position={Position.Top} className="w-3 h-3" />
      <Handle type="source" position={Position.Bottom} className="w-3 h-3" />
    </Card>
  );
};

export default MediaNode;
