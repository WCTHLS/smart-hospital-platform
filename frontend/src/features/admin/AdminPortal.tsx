import { useState, useEffect } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Users, Plus, ShieldAlert, BadgeCheck, Stethoscope, Landmark, Edit, X, Calendar, Clock,
  Search, Trash2, FlaskConical, Pill, ClipboardList, User, Boxes, KeyRound,
} from "lucide-react";
import { api } from "../../lib/api";
import { Card, Tag, SectionTitle, Empty } from "../../components/ui";

const DAYS_OF_WEEK = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
const SPECIALTY_DEPARTMENTS = [
  "General Medicine",
  "Cardiology",
  "Pulmonology",
  "Dermatology",
  "Orthopaedics",
  "Gastroenterology",
  "Paediatrics",
  "Obstetrics & Gynaecology",
  "Ophthalmology",
  "ENT",
  "Dentistry",
  "Psychiatry",
  "Endocrinology",
  "Oncology",
];

export default function AdminPortal() {
  const qc = useQueryClient();
  const [adminTab, setAdminTab] = useState<"OPD" | "LAB" | "PATIENTS">("OPD");
  const [patientSearch, setPatientSearch] = useState("");
  const [editingPatient, setEditingPatient] = useState<any | null>(null);
  const [patientNewPassword, setPatientNewPassword] = useState("");
  const [patientNewMobile, setPatientNewMobile] = useState("");
  const [patientNewEmail, setPatientNewEmail] = useState("");
  const [savingPatientCreds, setSavingPatientCreds] = useState(false);
  const [name, setName] = useState("");
  const [role, setRole] = useState<"DOCTOR" | "NURSE" | "LAB" | "PHARMACIST" | "RECEPTIONIST" | "CARE_TEAM" | "INVENTORY">("DOCTOR");
  const [specialty, setSpecialty] = useState("General Medicine");
  const [experience, setExperience] = useState("");
  const [room, setRoom] = useState("");
  const [floor, setFloor] = useState("");
  const [fee, setFee] = useState("500");
  const [pin, setPin] = useState("");
  const [editingDoctorId, setEditingDoctorId] = useState<string | null>(null);
  
  // Doctor Roster States
  const [schedulingDoctor, setSchedulingDoctor] = useState<any | null>(null);
  const [scheduleDays, setScheduleDays] = useState<Record<number, { active: boolean; start: string; end: string; duration: string }>>({});

  // Lab Schedule & Slot Timings States
  const [labCategory, setLabCategory] = useState<string>("ALL");
  const [labScheduleDays, setLabScheduleDays] = useState<Record<number, { active: boolean; start: string; end: string; duration: string; capacity: string }>>(() => {
    const init: Record<number, { active: boolean; start: string; end: string; duration: string; capacity: string }> = {};
    for (let i = 0; i < 7; i++) {
      init[i] = { active: i < 6, start: "08:00", end: "18:00", duration: "20", capacity: "5" };
    }
    return init;
  });
  
  const [submitting, setSubmitting] = useState(false);
  const [successMsg, setSuccessMsg] = useState("");
  const [errorMsg, setErrorMsg] = useState("");
  const [directorySearch, setDirectorySearch] = useState("");
  const [removingDoctorId, setRemovingDoctorId] = useState<string | null>(null);

  const { data: doctors, isLoading } = useQuery({
    queryKey: ["admin-doctors"],
    queryFn: api.adminDoctors,
  });

  const { data: adminPatientsList = [], isLoading: loadingPatients, refetch: refetchAdminPatients } = useQuery({
    queryKey: ["admin-patients", patientSearch],
    queryFn: () => api.adminPatients(patientSearch),
    enabled: adminTab === "PATIENTS",
  });

  const { data: labSchedules, refetch: refetchLabSchedules } = useQuery({
    queryKey: ["admin-lab-schedules", labCategory],
    queryFn: () => api.listLabSchedules(labCategory),
  });

  // Sync saved backend lab schedules into frontend form state whenever data changes or category switches
  useEffect(() => {
    if (labSchedules && labSchedules.length > 0) {
      const updated: Record<number, { active: boolean; start: string; end: string; duration: string; capacity: string }> = {};
      for (let i = 0; i < 7; i++) {
        updated[i] = { active: false, start: "08:00", end: "18:00", duration: "20", capacity: "5" };
      }
      labSchedules.forEach((s: any) => {
        updated[s.day_of_week] = {
          active: Boolean(s.active),
          start: s.start_time || "08:00",
          end: s.end_time || "18:00",
          duration: String(s.slot_duration_minutes || 20),
          capacity: String(s.max_capacity_per_slot || 5),
        };
      });
      setLabScheduleDays(updated);
    }
  }, [labSchedules]);

  const [directoryRoleFilter, setDirectoryRoleFilter] = useState<"ALL" | "DOCTOR" | "NURSE" | "LAB" | "PHARMACIST" | "RECEPTIONIST" | "CARE_TEAM" | "INVENTORY">("ALL");

  const doctorCount = doctors?.filter((d: any) => ((d.role || "DOCTOR").toUpperCase() === "DOCTOR")).length || 0;
  const nurseCount = doctors?.filter((d: any) => ((d.role || "").toUpperCase() === "NURSE")).length || 0;
  const labCount = doctors?.filter((d: any) => ((d.role || "").toUpperCase() === "LAB")).length || 0;
  const pharmacistCount = doctors?.filter((d: any) => ((d.role || "").toUpperCase() === "PHARMACIST")).length || 0;
  const receptionistCount = doctors?.filter((d: any) => ((d.role || "").toUpperCase() === "RECEPTIONIST")).length || 0;
  const careTeamCount = doctors?.filter((d: any) => ((d.role || "").toUpperCase() === "CARE_TEAM")).length || 0;
  const inventoryCount = doctors?.filter((d: any) => ((d.role || "").toUpperCase() === "INVENTORY")).length || 0;
  const totalCount = doctors?.length || 0;


  const normalizedSearch = directorySearch.trim().toLowerCase();
  const filteredDoctors = doctors?.filter((doctor: any) => {
    const docRole = (doctor.role || "DOCTOR").toUpperCase();
    if (directoryRoleFilter !== "ALL" && docRole !== directoryRoleFilter) {
      return false;
    }
    if (!normalizedSearch) return true;
    return [doctor.name, doctor.specialty, doctor.department, doctor.role, doctor.room, doctor.floor]
      .some((value) => String(value ?? "").toLowerCase().includes(normalizedSearch));
  });

  const handleRemoveDoctor = async (doctor: any) => {
    if (!window.confirm(`Remove ${doctor.name} from the Clinical Directory? Their historical clinical records will be preserved.`)) return;

    setRemovingDoctorId(doctor.doctor_id);
    setErrorMsg("");
    setSuccessMsg("");
    try {
      await api.removeDoctor(doctor.doctor_id);
      if (editingDoctorId === doctor.doctor_id) setEditingDoctorId(null);
      if (schedulingDoctor?.doctor_id === doctor.doctor_id) setSchedulingDoctor(null);
      setSuccessMsg(`${doctor.name} was removed from the Clinical Directory.`);
      await qc.invalidateQueries({ queryKey: ["admin-doctors"] });
    } catch (err: any) {
      setErrorMsg(err.message || "Failed to remove practitioner.");
    } finally {
      setRemovingDoctorId(null);
    }
  };

  const handleStartEdit = (d: any) => {
    setEditingDoctorId(d.doctor_id);
    setName(d.name);
    setRole(d.role || "DOCTOR");
    setSpecialty(d.specialty);
    setExperience(String(d.experience_years));
    setRoom(d.room);
    setFloor(d.floor);
    setFee(String(d.opd_fee));
    setPin(d.access_pin);
    setSchedulingDoctor(null); // Close scheduling view if open
    setErrorMsg("");
    setSuccessMsg("");
  };

  const handleCancelEdit = () => {
    setEditingDoctorId(null);
    setName("");
    setRole("DOCTOR");
    setExperience("");
    setRoom("");
    setFloor("");
    setFee("500");
    setPin("");
    setErrorMsg("");
    setSuccessMsg("");
  };

  const handleOpenRoster = async (d: any) => {
    setSchedulingDoctor(d);
    setEditingDoctorId(null); // Close edit form view if open
    setSuccessMsg("");
    setErrorMsg("");
    
    // Initialize default structure
    const initial: Record<number, { active: boolean; start: string; end: string; duration: string }> = {};
    for (let i = 0; i < 7; i++) {
      initial[i] = {
        active: i < 5, // Mon-Fri active by default
        start: "09:00",
        end: "13:00",
        duration: "15"
      };
    }

    try {
      const existing = await api.listDoctorSchedule(d.doctor_id);
      if (existing && existing.length > 0) {
        // Reset all to inactive first
        for (let i = 0; i < 7; i++) {
          initial[i].active = false;
        }
        // Populate existing ones
        existing.forEach((item: any) => {
          initial[item.day_of_week] = {
            active: true,
            start: item.start_time,
            end: item.end_time,
            duration: String(item.slot_duration_minutes)
          };
        });
      }
      setScheduleDays(initial);
    } catch (err: any) {
      console.error("Failed to load schedules", err);
    }
  };

  const handleDayToggle = (dayIdx: number) => {
    setScheduleDays((prev) => ({
      ...prev,
      [dayIdx]: { ...prev[dayIdx], active: !prev[dayIdx].active }
    }));
  };

  const handleTimeChange = (dayIdx: number, field: "start" | "end" | "duration", val: string) => {
    setScheduleDays((prev) => ({
      ...prev,
      [dayIdx]: { ...prev[dayIdx], [field]: val }
    }));
  };

  const handleSaveRoster = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!schedulingDoctor) return;

    setSubmitting(true);
    setErrorMsg("");
    setSuccessMsg("");

    const payload = Object.entries(scheduleDays)
      .filter(([_, day]) => day.active)
      .map(([idx, day]) => ({
        day_of_week: parseInt(idx, 10),
        start_time: day.start,
        end_time: day.end,
        slot_duration_minutes: parseInt(day.duration, 10),
      }));

    try {
      await api.updateDoctorSchedule(schedulingDoctor.doctor_id, payload);
      setSuccessMsg(`Successfully updated schedule for ${schedulingDoctor.name}!`);
      setSchedulingDoctor(null);
    } catch (err: any) {
      setErrorMsg(err.message || "Failed to update doctor schedule.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleLabDayToggle = (dayIdx: number) => {
    setLabScheduleDays((prev) => ({
      ...prev,
      [dayIdx]: { ...prev[dayIdx], active: !prev[dayIdx].active }
    }));
  };

  const handleLabTimeChange = (dayIdx: number, field: "start" | "end" | "duration" | "capacity", val: string) => {
    setLabScheduleDays((prev) => ({
      ...prev,
      [dayIdx]: { ...prev[dayIdx], [field]: val }
    }));
  };

  const handleSaveLabSchedule = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setErrorMsg("");
    setSuccessMsg("");

    const payload = Object.entries(labScheduleDays)
      .filter(([_, day]) => day.active)
      .map(([idx, day]) => ({
        category: labCategory,
        day_of_week: parseInt(idx, 10),
        start_time: day.start,
        end_time: day.end,
        slot_duration_minutes: parseInt(day.duration, 10),
        max_capacity_per_slot: parseInt(day.capacity, 10),
      }));

    try {
      await api.updateLabSchedules(payload);
      setSuccessMsg(`Successfully updated lab slot timings & operating schedule for ${labCategory === "ALL" ? "All Departments" : labCategory}!`);
      await qc.invalidateQueries({ queryKey: ["admin-lab-schedules"] });
      refetchLabSchedules();
    } catch (err: any) {
      setErrorMsg(err.message || "Failed to update lab schedule.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name || !experience || !room || !floor || !pin) {
      setErrorMsg("Please fill out all required fields.");
      return;
    }

    setSubmitting(true);
    setErrorMsg("");
    setSuccessMsg("");

    let payloadDept = specialty;
    let payloadSpec = specialty;
    let payloadFee = 0.0;

    if (role === "DOCTOR") {
      payloadDept = specialty;
      payloadSpec = specialty;
      payloadFee = parseFloat(fee || "500");
    } else if (role === "NURSE") {
      payloadDept = "Triage";
      payloadSpec = "Triage Nursing";
      payloadFee = 0.0;
    } else if (role === "LAB") {
      payloadDept = "Laboratory";
      payloadSpec = specialty || "Pathology & Blood/Urine";
      payloadFee = 0.0;
    } else if (role === "PHARMACIST") {
      payloadDept = "Pharmacy";
      payloadSpec = "Central Pharmacy & Dispensing";
      payloadFee = 0.0;
    } else if (role === "RECEPTIONIST") {
      payloadDept = "Reception";
      payloadSpec = "Front Desk & Patient Check-in";
      payloadFee = 0.0;
    } else if (role === "CARE_TEAM") {
      payloadDept = "Care Team";
      payloadSpec = specialty || "Care Coordination";
      payloadFee = 0.0;
    } else if (role === "INVENTORY") {
      payloadDept = "Inventory";
      payloadSpec = specialty || "Supply & Inventory";
      payloadFee = 0.0;
    }

    try {
      if (editingDoctorId) {
        await api.updateDoctor(editingDoctorId, {
          name,
          role,
          department: payloadDept,
          specialty: payloadSpec,
          experience_years: parseInt(experience, 10),
          room,
          floor,
          access_pin: pin,
          opd_fee: payloadFee,
        });
        setSuccessMsg(`Successfully updated ${name}!`);
      } else {
        await api.registerDoctor({
          name,
          role,
          department: payloadDept,
          specialty: payloadSpec,
          experience_years: parseInt(experience, 10),
          room,
          floor,
          access_pin: pin,
          opd_fee: payloadFee,
        });
        setSuccessMsg(`Successfully registered ${name} (${role})!`);
      }

      // Reset form
      setName("");
      setExperience("");
      setRoom("");
      setFloor("");
      setFee("500");
      setPin("");
      setEditingDoctorId(null);
      qc.invalidateQueries({ queryKey: ["admin-doctors"] });
    } catch (err: any) {
      setErrorMsg(err.message || "Failed to save staff details.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="flex flex-col gap-2 md:flex-row md:items-center md:justify-between">
        <div>
          <h1 className="grad-text-page text-3xl font-extrabold tracking-tight">⚙ Hospital Administration</h1>
          <p className="text-[13px]" style={{ color: "var(--muted)" }}>
            Configure staff directory, OPD rosters, lab operating hours, slot durations, and capacity limits.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--cyan)]/20 bg-[var(--cyan)]/5 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-[var(--cyan)]">
            <Landmark size={12} /> Master Admin Session
          </span>
        </div>
      </div>

      {/* Administration Navigation Tabs */}
      <div className="flex flex-wrap gap-2 p-1 bg-slate-100 border border-slate-200 rounded-xl w-fit">
        <button
          onClick={() => setAdminTab("OPD")}
          className={`px-4 py-2 rounded-lg text-xs font-bold transition flex items-center gap-2 ${
            adminTab === "OPD"
              ? "bg-[#0078d4] text-white-force shadow-sm"
              : "text-slate-600 hover:text-slate-900"
          }`}
        >
          <Users size={14} className={adminTab === "OPD" ? "text-white" : "text-sky-600"} /> Clinical Directory &amp; OPD Rosters
        </button>
        <button
          onClick={() => setAdminTab("LAB")}
          className={`px-4 py-2 rounded-lg text-xs font-bold transition flex items-center gap-2 ${
            adminTab === "LAB"
              ? "bg-[#0078d4] text-white-force shadow-sm"
              : "text-slate-600 hover:text-slate-900"
          }`}
        >
          <Clock size={14} className={adminTab === "LAB" ? "text-white" : "text-[var(--cyan)]"} /> Lab Slots &amp; Operating Timings
        </button>
        <button
          onClick={() => {
            setAdminTab("PATIENTS");
            setErrorMsg("");
            setSuccessMsg("");
          }}
          className={`px-4 py-2 rounded-lg text-xs font-bold transition flex items-center gap-2 ${
            adminTab === "PATIENTS"
              ? "bg-[#0078d4] text-white-force shadow-sm"
              : "text-slate-600 hover:text-slate-900"
          }`}
        >
          <KeyRound size={14} className={adminTab === "PATIENTS" ? "text-white" : "text-emerald-600"} /> Patient Credentials
        </button>
      </div>

      {/* TAB 3: PATIENT CREDENTIALS MANAGEMENT */}
      {adminTab === "PATIENTS" && (
        <div className="grid gap-6 lg:grid-cols-[400px_1fr] animate-in fade-in duration-300">
          <div className="space-y-4">
            <SectionTitle plain>Set / Reset Patient Portal Password</SectionTitle>
            <Card className="space-y-4">
              {!editingPatient ? (
                <div className="py-8 text-center text-xs text-slate-500">
                  Select any patient from the directory on the right to configure or reset their Patient Portal password.
                </div>
              ) : (
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    if (!patientNewPassword || patientNewPassword.trim().length < 4) {
                      setErrorMsg("Patient password must be at least 4 characters.");
                      return;
                    }
                    setSavingPatientCreds(true);
                    setErrorMsg("");
                    setSuccessMsg("");
                    try {
                      await api.updatePatientCredentials(editingPatient.patient_id, {
                        password: patientNewPassword.trim(),
                        mobile: patientNewMobile.trim() || undefined,
                        email: patientNewEmail.trim() || undefined,
                      });
                      setSuccessMsg(`Updated Patient Portal login credentials for ${editingPatient.full_name} (${editingPatient.mrn}).`);
                      setEditingPatient(null);
                      setPatientNewPassword("");
                      await refetchAdminPatients();
                    } catch (err: any) {
                      setErrorMsg(err?.message || "Failed to update patient credentials.");
                    } finally {
                      setSavingPatientCreds(false);
                    }
                  }}
                  className="space-y-3 text-xs"
                >
                  <div className="flex items-center justify-between border-b border-slate-200 pb-2">
                    <div>
                      <div className="font-bold text-slate-900">{editingPatient.full_name}</div>
                      <div className="text-[11px] font-mono text-slate-500">{editingPatient.mrn}</div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setEditingPatient(null)}
                      className="text-slate-400 hover:text-slate-700"
                    >
                      <X size={16} />
                    </button>
                  </div>

                  <div>
                    <label className="block font-bold text-slate-600 mb-1">Registered Mobile</label>
                    <input
                      type="tel"
                      value={patientNewMobile}
                      onChange={(e) => setPatientNewMobile(e.target.value.replace(/\D/g, "").slice(0, 10))}
                      className="input w-full font-mono text-xs"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-600 mb-1">Email (Optional)</label>
                    <input
                      type="email"
                      value={patientNewEmail}
                      onChange={(e) => setPatientNewEmail(e.target.value)}
                      className="input w-full text-xs"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-600 mb-1">New Portal Password *</label>
                    <input
                      type="text"
                      required
                      minLength={4}
                      value={patientNewPassword}
                      onChange={(e) => setPatientNewPassword(e.target.value)}
                      placeholder="Minimum 4 characters"
                      className="input w-full text-xs"
                    />
                  </div>

                  {errorMsg && <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-rose-700 font-semibold">{errorMsg}</div>}
                  {successMsg && <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-emerald-800 font-semibold">{successMsg}</div>}

                  <button
                    type="submit"
                    disabled={savingPatientCreds}
                    className="btn w-full justify-center text-white-force"
                  >
                    <KeyRound size={14} /> {savingPatientCreds ? "Saving..." : "Save Patient Credentials"}
                  </button>
                </form>
              )}
            </Card>
          </div>

          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <SectionTitle plain>Registered Patients &amp; Login Status</SectionTitle>
              <div className="relative w-full sm:w-64">
                <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  type="search"
                  value={patientSearch}
                  onChange={(e) => setPatientSearch(e.target.value)}
                  placeholder="Search name, MRN, mobile..."
                  className="input w-full pl-8 text-xs"
                />
              </div>
            </div>

            {successMsg && !editingPatient && (
              <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-semibold text-emerald-800">
                {successMsg}
              </div>
            )}

            <Card className="overflow-x-auto">
              {loadingPatients ? (
                <div className="py-10 text-center text-xs text-slate-400">Loading patients...</div>
              ) : adminPatientsList.length === 0 ? (
                <Empty>No registered patients found.</Empty>
              ) : (
                <table className="w-full min-w-[540px] text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 text-[10.5px] font-extrabold uppercase text-slate-400">
                      <th className="py-2 pr-3">Patient &amp; MRN</th>
                      <th className="py-2 pr-3">Mobile</th>
                      <th className="py-2 pr-3">Portal Access</th>
                      <th className="py-2 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {adminPatientsList.map((pt: any) => (
                      <tr key={pt.patient_id} className="hover:bg-slate-50/70">
                        <td className="py-2.5 pr-3">
                          <div className="font-bold text-slate-800">{pt.full_name}</div>
                          <div className="font-mono text-[10.5px] text-slate-500">{pt.mrn}</div>
                        </td>
                        <td className="py-2.5 pr-3 font-mono text-slate-700">{pt.mobile || "—"}</td>
                        <td className="py-2.5 pr-3">
                          <Tag tone={pt.has_password ? "green" : "amber"}>
                            {pt.has_password ? "Password Set" : "Needs Password"}
                          </Tag>
                        </td>
                        <td className="py-2.5 text-right">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingPatient(pt);
                              setPatientNewMobile(pt.mobile || "");
                              setPatientNewEmail(pt.email || "");
                              setPatientNewPassword("");
                              setErrorMsg("");
                              setSuccessMsg("");
                            }}
                            className="btn ghost !py-1 !px-2.5 text-[11px] font-bold"
                          >
                            <KeyRound size={12} /> Set Password
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </Card>
          </div>
        </div>
      )}

      {/* TAB 2: LAB SLOTS & OPERATING TIMINGS MANAGER */}
      {adminTab === "LAB" && (
        <div className="space-y-6 animate-in fade-in duration-300">
          {/* Lab Department Filter Bar */}
          <div className="flex flex-wrap gap-2 p-1 bg-slate-100 border border-slate-200 rounded-xl w-fit">
            {[
              { id: "ALL", label: "All Lab Departments" },
              { id: "PATHOLOGY", label: "Pathology (Blood/Urine)" },
              { id: "RADIOLOGY", label: "Radiology (X-Ray/Imaging)" },
              { id: "CARDIOLOGY", label: "Cardiology (ECG)" },
            ].map((d) => (
              <button
                key={d.id}
                onClick={() => setLabCategory(d.id)}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition ${
                  labCategory === d.id
                    ? "bg-[#0078d4] text-white-force shadow-sm"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                {d.label}
              </button>
            ))}
          </div>

          <div className="grid gap-6 lg:grid-cols-[440px_1fr]">
            {/* Lab Slot Timings Form */}
            <div className="space-y-4">
              <SectionTitle plain>Configure Operating Hours &amp; Slots</SectionTitle>
              <Card className="space-y-4 relative overflow-hidden" style={{ background: "radial-gradient(150px 50px at 0% 0%, rgba(37,100,207,0.06), transparent)" }}>
                <div className="flex items-center justify-between mb-1 pb-2 border-b border-slate-200">
                  <div className="flex items-center gap-2">
                    <Clock className="text-[var(--cyan)]" size={16} />
                    <span className="font-extrabold text-[12px] text-[var(--cyan)] uppercase tracking-wider">
                      {labCategory === "ALL" ? "Global Lab Timings" : `${labCategory} Department`}
                    </span>
                  </div>
                  <Tag tone="cyan">Lab Slots Config</Tag>
                </div>

                <form onSubmit={handleSaveLabSchedule} className="space-y-4 text-xs">
                  <div className="space-y-3 max-h-[380px] overflow-y-auto pr-1">
                    {DAYS_OF_WEEK.map((dayName, idx) => {
                      const dayState = labScheduleDays[idx] || { active: idx < 6, start: "08:00", end: "18:00", duration: "20", capacity: "5" };
                      return (
                        <div key={idx} className={`p-3 rounded-xl border transition ${dayState.active ? "border-slate-200 bg-white/[0.01]" : "border-transparent opacity-50"}`}>
                          <div className="flex items-center justify-between mb-1.5">
                            <label className="flex items-center gap-2 font-bold text-slate-800 cursor-pointer">
                              <input
                                type="checkbox"
                                checked={dayState.active}
                                onChange={() => handleLabDayToggle(idx)}
                                className="w-3.5 h-3.5 accent-[var(--cyan)] rounded"
                              />
                              {dayName}
                            </label>
                            {dayState.active ? (
                              <Tag tone="green">OPEN</Tag>
                            ) : (
                              <Tag tone="gray">CLOSED</Tag>
                            )}
                          </div>

                          {dayState.active && (
                            <div className="grid grid-cols-4 gap-2 mt-2">
                              <div>
                                <span className="block text-[10px] text-[var(--dim)] mb-0.5">Start</span>
                                <input
                                  type="time"
                                  value={dayState.start}
                                  onChange={(e) => handleLabTimeChange(idx, "start", e.target.value)}
                                  className="input !py-0.5 !px-1 text-[11px] font-bold"
                                />
                              </div>
                              <div>
                                <span className="block text-[10px] text-[var(--dim)] mb-0.5">End</span>
                                <input
                                  type="time"
                                  value={dayState.end}
                                  onChange={(e) => handleLabTimeChange(idx, "end", e.target.value)}
                                  className="input !py-0.5 !px-1 text-[11px] font-bold"
                                />
                              </div>
                              <div>
                                <span className="block text-[10px] text-[var(--dim)] mb-0.5">Duration</span>
                                <select
                                  value={dayState.duration}
                                  onChange={(e) => handleLabTimeChange(idx, "duration", e.target.value)}
                                  className="input !py-0.5 !px-1 text-[11px]"
                                >
                                  <option value="10">10 mins</option>
                                  <option value="15">15 mins</option>
                                  <option value="20">20 mins</option>
                                  <option value="30">30 mins</option>
                                  <option value="60">60 mins</option>
                                </select>
                              </div>
                              <div>
                                <span className="block text-[10px] text-[var(--dim)] mb-0.5">Capacity</span>
                                <select
                                  value={dayState.capacity}
                                  onChange={(e) => handleLabTimeChange(idx, "capacity", e.target.value)}
                                  className="input !py-0.5 !px-1 text-[11px]"
                                >
                                  <option value="1">1 / slot</option>
                                  <option value="3">3 / slot</option>
                                  <option value="5">5 / slot</option>
                                  <option value="10">10 / slot</option>
                                  <option value="20">20 / slot</option>
                                </select>
                              </div>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>

                  {errorMsg && (
                    <div className="p-2.5 rounded-xl border border-red-500/20 bg-red-500/5 text-red-400 flex items-center gap-1.5">
                      <ShieldAlert size={14} />
                      <span>{errorMsg}</span>
                    </div>
                  )}

                  {successMsg && (
                    <div className="p-2.5 rounded-xl border border-emerald-500/20 bg-emerald-500/5 text-emerald-400 flex items-center gap-1.5">
                      <BadgeCheck size={14} />
                      <span>{successMsg}</span>
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={submitting}
                    className="btn w-full font-bold py-2.5 text-center"
                    style={{ background: "linear-gradient(135deg, var(--cyan), #14213d)", color: "white", border: "none" }}
                  >
                    {submitting ? "Saving Lab Timings..." : "Save Lab Operating Schedule & Slots"}
                  </button>
                </form>
              </Card>
            </div>

            {/* Generated Timetable Preview */}
            <div className="space-y-4">
              <SectionTitle plain>Generated Lab Slot Timetable Preview</SectionTitle>
              <Card className="space-y-4 min-h-[400px]">
                <div className="flex items-center justify-between">
                  <h4 className="font-bold text-[13px] text-slate-800 flex items-center gap-2">
                    <Calendar size={15} className="text-[var(--cyan)]" /> Active Daily Slot Matrix ({labCategory})
                  </h4>
                  <Tag tone="violet">Auto Generated</Tag>
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  {DAYS_OF_WEEK.map((dayName, idx) => {
                    const dayState = labScheduleDays[idx];
                    if (!dayState || !dayState.active) {
                      return (
                        <div key={idx} className="p-3 border border-slate-200 rounded-xl bg-white/[0.01] opacity-40">
                          <div className="font-bold text-slate-400 text-xs">{dayName}</div>
                          <div className="text-[11px] text-red-400 mt-1">Closed / No Slots</div>
                        </div>
                      );
                    }
                    const dur = parseInt(dayState.duration, 10);
                    const cap = dayState.capacity;
                    return (
                      <div key={idx} className="p-3 border border-slate-200 rounded-xl bg-white/[0.02] space-y-1.5">
                        <div className="flex justify-between items-center">
                          <span className="font-bold text-slate-800 text-xs">{dayName}</span>
                          <Tag tone="green">{dur} min slots</Tag>
                        </div>
                        <div className="text-[11px] text-[var(--cyan)] font-mono font-bold">
                          {dayState.start} — {dayState.end}
                        </div>
                        <div className="text-[10.5px] text-[var(--muted)] flex justify-between">
                          <span>Patient Limit: <b>{cap} / slot</b></span>
                          <span>Operating Status: <b className="text-emerald-400">Active</b></span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </Card>
            </div>
          </div>
        </div>
      )}

      {/* TAB 1: OPD CLINICAL DIRECTORY & DOCTOR ROSTERS */}
      {adminTab === "OPD" && (
        <div className="grid gap-6 lg:grid-cols-[420px_1fr]">
        
        <div className="space-y-4">
          {/* Onboard / Edit Doctor */}
          {!schedulingDoctor && (
            <>
              <SectionTitle plain>{editingDoctorId ? "Modify Practitioner" : "Onboard Practitioner"}</SectionTitle>
              <Card className="space-y-4 relative overflow-hidden animate-in fade-in slide-in-from-bottom-2 duration-200" style={{ background: "radial-gradient(150px 50px at 0% 0%, rgba(26,79,180,0.06), transparent)" }}>
                <div className="flex items-center justify-between mb-2">
                  <div className="flex items-center gap-2">
                    {editingDoctorId ? <Edit className="text-amber-400" size={16} /> : <Plus className="text-sky-500" size={16} />}
                    <span className="font-extrabold text-[12px] text-sky-400 uppercase tracking-widest">
                      {editingDoctorId ? "Edit Form" : "Registration Form"}
                    </span>
                  </div>
                  {editingDoctorId && (
                    <button type="button" onClick={handleCancelEdit} className="text-[10px] font-bold text-red-400 hover:text-red-300 flex items-center gap-0.5">
                      <X size={10} /> Cancel Edit
                    </button>
                  )}
                </div>

                <form onSubmit={handleSubmit} className="space-y-3.5 text-xs">
                  <div className="space-y-1">
                    <label className="block font-bold text-slate-700">Staff Role *</label>
                    <select
                      className="input text-xs select"
                      value={role}
                      onChange={(e) => {
                        const newRole = e.target.value as any;
                        setRole(newRole);
                        if (newRole === "DOCTOR") {
                          setSpecialty("General Medicine");
                          setFee("500");
                        } else if (newRole === "LAB") {
                          setSpecialty("Pathology & Blood/Urine");
                          setFee("0");
                        } else if (newRole === "INVENTORY") {
                          setSpecialty("Central Store & Logistics");
                          setFee("0");
                        } else {
                          setFee("0");
                        }
                      }}
                    >
                      <option value="DOCTOR">Doctor</option>
                      <option value="NURSE">Nurse</option>
                      <option value="LAB">Lab Technician</option>
                      <option value="PHARMACIST">Pharmacist</option>
                      <option value="RECEPTIONIST">Receptionist</option>
                      <option value="CARE_TEAM">Care Team</option>
                      <option value="INVENTORY">Inventory Staff / Manager</option>
                    </select>
                  </div>

                  <div className="space-y-1">
                    <label className="block font-bold text-slate-700">
                      {role === "DOCTOR"
                        ? "Doctor Full Name *"
                        : role === "NURSE"
                        ? "Nurse Full Name *"
                        : role === "LAB"
                        ? "Lab Technician Full Name *"
                        : role === "PHARMACIST"
                        ? "Pharmacist Full Name *"
                        : role === "RECEPTIONIST"
                        ? "Receptionist Full Name *"
                        : role === "INVENTORY"
                        ? "Inventory Staff Full Name *"
                        : "Care Team Full Name *"}
                    </label>
                    <input
                      type="text"
                      placeholder={
                        role === "DOCTOR"
                          ? "e.g. Dr. Ananya Mehta"
                          : role === "NURSE"
                          ? "e.g. Priya Sharma"
                          : role === "LAB"
                          ? "e.g. Vikram Lab Tech"
                          : role === "PHARMACIST"
                          ? "e.g. Sunil Pharmacist"
                          : role === "RECEPTIONIST"
                          ? "e.g. Deepa Front Desk"
                          : role === "INVENTORY"
                          ? "e.g. Rahul Inventory Manager"
                          : "e.g. Amit Care Coordinator"
                      }
                      className="input text-xs"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      required

                    />
                  </div>

                  {role === "DOCTOR" && (
                    <div className="grid gap-3 sm:grid-cols-2 animate-in fade-in duration-200">
                      <div className="space-y-1">
                        <label className="block font-bold text-slate-700">Specialty Department</label>
                        <select
                          className="input text-xs select"
                          value={specialty}
                          onChange={(e) => setSpecialty(e.target.value)}
                        >
                          {SPECIALTY_DEPARTMENTS.map((department) => (
                            <option key={department} value={department}>{department}</option>
                          ))}
                        </select>
                      </div>

                      <div className="space-y-1">
                        <label className="block font-bold text-slate-700">Experience (Years) *</label>
                        <input
                          type="number"
                          min="0"
                          placeholder="e.g. 10"
                          className="input text-xs"
                          value={experience}
                          onChange={(e) => setExperience(e.target.value)}
                          required
                        />
                      </div>
                    </div>
                  )}

                  {role === "NURSE" && (
                    <div className="grid gap-3 sm:grid-cols-2 animate-in fade-in duration-200">
                      <div className="space-y-1">
                        <label className="block font-bold text-[var(--dim)]">Station Department</label>
                        <input
                          type="text"
                          className="input text-xs cursor-not-allowed opacity-60"
                          value="Triage Nursing (Triage Desk)"
                          disabled
                        />
                      </div>

                      <div className="space-y-1">
                        <label className="block font-bold text-slate-700">Experience (Years) *</label>
                        <input
                          type="number"
                          min="0"
                          placeholder="e.g. 6"
                          className="input text-xs"
                          value={experience}
                          onChange={(e) => setExperience(e.target.value)}
                          required
                        />
                      </div>
                    </div>
                  )}

                  {role === "LAB" && (
                    <div className="grid gap-3 sm:grid-cols-2 animate-in fade-in duration-200">
                      <div className="space-y-1">
                        <label className="block font-bold text-slate-700">Lab Diagnostic Section</label>
                        <select
                          className="input text-xs select"
                          value={specialty}
                          onChange={(e) => setSpecialty(e.target.value)}
                        >
                          <option value="Pathology & Blood/Urine">Pathology & Blood/Urine</option>
                          <option value="Radiology & Scans/X-Ray">Radiology & Scans/X-Ray</option>
                          <option value="Biochemistry & Hematology">Biochemistry & Hematology</option>
                          <option value="Microbiology">Microbiology</option>
                          <option value="General Lab Diagnostics">General Lab Diagnostics</option>
                        </select>
                      </div>

                      <div className="space-y-1">
                        <label className="block font-bold text-slate-700">Experience (Years) *</label>
                        <input
                          type="number"
                          min="0"
                          placeholder="e.g. 5"
                          className="input text-xs"
                          value={experience}
                          onChange={(e) => setExperience(e.target.value)}
                          required
                        />
                      </div>
                    </div>
                  )}

                  {role === "PHARMACIST" && (
                    <div className="grid gap-3 sm:grid-cols-2 animate-in fade-in duration-200">
                      <div className="space-y-1">
                        <label className="block font-bold text-[var(--dim)]">Pharmacy Unit</label>
                        <input
                          type="text"
                          className="input text-xs cursor-not-allowed opacity-60"
                          value="Central Pharmacy & Dispensing"
                          disabled
                        />
                      </div>

                      <div className="space-y-1">
                        <label className="block font-bold text-slate-700">Experience (Years) *</label>
                        <input
                          type="number"
                          min="0"
                          placeholder="e.g. 4"
                          className="input text-xs"
                          value={experience}
                          onChange={(e) => setExperience(e.target.value)}
                          required
                        />
                      </div>
                    </div>
                  )}

                  {role === "RECEPTIONIST" && (
                    <div className="grid gap-3 sm:grid-cols-2 animate-in fade-in duration-200">
                      <div className="space-y-1">
                        <label className="block font-bold text-[var(--dim)]">Front Office Unit</label>
                        <input
                          type="text"
                          className="input text-xs cursor-not-allowed opacity-60"
                          value="Front Desk & Patient Check-in"
                          disabled
                        />
                      </div>

                      <div className="space-y-1">
                        <label className="block font-bold text-slate-700">Experience (Years) *</label>
                        <input
                          type="number"
                          min="0"
                          placeholder="e.g. 3"
                          className="input text-xs"
                          value={experience}
                          onChange={(e) => setExperience(e.target.value)}
                          required
                        />
                      </div>
                    </div>
                  )}

                  {role === "CARE_TEAM" && (
                    <div className="grid gap-3 sm:grid-cols-2 animate-in fade-in duration-200">
                      <div className="space-y-1">
                        <label className="block font-bold text-[var(--dim)]">Operations Unit</label>
                        <input
                          type="text"
                          className="input text-xs cursor-not-allowed opacity-60"
                          value="Care Coordination & Roster Ops"
                          disabled
                        />
                      </div>

                      <div className="space-y-1">
                        <label className="block font-bold text-slate-700">Experience (Years) *</label>
                        <input
                          type="number"
                          min="0"
                          placeholder="e.g. 5"
                          className="input text-xs"
                          value={experience}
                          onChange={(e) => setExperience(e.target.value)}
                          required
                        />
                      </div>
                    </div>
                  )}

                  {role === "INVENTORY" && (
                    <div className="grid gap-3 sm:grid-cols-2 animate-in fade-in duration-200">
                      <div className="space-y-1">
                        <label className="block font-bold text-[var(--dim)]">Store Assignment</label>
                        <input
                          type="text"
                          className="input text-xs cursor-not-allowed opacity-60"
                          value="Central Store & Medical Logistics"
                          disabled
                        />
                      </div>

                      <div className="space-y-1">
                        <label className="block font-bold text-slate-700">Experience (Years) *</label>
                        <input
                          type="number"
                          min="0"
                          placeholder="e.g. 5"
                          className="input text-xs"
                          value={experience}
                          onChange={(e) => setExperience(e.target.value)}
                          required
                        />
                      </div>
                    </div>
                  )}

                  <div className="grid gap-3 sm:grid-cols-2">
                    <div className="space-y-1">
                      <label className="block font-bold text-slate-700">
                        {role === "DOCTOR"
                          ? "Room Assignment *"
                          : role === "NURSE"
                          ? "Triage Station / Room *"
                          : role === "LAB"
                          ? "Lab Room / Counter *"
                          : role === "PHARMACIST"
                          ? "Pharmacy Counter / Window *"
                          : role === "RECEPTIONIST"
                          ? "Reception Desk / Counter *"
                          : role === "INVENTORY"
                          ? "Store / Warehouse Location *"
                          : "Care Team Office / Room *"}
                      </label>
                      <input
                        type="text"
                        placeholder={
                          role === "DOCTOR"
                            ? "e.g. Room 104"
                            : role === "NURSE"
                            ? "e.g. Triage Room 1"
                            : role === "LAB"
                            ? "e.g. Lab Counter 2"
                            : role === "PHARMACIST"
                            ? "e.g. Pharmacy Window 1"
                            : role === "RECEPTIONIST"
                            ? "e.g. Front Desk 1"
                            : role === "INVENTORY"
                            ? "e.g. Central Warehouse / Store 1"
                            : "e.g. Operations Room 3"
                        }
                        className="input text-xs"
                        value={room}
                        onChange={(e) => setRoom(e.target.value)}
                        required
                      />
                    </div>


                    <div className="space-y-1">
                      <label className="block font-bold text-slate-700">Floor Number *</label>
                      <input
                        type="text"
                        placeholder="e.g. Floor 2 / Ground Floor"
                        className="input text-xs"
                        value={floor}
                        onChange={(e) => setFloor(e.target.value)}
                        required
                      />
                    </div>
                  </div>

                  <div className="grid gap-3 sm:grid-cols-2">
                    {role === "DOCTOR" ? (
                      <div className="space-y-1">
                        <label className="block font-bold text-slate-700">OPD Consultation Fee (₹)</label>
                        <input
                          type="number"
                          min="0"
                          placeholder="500"
                          className="input text-xs"
                          value={fee}
                          onChange={(e) => setFee(e.target.value)}
                        />
                      </div>
                    ) : (
                      <div className="space-y-1">
                        <label className="block font-bold text-[var(--dim)]">OPD Consultation Fee</label>
                        <input
                          type="text"
                          className="input text-xs cursor-not-allowed opacity-60"
                          value="N/A (Staff Desk)"
                          disabled
                        />
                      </div>
                    )}

                    <div className="space-y-1">
                      <label className="block font-bold text-slate-700">Security Login PIN *</label>
                      <input
                        type="text"
                        pattern="[0-9A-Za-z]{4,8}"
                        placeholder="4-8 characters (e.g. 1234)"
                        className="input text-xs font-mono font-bold text-sky-400"
                        value={pin}
                        onChange={(e) => setPin(e.target.value)}
                        required
                      />
                    </div>
                  </div>

                  {errorMsg && (
                    <div className="p-2.5 rounded-xl border border-red-500/20 bg-red-500/5 text-red-400 flex items-center gap-1.5 animate-in fade-in duration-200">
                      <ShieldAlert size={14} className="shrink-0" />
                      <span>{errorMsg}</span>
                    </div>
                  )}

                  {successMsg && (
                    <div className="p-2.5 rounded-xl border border-emerald-500/20 bg-emerald-500/5 text-emerald-400 flex items-center gap-1.5 animate-in fade-in duration-200">
                      <BadgeCheck size={14} className="shrink-0" />
                      <span>{successMsg}</span>
                    </div>
                  )}

                  <div className="flex gap-2.5 mt-2">
                    {editingDoctorId && (
                      <button
                        type="button"
                        onClick={handleCancelEdit}
                        className="btn ghost font-bold py-2 flex-1 text-center"
                      >
                        Cancel
                      </button>
                    )}
                    <button
                      type="submit"
                      disabled={submitting}
                      className="btn font-bold py-2 flex-[2] text-center"
                      style={{
                        background: editingDoctorId
                          ? "linear-gradient(135deg, #f59e0b, #d97706)"
                          : "linear-gradient(135deg, #1a4fb4, #003966)",
                        color: "white",
                        border: "none",
                      }}
                    >
                      {submitting
                        ? "Saving..."
                        : editingDoctorId
                        ? "Save Changes"
                        : role === "DOCTOR"
                        ? "Register Doctor"
                        : role === "NURSE"
                        ? "Register Nurse"
                        : role === "LAB"
                        ? "Register Lab Technician"
                        : role === "PHARMACIST"
                        ? "Register Pharmacist"
                        : role === "RECEPTIONIST"
                        ? "Register Receptionist"
                        : role === "INVENTORY"
                        ? "Register Inventory Staff"
                        : "Register Care Team Member"}
                    </button>

                  </div>
                </form>
              </Card>
            </>
          )}

          {/* Roster & Slots Scheduler */}
          {schedulingDoctor && (
            <>
              <SectionTitle plain>Roster Settings</SectionTitle>
              <Card className="space-y-4 relative overflow-hidden animate-in fade-in slide-in-from-bottom-2 duration-200" style={{ background: "radial-gradient(150px 50px at 0% 0%, rgba(37,100,207,0.06), transparent)" }}>
                <div className="flex items-center justify-between mb-2">
                  <div className="flex items-center gap-1.5">
                    <Calendar className="text-[var(--cyan)]" size={16} />
                    <span className="font-extrabold text-[12px] text-[var(--cyan)] uppercase tracking-wider"> Roster &amp; Slots</span>
                  </div>
                  <button type="button" onClick={() => setSchedulingDoctor(null)} className="text-[10px] font-bold text-slate-400 hover:text-slate-900 flex items-center gap-0.5">
                    <X size={10} /> Close
                  </button>
                </div>

                <div className="pb-1.5 border-b border-slate-200">
                  <h4 className="font-extrabold text-[14px] text-slate-900">{schedulingDoctor.name}</h4>
                  <p className="text-[11px] text-[var(--muted)]">{schedulingDoctor.specialty} · {schedulingDoctor.room}</p>
                </div>

                <form onSubmit={handleSaveRoster} className="space-y-4 text-xs">
                  <div className="space-y-3 max-h-[300px] overflow-y-auto pr-1">
                    {DAYS_OF_WEEK.map((dayName, idx) => {
                      const dayState = scheduleDays[idx] || { active: false, start: "09:00", end: "13:00", duration: "15" };
                      return (
                        <div key={idx} className={`p-2.5 rounded-xl border transition ${dayState.active ? "border-slate-200 bg-white/[0.01]" : "border-transparent opacity-50"}`}>
                          <div className="flex items-center justify-between mb-1.5">
                            <label className="flex items-center gap-2 font-bold text-slate-800 cursor-pointer">
                              <input
                                type="checkbox"
                                checked={dayState.active}
                                onChange={() => handleDayToggle(idx)}
                                className="w-3.5 h-3.5 accent-[var(--cyan)] rounded"
                              />
                              {dayName}
                            </label>
                          </div>

                          {dayState.active && (
                            <div className="mt-2 grid gap-2 sm:grid-cols-[1fr_1fr_80px]">
                              <div>
                                <span className="block text-[10px] text-[var(--dim)] mb-0.5">Start</span>
                                <input
                                  type="time"
                                  value={dayState.start}
                                  onChange={(e) => handleTimeChange(idx, "start", e.target.value)}
                                  className="input !py-0.5 !px-1.5 text-[11px] font-bold"
                                />
                              </div>
                              <div>
                                <span className="block text-[10px] text-[var(--dim)] mb-0.5">End</span>
                                <input
                                  type="time"
                                  value={dayState.end}
                                  onChange={(e) => handleTimeChange(idx, "end", e.target.value)}
                                  className="input !py-0.5 !px-1.5 text-[11px] font-bold"
                                />
                              </div>
                              <div>
                                <span className="block text-[10px] text-[var(--dim)] mb-0.5">Slot</span>
                                <select
                                  value={dayState.duration}
                                  onChange={(e) => handleTimeChange(idx, "duration", e.target.value)}
                                  className="input !py-0.5 !px-1 text-[11px]"
                                >
                                  <option value="10">10m</option>
                                  <option value="15">15m</option>
                                  <option value="20">20m</option>
                                  <option value="30">30m</option>
                                  <option value="45">45m</option>
                                </select>
                              </div>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>

                  {errorMsg && (
                    <div className="p-2.5 rounded-xl border border-red-500/20 bg-red-500/5 text-red-400 flex items-center gap-1.5">
                      <ShieldAlert size={14} />
                      <span>{errorMsg}</span>
                    </div>
                  )}

                  <div className="flex gap-2.5">
                    <button
                      type="button"
                      onClick={() => setSchedulingDoctor(null)}
                      className="btn ghost font-bold py-2 flex-1 text-center"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={submitting}
                      className="btn font-bold py-2 flex-[2] text-center"
                      style={{ background: "linear-gradient(135deg, var(--cyan), #14213d)", color: "white", border: "none" }}
                    >
                      {submitting ? "Saving..." : "Save Roster"}
                    </button>
                  </div>
                </form>
              </Card>
            </>
          )}
        </div>

        {/* Doctor & Staff Directory List */}
        <div className="space-y-4">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <SectionTitle plain>Clinical &amp; Staff Directory</SectionTitle>
            <span className="text-[11px] text-[var(--muted)]">
              Total staff registered: <b className="text-slate-900 font-bold">{totalCount}</b>
            </span>
          </div>

          <Card className="min-h-[400px] space-y-4">
            {/* Top Role Selector Filter Bar */}
            <div className="flex flex-wrap items-center gap-1.5 p-1 rounded-xl bg-slate-100 border border-slate-200">
              {[
                { id: "ALL", label: "All Staff", count: totalCount, icon: Users },
                { id: "DOCTOR", label: "Doctors", count: doctorCount, icon: Stethoscope },
                { id: "NURSE", label: "Nurses", count: nurseCount, icon: User },
                { id: "LAB", label: "Lab Technicians", count: labCount, icon: FlaskConical },
                { id: "PHARMACIST", label: "Pharmacists", count: pharmacistCount, icon: Pill },
                { id: "RECEPTIONIST", label: "Receptionists", count: receptionistCount, icon: ClipboardList },
                { id: "CARE_TEAM", label: "Care Team", count: careTeamCount, icon: Users },
                { id: "INVENTORY", label: "Inventory", count: inventoryCount, icon: Boxes },
              ].map((tab) => {

                const isActive = directoryRoleFilter === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setDirectoryRoleFilter(tab.id as any)}
                    className={`flex items-center gap-2 rounded-lg px-3 py-1.5 text-xs font-bold transition ${
                      isActive
                        ? "bg-[#0078d4] text-white-force border border-[#0078d4] shadow-sm"
                        : "text-slate-600 hover:text-slate-900 hover:bg-white border border-transparent"
                    }`}
                  >
                    <tab.icon size={13} className={isActive ? "text-white" : "opacity-70"} />
                    <span>{tab.label}</span>
                    <span
                      className={`rounded-full px-1.5 py-0.5 text-[10px] font-mono leading-none ${
                        isActive
                          ? "bg-white/20 text-white font-bold"
                          : "bg-slate-200 text-slate-600"
                      }`}
                    >
                      {tab.count}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Search Input Bar */}
            <div className="flex items-center gap-2">
              <div className="relative flex-1">
                <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--dim)]" />
                <input
                  type="search"
                  className="input w-full !pl-9 text-xs"
                  placeholder={`Search ${directoryRoleFilter === "ALL" ? "all staff" : directoryRoleFilter.toLowerCase() + "s"} by name, specialty, room or floor...`}
                  value={directorySearch}
                  onChange={(event) => setDirectorySearch(event.target.value)}
                />
              </div>
              <button type="button" className="btn ghost inline-flex items-center gap-1.5 text-xs" onClick={() => setDirectorySearch(directorySearch.trim())}>
                <Search size={13} /> Search
              </button>
            </div>
            {isLoading ? (
              <div className="text-center py-12 text-xs text-[var(--dim)]">Loading staff records...</div>
            ) : !doctors?.length ? (
              <Empty>No staff registered in the system yet.</Empty>
            ) : !filteredDoctors?.length ? (
              <Empty>No staff match “{directorySearch}”.</Empty>
            ) : (
              <div className="overflow-x-auto text-[12px]">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 text-[10px] uppercase tracking-wider text-[var(--dim)] font-bold">
                      <th className="pb-3">Staff Member</th>
                      <th className="pb-3">Role / Specialty</th>
                      <th className="pb-3">Room / Location</th>
                      <th className="pb-3 text-right">OPD Fee</th>
                      <th className="pb-3 text-center">Login PIN</th>
                      <th className="pb-3 text-center">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredDoctors.map((d: any) => {
                      const isDoctor = d.role === "DOCTOR" || !d.role;
                      const isNurse = d.role === "NURSE";
                      const isLab = d.role === "LAB";
                      const isPharmacist = d.role === "PHARMACIST";
                      const isReceptionist = d.role === "RECEPTIONIST";
                      const isCareTeam = d.role === "CARE_TEAM";
                      const isInventory = d.role === "INVENTORY";

                      return (
                        <tr
                          key={d.doctor_id}
                          className={`border-b border-slate-200 last:border-0 hover:bg-white/[0.01] transition-colors ${
                            editingDoctorId === d.doctor_id || schedulingDoctor?.doctor_id === d.doctor_id
                              ? "bg-white/[0.02]"
                              : ""
                          }`}
                        >
                          <td className="py-3.5 flex items-center gap-2">
                            <div
                              className={`w-7 h-7 rounded-full flex items-center justify-center font-extrabold text-[11px] ${
                                isDoctor
                                   ? "bg-sky-600/10 border border-sky-600/25 text-sky-500"
                                   : isNurse
                                   ? "bg-rose-500/10 border border-rose-500/25 text-rose-400"
                                   : isLab
                                   ? "bg-cyan-500/10 border border-cyan-500/25 text-cyan-400"
                                   : isPharmacist
                                   ? "bg-purple-500/10 border border-purple-500/25 text-purple-400"
                                   : isInventory
                                   ? "bg-amber-500/10 border border-amber-500/25 text-amber-400"
                                   : "bg-teal-500/10 border border-teal-500/25 text-teal-400"
                              }`}
                            >
                              {d.name.split(" ").slice(-1)[0][0]}
                            </div>
                            <div>
                              <div className="font-bold text-slate-800 flex items-center gap-1.5">
                                {d.name}
                                {isNurse && <Tag tone="blue">Nurse</Tag>}
                                {isLab && <Tag tone="violet">Lab Tech</Tag>}
                                {isPharmacist && <Tag tone="amber">Pharmacist</Tag>}
                                {isReceptionist && <Tag tone="green">Reception</Tag>}
                                {isCareTeam && <Tag tone="sky">Care Team</Tag>}
                                {isInventory && <Tag tone="orange">Inventory</Tag>}
                              </div>
                              <div className="text-[10px] text-[var(--muted)]">{d.experience_years} years exp</div>
                            </div>
                          </td>
                          <td className="py-3.5 text-slate-700">
                            <span className="flex items-center gap-1">
                              {isDoctor && <Stethoscope size={13} className="text-emerald-400" />}
                              {isNurse && <User size={13} className="text-rose-400" />}
                              {isLab && <FlaskConical size={13} className="text-cyan-400" />}
                              {isPharmacist && <Pill size={13} className="text-purple-400" />}
                              {isReceptionist && <ClipboardList size={13} className="text-teal-400" />}
                              {isCareTeam && <Users size={13} className="text-sky-400" />}
                              {isInventory && <Boxes size={13} className="text-amber-400" />}
                              {d.specialty}
                            </span>
                          </td>

                          <td className="py-3.5 text-slate-700">
                            <div>{d.room}</div>
                            <div className="text-[10px] text-[var(--muted)]">{d.floor}</div>
                          </td>
                          <td className="py-3.5 text-right font-mono font-bold text-slate-800">
                            {isDoctor ? `₹${d.opd_fee}` : "N/A"}
                          </td>
                          <td className="py-3.5 text-center font-mono font-bold text-sky-500">
                            {d.access_pin}
                          </td>
                          <td className="py-3.5 text-center">
                            <div className="flex gap-2 justify-center">
                              <button
                                onClick={() => handleStartEdit(d)}
                                className="btn ghost !py-1 !px-2 text-[10.5px] font-bold inline-flex items-center gap-0.5 text-slate-700 hover:text-slate-900"
                              >
                                <Edit size={10.5} /> Profile
                              </button>
                              {isDoctor && (
                                <button
                                  onClick={() => handleOpenRoster(d)}
                                  className="btn ghost !py-1 !px-2 text-[10.5px] font-bold inline-flex items-center gap-0.5 text-[var(--cyan)] hover:text-sky-400"
                                >
                                  <Calendar size={10.5} /> Roster
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => handleRemoveDoctor(d)}
                                disabled={removingDoctorId === d.doctor_id}
                                className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-rose-500/25 bg-rose-500/10 text-rose-400 transition-colors hover:border-rose-400/40 hover:bg-rose-500/20 hover:text-rose-300 disabled:cursor-not-allowed disabled:opacity-50"
                                aria-label={`Remove ${d.name}`}
                                title={removingDoctorId === d.doctor_id ? "Removing practitioner" : `Remove ${d.name}`}
                              >
                                <Trash2 size={13} />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </Card>
        </div>

      </div>
      )}
    </div>
  );
}
