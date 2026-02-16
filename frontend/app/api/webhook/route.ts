import { NextRequest, NextResponse } from "next/server";
import axios from "axios";

const API_BASE = process.env.NEXT_PUBLIC_API_URL || "http://localhost:3300/api";
const WA_TOKEN = process.env.WA_TOKEN; // Add this in your .env.local

function normalizePhone(phone: string) {
  let n = phone.replace(/\D/g, "");
  if (n.startsWith("91") && n.length > 10) n = n.slice(2);
  return n.slice(-10);
}

const processedMessages = new Set<string>();

export async function POST(req: NextRequest) {
  try {
    const data = await req.json();
    const entry = data.entry?.[0];
    const change = entry?.changes?.[0];
    const messages = change?.value?.messages;

    if (!messages) return NextResponse.json({ success: true });

    const metaBusinessId =
      change?.value?.metadata?.phone_number_id || null;

    for (const msg of messages) {
      const waMessageId = msg.id;

      if (processedMessages.has(waMessageId)) continue;
      processedMessages.add(waMessageId);

      const phone = normalizePhone(msg.from);
      const messageType = msg.type;

      let textMsg = msg.text?.body?.trim() || "";
      let mediaUrl = "";
      let mediaType = "";

      console.log("📩 INBOUND:", phone, messageType, textMsg);

      // ---------------------------------------------
      // 📷 INBOUND MEDIA (IMAGE)
      // ---------------------------------------------
// ---------------------------------------------
// 📷 / 🎥 INBOUND MEDIA (IMAGE / VIDEO)
// ---------------------------------------------
if (messageType === "image" || messageType === "video") {
  mediaType = messageType; // "image" or "video"
  const mediaId = messageType === "image" ? msg.image?.id : msg.video?.id;

  console.log("🔍 Media ID:", mediaId);

  // Step 1: Get temporary media URL from Meta
  const fetchMedia = await axios.get(
    `https://graph.facebook.com/v20.0/${mediaId}`,
    {
      headers: {
        Authorization: `Bearer ${WA_TOKEN}`,
      },
    }
  );

  const tempUrl = fetchMedia.data.url;
  console.log(messageType === "image" ? "🖼 TEMP IMAGE URL:" : "🎬 TEMP VIDEO URL:", tempUrl);

  // Step 2: Upload to backend storage
  const uploadResult = await axios.post(`${API_BASE}/uploads/whatsapp-media`, {
    url: tempUrl,
  });

  mediaUrl = uploadResult.data.serverUrl;
  console.log(
    messageType === "image" ? "📌 STORED IMAGE:" : "📌 STORED VIDEO:",
    mediaUrl
  );
}
// ---------------------------------------------
// 📄 INBOUND MEDIA (DOCUMENT)
// ---------------------------------------------
if (messageType === "document") {
  mediaType = "document";
  const mediaId = msg.document?.id;

  console.log("📄 DOCUMENT ID:", mediaId);

  const fetchMedia = await axios.get(
    `https://graph.facebook.com/v20.0/${mediaId}`,
    {
      headers: {
        Authorization: `Bearer ${WA_TOKEN}`,
      },
    }
  );

  const tempUrl = fetchMedia.data.url;
  console.log("📄 TEMP DOCUMENT URL:", tempUrl);

  const uploadResult = await axios.post(`${API_BASE}/uploads/whatsapp-media`, {
    url: tempUrl,
  });

  mediaUrl = uploadResult.data.serverUrl;
  console.log("📌 STORED DOCUMENT:", mediaUrl);
}


      // If not text and not media, ignore
      if (!textMsg && !mediaUrl) continue;

      // ---------------------------------------------
      // 1️⃣ Find Existing Conversation
      // ---------------------------------------------
      let existingBusinessId = null;
      try {
        const existing = await axios.get(
          `${API_BASE}/conversations/findByPhone/${phone}`
        );
        if (existing?.data) {
          existingBusinessId = existing.data.businessId;
          console.log("📌 Existing businessId:", existingBusinessId);
        }
      } catch {}

      const businessIdToUse = existingBusinessId || metaBusinessId;
      if (!businessIdToUse) throw new Error("No valid businessId available");

      console.log("🏷 Using businessId:", businessIdToUse);

      // ---------------------------------------------
      // 2️⃣ Get or Create Conversation
      // ---------------------------------------------
      const conv = await axios.post(`${API_BASE}/conversations/getOrCreate`, {
        phoneNumber: phone,
        businessId: businessIdToUse,
      });

      const conversationId = conv.data.id;
      console.log("💬 Conversation:", conversationId);

      // ---------------------------------------------
      // 3️⃣ SAVE MESSAGE
      // ---------------------------------------------
     const savedInbound = await axios.post(
  `${API_BASE}/conversations/${conversationId}/messages`,
  {
    content: textMsg || "",  // never null
    mediaUrl: mediaUrl || null,
    mediaType: mediaType || null,
    direction: "INBOUND",
    senderId: phone,
  }
);


      console.log("📦 SAVED MESSAGE:", savedInbound.data.id);

      // Broadcast to front-end
      await axios.post(`${API_BASE}/twoway/broadcast`, {
        conversationId,
        message: savedInbound.data,
      });

      // ---------------------------------------------
      // 4️⃣ BOT REPLY (text only)
      // ---------------------------------------------
      if (!textMsg) continue;

      const botResponse = await axios.post(`${API_BASE}/bot-trigger/process`, {
        businessId: businessIdToUse,
        userId: phone,
        messageContent: textMsg,
      });

      if (!botResponse.data?.length) continue;

      const bot = botResponse.data[0];
      const replyText =
        bot.sessionReply || bot.message || bot.botFlow?.firstMessage || "Hi!";

      const savedBotMsg = await axios.post(
        `${API_BASE}/conversations/${conversationId}/messages`,
        {
          content: replyText,
          direction: "OUTBOUND",
          senderId: "BOT",
        }
      );

      await axios.post(`${API_BASE}/sendWhatsapp`, {
        to: `+91${phone}`,
        bodyText: replyText,
        businessId: businessIdToUse,
      });

      await axios.post(`${API_BASE}/twoway/broadcast`, {
        conversationId,
        message: savedBotMsg.data,
      });
    }

    return NextResponse.json({ success: true });
  } catch (err) {
    console.error("❌ Webhook Error:", err);
    return NextResponse.json({ error: "Webhook failed" }, { status: 500 });
  }
}
