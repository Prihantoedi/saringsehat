import { AlertList } from "../components/AlertList";
import { useAlerts } from "../hooks/useAlerts";

export function AlertsPage() {
  const { alerts, loading, markRead } = useAlerts();

  return (
    <div className="page">
      <h1>Alerts</h1>
      {loading && <div className="loading">Loading...</div>}
      <AlertList alerts={alerts} onMarkRead={markRead} />
    </div>
  );
}