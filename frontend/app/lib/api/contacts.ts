// app/app/lib/api/contacts.ts
import axios, { AxiosResponse } from "axios";

const API_BASE = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:3300/api";

export interface Contact {
  id: string;
  name?: string;
  phone?: string;
  email?: string | null;
  [k: string]: any;
}

export async function fetchContacts(): Promise<Contact[]> {
  const response: AxiosResponse<Contact[]> = await axios.get(`${API_BASE}/contacts`);
  return response.data;
}
