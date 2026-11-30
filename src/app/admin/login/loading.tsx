export default function AdminLoginLoading() {
  return <main className="admin-login" aria-busy="true">
    <div className="admin-login-card" style={{ display: "grid", gap: 14 }}>
      <span className="admin-loading-label" role="status">Cargando…</span>
      <span className="skeleton" style={{ width: 48, height: 48, borderRadius: "50%" }} />
      <span className="skeleton" style={{ width: "55%", height: 40 }} />
      <span className="skeleton" style={{ height: 14 }} />
      <span className="skeleton" style={{ height: 42 }} />
      <span className="skeleton" style={{ height: 42 }} />
      <span className="skeleton" style={{ height: 44 }} />
    </div>
  </main>;
}
