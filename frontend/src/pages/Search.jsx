import { useState } from "react";
import { SearchForm } from "../components/SearchForm";
import { ProductList } from "../components/ProductList";
import { useSearch } from "../hooks/useSearch";

export function SearchPage() {
  const [query, setQuery] = useState("");
  const { results, loading, error, search } = useSearch();

  const handleSearch = async (q) => {
    setQuery(q);
    await search(q);
  };

  return (
    <div className="page">
      <h1>Search Products</h1>
      <SearchForm onSearch={handleSearch} />
      {error && <div className="error">{error}</div>}
      {loading && <div className="loading">Searching...</div>}
      <ProductList products={results} />
    </div>
  );
}