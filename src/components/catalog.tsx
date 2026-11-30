"use client";

import { useMemo, useState } from "react";
import { MagnifyingGlass } from "@phosphor-icons/react";
import { categories, type Product } from "@/data/products";
import { ProductCard } from "./product-card";

export function Catalog({ products }: { products: Product[] }) {
  const [category, setCategory] = useState("Todos");
  const [query, setQuery] = useState("");
  const visible = useMemo(() => products.filter((product) =>
    (category === "Todos" || product.category === category) &&
    product.name.toLowerCase().includes(query.toLowerCase())
  ), [category, query, products]);

  return <section id="catalogo" className="catalog-section section-shell">
    <div className="section-heading">
      <div><span className="eyebrow">Para regalonearlos</span><h2>Encuentra su nuevo favorito</h2></div>
      <label className="search"><MagnifyingGlass /><input type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Buscar productos" aria-label="Buscar productos" /></label>
    </div>
    <div className="category-tabs" role="group" aria-label="Filtrar por categoría">
      {categories.map((item) => <button key={item} className={category === item ? "active" : ""} onClick={() => setCategory(item)} aria-pressed={category === item}>{item}</button>)}
    </div>
    <div className="product-grid" key={category}>
      {visible.map((item) => <ProductCard key={item.id} product={item} />)}
    </div>
    {visible.length === 0 ? <div className="empty-state"><span aria-hidden="true">🔍</span><p>No encontramos productos con esa búsqueda.</p>{query ? <button type="button" onClick={() => setQuery("")}>Limpiar búsqueda</button> : null}</div> : null}
  </section>;
}
