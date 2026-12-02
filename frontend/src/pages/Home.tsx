import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import {
  ArrowRight, HeartPulse, Stethoscope, Syringe, FlaskConical, ClipboardList,
  Pill, MonitorDot, ShieldAlert, MessageSquareHeart, ChevronRight, Scan, Users, Boxes,
} from "lucide-react";
import { api } from "../lib/api";
import { Metric } from "../components/ui";

const WORKSPACES = [
  { to: "/patient/checkin", label: "Patient check-in", icon: MessageSquareHeart, desc: "Check in for an appointment and see your queue token." },
  { to: "/triage", label: "Triage Desk", icon: HeartPulse, desc: "Nurse-led vitals capture and ESI-based prioritization." },
  { to: "/copilot", label: "Doctor Workspace", icon: Stethoscope, desc: "Consult queue, AI-assisted notes and prescriptions." },
  { to: "/oncology", label: "Oncology & Cancer Care", icon: Syringe, desc: "Diagnosis staging, chemotherapy and tumor board tracking." },
  { to: "/lab", label: "Laboratory Dashboard", icon: FlaskConical, desc: "Order intake, pathology sample collection and result entry." },
  { to: "/radiology", label: "Radiology Command Center", icon: Scan, desc: "CT/MRI worklist, interactive PACS viewer, findings reporting." },
  { to: "/reception", label: "Reception Desk", icon: ClipboardList, desc: "Appointments, registration and front-desk operations." },
  { to: "/pharmacy", label: "Pharmacy Desk", icon: Pill, desc: "Prescription verification and medication dispensing." },
  { to: "/care-team", label: "Care Team", icon: Users, desc: "Find staff and view department coverage." },
  { to: "/inventory", label: "Inventory", icon: Boxes, desc: "Track stock levels, stock alerts, and purchase orders." },
  { to: "/command", label: "Command Center", icon: MonitorDot, desc: "Hospital-wide operational and compliance overview." },
  { to: "/admin", label: "Admin Workspace", icon: ShieldAlert, desc: "Staff, departments and platform configuration." },
];

export default function Home() {
  const { data, isPending, isError } = useQuery({ queryKey: ["metrics"], queryFn: api.metrics, refetchInterval: 5000 });
  const metrics = data?.headline;

  return (
    <div className="space-y-6">
      <section className="rounded-2xl border border-blue-100 bg-gradient-to-br from-white to-blue-50 px-5 py-7 sm:px-8 sm:py-10" aria-labelledby="cliniq-home">
        <h1 id="cliniq-home" className="text-3xl font-semibold tracking-tight text-slate-900 sm:text-4xl">ClinIQ Hospital Platform</h1>
        <p className="mt-3 max-w-xl text-base text-slate-700">
          Patients can manage appointments and view results. Hospital teams can coordinate care from check-in through discharge.
        </p>
        <div className="mt-5 flex flex-wrap gap-3">
          <Link className="btn min-h-11" to="/login">Staff sign-in <ArrowRight size={16} aria-hidden="true" /></Link>
          <Link className="btn ghost min-h-11" to="/login?role=patient">Patient sign-in</Link>
        </div>
      </section>

      {/* Live snapshot */}
      <div>
        <div className="mb-2 flex items-center justify-between">
          <h2 className="text-lg font-semibold text-slate-900">Hospital snapshot</h2>
          {metrics && !isError && <span className="live mint">Live updates</span>}
        </div>
        {metrics && !isError ? (
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
            <Metric value={metrics.patients_today ?? "—"} label="Patients today" />
            <Metric value={metrics.door_to_doctor_min == null ? "—" : `${metrics.door_to_doctor_min} min`} label="Door to doctor" />
            <Metric value={metrics.in_queue ?? "—"} label="In queue" />
            <Metric value={metrics.compliance_gaps ?? "—"} label="Compliance gaps" />
          </div>
        ) : <p className="rounded-xl border border-slate-200 bg-white p-3 text-sm text-slate-600" role="status">{isPending ? "Loading hospital metrics…" : "Live hospital metrics are currently unavailable."}</p>}
      </div>

      {/* Workspaces */}
      <div>
        <div className="mb-2">
          <h2 className="text-lg font-extrabold" style={{ color: "#0c3b63" }}>Explore workspaces</h2>
        </div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {WORKSPACES.map((w) => (
            <Link
              key={w.to}
              to={w.to}
              className="flex min-w-0 items-start gap-3 rounded-xl border border-slate-200 bg-white p-4 text-left transition-colors hover:border-blue-300 hover:bg-blue-50/50"
            >
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-lg bg-blue-50 text-[#005daa]">
                <w.icon size={18} aria-hidden="true" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="flex items-center justify-between gap-2">
                  <span className="font-bold" style={{ color: "var(--ink)" }}>{w.label}</span>
                  <ChevronRight size={16} style={{ color: "var(--dim)" }} className="shrink-0" />
                </span>
                <span className="mt-0.5 block text-sm" style={{ color: "var(--muted)" }}>{w.desc}</span>
              </span>
            </Link>
          ))}
        </div>
      </div>
    </div>
  );
}
