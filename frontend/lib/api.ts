"use client";

import axios, { type InternalAxiosRequestConfig } from "axios";
import NProgress from "nprogress";

NProgress.configure({ showSpinner: false, trickleSpeed: 200 });

function getCookie(name: string) {
  return document.cookie
    .split("; ")
    .find((row) => row.startsWith(name + "="))
    ?.split("=")[1];
}

const api = axios.create({
  baseURL: process.env.NEXT_PUBLIC_API_URL,
  withCredentials: true,
  headers: {
    "Content-Type": "application/json",
  },
});

api.interceptors.request.use(
  (config: InternalAxiosRequestConfig) => {
    NProgress.start();

    const jwt = getCookie("_NL_ID_Token");
    if (jwt && config.headers) {
      config.headers.set?.("Authorization", `Bearer ${jwt}`);
    }

    return config;
  },
  (error) => {
    NProgress.done();
    return Promise.reject(error);
  },
);

api.interceptors.response.use(
  (response) => {
    NProgress.done();
    return response;
  },
  (error) => {
    NProgress.done();
    if (error.response?.status === 401) {
      if (typeof window !== "undefined") {
        window.location.href = "/login";
      }
    }
    return Promise.reject(error);
  },
);

export async function getConversations(
  businessId: string,
  phoneNumber?: string,
) {
  if (!businessId) {
    throw new Error("businessId is required");
  }

  let url = `${process.env.NEXT_PUBLIC_API_URL}/conversations?businessId=${businessId}`;

  if (phoneNumber) {
    url += `&phoneNumber=${phoneNumber}`;
  }

  const res = await api.get(url);
  return res.data;
}

export async function getMessages(conversationId: string) {
  const res = await api.get(
    `${process.env.NEXT_PUBLIC_API_URL}/conversations/${conversationId}/messages`,
  );
  return res.data.data; // 🔥 FIX
}

export async function sendMessage(
  conversationId: string,
  body: {
    content: string;
    direction: "INBOUND" | "OUTBOUND";
    senderId?: string;
  },
) {
  const res = await api.post(
    `${process.env.NEXT_PUBLIC_API_URL}/conversations/${conversationId}/messages`,
    body,
  );
  return res.data;
}

export async function getDashboardStats(tenantId: string) {
  const res = await api.get(`/dashboard/stats?tenant=${tenantId}`);
  return res.data;
}

export async function getDashboardTrends(tenantId: string, days: number = 90) {
  const res = await api.get(`/dashboard/trends?tenant=${tenantId}&days=${days}`);
  return res.data;
}

export async function getMonthlyConsumption(tenantId: string) {
  const res = await api.get(`/billing/consumption?tenant=${tenantId}`);
  return res.data;
}

export default api;
