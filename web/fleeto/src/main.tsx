import { StrictMode, Suspense, lazy, type ReactNode } from "react";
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
import { ContactList } from "./pages/ContactList";
import { ContactProfile } from "./pages/ContactProfile";
import { ContactEdit } from "./pages/ContactEdit";
import { VehicleAssignments } from "./pages/VehicleAssignments";
import { MyVehicles } from "./pages/MyVehicles";
import { VendorEdit, VendorList, VendorProfile } from "./pages/Vendors";
import { PlaceEdit, PlaceList, PlaceProfile } from "./pages/Places";
import { FuelEntryEdit, FuelEntryPage, FuelList } from "./pages/Fuel";
import { ExpenseEdit, ExpenseList } from "./pages/Expenses";
import { IssueEdit, IssueList, IssuePage } from "./pages/Issues";
import { FaultList, RecallList } from "./pages/FaultsRecalls";
import { WorkOrderEdit, WorkOrderList, WorkOrderPage } from "./pages/WorkOrders";
import { ServiceEntryEdit, ServiceEntryList, ServiceEntryPage, ServiceTaskList } from "./pages/ServiceHistory";
import { NotificationsPage, ProgramEdit, ProgramList, ProgramPage, ReminderEdit, ReminderList, ReminderPage } from "./pages/Reminders";
import { RenewalEdit, RenewalList, RenewalPage } from "./pages/Renewals";
import { FailureList, FormBuilder, FormList, InspectionHistory, InspectionPage, InspectionRun, ScheduleList, StartInspection } from "./pages/Inspections";
import { PartEdit, PartList, PartLocationList, PartPage, PartSettingsList } from "./pages/Parts";
import { PurchaseOrderEdit, PurchaseOrderList, PurchaseOrderPage } from "./pages/PurchaseOrders";
import { DocumentList } from "./pages/Documents";
import { setMediaCookie } from "./auth";
import { Home } from "./pages/Home";
import { Cutover } from "./pages/Cutover";
import { ReportScreen, ReportsIndex } from "./pages/Reports";
import "./index.css";

// The component gallery exists in development builds only (vite.config.ts): in production
// `__GALLERY__` is false, so the import below is dropped and /gallery falls through to the app.
const Gallery = __GALLERY__ ? lazy(() => import("./pages/Gallery").then((m) => ({ default: m.Gallery }))) : null;

// chunk 09: photos and signatures load through the API's media routes, which read the session
// from a cookie (an <img> sends no Authorization header).
void setMediaCookie();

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

// chunk 12: `/` is the role's home (pages/Home.tsx); an unknown path goes there.
function ToHome() {
  return <Navigate to="/" replace />;
}

function App() {
  return (
    <Gate>
      <AppShell>
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/my-vehicles" element={<MyVehicles />} />
          <Route path="/vehicle-assignments" element={<VehicleAssignments />} />
          <Route path="/contacts" element={<ContactList />} />
          <Route path="/contacts/new" element={<ContactEdit />} />
          <Route path="/contacts/:id" element={<ContactProfile />} />
          <Route path="/contacts/:id/edit" element={<ContactEdit />} />
          <Route path="/vendors" element={<VendorList />} />
          <Route path="/vendors/new" element={<VendorEdit />} />
          <Route path="/vendors/:id" element={<VendorProfile />} />
          <Route path="/vendors/:id/edit" element={<VendorEdit />} />
          <Route path="/places" element={<PlaceList />} />
          <Route path="/places/new" element={<PlaceEdit />} />
          <Route path="/places/:id" element={<PlaceProfile />} />
          <Route path="/places/:id/edit" element={<PlaceEdit />} />
          <Route path="/vehicles" element={<VehicleList />} />
          <Route path="/vehicles/:id" element={<VehicleProfile />} />
          <Route path="/meter-history" element={<MeterHistory />} />
          {/* chunk 04 */}
          <Route path="/fuel" element={<FuelList />} />
          <Route path="/fuel/new" element={<FuelEntryEdit />} />
          <Route path="/fuel/:id" element={<FuelEntryPage />} />
          <Route path="/fuel/:id/edit" element={<FuelEntryEdit />} />
          <Route path="/expenses" element={<ExpenseList />} />
          <Route path="/expenses/new" element={<ExpenseEdit />} />
          <Route path="/expenses/:id/edit" element={<ExpenseEdit />} />
          {/* chunk 05 */}
          <Route path="/issues" element={<IssueList />} />
          <Route path="/issues/new" element={<IssueEdit />} />
          <Route path="/issues/:id" element={<IssuePage />} />
          <Route path="/issues/:id/edit" element={<IssueEdit />} />
          <Route path="/faults" element={<FaultList />} />
          {/* chunks 06 / 07 */}
          <Route path="/work-orders" element={<WorkOrderList />} />
          <Route path="/my-work-orders" element={<WorkOrderList mine />} />
          <Route path="/work-orders/new" element={<WorkOrderEdit />} />
          <Route path="/work-orders/:id" element={<WorkOrderPage />} />
          <Route path="/work-orders/:id/edit" element={<WorkOrderEdit />} />
          <Route path="/service-history" element={<ServiceEntryList />} />
          <Route path="/service-history/new" element={<ServiceEntryEdit />} />
          <Route path="/service-history/:id" element={<ServiceEntryPage />} />
          <Route path="/service-history/:id/edit" element={<ServiceEntryEdit />} />
          <Route path="/service-tasks" element={<ServiceTaskList />} />
          <Route path="/service-reminders" element={<ReminderList />} />
          <Route path="/service-reminders/new" element={<ReminderEdit />} />
          <Route path="/service-reminders/:id" element={<ReminderPage />} />
          <Route path="/service-reminders/:id/edit" element={<ReminderEdit />} />
          <Route path="/service-programs" element={<ProgramList />} />
          <Route path="/service-programs/new" element={<ProgramEdit />} />
          <Route path="/service-programs/:id" element={<ProgramPage />} />
          <Route path="/service-programs/:id/edit" element={<ProgramEdit />} />
          <Route path="/notifications" element={<NotificationsPage />} />
          {/* chunk 08 */}
          <Route path="/vehicle-renewals" element={<RenewalList key="vehicle" kind="vehicle" />} />
          <Route path="/vehicle-renewals/new" element={<RenewalEdit kind="vehicle" />} />
          <Route path="/vehicle-renewals/:id/edit" element={<RenewalEdit kind="vehicle" />} />
          <Route path="/contact-renewals" element={<RenewalList key="contact" kind="contact" />} />
          <Route path="/contact-renewals/new" element={<RenewalEdit kind="contact" />} />
          <Route path="/contact-renewals/:id/edit" element={<RenewalEdit kind="contact" />} />
          <Route path="/renewals/:id" element={<RenewalPage />} />
          {/* chunk 09 */}
          <Route path="/inspections" element={<InspectionHistory />} />
          <Route path="/inspections/start" element={<StartInspection />} />
          <Route path="/inspections/failures" element={<FailureList />} />
          <Route path="/inspections/schedules" element={<ScheduleList />} />
          <Route path="/inspections/:id" element={<InspectionPage />} />
          <Route path="/inspections/:id/run" element={<InspectionRun />} />
          <Route path="/inspection-forms" element={<FormList />} />
          <Route path="/inspection-forms/:id" element={<FormBuilder />} />
          <Route path="/recalls" element={<RecallList />} />
          {/* chunk 10 */}
          <Route path="/parts" element={<PartList />} />
          <Route path="/parts/new" element={<PartEdit />} />
          <Route path="/parts/:id" element={<PartPage />} />
          <Route path="/parts/:id/edit" element={<PartEdit />} />
          <Route path="/part-locations" element={<PartLocationList />} />
          <Route path="/purchase-orders" element={<PurchaseOrderList />} />
          <Route path="/purchase-orders/new" element={<PurchaseOrderEdit />} />
          <Route path="/purchase-orders/:id" element={<PurchaseOrderPage />} />
          <Route path="/purchase-orders/:id/edit" element={<PurchaseOrderEdit />} />
          <Route path="/settings/part-categories" element={<PartSettingsList key="categories" kind="categories" />} />
          <Route path="/settings/part-manufacturers" element={<PartSettingsList key="manufacturers" kind="manufacturers" />} />
          {/* chunk 11: files across records */}
          <Route path="/documents" element={<DocumentList />} />
          <Route path="/settings/groups" element={<SettingsList kind="groups" />} />
          <Route path="/settings/statuses" element={<SettingsList kind="statuses" />} />
          <Route path="/settings/types" element={<SettingsList kind="types" />} />
          <Route path="/settings/fuel-types" element={<SettingsList kind="fuel-types" />} />
          <Route path="/migration" element={<Migration />} />
          {/* chunks 12 / 13 */}
          <Route path="/cutover" element={<Cutover />} />
          <Route path="/reports" element={<ReportsIndex />} />
          <Route path="/reports/:key" element={<ReportScreen />} />
          <Route path="*" element={<ToHome />} />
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
          {Gallery && (
            <Route
              path="/gallery"
              element={
                <Suspense fallback={<Loading label="Loading gallery…" />}>
                  <Gallery />
                </Suspense>
              }
            />
          )}
          <Route path="*" element={<App />} />
        </Routes>
      </BrowserRouter>
    </VantageProvider>
  </StrictMode>,
);
