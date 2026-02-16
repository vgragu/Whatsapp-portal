"use client";

import { useEffect, useState } from "react";
import axios, { Method } from "axios";

const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL; // from .env

export function useApi<T = any>(endpoint: string, method: Method = "GET", body?: any) {
  const [data, setData] = useState<T | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const fetchData = async () => {
      try {
        setLoading(true);
        const response = await axios({
          method,
          url: `${API_BASE_URL}${endpoint}`,
          data: body,
          headers: { "Content-Type": "application/json" }
        });
        setData(response.data);
      } catch (err: any) {
        setError(err.message);
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, [endpoint, method, body]);

  return { data, loading, error };
}
