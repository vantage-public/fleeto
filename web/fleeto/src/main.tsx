import { StrictMode, type ReactNode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter, Navigate, Route, Routes } from "react-router";
import { createVantage } from "@vantage-ui/client";
import { VantageProvider, useConnection, useVantage } from "@vantage-ui/client/react";
import { schema, type Schema } from "./vantage.gen";
import { clearSession, readToken, useUser } from "./auth";
import { AppShell } from "./components/AppShell";
import { Loading } from "./components/fleet";
import { SignIn } from "./pages/SignIn";
import { VehicleList } from "./pages/VehicleList";
import { VehicleProfile } from "./pages/VehicleProfile";
import { MeterHistory } from "./pages/MeterHistory";
import { SettingsList } from "./pages/SettingsList";
import { Migration } from "./pages/Migration";
import { Gallery } from "./pages/Gallery";
import "./index.css";

// No URL: the client connects to /v1/ws on the origin that served the page.
const db = createVantage<Schema>({ schema, token: readToken });

// Signed out (no token, or the server refused it: expired or signed out elsewhere): the sign-in
// screen. Signed in: the app.
function Gate({ children }: { children: ReactNode }) {
  const { status, error, principal } = useConnection();
  const user = useUser();
  const vantage = useVantage<Schema>();
  if (status === "protocol_mismatch") return <p role="alert" className="p-6">This page is out of date. Reload it. ({error})</p>;
  if (status === "refused") {
    // A stored token the server no longer knows: forget it and connect anonymously.
    queueMicrotask(() => {
      clearSession();
      void vantage.reconnect();
    });
    return <Loading label="Signing in again…" />;
  }
  if (!user || !readToken() || principal === "anonymous") return <SignIn />;
  return <>{children}</>;
}

function App() {
  return (
    <Gate>
      <AppShell>
        <Routes>
          <Route path="/" element={<Navigate to="/vehicles" replace />} />
          <Route path="/vehicles" element={<VehicleList />} />
          <Route path="/vehicles/:id" element={<VehicleProfile />} />
          <Route path="/meter-history" element={<MeterHistory />} />
          <Route path="/settings/groups" element={<SettingsList kind="groups" />} />
          <Route path="/settings/statuses" element={<SettingsList kind="statuses" />} />
          <Route path="/settings/types" element={<SettingsList kind="types" />} />
          <Route path="/settings/fuel-types" element={<SettingsList kind="fuel-types" />} />
          <Route path="/migration" element={<Migration />} />
          <Route path="*" element={<Navigate to="/vehicles" replace />} />
        </Routes>
      </AppShell>
    </Gate>
  );
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <VantageProvider db={db} fallback={<Loading label="Connecting…" />}>
      <BrowserRouter>
        <Routes>
          <Route path="/gallery" element={<Gallery />} />
          <Route path="*" element={<App />} />
        </Routes>
      </BrowserRouter>
    </VantageProvider>
  </StrictMode>,
);
