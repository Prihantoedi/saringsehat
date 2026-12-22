import { useState, useEffect } from "react";
import { productsApi } from "../api/index";

export function useProducts() {
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    productsApi.getProducts().then(({ data }) => setProducts(data)).finally(() => setLoading(false));
  }, []);

  return { products, loading };
}