import { useState } from "react";
import { SearchForm } from "../components/SearchForm";
import { ProductList } from "../components/ProductList";
import { AlertBadge } from "../components/AlertBadge";
import { useAuth } from "../hooks/useAuth";
import { useSearch } from "../hooks/useSearch";
import { useAlerts } from "../hooks/useAlerts";

export function Dashboard() {
  const [query, setQuery] = useState("");
  const { user, logout } = useAuth();
  const { results, loading, error, search } = useSearch();
  const { alerts, markRead, unreadCount } = useAlerts();

  const handleSearch = async (q) => {
    setQuery(q);
    await search(q);
  };

  return (
    <div className="dashboard">
      <header className="dashboard-header">
        <h1>Saringsehat</h1>
        <div className="user-info">
          <AlertBadge count={unreadCount} />
          <button onClick={logout}>Logout</button>
        </div>
      </header>
      <nav className="dashboard-nav">
        <a href="/search">Search</a>
        <a href="/watch-rules">Watch Rules</a>
        <a href="/compare">Compare</a>
        <a href="/alerts">Alerts</a>
      </nav>
      <main>
        <h2>Product Search</h2>
        <SearchForm onSearch={handleSearch} />
        {error && <div className="error">{error}</div>}
        {loading && <div className="loading">Searching...</div>}
        <ProductList products={results} />
      </main>
    </div>
  );
}