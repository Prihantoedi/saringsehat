import { useState, useEffect, useRef } from "react";
import { searchApi, productsApi } from "../api/index";

export function useSearch() {
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const pollRef = useRef(null);
  const attemptsRef = useRef(0);
  const lastLenRef = useRef(-1);
  const stableRef = useRef(0);

  const stopPolling = () => {
    if (pollRef.current) {
      clearTimeout(pollRef.current);
      pollRef.current = null;
    }
  };

  useEffect(() => stopPolling, []);

  const search = async (query) => {
    stopPolling();
    attemptsRef.current = 0;
    lastLenRef.current = -1;
    stableRef.current = 0;
    setLoading(true);
    setError(null);
    try {
      await searchApi.search(query);
    } catch (err) {
      setError(err.message || "Search failed");
      setLoading(false);
      return;
    }

    const poll = async () => {
      attemptsRef.current += 1;
      try {
        const { data } = await productsApi.getProducts();
        if (Array.isArray(data)) {
          setResults(data);
          if (data.length === lastLenRef.current) {
            stableRef.current += 1;
          } else {
            stableRef.current = 0;
            lastLenRef.current = data.length;
          }
          if (data.length > 0 && stableRef.current >= 2) {
            setLoading(false);
            stopPolling();
            return;
          }
        }
      } catch {
        // transient poll errors: keep polling
      }
      if (attemptsRef.current < 20) {
        pollRef.current = setTimeout(poll, 3000);
      } else {
        setLoading(false);
        stopPolling();
      }
    };

    pollRef.current = setTimeout(poll, 1500);
  };

  return { results, loading, error, search, stopPolling };
}
