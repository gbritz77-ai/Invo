import { Routes, Route } from "react-router-dom";
import Layout from "./Layout";
import LoginPage from "./pages/LoginPage";
import InvoicesPage from "./pages/InvoicesPage";
import CustomersPage from "./pages/CustomersPage";

export default function App() {
  return (
    <Routes>
      {/* Public login route (no layout) */}
      <Route path="/login" element={<LoginPage />} />

      {/* Protected app routes inside layout */}
      <Route element={<Layout />}>
        <Route path="/invoices" element={<InvoicesPage />} />
        <Route path="/customers" element={<CustomersPage />} />

        {/* optional: redirect root → invoices */}
        <Route index element={<InvoicesPage />} />
      </Route>
    </Routes>
  );
}
