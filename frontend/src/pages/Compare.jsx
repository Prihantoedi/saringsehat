import { NutritionComparison } from "../components/NutritionComparison";
import { useProducts } from "../hooks/useProducts";

export function ComparePage() {
  const { products, loading } = useProducts();

  return (
    <div className="page">
      <h1>Compare Products</h1>
      {loading && <div className="loading">Loading...</div>}
      <NutritionComparison products={products} />
    </div>
  );
}