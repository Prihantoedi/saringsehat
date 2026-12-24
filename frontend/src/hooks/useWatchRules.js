import { useState, useEffect } from "react";
import { watchRulesApi } from "../api/index";

const normalize = (rule) => ({ ...rule, id: rule.id || rule.ruleId });

export function useWatchRules() {
  const [rules, setRules] = useState([]);
  const [loading, setLoading] = useState(true);

  const fetchRules = async () => {
    try {
      const { data } = await watchRulesApi.getRules();
      setRules(Array.isArray(data) ? data.map(normalize) : []);
    } catch {
      setRules([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchRules();
  }, []);

  const createRule = async (ruleData) => {
    const { data } = await watchRulesApi.createRule(ruleData);
    setRules((prev) => [normalize(data), ...prev]);
    return data;
  };

  return { rules, loading, createRule, refetch: fetchRules };
}
