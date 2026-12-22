import { useState, useEffect } from "react";
import { alertsApi } from "../api/index";

export function useAlerts() {
  const [alerts, setAlerts] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    alertsApi.getAlerts().then(({ data }) => setAlerts(data)).finally(() => setLoading(false));
  }, []);

  const markRead = async (alertId) => {
    await alertsApi.markRead(alertId);
    setAlerts(alerts.filter((a) => a.id !== alertId));
  };

  return { alerts, loading, markRead, unreadCount: alerts.length };
}