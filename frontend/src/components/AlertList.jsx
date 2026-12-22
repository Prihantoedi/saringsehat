export function AlertList({ alerts, onMarkRead }) {
  if (alerts.length === 0) {
    return <div className="empty-state">No alerts.</div>;
  }

  return (
    <div className="alert-list">
      {alerts.map((alert) => (
        <div key={alert.id} className="alert-item">
          <div className="alert-content">
            <strong>{alert.title}</strong>
            <p>{alert.message}</p>
            <small>{new Date(alert.created_at).toLocaleString()}</small>
          </div>
          <button onClick={() => onMarkRead(alert.id)} className="mark-read-button">
            Mark Read
          </button>
        </div>
      ))}
    </div>
  );
}