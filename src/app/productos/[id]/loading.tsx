export default function ProductLoading() {
  return <main className="product-page section-shell" aria-busy="true">
    <span className="sr-only" role="status">Cargando producto…</span>
    <span className="store-skeleton" style={{ width: 150, height: 14, marginBottom: 30 }} />
    <div className="product-detail">
      <div className="detail-gallery">
        <span className="store-skeleton main-photo" style={{ gridColumn: "span 2", aspectRatio: 1.55, borderRadius: 20 }} />
        <span className="store-skeleton" style={{ aspectRatio: 1, borderRadius: 20 }} />
        <span className="store-skeleton" style={{ aspectRatio: 1, borderRadius: 20 }} />
      </div>
      <div className="detail-info" style={{ display: "grid", gap: 16, alignContent: "start" }}>
        <span className="store-skeleton" style={{ width: 90, height: 12 }} />
        <span className="store-skeleton" style={{ width: "85%", height: 48 }} />
        <span className="store-skeleton" style={{ width: 120, height: 28 }} />
        <span className="store-skeleton" style={{ height: 90 }} />
        <span className="store-skeleton" style={{ height: 50, borderRadius: 99 }} />
      </div>
    </div>
  </main>;
}
