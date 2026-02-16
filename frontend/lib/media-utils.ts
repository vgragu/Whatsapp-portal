import api from "./api";

const IMAGE_TYPES = ["image/jpeg", "image/png"];
const IMAGE_EXT = ["jpg", "jpeg", "png"];
const IMAGE_MAX = 5 * 1024 * 1024;

const VIDEO_TYPES = ["video/mp4", "video/3gpp"];
const VIDEO_EXT = ["mp4", "3gp"];
const VIDEO_MAX = 16 * 1024 * 1024;

const AUDIO_TYPES = [
  "audio/aac",
  "audio/amr",
  "audio/mpeg",
  "audio/mp4",
  "audio/ogg"
];
const AUDIO_EXT = ["aac", "amr", "mp3", "m4a", "ogg"];
const AUDIO_MAX = 16 * 1024 * 1024;

const DOC_TYPES = [
  "application/pdf",
  "application/msword",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "application/vnd.ms-excel",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  "application/vnd.ms-powerpoint",
  "application/vnd.openxmlformats-officedocument.presentationml.presentation",
  "text/plain",
];
const DOC_EXT = ["pdf", "doc", "docx", "xls", "xlsx", "ppt", "pptx", "txt"];
const DOC_MAX = 100 * 1024 * 1024;


const validateFile = (file: File, label: string) => {
  const ext = file.name.split(".").pop()?.toLowerCase();
  const mime = file.type;

  if (!ext) return "Invalid file type.";

  if (label.toLowerCase() === "image") {
    if (!IMAGE_EXT.includes(ext)) return "Only JPEG/PNG images allowed.";
    if (!IMAGE_TYPES.includes(mime)) return "Invalid image format.";
    if (file.size > IMAGE_MAX) return "Image must be <= 5 MB.";
  }

  if (label.toLowerCase() === "video") {
    if (!VIDEO_EXT.includes(ext)) return "Only MP4 or 3GP allowed.";
    if (!VIDEO_TYPES.includes(mime)) return "Invalid video format.";
    if (file.size > VIDEO_MAX) return "Video must be <= 16 MB.";
  }

  if (label.toLowerCase() === "audio") {
    if (!AUDIO_EXT.includes(ext)) return "Invalid audio type for WhatsApp.";
    if (!AUDIO_TYPES.includes(mime)) return "Unsupported audio MIME type.";
    if (file.size > AUDIO_MAX) return "Audio must be <= 16 MB.";
  }

  if (label.toLowerCase() === "document") {
    if (!DOC_EXT.includes(ext)) return "Unsupported document format.";
    if (!DOC_TYPES.includes(mime)) return "Invalid document MIME type.";
    if (file.size > DOC_MAX) return "Document must be <= 100 MB.";
  }

  return null;
};

const getMediaUrl = async (mediaId: string | number, tenantId: string) => {
  const res = await api.get(`/media/meta-url`, {
    params: { media_id: mediaId, tenantId: tenantId },
  });

  const proxy = `${process.env.NEXT_PUBLIC_API_URL}/media/proxy?url=${encodeURIComponent(res.data.url)}&tenantId=${tenantId}`;
  return proxy;
};

const getMediaMetadata = async (mediaId: string | number, tenantId: string) => {
  const res = await api.get(`/media/meta-url`, {
    params: { media_id: mediaId, tenantId: tenantId },
  });

  const proxy = `${process.env.NEXT_PUBLIC_API_URL}/media/proxy?url=${encodeURIComponent(res.data.url)}&tenantId=${tenantId}`;
  console.log(res)
  const filename = res.data.filename || res.data.name || "document";

  return {
    url: proxy,
    filename: filename
  };
};

export { validateFile, getMediaUrl, getMediaMetadata };