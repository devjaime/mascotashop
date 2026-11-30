const rows = Array.from({ length: 6 }, (_, index) => index);

export default function AdminLoading() {
  return <main className="admin-shell" aria-busy="true">
    <aside className="admin-sidebar admin-skeleton-sidebar">
      <span className="skeleton" style={{ width: 150, height: 22, margin: "0 8px 45px" }} />
      <nav>{rows.slice(0, 5).map((row) => <span key={row} className="skeleton" style={{ height: 40 }} />)}</nav>
    </aside>
    <section className="admin-content">
      <span className="admin-loading-label" role="status">Cargando panel…</span>
      <div className="admin-skeleton-header">
        <span className="skeleton" style={{ width: 110, height: 12 }} />
        <span className="skeleton" style={{ width: 260, height: 44 }} />
        <span className="skeleton" style={{ width: "min(420px, 100%)", height: 14 }} />
      </div>
      <div className="admin-stats">{rows.slice(0, 3).map((row) => <div key={row}><span className="skeleton" style={{ width: 44, height: 44, borderRadius: 12 }} /><div style={{ display: "grid", gap: 8, flex: 1 }}><span className="skeleton" style={{ width: "60%", height: 11 }} /><span className="skeleton" style={{ width: 48, height: 26 }} /></div></div>)}</div>
      <div className="admin-table-wrap admin-skeleton-rows">{rows.map((row) => <div key={row}><span className="skeleton" style={{ width: 54, height: 54, borderRadius: 9 }} /><span className="skeleton" style={{ width: "28%", height: 14 }} /><span className="skeleton" style={{ width: "14%", height: 14, marginLeft: "auto" }} /><span className="skeleton" style={{ width: 70, height: 22, borderRadius: 99 }} /></div>)}</div>
    </section>
  </main>;
}
