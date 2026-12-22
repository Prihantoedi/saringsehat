export function NutritionComparison({ products }) {
  if (!products || products.length < 2) {
    return <div className="empty-state">Add at least 2 products to compare.</div>;
  }

  return (
    <div className="nutrition-comparison">
      <h2>Nutrition Comparison</h2>
      <table>
        <thead>
          <tr>
            <th>Nutrient (per 100g)</th>
            {products.map((p) => <th key={p.code}>{p.product_name || p.code}</th>)}
          </tr>
        </thead>
        <tbody>
          <tr>
            <td>Energy (kcal)</td>
            {products.map((p) => <td key={p.code}>{p.nutriments?.["energy-kcal_100g"] || "N/A"}</td>)}
          </tr>
          <tr>
            <td>Sugars (g)</td>
            {products.map((p) => <td key={p.code}>{p.nutriments?.["sugars_100g"] || "N/A"}</td>)}
          </tr>
          <tr>
            <td>Fat (g)</td>
            {products.map((p) => <td key={p.code}>{p.nutriments?.["fat_100g"] || "N/A"}</td>)}
          </tr>
          <tr>
            <td>Protein (g)</td>
            {products.map((p) => <td key={p.code}>{p.nutriments?.["proteins_100g"] || "N/A"}</td>)}
          </tr>
        </tbody>
      </table>
    </div>
  );
}