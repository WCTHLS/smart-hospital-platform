import WorkspaceAssistant, { AssistantButton } from "../../components/WorkspaceAssistant";
import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Users, ClipboardList, RefreshCw,
  Eye, EyeOff, Check, CheckSquare, Sparkles, Send, Clock, Stethoscope,
  UserPlus, Search, ArrowRight, CheckCircle,
  User, Activity, AlertCircle, Lock
} from "lucide-react";
import { api } from "../../lib/api";
import WalkInModal from "./components/WalkInModal";
import LabPaymentCounter from "./components/LabPaymentCounter";

/* ------------------------------------------------------------------ UI Helpers --- */

const card =
  "rounded-2xl border border-white/70 bg-[linear-gradient(135deg,rgba(255,255,253,.9),rgba(250,248,243,.74))] shadow-[0_10px_26px_rgba(28,33,51,.07),inset_0_1px_0_rgba(255,255,255,.9)]";

function PillBadge({ children, tone }: { children: React.ReactNode; tone: string }) {
  return (
    <span
      className="whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-bold"
      style={{ background: `${tone}1a`, color: tone }}
    >
      {children}
    </span>
  );
}

/* ------------------------------------------------------------------ Main Component --- */

export default function ReceptionWorkspace() {
  const qc = useQueryClient();

  // Active top tab view: "liveQueue" | "register" | "labCounter"
  const [assistantOpen, setAssistantOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<"liveQueue" | "register" | "labCounter">("liveQueue");
  
  // Copilot sidebar visibility and tab
  const [showCopilot, setShowCopilot] = useState(true);
  const [copilotTab, setCopilotTab] = useState<"Insights" | "Tasks" | "Ask Copilot">("Insights");
  const [copilotQuery, setCopilotQuery] = useState("");
  const [copilotBusy, setCopilotBusy] = useState(false);
  const [copilotHistory, setCopilotHistory] = useState<Array<{ role: "user" | "ai"; text: string }>>([]);

  // Operational Patient Registration Form State
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [regBusy, setRegBusy] = useState(false);
  const [regSuccessMsg, setRegSuccessMsg] = useState<string | null>(null);
  const [regErrorMsg, setRegErrorMsg] = useState<string | null>(null);

  const [regForm, setRegForm] = useState({
    first_name: "",
    last_name: "",
    dob: "",
    gender: "",
    mobile: "",
    email: "",
    blood_group: "",
    address: "",
    password: "",
    confirm_password: "",
  });

  // Modals & Real Data States for Walk-in & Check-in Assistant
  const [showWalkInModal, setShowWalkInModal] = useState(false);
  const [walkInPatient, setWalkInPatient] = useState<any | null>(null);
  const [searchMobile, setSearchMobile] = useState("");
  const [selectedRealPatient, setSelectedRealPatient] = useState<any | null>(null);
  const [busyCheckinId, setBusyCheckinId] = useState<string | null>(null);
  const [cancellingId, setCancellingId] = useState<string | null>(null);
  const [successInfo, setSuccessInfo] = useState<{ token: string; name: string } | null>(null);

  // Live hospital metrics
  const { data: metrics, refetch: refetchMetrics } = useQuery({
    queryKey: ["reception-metrics"],
    queryFn: api.metrics,
    refetchInterval: 10000,
  });

  // Mobile profile search
  const { data: searchResults, refetch: triggerSearch, isFetching: searching } = useQuery({
    queryKey: ["patient-search", searchMobile],
    queryFn: () => api.mobileProfiles(searchMobile),
    enabled: searchMobile.length === 10,
  });

  // Hospital-wide today's appointments (all patients)
  const { data: hospitalAppointmentsData, refetch: refetchHospitalAppointments, isFetching: loadingHospitalAppts } = useQuery({
    queryKey: ["hospital-appointments-today"],
    queryFn: api.hospitalTodayAppointments,
  });
  const hospitalAppointments = hospitalAppointmentsData?.appointments || [];

  // Switch to clean New Patient Registration form
  const handleStartNewRegistration = () => {
    setRegForm({
      first_name: "",
      last_name: "",
      dob: "",
      gender: "",
      mobile: "",
      email: "",
      blood_group: "",
      address: "",
      password: "",
      confirm_password: "",
    });
    setRegSuccessMsg(null);
    setRegErrorMsg(null);
    setActiveTab("register");
  };

  // Operational Patient Registration API submit
  const handleRegisterPatientSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setRegErrorMsg(null);
    setRegSuccessMsg(null);

    // Validation
    if (!regForm.first_name.trim()) {
      setRegErrorMsg("Please enter first name.");
      return;
    }
    if (!regForm.last_name.trim()) {
      setRegErrorMsg("Please enter last name.");
      return;
    }
    if (!regForm.dob) {
      setRegErrorMsg("Please enter date of birth.");
      return;
    }
    const cleanMob = regForm.mobile.replace(/\D/g, "");
    if (cleanMob.length !== 10) {
      setRegErrorMsg("Please enter a valid 10-digit mobile number.");
      return;
    }
    if (!regForm.gender) {
      setRegErrorMsg("Please select gender.");
      return;
    }
    if (!regForm.password.trim() || regForm.password.trim().length < 4) {
      setRegErrorMsg("Please set a portal password (minimum 4 characters) for patient login.");
      return;
    }
    if (regForm.password !== regForm.confirm_password) {
      setRegErrorMsg("Passwords do not match. Please re-enter.");
      return;
    }

    setRegBusy(true);
    try {
      // 1. Call real backend registration API
      const res = await api.registerPatient({
        first_name: regForm.first_name.trim(),
        last_name: regForm.last_name.trim(),
        dob: regForm.dob,
        mobile: cleanMob,
        email: regForm.email.trim() || undefined,
        gender: regForm.gender,
        blood_group: regForm.blood_group || undefined,
        address: regForm.address.trim() || undefined,
        password: regForm.password.trim(),
        confirm_password: regForm.confirm_password.trim(),
        issues: [],
        documents: [],
      });

      const profile = res.patient;
      const assignedMrn = profile?.mrn || "Registered";
      const fullName = `${regForm.first_name.trim()} ${regForm.last_name.trim()}`;

      setRegSuccessMsg(`Patient ${fullName} successfully registered! MRN: ${assignedMrn}`);

      // Refresh queries
      refetchMetrics();
      refetchHospitalAppointments();
      qc.invalidateQueries({ queryKey: ["triage-queue"] });
    } catch (err: any) {
      console.warn("Registration API error:", err);
      const detail = err?.message || "Registration failed. Please verify details.";
      setRegErrorMsg(detail);
    } finally {
      setRegBusy(false);
    }
  };

  // Live AI Copilot handler
  const handleCopilotSubmit = async (qText?: string) => {
    const q = (qText || copilotQuery).trim();
    if (!q || copilotBusy) return;
    setCopilotHistory((prev) => [...prev, { role: "user" as const, text: q }]);
    setCopilotQuery("");
    setCopilotBusy(true);
    try {
      const pendingCheckins = hospitalAppointments.filter((a: any) => ["BOOKED", "SCHEDULED"].includes(a.status)).length;
      const checkedIn = hospitalAppointments.filter((a: any) => !["BOOKED", "SCHEDULED", "CANCELLED"].includes(a.status)).length;
      const res = await api.aiCopilot({
        message: q,
        role: "receptionist",
        context_note: `Today's appointments: ${hospitalAppointments.length}, Awaiting check-in: ${pendingCheckins}, Checked in/Active: ${checkedIn}, Avg wait: ${metrics?.avg_wait_min ?? "N/A"} min.`,
      });
      setCopilotHistory((prev) => [...prev, { role: "ai" as const, text: res.reply }]);
    } catch (err: any) {
      setCopilotHistory((prev) => [...prev, { role: "ai" as const, text: err?.message || "Copilot request failed." }]);
    } finally {
      setCopilotBusy(false);
    }
  };

  // Live Check-in handler
  const handleCheckIn = async (appointmentId: string, patientId?: string) => {
    try {
      setBusyCheckinId(appointmentId);
      setSuccessInfo(null);
      const resolvedPatientId = patientId || selectedRealPatient?.patient_id;
      if (!resolvedPatientId) throw new Error("Patient ID not resolved for check-in");

      const res = await api.checkin({
        appointment_id: appointmentId,
        patient_id: resolvedPatientId,
        channel: "WALKIN",
      });
      refetchHospitalAppointments();
      refetchMetrics();
      qc.invalidateQueries({ queryKey: ["triage-queue"] });

      let patientName = "Patient";
      const apptObj = hospitalAppointments.find((a: any) => a.appointment_id === appointmentId);
      if (apptObj) patientName = apptObj.patient_name;

      const tokenNum =
        (typeof res.token === "string" ? res.token : res.token?.number) ||
        res.token_number ||
        res.token_data?.number ||
        res.doctor_token ||
        "Pending";

      setSuccessInfo({
        token: tokenNum,
        name: patientName,
      });
    } catch (err: any) {
      alert(err.message || "Failed to check-in patient");
    } finally {
      setBusyCheckinId(null);
    }
  };

  const handleCancelAppointment = async (appointmentId: string) => {
    if (!confirm("Are you sure you want to cancel this appointment? This action cannot be undone.")) return;
    try {
      setCancellingId(appointmentId);
      await api.cancelAppointment(appointmentId);
      alert("Appointment has been cancelled.");
      refetchHospitalAppointments();
      refetchMetrics();
    } catch (err: any) {
      alert(err.message || "Failed to cancel appointment");
    } finally {
      setCancellingId(null);
    }
  };

  const handleWalkInSuccess = (token: string, name: string) => {
    setShowWalkInModal(false);
    setSuccessInfo({ token, name });
    refetchMetrics();
    refetchHospitalAppointments();
    qc.invalidateQueries({ queryKey: ["triage-queue"] });
  };

  const pendingCheckinAppts = hospitalAppointments.filter((a: any) =>
    ["BOOKED", "SCHEDULED"].includes((a.status || "").toUpperCase())
  );
  const checkedInCount = hospitalAppointments.filter(
    (a: any) => !["BOOKED", "SCHEDULED", "CANCELLED"].includes((a.status || "").toUpperCase())
  ).length;

  return (
    <div className="space-y-4 animate-in fade-in duration-200">
      {/* ------------------------------------------------------------- TOP HOSPITAL BAR */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-black/[0.07] bg-white/80 p-3 backdrop-blur-md shadow-sm">
        <div className="flex flex-wrap items-center gap-2 sm:gap-4 text-xs font-semibold text-slate-600">
          <div className="flex items-center gap-1.5 pr-3 border-r border-slate-200">
            <span className="h-2.5 w-2.5 rounded-full bg-emerald-500 shadow-[0_0_8px_#10b981]" />
            <span className="font-bold text-slate-800">Reception Live</span>
          </div>
          <div className="pr-3 border-r border-slate-200">
            Today's Appointments: <span className="font-bold text-slate-800">{hospitalAppointments.length}</span>
          </div>
          <div className="pr-3 border-r border-slate-200">
            Awaiting Check-In: <span className="font-bold text-amber-600">{pendingCheckinAppts.length}</span>
          </div>
          <div className="pr-3 border-r border-slate-200">
            Avg Wait: <span className="font-bold text-slate-800">{metrics?.avg_wait_min != null ? `${metrics.avg_wait_min} min` : "—"}</span>
          </div>
          <div>
            Active Queue: <span className="font-bold text-emerald-600">{metrics?.total_encounters ?? checkedInCount}</span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Main workspace view switchers */}
          <div className="flex flex-wrap sm:flex-nowrap rounded-xl bg-slate-100 p-1 text-xs font-bold w-full sm:w-auto">
            <button
              type="button"
              onClick={() => setActiveTab("liveQueue")}
              className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 transition whitespace-nowrap ${
                activeTab === "liveQueue"
                  ? "bg-white text-[#0078d4] shadow-sm"
                  : "text-slate-500 hover:text-slate-800"
              }`}
            >
              <Users size={14} /> Today's Live Queue ({hospitalAppointments.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("register")}
              className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 transition whitespace-nowrap ${
                activeTab === "register"
                  ? "bg-white text-[#0078d4] shadow-sm"
                  : "text-slate-500 hover:text-slate-800"
              }`}
            >
              <UserPlus size={14} /> Patient Registration
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("labCounter")}
              className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 transition whitespace-nowrap ${
                activeTab === "labCounter"
                  ? "bg-white text-[#0078d4] shadow-sm"
                  : "text-slate-500 hover:text-slate-800"
              }`}
            >
              <Activity size={14} /> Lab Payment Counter
            </button>
          </div>

          <button
            type="button"
            onClick={() => {
              setWalkInPatient(null);
              setShowWalkInModal(true);
            }}
            className="flex items-center gap-1.5 rounded-xl bg-[#0078d4] px-3.5 py-1.5 text-xs font-bold text-white-force shadow-sm transition hover:bg-[#106ebe]"
          >
            <UserPlus size={14} /> + Walk-In Check-In
          </button>

          <AssistantButton title="Reception Copilot" onClick={() => setAssistantOpen(true)} />
          <button
            type="button"
            onClick={() => setShowCopilot((prev) => !prev)}
            className={`!hidden 2xl:!inline-flex flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-bold transition ${
              showCopilot
                ? "border-sky-500/30 bg-sky-50 text-[#0078d4]"
                : "border-black/[0.08] bg-white text-slate-600 hover:bg-slate-50"
            }`}
          >
            <Sparkles size={14} /> Copilot
          </button>
        </div>
      </div>

      {/* Success Notification / Printed Token */}
      {successInfo && (
        <div className="p-4 bg-emerald-50 border border-emerald-200 text-emerald-900 rounded-2xl flex items-start gap-3 animate-in slide-in-from-top-4 duration-300 shadow-sm">
          <CheckCircle className="text-emerald-600 shrink-0 mt-0.5" size={18} />
          <div>
            <div className="font-extrabold text-sm text-emerald-950">Check-In Successful!</div>
            <div className="text-xs mt-1 text-emerald-800">
              Token <b>{successInfo.token}</b> generated for <b>{successInfo.name}</b>.
            </div>
            <div className="mt-2.5 flex items-center gap-2">
              <span className="rounded-full bg-emerald-600 px-2.5 py-0.5 font-bold uppercase text-xs text-white-force">Token {successInfo.token}</span>
              <span className="text-xs text-emerald-700">Direct patient to Triage Desk for initial vital assessment.</span>
            </div>
          </div>
          <button
            onClick={() => setSuccessInfo(null)}
            className="ml-auto text-emerald-700 hover:text-emerald-950 text-xs font-bold"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* ------------------------------------------------------------- MAIN CONTENT + COPILOT GRID */}
      <div className={`grid min-w-0 grid-cols-1 gap-4 ${showCopilot ? "2xl:grid-cols-[minmax(0,1fr)_360px]" : ""}`}>
        
        {/* LEFT COLUMN: ACTIVE VIEW CONTENT */}
        <div className="space-y-4 min-w-0">

          {activeTab === "register" && (
            <div className={`${card} p-5 max-w-2xl`}>
              <div className="mb-3 flex items-center justify-between border-b border-black/[0.06] pb-3">
                <div className="flex items-center gap-2">
                  <UserPlus size={16} className="text-[#0078d4]" />
                  <div>
                    <h3 className="text-sm font-bold text-[#0c3b63]">New Patient Registration</h3>
                    <p className="text-xs text-slate-500">Creates a permanent patient profile and MRN in the hospital directory.</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={handleStartNewRegistration}
                  className="text-xs font-bold text-[#0078d4] hover:underline"
                >
                  Clear Form
                </button>
              </div>

              {regSuccessMsg && (
                <div className="mb-3 rounded-lg border border-emerald-300 bg-emerald-50/80 p-2.5 text-xs text-emerald-800 font-medium flex items-center gap-2">
                  <CheckCircle size={15} className="text-emerald-600 shrink-0" />
                  <span>{regSuccessMsg}</span>
                </div>
              )}
              {regErrorMsg && (
                <div className="mb-3 rounded-lg border border-rose-300 bg-rose-50/80 p-2.5 text-xs text-rose-800 font-medium flex items-center gap-2">
                  <AlertCircle size={15} className="text-rose-600 shrink-0" />
                  <span>{regErrorMsg}</span>
                </div>
              )}
                      <form onSubmit={handleRegisterPatientSubmit} className="space-y-2 text-xs">
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          <div>
                            <label className="mb-0.5 block text-xs/none font-bold uppercase tracking-wide text-slate-400">
                              First name *
                            </label>
                            <input
                              type="text"
                              required
                              placeholder="Enter first name"
                              value={regForm.first_name}
                              onChange={(e) => setRegForm({ ...regForm, first_name: e.target.value })}
                              className="input w-full text-xs py-1.5 px-2.5"
                            />
                          </div>

                          <div>
                            <label className="mb-0.5 block text-xs/none font-bold uppercase tracking-wide text-slate-400">
                              Last name *
                            </label>
                            <input
                              type="text"
                              required
                              placeholder="Enter last name"
                              value={regForm.last_name}
                              onChange={(e) => setRegForm({ ...regForm, last_name: e.target.value })}
                              className="input w-full text-xs py-1.5 px-2.5"
                            />
                          </div>

                          <div>
                            <label className="mb-0.5 block text-xs/none font-bold uppercase tracking-wide text-slate-400">
                              Date of birth *
                            </label>
                            <input
                              type="date"
                              required
                              value={regForm.dob}
                              onChange={(e) => setRegForm({ ...regForm, dob: e.target.value })}
                              className="input w-full text-xs py-1.5 px-2"
                            />
                          </div>

                          <div>
                            <label className="mb-0.5 block text-xs/none font-bold uppercase tracking-wide text-slate-400">
                              Mobile number *
                            </label>
                            <input
                              type="tel"
                              required
                              maxLength={10}
                              placeholder="10-digit mobile number"
                              value={regForm.mobile}
                              onChange={(e) => setRegForm({ ...regForm, mobile: e.target.value.replace(/\D/g, "") })}
                              className="input w-full font-mono text-xs py-1.5 px-2.5"
                            />
                          </div>

                          <div>
                            <label className="mb-0.5 block text-xs/none font-bold uppercase tracking-wide text-slate-400">
                              Email (Optional)
                            </label>
                            <input
                              type="email"
                              placeholder="patient@example.com"
                              value={regForm.email}
                              onChange={(e) => setRegForm({ ...regForm, email: e.target.value })}
                              className="input w-full text-xs py-1.5 px-2.5"
                            />
                          </div>

                          <div>
                            <label className="mb-0.5 block text-xs/none font-bold uppercase tracking-wide text-slate-400">
                              Gender *
                            </label>
                            <select
                              required
                              value={regForm.gender}
                              onChange={(e) => setRegForm({ ...regForm, gender: e.target.value })}
                              className="input w-full text-xs py-1.5 px-2"
                            >
                              <option value="">Select gender</option>
                              <option value="Male">Male</option>
                              <option value="Female">Female</option>
                              <option value="Other">Other</option>
                            </select>
                          </div>

                          <div>
                            <label className="mb-0.5 block text-xs/none font-bold uppercase tracking-wide text-slate-400">
                              Blood group (Optional)
                            </label>
                            <select
                              value={regForm.blood_group}
                              onChange={(e) => setRegForm({ ...regForm, blood_group: e.target.value })}
                              className="input w-full text-xs py-1.5 px-2"
                            >
                              <option value="">Select blood group</option>
                              {["A+", "A-", "B+", "B-", "O+", "O-", "AB+", "AB-", "UNK"].map((bg) => (
                                <option key={bg} value={bg}>{bg}</option>
                              ))}
                            </select>
                          </div>

                          <div>
                            <label className="mb-0.5 block text-xs/none font-bold uppercase tracking-wide text-slate-400">
                              Address (Optional)
                            </label>
                            <input
                              type="text"
                              placeholder="City, State"
                              value={regForm.address}
                              onChange={(e) => setRegForm({ ...regForm, address: e.target.value })}
                              className="input w-full text-xs py-1.5 px-2.5"
                            />
                          </div>

                          <div>
                            <label className="mb-0.5 block text-xs/none font-bold uppercase tracking-wide text-slate-400">
                              Password *
                            </label>
                            <div className="relative">
                              <input
                                type={showPassword ? "text" : "password"}
                                required
                                placeholder="Create a password"
                                value={regForm.password}
                                onChange={(e) => setRegForm({ ...regForm, password: e.target.value })}
                                className="input w-full text-xs py-1.5 pl-2.5 pr-8"
                              />
                              <button
                                type="button"
                                onClick={() => setShowPassword(!showPassword)}
                                className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                              >
                                {showPassword ? <EyeOff size={13} /> : <Eye size={13} />}
                              </button>
                            </div>
                          </div>

                          <div>
                            <label className="mb-0.5 block text-xs/none font-bold uppercase tracking-wide text-slate-400">
                              Confirm Password *
                            </label>
                            <div className="relative">
                              <input
                                type={showConfirmPassword ? "text" : "password"}
                                required
                                placeholder="Re-enter password"
                                value={regForm.confirm_password}
                                onChange={(e) => setRegForm({ ...regForm, confirm_password: e.target.value })}
                                className="input w-full text-xs py-1.5 pl-2.5 pr-8"
                              />
                              <button
                                type="button"
                                onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                                className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                              >
                                {showConfirmPassword ? <EyeOff size={13} /> : <Eye size={13} />}
                              </button>
                            </div>
                          </div>
                        </div>

                        <div className="pt-2 flex gap-2">
                          <button
                            type="submit"
                            disabled={regBusy}
                            className="flex-1 rounded-xl bg-[#0078d4] py-2 text-xs font-bold text-white-force shadow-sm hover:bg-[#106ebe] transition disabled:opacity-50 flex items-center justify-center gap-1.5"
                          >
                            {regBusy ? (
                              <span>Registering Patient...</span>
                            ) : (
                              <>
                                <Check size={14} /> Register Patient
                              </>
                            )}
                          </button>
                        </div>
                      </form>
            </div>
          )}

          {activeTab === "liveQueue" && (
            <div className="space-y-4">
              {/* Check-In Assistant & Patient Lookup */}
              <div className={`${card} p-4 space-y-4`}>
                <div className="flex items-center justify-between border-b border-black/[0.06] pb-3">
                  <div>
                    <h3 className="text-sm font-bold text-[#0c3b63] flex items-center gap-2">
                      <Search size={16} className="text-[#0078d4]" /> Mobile Patient Lookup &amp; Fast Check-In
                    </h3>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Search existing patient records by 10-digit mobile number to check them in directly.
                    </p>
                  </div>
                </div>

                <div className="flex gap-2">
                  <div className="relative flex-1">
                    <input
                      type="tel"
                      maxLength={10}
                      className="input font-mono pl-9 w-full text-xs"
                      placeholder="Enter patient 10-digit mobile number (e.g. 9876543211)..."
                      value={searchMobile}
                      onChange={(e) => setSearchMobile(e.target.value.replace(/\D/g, ""))}
                    />
                    <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                  </div>
                  <button
                    type="button"
                    onClick={() => triggerSearch()}
                    disabled={searchMobile.length !== 10 || searching}
                    className="rounded-xl bg-[#0078d4] px-4 py-2 text-xs font-bold text-white-force shadow-sm hover:bg-[#106ebe] transition disabled:opacity-50"
                  >
                    {searching ? "Searching..." : "Search"}
                  </button>
                </div>

                {/* Profile Results */}
                {searchMobile.length === 10 && searchResults && (
                  <div className="space-y-2 border-t border-black/[0.06] pt-3">
                    <div className="text-xs font-bold text-slate-400 uppercase tracking-wider">
                      Matching Patients ({searchResults.profiles?.length || 0})
                    </div>
                    {searchResults.profiles?.length === 0 ? (
                      <div className="text-xs text-slate-500 py-3 text-center">
                        No patient registered with mobile <b>{searchMobile}</b>.{" "}
                        <button
                          onClick={() => {
                            setSuccessInfo(null);
                            setShowWalkInModal(true);
                          }}
                          className="text-[#0078d4] font-bold underline ml-1 hover:text-[#106ebe]"
                        >
                          Register Walk-In Patient →
                        </button>
                      </div>
                    ) : (
                      <div className="grid gap-2 sm:grid-cols-2">
                        {searchResults.profiles?.map((p: any) => {
                          const isSelected = selectedRealPatient?.patient_id === p.patient_id;
                          return (
                            <div
                              key={p.patient_id}
                              onClick={() => setSelectedRealPatient(p)}
                              className={`p-3 rounded-xl border text-xs cursor-pointer transition space-y-2 ${
                                isSelected
                                  ? "bg-sky-50 border-[#0078d4] text-slate-900 font-bold shadow-xs"
                                  : "bg-white/80 border-black/[0.08] hover:bg-white text-slate-700"
                              }`}
                            >
                              <div className="flex items-start justify-between gap-2">
                                <div className="font-bold text-slate-800">
                                  {p.first_name} {p.last_name || ""}
                                </div>
                                <span className="font-mono text-xs text-slate-500 shrink-0">MRN: {p.mrn || "Pending"}</span>
                              </div>
                              <div className="text-xs text-slate-500 flex items-center justify-between gap-2">
                                <span>Gender: {p.gender}</span>
                                <span>DOB: {p.dob ? String(p.dob).substring(0, 10) : "—"}</span>
                              </div>
                              {isSelected && (
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setWalkInPatient(p);
                                    setShowWalkInModal(true);
                                  }}
                                  className="w-full rounded-lg bg-[#0078d4] px-3 py-1.5 text-xs font-bold text-white-force shadow-xs hover:bg-[#106ebe] transition flex items-center justify-center gap-1"
                                >
                                  Book Walk-In / Check-In <ArrowRight size={12} />
                                </button>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Today's Schedule & Live Queue */}
              <div className={`${card} p-4 space-y-3`}>
                <div className="flex items-center justify-between border-b border-black/[0.06] pb-3">
                  <div>
                    <h3 className="text-sm font-bold text-[#0c3b63] flex items-center gap-2">
                      📅 Today's Reception Queue &amp; Appointments ({hospitalAppointments.length})
                    </h3>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Live schedule of all appointments booked through the portal, app, or reception desk.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => refetchHospitalAppointments()}
                    className="p-1.5 rounded-lg border border-black/[0.08] hover:bg-black/5 text-[#0078d4]"
                    title="Reload queue"
                  >
                    <RefreshCw size={13} />
                  </button>
                </div>

                {loadingHospitalAppts ? (
                  <div className="text-xs text-slate-400 py-8 text-center">Loading appointments queue...</div>
                ) : hospitalAppointments.length === 0 ? (
                  <div className="text-xs text-slate-500 py-8 text-center">
                    No appointments booked for today.
                    <button
                      onClick={() => {
                        setSuccessInfo(null);
                        setShowWalkInModal(true);
                      }}
                      className="block mx-auto mt-2 text-xs font-bold text-[#0078d4] underline"
                    >
                      + Register Walk-In Patient
                    </button>
                  </div>
                ) : (
                  <div className="space-y-2 max-h-[500px] overflow-y-auto pr-1">
                    {hospitalAppointments.map((appt: any) => {
                      const startTime = new Date(appt.scheduled_start).toLocaleTimeString([], {
                        hour: "2-digit",
                        minute: "2-digit",
                      });
                      const isBooked = appt.status === "BOOKED";
                      const isChecking = busyCheckinId === appt.appointment_id;

                      return (
                        <div
                          key={appt.appointment_id}
                          className="p-3 bg-white/90 border border-black/[0.07] rounded-xl flex items-center justify-between gap-3 text-xs hover:bg-white transition shadow-xs"
                        >
                          <div>
                            <div className="font-bold text-slate-800">
                              👤 {appt.patient_name}{" "}
                              <span className="font-normal text-slate-400 text-xs font-mono">
                                ({appt.patient_mobile})
                              </span>
                            </div>
                            <div className="text-xs text-slate-500 mt-0.5">
                              Dr. {appt.doctor_name} · {appt.department} · Scheduled {startTime}
                            </div>
                            <div className="mt-1.5 flex gap-1.5 items-center">
                              <span
                                className={`rounded-full px-2 py-0.5 text-xs/none font-bold ${
                                  appt.status === "BOOKED"
                                    ? "bg-sky-100 text-sky-700"
                                    : appt.status === "CHECKED_IN"
                                    ? "bg-purple-100 text-purple-700"
                                    : "bg-emerald-100 text-emerald-700"
                                }`}
                              >
                                {appt.status}
                              </span>
                              <span className="text-xs text-slate-400 font-medium">
                                via {appt.channel || "Portal"}
                              </span>
                            </div>
                          </div>

                          {isBooked ? (
                            <div className="flex gap-2 items-center shrink-0">
                              <button
                                disabled={cancellingId === appt.appointment_id}
                                onClick={() => handleCancelAppointment(appt.appointment_id)}
                                className="text-xs text-rose-600 hover:text-rose-700 font-bold border border-rose-200 px-2 py-1 rounded-lg transition"
                                type="button"
                              >
                                Cancel
                              </button>
                              <button
                                disabled={isChecking}
                                onClick={() => handleCheckIn(appt.appointment_id, appt.patient_id)}
                                className="rounded-lg bg-[#0078d4] px-3 py-1 text-xs font-bold text-white-force shadow-xs hover:bg-[#106ebe] transition flex items-center gap-1"
                              >
                                {isChecking ? "Checking In..." : <>Check In <ArrowRight size={12} /></>}
                              </button>
                            </div>
                          ) : (
                            <span className="text-xs text-emerald-600 font-bold flex items-center gap-1">
                              ✓ Arrived
                            </span>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          )}

          {activeTab === "labCounter" && (
            <div className="space-y-4">
              <LabPaymentCounter />
            </div>
          )}
        </div>

        {/* RIGHT COLUMN: LIVE RECEPTION COPILOT */}
        <WorkspaceAssistant title="Reception Copilot" open={assistantOpen} onClose={() => setAssistantOpen(false)} docked={showCopilot}>
          <section className={`${card} p-3.5 space-y-4 self-start`}>
            {/* Copilot Header */}
            <div className="flex items-center justify-between border-b border-black/[0.06] pb-2.5">
              <div className="flex items-center gap-2">
                <Sparkles size={16} className="text-[#0078d4]" />
                <h3 className="text-sm font-bold text-[#0c3b63]">Reception Copilot</h3>
              </div>
              <div className="flex rounded-lg bg-slate-100 p-0.5 text-xs font-bold">
                {(["Insights", "Tasks", "Ask Copilot"] as const).map((tab) => (
                  <button
                    key={tab}
                    type="button"
                    onClick={() => setCopilotTab(tab)}
                    className={`rounded-md px-2 py-1 transition ${
                      copilotTab === tab ? "bg-white text-[#0078d4] shadow-xs" : "text-slate-500 hover:text-slate-800"
                    }`}
                  >
                    {tab === "Tasks" ? `Check-Ins (${pendingCheckinAppts.length})` : tab}
                  </button>
                ))}
              </div>
            </div>

            {copilotTab === "Insights" && (
              <div className="space-y-3 text-xs">
                <div>
                  <div className="mb-2 text-xs font-bold uppercase tracking-wide text-slate-400">
                    Live Front Desk Summary
                  </div>
                  <div className="space-y-2">
                    <div className="flex gap-2.5 rounded-xl border border-black/[0.06] bg-white/80 p-2.5 shadow-xs">
                      <span className="mt-0.5 grid h-7 w-7 shrink-0 place-items-center rounded-lg bg-amber-50 text-amber-600">
                        <Clock size={14} />
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="font-bold text-slate-800 text-xs">Pending Appointment Check-Ins</div>
                        <div className="mt-0.5 text-xs text-slate-600">
                          {pendingCheckinAppts.length} booked patient{pendingCheckinAppts.length === 1 ? "" : "s"} awaiting check-in today.
                        </div>
                      </div>
                    </div>
                    <div className="flex gap-2.5 rounded-xl border border-black/[0.06] bg-white/80 p-2.5 shadow-xs">
                      <span className="mt-0.5 grid h-7 w-7 shrink-0 place-items-center rounded-lg bg-emerald-50 text-emerald-600">
                        <Users size={14} />
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="font-bold text-slate-800 text-xs">Checked-In &amp; Active Visits</div>
                        <div className="mt-0.5 text-xs text-slate-600">
                          {checkedInCount} checked-in visit{checkedInCount === 1 ? "" : "s"} recorded today. Avg wait: {metrics?.avg_wait_min != null ? `${metrics.avg_wait_min} min` : "—"}.
                        </div>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="border-t border-black/[0.06] pt-3 space-y-1.5">
                  <div className="mb-1 text-xs font-bold uppercase tracking-wide text-slate-400">
                    Quick Front Desk Actions
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowWalkInModal(true)}
                    className="w-full flex items-center justify-between rounded-lg border border-black/[0.06] bg-white/70 px-2.5 py-2 text-xs font-semibold text-slate-700 hover:bg-sky-50"
                  >
                    <span className="flex items-center gap-1.5"><UserPlus size={13} className="text-[#0078d4]" /> New Walk-In Check-In</span>
                    <ArrowRight size={12} className="text-[#0078d4]" />
                  </button>
                  <button
                    type="button"
                    onClick={handleStartNewRegistration}
                    className="w-full flex items-center justify-between rounded-lg border border-black/[0.06] bg-white/70 px-2.5 py-2 text-xs font-semibold text-slate-700 hover:bg-sky-50"
                  >
                    <span className="flex items-center gap-1.5"><ClipboardList size={13} className="text-[#0078d4]" /> Register New Patient</span>
                    <ArrowRight size={12} className="text-[#0078d4]" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveTab("labCounter")}
                    className="w-full flex items-center justify-between rounded-lg border border-black/[0.06] bg-white/70 px-2.5 py-2 text-xs font-semibold text-slate-700 hover:bg-sky-50"
                  >
                    <span className="flex items-center gap-1.5"><Activity size={13} className="text-[#0078d4]" /> Open Lab Payment Counter</span>
                    <ArrowRight size={12} className="text-[#0078d4]" />
                  </button>
                </div>
              </div>
            )}

            {copilotTab === "Tasks" && (
              <div className="space-y-2 text-xs">
                <div className="mb-2 text-xs font-bold uppercase tracking-wide text-slate-400">
                  Patients Awaiting Check-In Today
                </div>
                {pendingCheckinAppts.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-slate-200 p-4 text-center text-xs text-slate-400">
                    No booked appointments awaiting check-in right now.
                  </div>
                ) : (
                  pendingCheckinAppts.slice(0, 8).map((appt: any) => (
                    <div key={appt.appointment_id} className="rounded-xl border border-black/[0.06] bg-white/80 p-2.5 shadow-xs space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-bold text-slate-800 text-xs truncate">{appt.patient_name}</span>
                        <span className="rounded bg-amber-50 px-1.5 py-0.5 text-xs/none font-bold text-amber-700">{appt.status}</span>
                      </div>
                      <div className="text-xs text-slate-500 flex items-center justify-between">
                        <span>{appt.doctor_name || appt.department || "OPD"}</span>
                        <button
                          type="button"
                          disabled={busyCheckinId === appt.appointment_id}
                          onClick={() => handleCheckIn(appt.appointment_id, appt.patient_id)}
                          className="rounded bg-[#0078d4] px-2 py-0.5 text-xs font-bold text-white-force hover:bg-[#106ebe]"
                        >
                          {busyCheckinId === appt.appointment_id ? "..." : "Check In"}
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            )}

            {copilotTab === "Ask Copilot" && (
              <div className="space-y-3 text-xs">
                <div className="max-h-[260px] space-y-2 overflow-y-auto pr-1">
                  {copilotHistory.length === 0 ? (
                    <div className="text-center py-6 text-slate-400 text-xs">
                      Ask Copilot about today's queue, pending check-ins, or front desk workflows.
                    </div>
                  ) : (
                    copilotHistory.map((msg, i) => (
                      <div
                        key={i}
                        className={`rounded-xl p-2.5 text-xs leading-relaxed ${
                          msg.role === "user"
                            ? "bg-sky-50 text-slate-800 border border-sky-100 font-medium ml-4"
                            : "bg-white text-slate-700 border border-black/[0.06] shadow-xs mr-4"
                        }`}
                      >
                        <b>{msg.role === "user" ? "You: " : "ClinIQ Copilot: "}</b>
                        {msg.text}
                      </div>
                    ))
                  )}
                  {copilotBusy && (
                    <div className="text-xs text-slate-400 italic">Thinking…</div>
                  )}
                </div>

                <div className="space-y-1">
                  {["Summarize today's reception queue", "How many patients are awaiting check-in?", "Steps to check in a walk-in patient"].map((qp) => (
                    <button
                      key={qp}
                      type="button"
                      onClick={() => handleCopilotSubmit(qp)}
                      className="w-full text-left rounded-lg border border-black/[0.06] bg-white/60 px-2 py-1 text-xs text-slate-600 hover:bg-white hover:text-slate-900 transition truncate"
                    >
                      💡 {qp}
                    </button>
                  ))}
                </div>

                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    handleCopilotSubmit();
                  }}
                  className="flex gap-1.5"
                >
                  <input
                    type="text"
                    value={copilotQuery}
                    onChange={(e) => setCopilotQuery(e.target.value)}
                    placeholder="Ask anything about queue..."
                    className="input flex-1 text-xs py-1.5 px-2.5"
                  />
                  <button
                    type="submit"
                    disabled={copilotBusy}
                    className="rounded-xl bg-[#0078d4] px-3 py-1.5 text-white-force shadow-xs hover:bg-[#106ebe] disabled:opacity-50"
                  >
                    <Send size={13} />
                  </button>
                </form>
              </div>
            )}
          </section>
        </WorkspaceAssistant>
      </div>

      {/* Walk-in Registration Modal Wizard */}
      {showWalkInModal && (
        <WalkInModal
          initialPatient={walkInPatient}
          onClose={() => {
            setShowWalkInModal(false);
            setWalkInPatient(null);
          }}
          onSuccess={handleWalkInSuccess}
        />
      )}
    </div>
  );
}
