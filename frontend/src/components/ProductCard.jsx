export function ProductCard({ product }) {
  return (
    <div className="product-card">
      <h3>{product.product_name || "Unknown Product"}</h3>
      <p><strong>Brand:</strong> {product.brands || "N/A"}</p>
      <p><strong>Barcode:</strong> {product.code || "N/A"}</p>
      <p><strong>Nutri-Score:</strong> {product.nutriscore_grade || "N/A"}</p>
      {product.nutriments && (
        <div className="nutrition-summary">
          <p><strong>Energy:</strong> {product.nutriments["energy-kcal_100g"]} kcal/100g</p>
          <p><strong>Sugars:</strong> {product.nutriments["sugars_100g"]} g/100g</p>
          <p><strong>Fat:</strong> {product.nutriments["fat_100g"]} g/100g</p>
          <p><strong>Protein:</strong> {product.nutriments["proteins_100g"]} g/100g</p>
        </div>
      )}
    </div>
  );
}