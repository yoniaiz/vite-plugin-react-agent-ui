import { Route, Routes } from "react-router";

function AdminHome() {
  return <h2>Admin</h2>;
}

function AuditLog() {
  return (
    <div>
      <h2>Audit log</h2>
      <button>Export CSV</button>
    </div>
  );
}

export function Admin() {
  return (
    <Routes>
      <Route index element={<AdminHome />} />
      <Route path="audit" element={<AuditLog />} />
    </Routes>
  );
}
