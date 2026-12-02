import { lazy, Suspense } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import Layout from "./components/Layout";
import RequirePatient from "./components/RequirePatient";
import RequireStaff from "./components/RequireStaff";

// Lazy-loaded route views
const Home = lazy(() => import("./pages/Home"));
const PatientCheckIn = lazy(() => import("./features/patient/PatientCheckIn"));
const TriageWorkspace = lazy(() => import("./features/triage/TriageWorkspace"));
const DoctorWorkspace = lazy(() => import("./features/doctor/DoctorWorkspace"));
const LabWorkspace = lazy(() => import("./features/lab/LabWorkspace"));
const RadiologyWorkspace = lazy(() => import("./features/radiology/RadiologyWorkspace"));
const PatientDashboard = lazy(() => import("./features/patient/PatientDashboard"));
const CommandCenter = lazy(() => import("./features/admin/CommandCenter"));
const AdminPortal = lazy(() => import("./features/admin/AdminPortal"));
const PatientLogin = lazy(() => import("./features/patient/PatientLogin"));
const AppointmentBooking = lazy(() => import("./features/patient/AppointmentBooking"));
const PatientOncologyCare = lazy(() => import("./features/patient/PatientOncologyCare"));
const ReceptionWorkspace = lazy(() => import("./features/reception/ReceptionWorkspace"));
const PharmacyWorkspace = lazy(() => import("./features/pharmacy/PharmacyWorkspace"));
const OncologyWorkspace = lazy(() => import("./features/oncology/OncologyWorkspace"));
const CareTeamWorkspace = lazy(() => import("./features/careteam/CareTeamWorkspace"));
const InventoryWorkspace = lazy(() => import("./features/inventory/InventoryWorkspace"));

const LoginOS = lazy(() => import("./features/os/LoginOS"));

const queryClient = new QueryClient({
  defaultOptions: { queries: { retry: 1, refetchOnWindowFocus: false } },
});

function PageFallback() {
  return (
    <div className="grid min-h-screen place-items-center bg-[#f6f4ef]">
      <div className="flex items-center gap-2 text-slate-400">
        <span className="h-5 w-5 animate-spin rounded-full border-2 border-slate-300 border-t-[#0078d4]" />
        <span className="text-sm font-medium">Loading…</span>
      </div>
    </div>
  );
}

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <BrowserRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
        <Suspense fallback={<PageFallback />}>
          <Routes>
            <Route path="/login" element={<LoginOS />} />
            <Route path="/os/login" element={<LoginOS />} />
            <Route path="/os" element={<Navigate to="/command" replace />} />
            <Route path="/portal" element={<Navigate to="/patient" replace />} />
            <Route
              path="/*"
              element={
                <Layout>
                  <Routes>
                    <Route path="/" element={<Home />} />

                    <Route path="/home" element={<Home />} />
                    <Route path="/triage" element={<RequireStaff><TriageWorkspace /></RequireStaff>} />
                    <Route path="/copilot" element={<RequireStaff><DoctorWorkspace /></RequireStaff>} />
                    <Route path="/oncology" element={<RequireStaff><OncologyWorkspace /></RequireStaff>} />
                    <Route path="/lab" element={<RequireStaff><LabWorkspace /></RequireStaff>} />
                    <Route path="/radiology" element={<RequireStaff><RadiologyWorkspace /></RequireStaff>} />
                    <Route path="/reception" element={<RequireStaff><ReceptionWorkspace /></RequireStaff>} />
                    <Route path="/pharmacy" element={<RequireStaff><PharmacyWorkspace /></RequireStaff>} />
                    <Route path="/patient/login" element={<PatientLogin />} />
                    <Route path="/patient" element={<RequirePatient><PatientDashboard /></RequirePatient>} />
                    <Route path="/patient/checkin" element={<RequirePatient><PatientCheckIn /></RequirePatient>} />
                    <Route path="/patient/appointments/book" element={<RequirePatient><AppointmentBooking /></RequirePatient>} />
                    <Route path="/patient/oncology" element={<RequirePatient><PatientOncologyCare /></RequirePatient>} />
                    <Route path="/command" element={<RequireStaff><CommandCenter /></RequireStaff>} />
                    <Route path="/admin" element={<RequireStaff><AdminPortal /></RequireStaff>} />
                    <Route path="/care-team" element={<RequireStaff><CareTeamWorkspace /></RequireStaff>} />
                    <Route path="/inventory" element={<RequireStaff><InventoryWorkspace /></RequireStaff>} />
                    <Route path="*" element={<Navigate to="/" replace />} />

                  </Routes>
                </Layout>
              }
            />
          </Routes>
        </Suspense>
      </BrowserRouter>
    </QueryClientProvider>
  );
}
