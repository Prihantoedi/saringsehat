import { useState } from "react";

export function SearchForm({ onSearch }) {
  const [query, setQuery] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    await onSearch(query);
    setSubmitting(false);
  };

  return (
    <form onSubmit={handleSubmit} className="search-form">
      <input
        type="text"
        placeholder="Search products (e.g. oat milk, high-protein snacks)"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        className="search-input"
      />
      <button type="submit" disabled={submitting} className="search-button">
        {submitting ? "Searching..." : "Search"}
      </button>
    </form>
  );
}