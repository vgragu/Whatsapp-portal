// src/providers/whatsapp.provider.ts
import axios from "axios";

export interface WhatsAppSendResult {
  id: string | null;
  raw: any;
}

/**
 * Send a plain text WhatsApp message using WhatsApp Cloud API.
 * Uses env:
 *  - WHATSAPP_API_URL
 *  - WHATSAPP_ACCESS_TOKEN
 */
export async function sendWhatsAppMessage(
  phone: string,
  content: string
): Promise<WhatsAppSendResult> {
  const url = process.env.WHATSAPP_API_URL;
  const token = process.env.WHATSAPP_ACCESS_TOKEN;

  if (!url || !token) {
    throw new Error("WhatsApp API not configured (WHATSAPP_API_URL / WHATSAPP_ACCESS_TOKEN missing)");
  }

  // Normalize phone: keep digits only (e.g., 919876543210)
  const normalizedPhone = phone.replace(/\D/g, "");

  const payload = {
    messaging_product: "whatsapp",
    to: normalizedPhone,
    type: "text",
    text: {
      body: content,
    },
  };

  try {
    const response = await axios.post(url, payload, {
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
    });

    const id =
      response.data?.messages && response.data.messages[0]
        ? response.data.messages[0].id
        : null;

    return {
      id,
      raw: response.data,
    };
  } catch (error: any) {
    console.error(
      "WhatsApp API Error:",
      error.response?.data || error.message
    );
    throw new Error(
      error.response?.data?.error?.message || "Failed to send WhatsApp Message"
    );
  }
}
