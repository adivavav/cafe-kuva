import { useEffect, useState } from "react";
import { api } from "../api";

export function useMemberSearch({
  enabled = true,
  browse = false,
  interval = 0,
} = {}) {
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);
  const [result, setResult] = useState(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [version, setVersion] = useState(0);
  const ready = enabled && (browse || query.trim().length >= 2);
  useEffect(() => {
    setResult(null);
    setError("");
    if (!ready) {
      setLoading(false);
      return;
    }
    let current = true;
    let pending = false;
    async function read() {
      if (pending) return;
      pending = true;
      try {
        const data = await api("staff/members/search", {
          query: query.trim(),
          page,
        });
        if (current) {
          setResult(data);
          setError("");
        }
      } catch (e) {
        if (current) setError(e.message);
      } finally {
        pending = false;
        if (current) setLoading(false);
      }
    }
    setLoading(true);
    const debounce = setTimeout(read, 240);
    const timer = interval ? setInterval(read, interval) : null;
    return () => {
      current = false;
      clearTimeout(debounce);
      clearInterval(timer);
    };
  }, [query, page, ready, version, interval]);
  return {
    query,
    page,
    setPage,
    result,
    error,
    loading,
    ready,
    change(value) {
      setPage(1);
      setResult(null);
      setQuery(value);
    },
    refresh() {
      setVersion((v) => v + 1);
    },
  };
}
export const showPhone = (value) => (value ? "+" + value : "Belum ditautkan");
