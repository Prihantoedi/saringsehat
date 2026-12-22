import { useState, useEffect } from "react";
import { watchRulesApi } from "../api/index";

export function useWatchRules() {
  const [rules, setRules] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    watchRulesApi.getRules().then(({ data }) => setRules(data)).finally(() => setLoading(false));
  }, []);

  const createRule = async (ruleData) => {
    const { data } = await watchRulesApi.createRule(ruleData);
    setRules([...rules, data]);
    return data;
  };

  return { rules, loading, createRule };
}