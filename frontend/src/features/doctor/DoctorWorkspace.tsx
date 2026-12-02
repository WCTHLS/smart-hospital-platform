import { useEffect, useRef, useState, Fragment } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useSearchParams } from "react-router-dom";
import {
  FileText, Share2, Mic, FlaskConical, Pill, ArrowLeft, Sparkles, History,
  Stethoscope, User, ShieldAlert, Phone, ChevronDown, ChevronUp, CheckCircle2,
  Plus, AlertTriangle, ExternalLink, ScanLine, MoreHorizontal, UserCheck,
  Activity, Clock, BookOpen, HeartPulse, ShieldCheck, Download, Filter, Eye,
  PlusCircle, RefreshCw, ClipboardList, Send, PhoneCall, CheckSquare, Building2, HardDrive, MapPin, Settings, Printer
} from "lucide-react";
import { api, ApiError } from "../../lib/api";
import { useJourney } from "../../lib/store";
import { LiveDot, Tag } from "../../components/ui";
import { getOsSession } from "../os/osSession";

import DoctorQueue from "./components/DoctorQueue";
import AmbientSoap from "./components/AmbientSoap";
import OrdersAndLabs from "./components/OrdersAndLabs";
import Prescription from "./components/Prescription";
import WorkspaceAssistant, { AssistantButton } from "../../components/WorkspaceAssistant";
import Modal from "../../components/Modal";
import CopilotSidepane from "./components/CopilotSidepane";

import LabWorkspace from "../lab/LabWorkspace";
import RadiologyWorkspace from "../radiology/RadiologyWorkspace";
import PharmacyWorkspace from "../pharmacy/PharmacyWorkspace";
import CareTeamWorkspace from "../careteam/CareTeamWorkspace";

const NEW_TABS = [
  { id: "timeline", label: "Timeline" },
  { id: "overview", label: "Overview" },
  { id: "vitals", label: "Vitals" },
  { id: "labs", label: "Labs" },
  { id: "imaging", label: "Imaging" },
  { id: "medications", label: "Medications" },
  { id: "procedures", label: "Procedures" },
  { id: "documents", label: "Documents" },
  { id: "care_plan", label: "Care Plan" },
  { id: "encounters", label: "Encounters" },
  { id: "notes", label: "Notes" },
] as const;

// White and black themed card class
const cardClass = "min-w-0 rounded-2xl border border-black/[0.08] bg-white p-4 text-slate-800 shadow-[0_2px_12px_rgba(0,0,0,0.02)]";

/* --------------------------------------------------------- Helper sub-components --- */
function LocalPill({ tone, children }: { tone: string; children: React.ReactNode }) {
  return (
    <span
      className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-extrabold border"
      style={{
        backgroundColor: `${tone}10`,
        color: tone,
        borderColor: `${tone}25`
      }}
    >
      {children}
    </span>
  );
}

function PanelHead({ title, action, onAction }: { title: string; action?: string; onAction?: () => void }) {
  return (
    <div className="mb-2 flex items-center justify-between pb-1 border-b border-black/[0.04]">
      <h3 className="text-sm font-extrabold text-[#0c3b63]">{title}</h3>
      {action && (
        <button type="button" onClick={onAction} className="text-xs font-bold text-[#0078d4] hover:underline">
          {action}
        </button>
      )}
    </div>
  );
}

function HistoricalVisitDropdown({ encounter }: { encounter: any }) {
  const [open, setOpen] = useState(false);

  const { data: details, isLoading } = useQuery({
    queryKey: ["encounter-details", encounter.encounter_id],
    queryFn: () => api.encounter(encounter.encounter_id),
    enabled: open,
  });

  return (
    <div className="border border-black/[0.06] rounded-xl transition bg-white" style={{ background: open ? "#fff" : "#fafafa" }}>
      <button
        onClick={() => setOpen(!open)}
        className="w-full text-left p-3 flex items-center justify-between text-xs font-semibold hover:bg-black/[0.02] rounded-xl transition animate-none"
      >
        <div className="truncate flex items-center gap-2">
          <span className="text-slate-800 font-extrabold">{encounter.date || encounter.arrival?.slice(0, 10)}</span>
          <span className="text-slate-400">·</span>
          <span className="text-slate-500 font-bold">{encounter.visit_type || encounter.department}</span>
        </div>
        <span className="text-[#0078d4] font-bold text-sm ml-2">
          {open ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
        </span>
      </button>

      {open && (
        <div className="p-3.5 border-t border-black/[0.06] space-y-3.5 text-xs leading-relaxed text-slate-600">
          {isLoading ? (
            <div className="text-center py-2 text-slate-400 font-medium">Retrieving raw EMR records...</div>
          ) : details ? (
            <>
              {/* Vitals */}
              {details.vitals ? (
                <div>
                  <div className="font-bold text-xs uppercase tracking-wider text-slate-400 mb-1">Vitals:</div>
                  <div className="grid grid-cols-2 gap-2 text-xs sm:grid-cols-3">
                    <div className="bg-white border border-black/[0.04] p-1.5 rounded-lg text-center"><small className="text-slate-400 font-semibold">BP</small><br /><b className="text-slate-800">{details.vitals.bp}</b></div>
                    <div className="bg-white border border-black/[0.04] p-1.5 rounded-lg text-center"><small className="text-slate-400 font-semibold">SpO₂</small><br /><b className="text-slate-800">{details.vitals.spo2}%</b></div>
                    <div className="bg-white border border-black/[0.04] p-1.5 rounded-lg text-center"><small className="text-slate-400 font-semibold">Temp</small><br /><b className="text-slate-800">{details.vitals.temperature}°F</b></div>
                  </div>
                </div>
              ) : (
                <div>
                  <div className="font-bold text-xs uppercase tracking-wider text-slate-400 mb-0.5">Vitals:</div>
                  <span className="text-slate-400 italic">No vitals captured.</span>
                </div>
              )}

              {/* Diagnosed Conditions */}
              {details.note?.icd10_codes?.length > 0 && (
                <div>
                  <div className="font-bold text-xs uppercase tracking-wider text-slate-400 mb-1">Diagnosed Condition(s):</div>
                  <div className="flex flex-wrap gap-1.5 mb-2">
                    {details.note.icd10_codes.map((icd: any) => (
                      <span key={icd.code} className="text-xs bg-rose-500/10 text-rose-600 font-extrabold px-2.5 py-0.5 rounded-xl border border-rose-500/20">
                        ⚠ {icd.label} ({icd.code})
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {/* SOAP Note Text */}
              {details.note ? (
                <div>
                  <div className="font-bold text-xs uppercase tracking-wider text-slate-400 mb-1">Clinical Note (SOAP):</div>
                  <div className="p-3 rounded-xl bg-white border border-black/[0.04] text-xs whitespace-pre-line text-slate-600">
                    {details.note.final_text}
                  </div>
                </div>
              ) : (
                <div>
                  <div className="font-bold text-xs uppercase tracking-wider text-slate-400 mb-0.5">Clinical Note (SOAP):</div>
                  <span className="text-slate-400 italic">Not documented or pending.</span>
                </div>
              )}
            </>
          ) : <div className="text-center py-2 text-slate-400 font-medium">Failed to load details.</div>}
        </div>
      )}
    </div>
  );
}

export default function DoctorWorkspace() {
  const qc = useQueryClient();
  const journey = useJourney();
  const [assistantOpen, setAssistantOpen] = useState(false);
  const [chartActionsOpen, setChartActionsOpen] = useState(false);
  const [tab, setTab] = useState<string>("timeline");

  const [sel, setSel] = useState<string[]>([]);
  const [suggestions, setSuggestions] = useState<any[]>([]);
  const [loadingSuggestions, setLoadingSuggestions] = useState(false);
  const [imagingPreview, setImagingPreview] = useState<{
    uri: string;
    title: string;
    labOrderId?: string;
    summary?: string | null;
    notes?: string | null;
  } | null>(null);
  const [analyzingStudyId, setAnalyzingStudyId] = useState<string | null>(null);

  // Hoisted prescription state
  const [rxItems, setRxItems] = useState<any[]>([]);
  const [cds, setCds] = useState<any>(null);
  const [rxId, setRxId] = useState<string | null>(null);
  const [rxBusy, setRxBusy] = useState(false);
  const [rxAccept, setRxAccept] = useState(false);
  const [rxOverride, setRxOverride] = useState(false);
  const [rxDone, setRxDone] = useState<any>(null);
  const [rxErr, setRxErr] = useState<string | null>(null);
  const [showHistoryModal, setShowHistoryModal] = useState(false);
  const [discharging, setDischarging] = useState(false);
  const [selectedDoc, setSelectedDoc] = useState<any>(null);

  // Active consultation notes & advice state
  const [adviceNotes, setAdviceNotes] = useState("");
  const [notesDirty, setNotesDirty] = useState(false);
  const [savingNotes, setSavingNotes] = useState(false);
  const [notesSuccess, setNotesSuccess] = useState(false);

  // AI summary trigger state
  const [generatingSummary, setGeneratingSummary] = useState(false);
  const [busy, setBusy] = useState(false);

  const [searchParams, setSearchParams] = useSearchParams();
  const view = searchParams.get("view");
  const chartHeadingRef = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (view !== "patient360" || !journey.encounterId || !chartHeadingRef.current) return;
    chartHeadingRef.current.focus({ preventScroll: true });
    window.scrollTo({ top: 0, behavior: "instant" });
  }, [view, journey.encounterId]);
  const osSession = getOsSession();
  const isReadOnlyRole = Boolean(osSession?.role && osSession.role !== "DOCTOR");

  // Load Doctor Queue for dropdown patient switcher (Doctors only)
  const selectedDoctorId = isReadOnlyRole ? "" : (localStorage.getItem("selected_doctor_id") || "");
  const { data: queue } = useQuery({
    queryKey: ["doctor-queue", selectedDoctorId],
    queryFn: () => api.doctorEncounters(selectedDoctorId),
    enabled: !!selectedDoctorId,
    refetchInterval: 5000,
  });

  const { data: encDetails } = useQuery({
    queryKey: ["encounter-details", journey.encounterId],
    queryFn: () => api.encounter(journey.encounterId!),
    enabled: !!journey.encounterId,
  });

  // Fetch full Patient 360 profile data
  const { data: p360Data, refetch: refetchP360, error: p360Error } = useQuery({
    queryKey: ["p360", journey.patientId],
    queryFn: () => api.patient360(journey.patientId!),
    enabled: !!journey.patientId,
    refetchInterval: 5000,
    retry: false,
  });

  const isConsentRequired = p360Error instanceof ApiError && p360Error.status === 403;

  // Initialize consultation notes only when encounter changes or notes are unmodified
  useEffect(() => {
    setNotesDirty(false);
    setNotesSuccess(false);
    setAdviceNotes("");
  }, [journey.encounterId]);

  useEffect(() => {
    if (!notesDirty && encDetails?.notes !== undefined && encDetails?.notes !== null) {
      setAdviceNotes(encDetails.notes);
    }
  }, [encDetails?.encounter_id, encDetails?.notes, notesDirty]);

  const autoSuggestedEncRef = useRef<string | null>(null);

  const toggleTest = async (t: string) => {
    if (sel.includes(t)) return;
    setSel((s) => (s.includes(t) ? s : [...s, t]));
    try {
      if (journey.encounterId) {
        await api.createLabOrders(journey.encounterId, [t], journey.doctorName);
        qc.invalidateQueries({ queryKey: ["lab", journey.encounterId] });
      }
    } catch (e) {
      console.error("Failed to add copilot suggested order:", e);
    }
  };

  async function runCds(items: any[]) {
    setRxBusy(true);
    setRxDone(null);
    setRxErr(null);
    try {
      const payloadItems = items.map((it) => ({
        drug_name: it.drug_name,
        dose: it.dose,
        frequency: it.frequency,
        duration_days: it.duration_days ? parseInt(String(it.duration_days), 10) : null,
        instructions: it.instructions || null,
      }));
      const r = await api.createRx({ encounter_id: journey.encounterId!, items: payloadItems });
      setCds(r.result);
      setRxId(r.rx_id);
    } finally {
      setRxBusy(false);
    }
  }

  async function approve() {
    if (!rxId) return;
    setRxBusy(true);
    setRxErr(null);
    try {
      const r = await api.approveRx(rxId, { approved_by: journey.doctorName || "Attending Doctor", accept_substitutions: rxAccept, override_warnings: rxOverride });
      setRxDone(r);
      void refetchP360();
    } catch (e) {
      if (e instanceof ApiError && e.status === 409) {
        setRxErr("Blocked by CDS — resolve the allergy conflict, accept a substitution, or override warning.");
        setCds((e.detail as any)?.cds?.result || cds);
      }
    } finally {
      setRxBusy(false);
    }
  }

  async function approveNoMeds() {
    setRxBusy(true);
    setRxErr(null);
    setRxDone(null);
    try {
      const draft = await api.createRx({ encounter_id: journey.encounterId! });
      const r = await api.approveRx(draft.rx_id, { approved_by: journey.doctorName || "Attending Doctor", accept_substitutions: false, override_warnings: false });
      setRxDone(r);
      void refetchP360();
    } catch (e: any) {
      setRxErr(e.message || "Failed to e-sign empty prescription");
    } finally {
      setRxBusy(false);
    }
  }

  async function getSuggestions(encounterId: string) {
    setLoadingSuggestions(true);
    try {
      const r = await api.suggestLabOrders(encounterId);
      setSuggestions(r);
    } catch (e) {
      console.error(e);
    } finally {
      setLoadingSuggestions(false);
    }
  }

  useEffect(() => {
    if (
      journey.encounterId &&
      !isReadOnlyRole &&
      !isConsentRequired &&
      autoSuggestedEncRef.current !== journey.encounterId
    ) {
      autoSuggestedEncRef.current = journey.encounterId;
      void getSuggestions(journey.encounterId);
    }
  }, [journey.encounterId, isReadOnlyRole, isConsentRequired]);

  const handleSelectPatient = (enc: any) => {
    setChartActionsOpen(false);
    autoSuggestedEncRef.current = null;
    setSel([]);
    setSuggestions([]);
    setRxItems([]);
    setCds(null);
    setRxId(null);
    setRxBusy(false);
    setRxAccept(false);
    setRxOverride(false);
    setRxDone(null);
    setRxErr(null);
    setTab("timeline");
    setSearchParams({ view: "patient360" });
    const complaint = enc.triage?.chief_complaint || enc.reason || enc.patient_original_reason || enc.notes || null;
    journey.set({
      patientId: enc.patient.patient_id,
      encounterId: enc.encounter_id,
      patientName: enc.patient.name,
      token: enc.token?.number || null,
      department: enc.visit_type || null,
      chiefComplaint: complaint,
      doctorName: enc._doctorName || null,
    });
  };

  const [directDischarging, setDirectDischarging] = useState(false);

  const handleResetJourney = () => {
    autoSuggestedEncRef.current = null;
    setSel([]);
    setSuggestions([]);
    journey.reset();
    if (view === "patient360") {
      const next = new URLSearchParams(searchParams);
      next.delete("view");
      setSearchParams(next, { replace: true });
    }
  };

  const handleDirectDischarge = async () => {
    if (!journey.encounterId) return;
    const confirmed = window.confirm(
      "Complete consultation and discharge this patient now? Confirm all prescriptions and diagnostic orders are finalized."
    );
    if (!confirmed) return;
    setDirectDischarging(true);
    try {
      await api.discharge(journey.encounterId);
      await qc.invalidateQueries({ queryKey: ["doctor-queue"] });
      alert("Encounter finalized and patient discharged successfully.");
      handleResetJourney();
    } catch (err: any) {
      alert(err?.message || "Failed to discharge patient.");
    } finally {
      setDirectDischarging(false);
    }
  };

  const handleHoldForLabs = async () => {
    if (!journey.encounterId) return;
    setBusy(true);
    try {
      await api.holdForLabs(journey.encounterId);
      await qc.invalidateQueries({ queryKey: ["doctor-queue"] });
      await qc.invalidateQueries({ queryKey: ["encounter-details", journey.encounterId] });
      handleResetJourney();
    } catch (err: any) {
      alert(err?.message || "Failed to hold encounter for lab results.");
    } finally {
      setBusy(false);
    }
  };

  const handleBackToQueue = () => {
    handleResetJourney();
  };

  const handleSaveNotes = async () => {
    if (!journey.encounterId) return;
    setSavingNotes(true);
    setNotesSuccess(false);
    try {
      const res = await api.updateEncounterNotes(journey.encounterId, adviceNotes);
      if (res && res.notes !== undefined) {
        setAdviceNotes(res.notes || "");
      }
      setNotesDirty(false);
      setNotesSuccess(true);
      await qc.invalidateQueries({ queryKey: ["encounter-details", journey.encounterId] });
    } catch (err) {
      console.error(err);
      alert("Failed to save consultation notes.");
    } finally {
      setSavingNotes(false);
    }
  };

  const handleGenerateSummary = async () => {
    if (!journey.patientId) return;
    setGeneratingSummary(true);
    try {
      await api.generateSummary(journey.patientId);
      qc.invalidateQueries({ queryKey: ["p360", journey.patientId] });
    } catch (err) {
      console.error(err);
      alert("Failed to generate AI summary.");
    } finally {
      setGeneratingSummary(false);
    }
  };

  const handlePrintOpdCaseSheet = () => {
    const win = window.open("", "_blank", "width=840,height=920");
    if (!win) {
      alert("Please allow pop-ups in your browser to print the OPD Rx & Case Sheet.");
      return;
    }
    const esc = (v: unknown) =>
      String(v ?? "—")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;");
    const vitals = p360Data?.latest_vitals || encDetails?.triage;
    const weight = Number(vitals?.weight_kg);
    const heightM = Number(vitals?.height_cm) / 100;
    const bmiVal = weight > 0 && heightM > 0 ? (weight / (heightM * heightM)).toFixed(1) : null;
    const medsList = rxItems.length > 0
      ? rxItems.map((m) => `<tr><td>${esc(m.drug)}</td><td>${esc(m.dose)}</td><td>${esc(m.freq)}</td><td>${esc(m.days)} days</td></tr>`).join("")
      : activeMedications.length > 0
        ? activeMedications.map((m: any) => `<tr><td>${esc(m.drug_name)}</td><td>${esc(m.dosage || m.dose || "As directed")}</td><td>—</td><td>—</td></tr>`).join("")
        : `<tr><td colspan="4" style="color:#64748b;">No medications prescribed in this session.</td></tr>`;
    const labsList = sel.length > 0 ? sel.map((t) => `<li>${esc(t)}</li>`).join("") : `<li>None ordered during this session</li>`;
    win.document.write(`<!DOCTYPE html>
<html>
<head>
  <title>OPD Case Sheet & Rx - ${esc(journey.patientName)}</title>
  <style>
    body { font-family: "Segoe UI", Arial, sans-serif; color: #0f172a; margin: 28px; line-height: 1.45; }
    .hdr { border-bottom: 2px solid #0c3b63; padding-bottom: 12px; margin-bottom: 16px; display: flex; justify-content: space-between; align-items: flex-end; }
    .title { font-size: 20px; font-weight: 800; color: #0c3b63; }
    .sub { font-size: 12px; color: #475569; }
    .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 10px 18px; background: #f8fafc; border: 1px solid #cbd5e1; border-radius: 8px; padding: 12px; font-size: 12.5px; margin-bottom: 16px; }
    h3 { font-size: 13px; text-transform: uppercase; letter-spacing: 0.05em; color: #0c3b63; border-bottom: 1px solid #e2e8f0; padding-bottom: 4px; margin: 16px 0 8px; }
    table { width: 100%; border-collapse: collapse; font-size: 12.5px; }
    th, td { border: 1px solid #cbd5e1; padding: 6px 8px; text-align: left; }
    th { background: #f1f5f9; font-weight: 700; }
    .box { border: 1px solid #e2e8f0; border-radius: 8px; padding: 10px 12px; font-size: 12.5px; white-space: pre-wrap; }
    .sign { margin-top: 38px; display: flex; justify-content: space-between; font-size: 12px; color: #334155; }
    @media print { body { margin: 14px; } }
  </style>
</head>
<body>
  <div class="hdr">
    <div>
      <div class="title">CLINIQ SMART HOSPITAL — OPD CASE SHEET &amp; Rx</div>
      <div class="sub">Consulting Physician: ${esc(journey.doctorName || osSession?.name || "Attending Doctor")}</div>
    </div>
    <div class="sub" style="text-align:right;">
      <div><b>Date:</b> ${esc(new Date().toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" }))}</div>
      <div><b>MRN:</b> ${esc(encDetails?.patient?.mrn || "—")}</div>
    </div>
  </div>

  <div class="grid">
    <div><b>Patient Name:</b> ${esc(journey.patientName)}</div>
    <div><b>Age / Gender:</b> ${esc(encDetails?.patient?.age != null ? `${encDetails.patient.age} Y` : "—")} / ${esc(encDetails?.patient?.gender || "—")}</div>
    <div><b>Mobile:</b> ${esc(p360Data?.patient?.mobile || "—")}</div>
    <div><b>Allergies:</b> ${esc(allergyText.length > 0 ? allergyText.join(", ") : "None recorded")}</div>
    <div style="grid-column: span 2;"><b>Chief Complaint:</b> ${esc(activeChiefComplaint)}</div>
  </div>

  <h3>Triage Vitals</h3>
  <div class="grid">
    <div><b>BP:</b> ${esc(vitals?.bp || "—")}</div>
    <div><b>Pulse / HR:</b> ${esc(vitals?.heart_rate ? `${vitals.heart_rate} bpm` : "—")}</div>
    <div><b>SpO₂:</b> ${esc(vitals?.spo2 ? `${vitals.spo2}%` : "—")}</div>
    <div><b>Temp:</b> ${esc(vitals?.temperature ? `${vitals.temperature} °F` : "—")}</div>
    <div><b>Weight / Height:</b> ${esc(vitals?.weight_kg ? `${vitals.weight_kg} kg` : "—")} / ${esc(vitals?.height_cm ? `${vitals.height_cm} cm` : "—")}</div>
    <div><b>BMI:</b> ${esc(bmiVal ? `${bmiVal} kg/m²` : "—")}</div>
  </div>

  <h3>Rx — Prescribed Medications</h3>
  <table>
    <thead><tr><th>Medicine</th><th>Dosage</th><th>Frequency</th><th>Duration</th></tr></thead>
    <tbody>${medsList}</tbody>
  </table>

  <h3>Investigations Ordered</h3>
  <ul style="font-size:12.5px; margin: 4px 0 12px 18px;">${labsList}</ul>

  <h3>Clinical Advice &amp; Follow-Up</h3>
  <div class="box">${esc(adviceNotes?.trim() || "Follow prescribed regimen and report if symptoms worsen.")}</div>

  <div class="sign">
    <div>Generated via CliniQ Smart Hospital OPD</div>
    <div style="text-align:right; border-top: 1px solid #64748b; padding-top: 4px; min-width: 210px;">
      <b>${esc(journey.doctorName || osSession?.name || "Consulting Physician")}</b><br/>
      Signature &amp; Medical Reg. No.
    </div>
  </div>
</body>
</html>`);
    win.document.close();
    win.focus();
    setTimeout(() => win.print(), 250);
  };

  // Moved patient selection check below global view routing to allow direct global workspace rendering

  // Formatting variables
  const allergyText = p360Data?.allergies?.map((a: any) => a.substance) ?? [];
  const activeProblems = p360Data?.issues ?? [];
  const activeMedications = p360Data?.medications ?? [];
  const recentLabs = p360Data?.recent_results?.filter((r: any) => r.category !== "RADIOLOGY") ?? [];
  const recentImaging = p360Data?.recent_results?.filter((r: any) => r.category === "RADIOLOGY") ?? [];

  const activeChiefComplaint =
    encDetails?.triage?.chief_complaint ||
    encDetails?.patient_original_reason ||
    encDetails?.appointment?.reason ||
    journey.chiefComplaint ||
    p360Data?.all_appointments?.find((a: any) => a.reason)?.reason ||
    p360Data?.encounters?.find((e: any) => e.encounter_id === journey.encounterId && e.reason)?.reason ||
    p360Data?.doctor_notes_by_appointment?.[0]?.triage?.chief_complaint ||
    (encDetails?.notes && !encDetails.notes.startsWith("parent:") ? encDetails.notes : null) ||
    "Routine clinical review";

  // Global views routing
  if (view === "care-team") {
    return <CareTeamWorkspace readOnly={true} />;
  }
  if (view === "labs") {
    return <LabWorkspace />;
  }
  if (view === "radiology") {
    return <RadiologyWorkspace />;
  }
  if (view === "pharmacy") {
    return <PharmacyWorkspace />;
  }

  // Patient selected verification check
  if (!journey.encounterId || !journey.patientId) {
    return <DoctorQueue onSelectPatient={handleSelectPatient} />;
  }

  const buildTimelineEvents = () => {
    const events: any[] = [];

    // 1. Add Encounters (Admission / Check-in)
    if (p360Data?.encounters) {
      p360Data.encounters.forEach((e: any) => {
        const timestamp = e.arrival_ts ? new Date(e.arrival_ts) : null;
        if (!timestamp) return;

        events.push({
          id: `enc-${e.encounter_id}`,
          timestamp,
          stageRank: 2,
          title: e.visit_type === "LAB" ? "Lab Check-in" : "Patient Admission",
          status: e.status === "DISCHARGED" || e.status === "COMPLETED" ? "Completed" : "Active",
          statusColor: e.status === "DISCHARGED" || e.status === "COMPLETED" ? "#16a34a" : "#0078d4",
          icon: e.visit_type === "LAB" ? FlaskConical : User,
          colorClass: e.visit_type === "LAB" ? "bg-amber-600/10 text-amber-600 border-amber-600/25" : "bg-[#16a34a]/10 text-[#16a34a] border border-[#16a34a]/25",
          content: (
            <div className="space-y-1">
              <span>
                Checked in to <b>{e.department || "General"} Department</b> (Reason: {e.reason || "Consultation / Test"}).
              </span>
              {e.triage_note && (
                <div className="text-xs text-slate-700 bg-sky-50/80 border border-sky-200/70 rounded-lg px-2.5 py-1.5 mt-1">
                  <b>Nurse Triage Note:</b> {e.triage_note}
                </div>
              )}
            </div>
          ),
        });
      });
    }

    // 2. Add Lab Results / Updates
    if (p360Data?.recent_results) {
      const groupedOrders: Record<string, any> = {};
      p360Data.recent_results.forEach((r: any) => {
        if (!groupedOrders[r.lab_order_id]) {
          groupedOrders[r.lab_order_id] = {
            test: r.test,
            category: r.category,
            date: r.date,
            resulted_ts: r.resulted_ts,
            analytes: [],
            flag: r.flag,
          };
        }
        groupedOrders[r.lab_order_id].analytes.push(r);
        if (r.flag !== "N") groupedOrders[r.lab_order_id].flag = r.flag;
      });

      Object.entries(groupedOrders).forEach(([orderId, order]: [string, any]) => {
        const timestamp = order.resulted_ts ? new Date(order.resulted_ts) : null;
        if (!timestamp) return;

        const isRadiology = order.category === "RADIOLOGY";
        const isAbnormal = order.flag && order.flag !== "N";

        events.push({
          id: `result-${orderId}`,
          timestamp,
          stageRank: 6,
          title: isRadiology ? "Imaging Report Signed" : "Laboratory Findings Updated",
          status: isAbnormal ? "Abnormal" : "Completed",
          statusColor: isAbnormal ? "#CA5010" : "#16a34a",
          icon: isRadiology ? ScanLine : FlaskConical,
          colorClass: isRadiology ? "bg-indigo-600/10 text-indigo-600 border-indigo-600/25" : "bg-sky-600/10 text-sky-600 border-sky-600/25",
          content: (
            <div className="space-y-1 mt-0.5">
              <div>Test: <b>{order.test}</b></div>
              {order.analytes.map((a: any, idx: number) => {
                if (a.analyte === "Lab Findings" || a.analyte === "Findings Class") {
                  return (
                    <div key={idx} className="text-slate-500 font-semibold text-xs leading-relaxed">
                      <b>Notes:</b> {a.value}
                    </div>
                  );
                }
                return (
                  <div key={idx} className="text-xs">
                    • {a.analyte}: <b>{a.value} {a.unit}</b> {a.flag !== "N" ? `(${a.flag})` : ""}
                  </div>
                );
              })}
            </div>
          ),
        });
      });
    }

    // 3. Add Prescriptions
    if (p360Data?.medications) {
      p360Data.medications.forEach((m: any) => {
        const timestamp = m.created_ts ? new Date(m.created_ts) : null;
        if (!timestamp) return;

        events.push({
          id: `med-timeline-${m.medication_id}`,
          timestamp,
          stageRank: 5,
          title: "Prescription Authorized",
          status: m.status === "ACTIVE" ? "E-Signed" : "Cancelled",
          statusColor: m.status === "ACTIVE" ? "#16a34a" : "#D13438",
          icon: Pill,
          colorClass: "bg-emerald-600/10 text-emerald-600 border border-emerald-600/25",
          content: (
            <span>
              E-Signed: <b>{m.drug_name} {m.dosage}</b>
            </span>
          ),
        });
      });
    }

    // Sort by timestamp and clinical stage order
    events.sort((a, b) => {
      const diff = b.timestamp.getTime() - a.timestamp.getTime();
      if (Math.abs(diff) > 60000) return diff;
      return (b.stageRank || 0) - (a.stageRank || 0);
    });

    return events;
  };

  const timelineEvents = buildTimelineEvents();

  const riskLevel = p360Data?.riskLevel;
  const riskColor = riskLevel === "High" ? "#D13438" : riskLevel === "Moderate" ? "#9a3412" : riskLevel === "Low" ? "#166534" : "#475569";
  const visitStatus = encDetails?.status?.toUpperCase();
  const isCompletedVisit = visitStatus === "COMPLETED" || visitStatus === "DISCHARGED";
  const initials = (journey.patientName || "?")
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase())
    .join("") || "?";

  // Table styles
  const th = "border-b border-black/[0.08] pb-2 text-xs font-extrabold uppercase tracking-wider text-slate-400";
  const cellHead = "pb-2 pr-3";

  return (
    <div className="space-y-4" >

      {/* -------------------------------------------------- Clinical workspace */}
      <div className="grid min-w-0 grid-cols-1 gap-4 2xl:grid-cols-[minmax(0,1fr)_320px]">

        {/* Left: Patient 360 Grid */}
        <div className="space-y-4 min-w-0">

          <div className="text-left">
            <div className={`${cardClass} text-left shadow-[0_4px_16px_rgba(0,0,0,0.015)]`}>

              {/* Read-Only RBAC Banner */}
              {isReadOnlyRole && (
                <div className="mb-3 rounded-xl border border-sky-200 bg-sky-50/70 px-3.5 py-2 text-xs font-bold text-[#0c3b63] flex items-center justify-between gap-2">
                  <span className="flex items-center gap-2">
                    <Eye size={14} className="text-[#0078d4] shrink-0" />
                    Read-Only Chart View ({osSession?.name || "Clinical Staff"} · {osSession?.roleLabel || osSession?.role || "Nurse"}) — Editing is restricted to Triage Workspace.
                  </span>
                </div>
              )}

              {/* Title Header Row with Actions */}
              <div className="mb-4 flex min-w-0 flex-col gap-2 border-b border-slate-200 pb-3">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 ref={chartHeadingRef} tabIndex={-1} className="text-xl font-semibold text-slate-900">Patient 360 – Clinical Workspace</h2>
                  <span
                    className="flex items-center gap-1 rounded-full px-2 py-0.5 text-xs/none font-extrabold border"
                    style={{
                      color: riskColor,
                      backgroundColor: `${riskColor}15`,
                      borderColor: `${riskColor}40`,
                    }}
                  >
                    {riskLevel ? <><AlertTriangle size={12} aria-hidden="true" /> {riskLevel} risk</> : "Risk not recorded"}
                  </span>
                  {isCompletedVisit && <Tag tone="green">Completed visit</Tag>}
                </div>
                <div className="flex min-w-0 flex-wrap items-center gap-2">
                  {!isConsentRequired && <AssistantButton title={isReadOnlyRole ? "Chart snapshot" : "Clinical Copilot"} onClick={() => setAssistantOpen(true)} />}
                  <button
                    type="button"
                    onClick={handleBackToQueue}
                    className="min-h-11 border border-slate-200 bg-white px-3 text-sm font-semibold text-slate-700 rounded-lg hover:bg-slate-50 flex items-center gap-1 transition shadow-[0_1px_2px_rgba(0,0,0,0.02)]"
                  >
                    <ArrowLeft size={11} className="text-slate-450" /> Back to queue
                  </button>
                  <button type="button" aria-controls="patient-chart-actions" aria-expanded={chartActionsOpen} onClick={() => setChartActionsOpen((open) => !open)} className="btn ghost min-h-11 lg:hidden">
                    Chart actions <ChevronDown size={15} aria-hidden="true" />
                  </button>
                </div>
                <div id="patient-chart-actions" className={`${chartActionsOpen ? "flex" : "hidden"} min-w-0 flex-wrap items-center gap-2 lg:flex`}>
                  <button
                    type="button"
                    onClick={handlePrintOpdCaseSheet}
                    className="flex items-center min-h-11 gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-sm font-semibold hover:bg-slate-50 text-[#0c3b63] transition shadow-[0_1px_2px_rgba(0,0,0,0.02)]"
                    title="Print Indian OPD Case Sheet & Prescription"
                  >
                    <Printer size={13} className="text-[#0078d4]" /> Print OPD Rx
                  </button>
                  {!isReadOnlyRole && !isConsentRequired && visitStatus && !isCompletedVisit && (
                    <>
                      <button
                        type="button"
                        disabled={directDischarging}
                        onClick={handleDirectDischarge}
                        className="min-h-11 bg-emerald-700 hover:bg-emerald-800 text-white-force text-sm font-semibold px-3 rounded-lg flex items-center gap-1.5 transition shadow-xs disabled:opacity-50 cursor-pointer"
                        title="Finalize consultation and discharge patient"
                      >
                        <CheckCircle2 size={12} /> {directDischarging ? "Discharging..." : "Complete & Discharge"}
                      </button>
                    </>
                  )}

                  <button
                    type="button"
                    onClick={() => setShowHistoryModal(true)}
                    className="min-h-11 border border-slate-200 bg-white px-3 text-sm font-semibold text-slate-700 rounded-lg hover:bg-slate-50 flex items-center gap-1 transition shadow-[0_1px_2px_rgba(0,0,0,0.02)]"
                  >
                    <History size={11} className="text-slate-450" /> Audit Log
                  </button>
                  {!isConsentRequired && (
                    <select
                      aria-label="Switch patient"
                      value={journey.encounterId || ""}
                      onChange={(e) => {
                        const enc = queue?.find((x: any) => x.encounter_id === e.target.value);
                        if (enc) handleSelectPatient(enc);
                      }}
                      className="min-h-11 w-full min-w-0 sm:w-52 cursor-pointer truncate rounded-lg border border-slate-300 bg-white px-2 text-sm text-slate-700 focus:border-blue-500"
                    >
                      <option value="" disabled>Switch patient...</option>
                      {journey.encounterId && !queue?.some((enc: any) => enc.encounter_id === journey.encounterId) && (
                        <option value={journey.encounterId}>{journey.patientName}</option>
                      )}
                      {queue?.map((enc: any) => {
                        return (
                          <option key={enc.encounter_id} value={enc.encounter_id}>
                            {enc.patient.name} {enc.token?.number ? `· Token ${enc.token.number}` : ""}
                          </option>
                        );
                      })}
                    </select>
                  )}
                </div>
              </div>

              {isConsentRequired ? (
                <div className="my-8 flex flex-col items-center justify-center p-8 text-center rounded-2xl border border-rose-500/20 bg-rose-500/5 max-w-xl mx-auto space-y-4">
                  <div className="grid h-12 w-12 place-items-center rounded-full bg-rose-500/10 text-rose-600">
                    <ShieldAlert size={24} className="animate-pulse" />
                  </div>
                  <div className="space-y-2">
                    <h3 className="text-md font-extrabold text-slate-800">🔐 Consent Required to Access Record</h3>
                    <p className="text-xs text-slate-500 max-w-sm mx-auto leading-relaxed">
                      Under hospital security protocols and patient privacy rules, you must capture active patient consent before accessing Protected Health Information (PHI).
                    </p>
                  </div>
                  {isReadOnlyRole ? (
                    <div className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-bold text-amber-800">
                      Read-only session: Only the consulting physician can capture consent &amp; unlock full EMR records.
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={async () => {
                        setBusy(true);
                        try {
                          await api.consent(journey.patientId!);
                          void refetchP360();
                        } catch (err) {
                          console.error(err);
                          alert("Failed to capture patient consent.");
                        } finally {
                          setBusy(false);
                        }
                      }}
                      disabled={busy}
                      className="bg-[#0078d4] hover:bg-[#0078d4]/90 text-white-force font-extrabold text-xs py-2 px-4 rounded-lg shadow-lg cursor-pointer inline-flex items-center gap-1.5 transition"
                    >
                      {busy ? "Capturing..." : "Capture Consent & Unlock EMR"}
                    </button>
                  )}
                </div>
              ) : (
                <>
                  <div className="mb-4 min-w-0 lg:hidden">
                    <p className="break-words text-lg font-semibold text-slate-900">{journey.patientName}</p>
                    <p className="mt-0.5 break-words text-sm text-slate-600">
                      {[encDetails?.patient?.mrn && `MRN ${encDetails.patient.mrn}`, journey.token && `Token ${journey.token}`].filter(Boolean).join(" | ")}
                    </p>
                    {allergyText.length > 0 && (
                      <p className="mt-2 break-words rounded-lg bg-rose-50 px-2.5 py-1.5 text-sm text-rose-800">
                        <span className="font-semibold">Allergies</span> · {allergyText.join(", ")}
                      </p>
                    )}
                  </div>

                  <nav aria-label="Chart sections" className="mb-4 min-w-0 border-b border-slate-200 pb-4 lg:pb-2">
                    <div className="mb-2 text-sm font-semibold text-slate-800 lg:hidden">Chart sections</div>
                    <div className="grid grid-cols-3 gap-1.5 sm:grid-cols-4 lg:flex lg:flex-wrap">
                      {NEW_TABS.map((section) => (
                        <button
                          key={section.id}
                          type="button"
                          aria-pressed={tab === section.id}
                          aria-controls="patient-chart-section"
                          onClick={() => setTab(section.id)}
                          className={`min-h-11 min-w-0 rounded-lg border px-1 py-1 text-xs font-semibold transition-colors min-[360px]:text-sm lg:px-2.5 ${tab === section.id
                            ? "border-[#005daa] bg-[#005daa] text-white"
                            : "border-slate-200 bg-white text-slate-700 hover:border-blue-300 hover:bg-blue-50"}`}
                        >
                          {section.label}
                        </button>
                      ))}
                    </div>
                  </nav>

                  {/* Demographics details + AI Summary Grid */}
                  <div className={`${tab === "overview" ? "grid" : "hidden lg:grid"} min-w-0 grid-cols-1 gap-4 border-b border-slate-200 pb-4 xl:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]`}>

                    {/* Left Column: Demographics Details Box */}
                    <div className="flex min-w-0 items-start gap-3 text-left">
                      <div className="hidden h-14 w-14 shrink-0 place-items-center lg:grid rounded-2xl border border-black/[0.06] bg-slate-50 text-lg font-semibold text-[#005daa] shadow-inner">
                        {initials}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="min-w-0 space-y-2">
                          <h3 className="hidden break-words text-xl font-semibold text-slate-900 lg:block">{journey.patientName}</h3>


                        </div>

                        <div className="mt-2 break-words text-sm text-slate-700">
                          {[
                            encDetails?.patient?.age != null ? `${encDetails.patient.age} Y` : null,
                            encDetails?.patient?.gender || null,
                            encDetails?.patient?.mrn ? `MRN: ${encDetails.patient.mrn}` : null,
                          ].filter(Boolean).join(" · ")}
                        </div>

                        <div className="mt-1 break-words text-sm text-slate-600">
                          Phone: {p360Data?.patient?.mobile || "No Mobile"}
                        </div>

                        {/* Chief Complaint / Reason for Visit Banner */}
                        <div className="mt-3 min-w-0 rounded-xl border border-sky-200 bg-sky-50 p-3">
                          <div className="flex items-center gap-1.5 text-sm font-semibold text-[#005daa]">
                            <Activity size={13} className="text-[#0078d4]" />
                            <span>Reason for visit</span>
                          </div>
                          <div className="mt-1 break-words text-base font-medium text-slate-900">
                            "{activeChiefComplaint}"
                          </div>
                          {(encDetails?.triage?.nurse_notes || encDetails?.triage?.symptom_summary) && (
                            <div className="mt-1.5 break-words rounded-lg bg-white/80 border border-sky-200/80 px-2.5 py-1.5 text-sm text-slate-800">
                              <b className="text-[#005daa]">Nurse Triage Note:</b> {encDetails.triage.nurse_notes || encDetails.triage.symptom_summary}
                            </div>
                          )}
                        </div>

                        {/* Core variables sub-grid */}
                        <div className="mt-3 grid grid-cols-1 gap-3 min-[380px]:grid-cols-2 border-t border-black/[0.04] pt-3">
                          <div>
                            <div className="text-xs font-extrabold uppercase tracking-wider text-slate-400">Blood Group</div>
                            <div className="text-sm font-bold text-slate-700 mt-0.5">{p360Data?.patient?.blood_group || "Not Recorded"}</div>
                          </div>
                          <div>
                            <div className="text-xs font-extrabold uppercase tracking-wider text-slate-400">Allergies</div>
                            <div className="mt-0.5 break-words text-sm font-semibold text-slate-700">{allergyText.length > 0 ? allergyText.join(", ") : "Status not recorded"}</div>
                          </div>
                          <div>
                            <div className="text-xs font-extrabold uppercase tracking-wider text-slate-400">Insurance</div>
                            <div className="text-sm font-bold text-slate-700 mt-0.5 break-words">{p360Data?.patient?.insurance_provider || "Not Recorded"}</div>
                          </div>
                          <div>
                            <div className="text-xs font-extrabold uppercase tracking-wider text-slate-400">Department</div>
                            <div className="text-sm font-bold text-slate-700 mt-0.5">{encDetails?.department || journey.department || "OPD"}</div>
                            <div className="text-xs text-[#0078d4] font-bold">{encDetails?.visit_type || "Consultation"}</div>
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* Right Column: AI Patient Summary Box */}
                    <div className="min-w-0 rounded-xl border border-[#0078d4]/15 bg-[#0078d4]/5 p-3 flex flex-col justify-between text-left">
                      <div>
                        <div className="mb-1.5 flex items-center justify-between pb-1 border-b border-[#0078d4]/10">
                          <span className="flex items-center gap-1.5 text-sm font-bold text-[#0a5aa8]"><Sparkles size={13} /> AI Patient Summary</span>
                          {!isReadOnlyRole && (
                            <button onClick={handleGenerateSummary} disabled={generatingSummary} className="text-xs text-[#0078d4] font-bold">
                              {generatingSummary ? "..." : "Refresh"}
                            </button>
                          )}
                        </div>
                        <p className="break-words text-sm text-slate-700">
                          {p360Data?.ai_summary?.result?.summary || "Summary has not been generated for this patient yet. Click Refresh."}
                        </p>
                      </div>
                      <div className="mt-2.5 grid grid-cols-2 gap-2">
                        <div className="rounded-lg bg-white/70 p-2 border border-black/[0.03]">
                          <div className="text-xs font-extrabold uppercase tracking-wider text-slate-400">Clinical Risk</div>
                          <div className="text-sm font-bold mt-0.5" style={{ color: riskColor }}>{riskLevel ?? "Not recorded"}</div>
                        </div>
                        <div className="rounded-lg bg-white/70 p-2 border border-black/[0.03]">
                          <div className="text-xs font-extrabold uppercase tracking-wider text-slate-400">Abnormal Results</div>
                          <div className="text-sm font-bold text-slate-800 mt-0.5">{p360Data?.abnormalLabs ?? "Not recorded"}</div>
                        </div>
                      </div>
                    </div>

                  </div>

                  <div id="patient-chart-section" className="mt-4 min-w-0">
                    {/* TIMELINE TAB */}
                    {tab === "timeline" && (
                      <div className="space-y-4 animate-in fade-in duration-200 text-left">
                        <div className="flex items-center justify-between pb-1 border-b border-black/[0.04]">
                          <h4 className="text-base font-extrabold text-[#0c3b63]">Clinical Timeline &amp; Events</h4>
                        </div>

                        <div className="max-h-[380px] overflow-y-auto pr-1.5 space-y-4 mt-2 custom-scrollbar">
                          {timelineEvents.map((ev: any) => (
                            <div key={ev.id} className="flex gap-3">
                              <div className="flex w-14 shrink-0 flex-col items-end pt-1.5 text-right text-xs font-bold text-slate-400">
                                <div>{ev.timestamp.toLocaleDateString([], { day: '2-digit', month: 'short', year: 'numeric' })}</div>
                                <div>{ev.timestamp.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</div>
                              </div>
                              <div className="flex flex-col items-center">
                                <span className={`grid h-6 w-6 place-items-center rounded-full ${ev.colorClass}`}>
                                  <ev.icon size={12} />
                                </span>
                                <span className="w-px flex-1 bg-black/[0.08] my-1" />
                              </div>
                              <div className={`${cardClass} p-3 flex-1`}>
                                <div className="flex justify-between items-center">
                                  <span className="text-sm font-extrabold text-slate-700">{ev.title}</span>
                                  <LocalPill tone={ev.statusColor}>{ev.status}</LocalPill>
                                </div>
                                <p className="mt-1 text-sm text-slate-500 font-semibold leading-normal">
                                  {ev.content}
                                </p>
                              </div>
                            </div>
                          ))}
                          {timelineEvents.length === 0 && (
                            <div className="text-center py-6 text-slate-400 font-semibold italic">No timeline events recorded.</div>
                          )}
                        </div>
                      </div>
                    )}

                    {/* OVERVIEW TAB */}
                    {tab === "overview" && (
                      <div className="space-y-4 animate-in fade-in duration-200 text-left">

                        {/* Upper Row: Problems, Vitals, Medications */}
                        <div className="grid min-w-0 grid-cols-1 gap-4 sm:grid-cols-2 2xl:grid-cols-3">

                          {/* Current Problems */}
                          <div className={`${cardClass}`}>
                            <PanelHead title="Current Problems" action="View All" onAction={() => setTab("care_plan")} />
                            <div className="mb-2.5 rounded-lg border border-sky-200 bg-sky-50/70 p-2.5">
                              <div className="text-xs font-black uppercase tracking-wider text-[#0078d4]">Presenting Acute Complaint</div>
                              <div className="text-sm font-extrabold text-slate-850 mt-0.5">
                                "{activeChiefComplaint}"
                              </div>
                            </div>
                            <div className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-1">Chronic Co-morbidities</div>
                            <ol className="space-y-1.5 text-xs font-semibold text-slate-600">
                              {activeProblems.map((p: any, i: number) => (
                                <li key={i} className="flex justify-between items-center">
                                  <span>{i + 1}. {p.issue_name}</span>
                                  {i === 0 && <LocalPill tone="#0078d4">Primary</LocalPill>}
                                </li>
                              ))}
                              {activeProblems.length === 0 && <li className="text-slate-400 italic text-xs">No chronic co-morbidities recorded.</li>}
                            </ol>
                          </div>

                          {/* Recent Vitals */}
                          <div className={`${cardClass}`}>
                            <PanelHead title="Recent Vitals" action="View Trends" onAction={() => setTab("vitals")} />
                            <div className="space-y-2">
                              {(() => {
                                const w = Number(p360Data?.latest_vitals?.weight_kg);
                                const hm = Number(p360Data?.latest_vitals?.height_cm) / 100;
                                const bmi = w > 0 && hm > 0 ? (w / (hm * hm)).toFixed(1) : null;
                                return [
                                  { label: "BP", value: p360Data?.latest_vitals?.bp || "—" },
                                  { label: "HR", value: p360Data?.latest_vitals?.heart_rate ? `${p360Data.latest_vitals.heart_rate} bpm` : "—" },
                                  { label: "SpO₂", value: p360Data?.latest_vitals?.spo2 ? `${p360Data.latest_vitals.spo2}%` : "—" },
                                  { label: "Temp", value: p360Data?.latest_vitals?.temperature ? `${p360Data.latest_vitals.temperature}°F` : "—" },
                                  { label: "RR", value: p360Data?.latest_vitals?.respiratory_rate ? `${p360Data.latest_vitals.respiratory_rate} /min` : "—" },
                                  { label: "Wt/Ht", value: w > 0 || hm > 0 ? `${w > 0 ? `${w} kg` : "—"} / ${hm > 0 ? `${p360Data?.latest_vitals?.height_cm} cm` : "—"}` : "—" },
                                  { label: "BMI", value: bmi ? `${bmi} kg/m²` : "—" },
                                ].map((v) => (
                                  <div key={v.label} className="flex items-center justify-between text-xs font-semibold text-slate-600 border-b border-black/[0.03] last:border-b-0 pb-1 last:pb-0">
                                    <span className="text-slate-400 font-bold w-14 shrink-0">{v.label}</span>
                                    <span className="text-slate-800 font-bold text-right">{v.value}</span>
                                  </div>
                                ));
                              })()}
                            </div>
                          </div>

                          {/* Active Medications */}
                          <div className={`${cardClass}`}>
                            <PanelHead title="Active Medications" action="View All" onAction={() => setTab("medications")} />
                            <div className="space-y-1.5 text-xs text-slate-600 font-semibold">
                              {activeMedications.slice(0, 4).map((m: any, i: number) => (
                                <div key={i} className="flex justify-between items-center gap-1">
                                  <span className="truncate flex-1 font-extrabold">{m.drug_name}</span>
                                  <span className="text-slate-400 font-bold shrink-0">{m.dosage || "QD"}</span>
                                </div>
                              ))}
                              {activeMedications.length === 0 && <div className="text-slate-400 italic">No active medications.</div>}
                            </div>
                          </div>

                        </div>

                        {/* Lower Row: Latest Lab Results, Care Team */}
                        <div className="grid min-w-0 grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1.8fr)_minmax(0,1fr)]">

                          {/* Latest Lab Results */}
                          <div className={`${cardClass}`}>
                            <PanelHead title="Latest Lab Results" action="View All" onAction={() => setTab("labs")} />
                            <div className="space-y-1.5">
                              {recentLabs.slice(0, 5).map((l: any, i: number) => {
                                const isAbnormal = l.flag !== "N";
                                return (
                                  <div key={i} className="flex items-center justify-between text-xs font-semibold text-slate-600">
                                    <span className="truncate flex-1">{l.test}</span>
                                    <span className="text-slate-850 mr-2">{l.value} {l.unit}</span>
                                    <LocalPill tone={isAbnormal ? "#D13438" : "#16a34a"}>{l.flag === "N" ? "Normal" : l.flag}</LocalPill>
                                  </div>
                                );
                              })}
                              {recentLabs.length === 0 && <div className="text-xs text-slate-400 py-2 italic text-center">No lab results.</div>}
                            </div>
                          </div>

                          {/* Care Team */}
                          <div className={`${cardClass}`}>
                            <PanelHead title="Care Team" action="View All" onAction={() => setTab("timeline")} />
                            <div className="space-y-2 max-h-[140px] overflow-y-auto pr-1">
                              {p360Data?.care_team && p360Data.care_team.length > 0 ? (
                                p360Data.care_team.map((member: any, idx: number) => (
                                  <div key={member.staff_id || idx} className="flex items-center gap-2">
                                    <span className="grid h-7 w-7 shrink-0 place-items-center rounded-lg bg-[#0078d4]/10 text-xs font-bold text-[#0078d4]">
                                      {member.name ? member.name.split(" ").slice(-1)[0][0] : "C"}
                                    </span>
                                    <div className="min-w-0 flex-1">
                                      <div className="truncate text-xs font-extrabold text-slate-700">{member.name}</div>
                                      <div className="text-xs text-slate-400 font-bold truncate">{member.role_title || member.department || member.role}</div>
                                    </div>
                                    <span className="text-xs/none bg-emerald-500/10 text-emerald-600 font-extrabold px-1.5 py-0.5 rounded shrink-0">
                                      {member.badge || "Active"}
                                    </span>
                                  </div>
                                ))
                              ) : (
                                <>
                                  <div className="flex items-center gap-2">
                                    <span className="grid h-7 w-7 shrink-0 place-items-center rounded-lg bg-[#0078d4]/10 text-xs font-bold text-[#0078d4]">{journey.doctorName ? journey.doctorName.split(" ").slice(-1)[0][0] : "D"}</span>
                                    <div className="min-w-0 flex-1">
                                      <div className="truncate text-xs font-extrabold text-slate-700">{journey.doctorName || encDetails?._doctorName || "Attending Physician"}</div>
                                      <div className="text-xs text-slate-400 font-bold">Attending Physician</div>
                                    </div>
                                    <span className="text-xs/none bg-emerald-500/10 text-emerald-600 font-extrabold px-1.5 py-0.5 rounded">Active</span>
                                  </div>
                                  <div className="flex items-center gap-2">
                                    <span className="grid h-7 w-7 shrink-0 place-items-center rounded-lg bg-emerald-500/10 text-xs font-bold text-emerald-600">{encDetails?.triage?.edited_by_user ? encDetails.triage.edited_by_user.split(" ").slice(-1)[0][0] : "T"}</span>
                                    <div className="min-w-0 flex-1">
                                      <div className="truncate text-xs font-extrabold text-slate-700">{encDetails?.triage?.edited_by_user || "Triage Team"}</div>
                                      <div className="text-xs text-slate-400 font-bold">Triage Clinician</div>
                                    </div>
                                    <span className="text-xs/none bg-slate-500/10 text-slate-500 font-extrabold px-1.5 py-0.5 rounded">Intake</span>
                                  </div>
                                </>
                              )}
                            </div>
                          </div>

                        </div>

                      </div>
                    )}

                    {/* VITALS TAB */}
                    {tab === "vitals" && (
                      <div className="space-y-4 animate-in fade-in duration-200">
                        {p360Data?.latest_vitals ? (
                          <div className="grid gap-2.5 grid-cols-2 sm:grid-cols-4">
                            {(() => {
                              const w = Number(p360Data.latest_vitals.weight_kg);
                              const hm = Number(p360Data.latest_vitals.height_cm) / 100;
                              const bmi = w > 0 && hm > 0 ? (w / (hm * hm)).toFixed(1) : null;
                              return [
                                { label: "Blood Pressure", value: p360Data.latest_vitals.bp || "—", unit: "mmHg", color: "#0078d4" },
                                { label: "Heart Rate", value: p360Data.latest_vitals.heart_rate != null ? String(p360Data.latest_vitals.heart_rate) : "—", unit: "bpm", color: "#D13438" },
                                { label: "SpO₂", value: p360Data.latest_vitals.spo2 != null ? `${p360Data.latest_vitals.spo2}%` : "—", unit: "%", color: "#16a34a" },
                                { label: "Temperature", value: p360Data.latest_vitals.temperature != null ? `${p360Data.latest_vitals.temperature}°F` : "—", unit: "°F", color: "#CA5010" },
                                { label: "Resp Rate", value: p360Data.latest_vitals.respiratory_rate != null ? String(p360Data.latest_vitals.respiratory_rate) : "—", unit: "/min", color: "#8764B8" },
                                { label: "Weight", value: p360Data.latest_vitals.weight_kg != null ? String(p360Data.latest_vitals.weight_kg) : "—", unit: "kg", color: "#038387" },
                                { label: "Height", value: p360Data.latest_vitals.height_cm != null ? String(p360Data.latest_vitals.height_cm) : "—", unit: "cm", color: "#0078d4" },
                                { label: "BMI", value: bmi || "—", unit: "kg/m²", color: "#0f766e" },
                              ].map((v) => (
                                <div key={v.label} className={`${cardClass} p-3 flex flex-col justify-between min-h-[86px]`}>
                                  <div className="flex items-center justify-between text-slate-500 font-bold text-xs">{v.label}</div>
                                  <div className="mt-1 flex items-baseline gap-1">
                                    <span className="text-xl font-extrabold text-slate-800" style={{ fontVariantNumeric: "tabular-nums" }}>{v.value}</span>
                                    <span className="text-xs text-slate-400 font-semibold">{v.unit}</span>
                                  </div>
                                </div>
                              ));
                            })()}
                          </div>
                        ) : (
                          <div className={`${cardClass} text-center py-6 text-slate-400 font-semibold`}>No vitals recorded for this visit.</div>
                        )}

                        <div className={`${cardClass} p-4 text-left`}>
                          <PanelHead title="Historical Readings" />
                          <div className="overflow-x-auto">
                            <table className="w-full min-w-[520px] text-left text-xs">
                              <thead>
                                <tr className={th}>
                                  <th className={cellHead}>Date &amp; Time</th>
                                  <th className={cellHead}>BP</th>
                                  <th className={cellHead}>HR</th>
                                  <th className={cellHead}>SpO₂</th>
                                  <th className={cellHead}>Temp</th>
                                  <th className={cellHead}>RR</th>
                                  <th className={cellHead}>Weight</th>
                                  <th className={cellHead}>Height</th>
                                  <th className="pb-1.5 font-bold">Source</th>
                                </tr>
                              </thead>
                              <tbody style={{ fontVariantNumeric: "tabular-nums" }} className="divide-y divide-black/[0.04]">
                                {p360Data?.latest_vitals && (
                                  <tr className="border-t border-black/[0.05]">
                                    <td className="py-2.5 pr-3 text-slate-700 font-semibold">{p360Data.latest_vitals.captured_ts ? new Date(p360Data.latest_vitals.captured_ts).toLocaleDateString([], { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }) : "Active Visit"}</td>
                                    <td className="py-2.5 pr-3 font-bold text-slate-800">{p360Data.latest_vitals.bp || "—"}</td>
                                    <td className="py-2.5 pr-3 text-slate-600">{p360Data.latest_vitals.heart_rate || "—"}</td>
                                    <td className="py-2.5 pr-3 text-slate-600">{p360Data.latest_vitals.spo2 ? `${p360Data.latest_vitals.spo2}%` : "—"}</td>
                                    <td className="py-2.5 pr-3 text-slate-600">{p360Data.latest_vitals.temperature ? `${p360Data.latest_vitals.temperature}°F` : "—"}</td>
                                    <td className="py-2.5 pr-3 text-slate-600">{p360Data.latest_vitals.respiratory_rate || "—"}</td>
                                    <td className="py-2.5 pr-3 text-slate-600">{p360Data.latest_vitals.weight_kg ? `${p360Data.latest_vitals.weight_kg} kg` : "—"}</td>
                                    <td className="py-2.5 pr-3 text-slate-600">{p360Data.latest_vitals.height_cm ? `${p360Data.latest_vitals.height_cm} cm` : "—"}</td>
                                    <td className="py-2.5 text-slate-400 font-bold">Encounter Vitals</td>
                                  </tr>
                                )}
                              </tbody>
                            </table>
                          </div>
                        </div>
                      </div>
                    )}

                    {/* LABS TAB */}
                    {tab === "labs" && (
                      <div className="space-y-4 animate-in fade-in duration-200">
                        {isReadOnlyRole ? (
                          <div className="rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs font-bold text-slate-600">
                            Read-Only View — Placing or editing lab orders is restricted to consulting physicians.
                          </div>
                        ) : (
                          <OrdersAndLabs
                            mode="labs"
                            encounterId={journey.encounterId}
                            sel={sel}
                            setSel={setSel}
                            doctorName={journey.doctorName}
                            onHoldForLabs={handleHoldForLabs}
                            onDischarge={handleDirectDischarge}
                            discharging={directDischarging}
                            suggestions={suggestions}
                            loadingSuggestions={loadingSuggestions}
                            onGetSuggestions={() => getSuggestions(journey.encounterId!)}
                          />
                        )}

                        <div className={`${cardClass} p-4 text-left`}>
                          <PanelHead title="Collected Lab Results" />
                          <div className="overflow-x-auto">
                            <table className="w-full min-w-[640px] text-left text-xs">
                              <thead>
                                <tr className={th}>
                                  <th className={cellHead}>Test</th>
                                  <th className={cellHead}>Result</th>
                                  <th className={cellHead}>Unit</th>
                                  <th className={cellHead}>Reference Range</th>
                                  <th className={cellHead}>Status</th>
                                  <th className="pb-1.5 font-bold">Collected On</th>
                                </tr>
                              </thead>
                              <tbody style={{ fontVariantNumeric: "tabular-nums" }} className="divide-y divide-black/[0.04]">
                                {recentLabs.map((l: any, i: number) => {
                                  const isPendingReview =
                                    l.flag === "PENDING_REVIEW" ||
                                    l.result_status === "UPLOADED" ||
                                    (Boolean(l.attachment_uri) && l.value == null && !l.ai_analysis_summary);
                                  const isAbnormal = !isPendingReview && l.flag && l.flag !== "N";
                                  const tone = isPendingReview ? "#0078d4" : isAbnormal ? "#D13438" : "#16a34a";
                                  return (
                                    <tr key={i} className="border-t border-black/[0.05]">
                                      <td className="py-2.5 pr-3 font-semibold text-slate-700">{l.test}</td>
                                      <td className="py-2.5 pr-3 font-bold" style={{ color: tone }}>
                                        {isPendingReview && l.value == null ? "External File Attached" : l.value}
                                      </td>
                                      <td className="py-2.5 pr-3 text-slate-500">{l.unit || "—"}</td>
                                      <td className="py-2.5 pr-3 text-slate-500">
                                        {isPendingReview ? "Pending Doctor Review" : l.reference_range || "Normal"}
                                      </td>
                                      <td className="py-2.5 pr-3">
                                        {isPendingReview ? (
                                          <Tag tone="blue">Uploaded · Pending Review</Tag>
                                        ) : (
                                          <Tag tone={isAbnormal ? "amber" : "green"}>{l.flag === "N" ? "Normal" : l.flag}</Tag>
                                        )}
                                      </td>
                                      <td className="py-2.5 text-slate-400">{l.date}</td>
                                    </tr>
                                  );
                                })}
                                {recentLabs.length === 0 && (
                                  <tr>
                                    <td colSpan={6} className="py-6 text-center text-slate-400 font-medium italic">No lab results found.</td>
                                  </tr>
                                )}
                              </tbody>
                            </table>
                          </div>
                        </div>
                      </div>
                    )}

                    {/* IMAGING TAB */}
                    {tab === "imaging" && (
                      <div className="space-y-4 animate-in fade-in duration-200">
                        {isReadOnlyRole ? (
                          <div className="rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs font-bold text-slate-600">
                            Read-Only View — Ordering radiology studies is restricted to consulting physicians.
                          </div>
                        ) : (
                          <OrdersAndLabs
                            mode="imaging"
                            encounterId={journey.encounterId}
                            sel={sel}
                            setSel={setSel}
                            doctorName={journey.doctorName}
                            onHoldForLabs={handleHoldForLabs}
                            onDischarge={handleDirectDischarge}
                            discharging={directDischarging}
                            suggestions={suggestions}
                            loadingSuggestions={loadingSuggestions}
                            onGetSuggestions={() => getSuggestions(journey.encounterId!)}
                          />
                        )}

                        <div className="grid min-w-0 grid-cols-1 gap-3 xl:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)] text-left">
                          <div>
                            <div className="mb-2 text-xs font-bold text-slate-700">Imaging Studies ({recentImaging.length})</div>
                            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
                              {recentImaging.map((im: any, i: number) => {
                                const isPendingReview =
                                  im.flag === "PENDING_REVIEW" ||
                                  im.result_status === "UPLOADED" ||
                                  (Boolean(im.attachment_uri) && !im.ai_analysis_summary && (im.value == null || String(im.value).toLowerCase().includes("attached")));
                                const isAbn = !isPendingReview && im.flag && im.flag !== "N";
                                const imgUrl = im.attachment_uri
                                  ? `${im.attachment_uri.startsWith("http") || im.attachment_uri.startsWith("/imaging") ? im.attachment_uri : `${import.meta.env.VITE_API_BASE_URL ?? ""}${im.attachment_uri}`}`
                                  : null;
                                return (
                                  <button
                                    key={i}
                                    type="button"
                                    onClick={() => {
                                      if (imgUrl) {
                                        setImagingPreview({
                                          uri: imgUrl,
                                          title: im.attachment_name || `${im.test} — Scan Image`,
                                          labOrderId: im.lab_order_id,
                                          summary: im.ai_analysis_summary,
                                          notes: im.notes,
                                        });
                                      }
                                    }}
                                    className={`${cardClass} overflow-hidden text-left p-0 transition ${imgUrl ? "cursor-pointer hover:border-[#0078d4]/50 hover:shadow-md" : "cursor-default"}`}
                                  >
                                    {imgUrl ? (
                                      <div className="relative h-24 w-full bg-slate-900 overflow-hidden">
                                        <img
                                          src={imgUrl}
                                          alt={im.test}
                                          className="h-full w-full object-cover opacity-90 hover:scale-105 transition duration-200"
                                        />
                                        <span className="absolute bottom-1.5 right-1.5 rounded bg-black/70 px-1.5 py-0.5 text-xs/none font-bold text-white-force flex items-center gap-1">
                                          <Eye size={10} /> View Scan
                                        </span>
                                      </div>
                                    ) : (
                                      <div className="grid h-20 place-items-center bg-slate-100 text-slate-600"><ScanLine size={18} /></div>
                                    )}
                                    <div className="p-2.5 text-xs">
                                      <div className="truncate font-extrabold text-slate-800">{im.test}</div>
                                      <div className="text-xs/none text-slate-400">{im.date}</div>
                                      <div className="mt-1.5">
                                        {isPendingReview ? (
                                          <Tag tone="blue">Pending Review</Tag>
                                        ) : (
                                          <Tag tone={isAbn ? "amber" : "green"}>{isAbn ? (im.flag || "Abnormal") : "Normal"}</Tag>
                                        )}
                                      </div>
                                    </div>
                                  </button>
                                );
                              })}
                              {recentImaging.length === 0 && <div className="text-slate-400 font-medium italic py-6 col-span-full text-center">No imaging records.</div>}
                            </div>
                          </div>

                          <div className={`${cardClass} p-3 flex flex-col justify-between gap-2.5`}>
                            <div>
                              <div className="mb-1.5 flex items-center justify-between">
                                <span className="text-xs font-bold text-slate-700">{recentImaging[0]?.test || "Imaging Summary"}</span>
                                {recentImaging[0]?.attachment_uri && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setImagingPreview({
                                        uri: `${recentImaging[0].attachment_uri.startsWith("http") || recentImaging[0].attachment_uri.startsWith("/imaging") ? recentImaging[0].attachment_uri : `${import.meta.env.VITE_API_BASE_URL ?? ""}${recentImaging[0].attachment_uri}`}`,
                                        title: recentImaging[0].attachment_name || `${recentImaging[0].test} — Scan Image`,
                                        labOrderId: recentImaging[0].lab_order_id,
                                        summary: recentImaging[0].ai_analysis_summary,
                                        notes: recentImaging[0].notes,
                                      })
                                    }
                                    className="text-xs font-extrabold text-[#0078d4] hover:underline flex items-center gap-1"
                                  >
                                    <Eye size={12} /> Open Scan
                                  </button>
                                )}
                              </div>
                              <div className="mt-2 rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs leading-relaxed text-slate-700 whitespace-pre-wrap">
                                {recentImaging[0]
                                  ? recentImaging[0].ai_analysis_summary ||
                                    recentImaging[0].notes ||
                                    recentImaging[0].value ||
                                    "External scan uploaded — click Open Scan or Run Local AI Analysis to inspect."
                                  : "No radiology scan reports have been finalized for this patient yet."}
                              </div>
                            </div>

                            {recentImaging[0]?.lab_order_id && recentImaging[0]?.attachment_uri && !isReadOnlyRole && (
                              <button
                                type="button"
                                disabled={analyzingStudyId === recentImaging[0].lab_order_id}
                                onClick={async () => {
                                  setAnalyzingStudyId(recentImaging[0].lab_order_id);
                                  try {
                                    await api.localAnalyzeLabOrder(recentImaging[0].lab_order_id);
                                    await qc.invalidateQueries({ queryKey: ["p360", journey.patientId] });
                                    if (journey.encounterId) await qc.invalidateQueries({ queryKey: ["lab", journey.encounterId] });
                                    void refetchP360();
                                  } catch (err) {
                                    console.error(err);
                                  } finally {
                                    setAnalyzingStudyId(null);
                                  }
                                }}
                                className="w-full py-2 rounded-xl bg-[#0078d4] hover:bg-[#106ebe] text-white-force text-xs font-extrabold transition shadow-2xs"
                              >
                                {analyzingStudyId === recentImaging[0].lab_order_id ? "Running Local AI Analysis..." : "⚡ Analyze Latest Scan with Local AI"}
                              </button>
                            )}
                          </div>
                        </div>
                      </div>
                    )}

                    {/* MEDICATIONS TAB */}
                    {tab === "medications" && (
                      <div className="space-y-4 animate-in fade-in duration-200">
                        {isReadOnlyRole ? (
                          <div className={`${cardClass} space-y-3 text-left`}>
                            <div className="flex items-center justify-between border-b border-black/[0.05] pb-2">
                              <h4 className="font-extrabold text-slate-800 text-sm">Active Medications (Read-Only)</h4>
                              <Tag tone="blue">{activeMedications.length} active</Tag>
                            </div>
                            {activeMedications.length === 0 ? (
                              <div className="text-xs text-slate-400 italic py-4 text-center">No active medications recorded.</div>
                            ) : (
                              <div className="divide-y divide-black/[0.04] text-xs">
                                {activeMedications.map((m: any, i: number) => (
                                  <div key={i} className="py-2 flex items-center justify-between">
                                    <span className="font-bold text-slate-800">{m.drug_name}</span>
                                    <span className="text-slate-500 font-semibold">{m.dosage || m.dose || "—"}</span>
                                  </div>
                                ))}
                              </div>
                            )}
                            <div className="rounded-lg bg-slate-50 border border-slate-200 px-3 py-2 text-xs font-bold text-slate-500">
                              Prescribing &amp; CDS approval are restricted to consulting physicians.
                            </div>
                          </div>
                        ) : (
                          <Prescription
                            encounterId={journey.encounterId}
                            items={rxItems}
                            setItems={setRxItems}
                            cds={cds}
                            setCds={setCds}
                            rxId={rxId}
                            setRxId={setRxId}
                            busy={rxBusy}
                            done={rxDone}
                            setDone={setRxDone}
                            err={rxErr}
                            setErr={setRxErr}
                            runCds={runCds}
                            approveNoMeds={approveNoMeds}
                            onDischarged={handleResetJourney}
                          />
                        )}
                      </div>
                    )}

                    {/* PROCEDURES TAB */}
                    {tab === "procedures" && (
                      <div className={`${cardClass} py-8 text-center animate-in fade-in duration-200`}>
                        <div className="text-slate-400 font-semibold italic">No surgical or clinical procedures recorded during this encounter.</div>
                      </div>
                    )}

                    {/* DOCUMENTS TAB */}
                    {tab === "documents" && (
                      <div className={`${cardClass} space-y-4 animate-in fade-in duration-200`}>
                        <div className="flex justify-between items-center pb-2 border-b border-black/[0.04]">
                          <h4 className="font-extrabold text-slate-800 text-sm flex items-center gap-2">
                            <FileText size={16} className="text-[#0078d4]" /> Uploaded Patient Reports
                          </h4>
                          <Tag tone="blue">{p360Data?.documents?.length || 0} reports</Tag>
                        </div>

                        <div className="grid gap-3 sm:grid-cols-2">
                          {p360Data?.documents?.map((d: any) => (
                            <div
                              key={d.document_id}
                              onClick={() => setSelectedDoc(d)}
                              className="flex items-start gap-3 rounded-xl border border-black/[0.05] bg-white p-3 shadow-[0_2px_8px_rgba(0,0,0,0.01)] text-xs text-left cursor-pointer hover:bg-slate-50 hover:border-[#0078d4]/30 transition shadow-sm"
                            >
                              <div className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-[#0078d4]/10 text-[#0078d4]"><FileText size={16} /></div>
                              <div className="min-w-0 flex-1">
                                <div className="font-extrabold text-slate-700 leading-tight truncate">{d.title}</div>
                                <div className="mt-1 text-xs text-slate-400 font-semibold">{d.date} · {d.doc_type}</div>
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* CARE PLAN TAB */}
                    {tab === "care_plan" && (
                      <div className={`${cardClass} py-5 text-left space-y-4 animate-in fade-in duration-200`}>
                        <div className="text-sm font-extrabold text-slate-800 border-b border-black/[0.05] pb-2">Active Care Plan &amp; Follow-Up</div>
                        <div className="grid gap-3 md:grid-cols-2 text-xs">
                          <div className="rounded-xl border border-black/[0.06] bg-slate-50/70 p-3 space-y-1.5">
                            <div className="font-bold text-slate-700">Recorded Problems ({activeProblems.length})</div>
                            {activeProblems.length > 0 ? activeProblems.map((p: any, i: number) => (
                              <div key={i} className="text-slate-600">• <b>{p.problem_name || p.issue_name}</b> {p.onset_info ? `(${p.onset_info})` : ""}</div>
                            )) : <div className="text-slate-400 italic">No chronic conditions recorded.</div>}
                          </div>
                          <div className="rounded-xl border border-black/[0.06] bg-slate-50/70 p-3 space-y-1.5">
                            <div className="font-bold text-slate-700">Active Medications ({activeMedications.length})</div>
                            {activeMedications.length > 0 ? activeMedications.map((m: any, i: number) => (
                              <div key={i} className="text-slate-600">• <b>{m.drug_name}</b> {m.dosage || m.dose || ""}</div>
                            )) : <div className="text-slate-400 italic">No active medications prescribed yet.</div>}
                          </div>
                        </div>
                        <div className="rounded-xl border border-black/[0.06] bg-white p-3 text-xs">
                          <div className="font-bold text-slate-700 mb-1">Consultation Advice / Discharge Plan</div>
                          <div className="text-slate-600 whitespace-pre-wrap">
                            {adviceNotes?.trim() || p360Data?.ai_summary?.result?.summary || "No discharge or follow-up advice documented yet. Add instructions in the Notes tab."}
                          </div>
                        </div>
                      </div>
                    )}

                    {/* ENCOUNTERS TAB */}
                    {tab === "encounters" && (
                      <div className={`${cardClass} space-y-3 animate-in fade-in duration-200`}>
                        <div className="flex justify-between items-center pb-2 border-b border-black/[0.04] text-left">
                          <h4 className="font-extrabold text-slate-800 text-sm">Historical Encounters</h4>
                        </div>
                        <div className="space-y-2.5 max-h-[500px] overflow-y-auto pr-1">
                          {p360Data?.encounters?.filter((e: any) => e.encounter_id !== journey.encounterId && e.status === "DISCHARGED").map((e: any) => (
                            <HistoricalVisitDropdown key={e.encounter_id} encounter={e} />
                          ))}
                        </div>
                      </div>
                    )}

                    {/* NOTES TAB */}
                    {tab === "notes" && (
                      <div className="space-y-4 animate-in fade-in duration-200 text-left">
                        <div className={`${cardClass} space-y-3`}>
                          <PanelHead title={isReadOnlyRole ? "Consultation Advice & Notes (Read-Only)" : "Consultation Advice & Notes Editor"} />
                          {isReadOnlyRole ? (
                            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs text-slate-700 whitespace-pre-wrap">
                              {adviceNotes?.trim() || "No clinical consultation advice has been recorded for this visit yet."}
                            </div>
                          ) : (
                            <>
                              <textarea
                                className="input w-full p-3 border border-black/[0.08] bg-white rounded-xl text-xs outline-none focus:border-[#0078d4]"
                                rows={4}
                                value={adviceNotes}
                                onChange={(e) => { setAdviceNotes(e.target.value); setNotesDirty(true); setNotesSuccess(false); }}
                                placeholder="Enter active clinical advice..."
                              />
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                {notesSuccess ? (
                                  <span className="inline-flex items-center gap-1 text-xs font-bold text-emerald-700">
                                    <CheckCircle2 size={14} className="text-emerald-600" /> Consultation notes saved to encounter record.
                                  </span>
                                ) : <span />}
                                <button type="button" onClick={handleSaveNotes} disabled={savingNotes} className="bg-[#0078d4] hover:bg-[#0078d4]/90 text-white-force font-extrabold px-4 py-2 rounded-xl text-xs">
                                  {savingNotes ? "Saving..." : "Save Notes"}
                                </button>
                              </div>
                            </>
                          )}
                        </div>

                        {!isReadOnlyRole && (
                          <AmbientSoap encounterId={journey.encounterId} doctorName={journey.doctorName} />
                        )}
                      </div>
                    )}
                  </div>
                </>
              )}
            </div>

          </div>

        </div>

        {/* Right side AI Copilot Panel */}
        <WorkspaceAssistant title={isReadOnlyRole ? "Chart snapshot" : "Clinical Copilot"} open={assistantOpen} onClose={() => setAssistantOpen(false)} docked={!isConsentRequired}>
          <div className="mb-2 hidden items-center gap-2 text-base font-semibold text-slate-800 2xl:flex">
            <Sparkles size={12} className="text-[#0078d4]" /> {isReadOnlyRole ? "Patient Chart Snapshot" : "AI Copilot"}
          </div>

          {isReadOnlyRole ? (
            <div className={`${cardClass} space-y-3 text-left text-xs`}>
              <div className="flex items-center justify-between border-b border-black/[0.05] pb-2">
                <span className="font-extrabold text-slate-800">Read-Only Nursing Reference</span>
                <Tag tone="blue">READ ONLY</Tag>
              </div>
              <div className="space-y-2">
                <div className="rounded-lg bg-slate-50 border border-slate-200/80 p-2.5">
                  <div className="text-xs font-extrabold uppercase tracking-wider text-slate-400">Triage Acuity</div>
                  <div className="font-bold text-slate-800 mt-0.5">
                    {encDetails?.triage?.acuity_level ? `ESI Level ${encDetails.triage.acuity_level}` : "Awaiting Triage"}
                  </div>
                </div>
                <div className="rounded-lg bg-slate-50 border border-slate-200/80 p-2.5">
                  <div className="text-xs font-extrabold uppercase tracking-wider text-slate-400">Allergies &amp; Alerts</div>
                  <div className="font-bold text-slate-800 mt-0.5">
                    {allergyText.length > 0 ? allergyText.join(", ") : "Allergy status not recorded"}
                  </div>
                </div>
                <div className="rounded-lg bg-slate-50 border border-slate-200/80 p-2.5">
                  <div className="text-xs font-extrabold uppercase tracking-wider text-slate-400">Clinical Risk</div>
                  <div className="font-extrabold mt-0.5" style={{ color: riskColor }}>{riskLevel ?? "Not recorded"}</div>
                </div>
              </div>
              <p className="text-xs text-slate-500 leading-relaxed">
                Lab ordering, e-prescribing, clinical notes, and discharge controls are restricted to consulting physicians. Use the <b>Triage</b> workspace in navigation to update triage vitals &amp; ESI acuity.
              </p>
            </div>
          ) : (
            <CopilotSidepane
              patientId={journey.patientId}
              tab={tab}
              encounterId={journey.encounterId}
              chiefComplaint={journey.chiefComplaint}
              sel={sel}
              toggle={toggleTest}
              suggestions={suggestions}
              loadingSuggestions={loadingSuggestions}
              onGetSuggestions={() => getSuggestions(journey.encounterId!)}

              rxItems={rxItems}
              setRxItems={setRxItems}
              cds={cds}
              setCds={setCds}
              rxId={rxId}
              rxBusy={rxBusy}
              rxAccept={rxAccept}
              setRxAccept={setRxAccept}
              rxOverride={rxOverride}
              setRxOverride={setRxOverride}
              rxDone={rxDone}
              rxErr={rxErr}
              approveRx={approve}
              runCds={runCds}
            />
          )}
        </WorkspaceAssistant>
      </div>

      {/* Intake Audit History Modal */}
      {showHistoryModal && (
        <Modal title="Clinical complaint audit history" onClose={() => setShowHistoryModal(false)} className="!max-w-xl gap-3 p-4 sm:p-6">
            <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3">
              <h3 className="flex items-center gap-2 text-lg font-semibold text-slate-900">
                <History className="text-[#0078d4]" size={20} /> Clinical Complaint Audit History
              </h3>
              <button
                onClick={() => setShowHistoryModal(false)}
                className="btn ghost min-h-11"
              >
                ✕ Close
              </button>
            </div>

            <div className="min-h-0 space-y-3 overflow-y-auto pr-1 text-sm">
              <div className="p-3.5 rounded-xl bg-[#0078d4]/5 border border-[#0078d4]/10">
                <div className="font-bold text-xs text-slate-400">Current Active Clinical Complaint (Triage Assessment):</div>
                <div className="text-sm font-extrabold mt-1 text-[#0078d4]">
                  {encDetails?.triage?.chief_complaint || journey.chiefComplaint || "No complaint recorded"}
                </div>
              </div>

              <div className="space-y-2.5">
                <h4 className="font-bold text-xs uppercase tracking-wider text-slate-400">Audit Timeline & Version Edits</h4>

                {/* Patient Original Entry */}
                <div className="p-3 rounded-xl bg-white border border-black/[0.05] space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-emerald-600 flex items-center gap-1.5 text-xs">
                      👤 Patient Intake (Initial Booking)
                    </span>
                    <span className="text-xs font-bold text-slate-400">Version 1</span>
                  </div>
                  <div className="text-xs mt-1 text-slate-600">
                    <b>Entered:</b> "{encDetails?.patient_original_reason || encDetails?.notes || "Initial Intake"}"
                  </div>
                </div>

                {/* Triage & Audit Logs */}
                {encDetails?.audit_logs?.map((log: any, idx: number) => (
                  <div key={log.audit_id || idx} className="p-3 rounded-xl bg-white border border-black/[0.05] space-y-1">
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-indigo-600 flex items-center gap-1.5 text-xs">
                        {log.edited_by_role === "NURSE" ? "🩺 Nurse Triage Edit" : "👨‍⚕️ Clinician Edit"}
                      </span>
                      <span className="text-xs font-bold text-slate-400">
                        {log.created_ts ? new Date(log.created_ts).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : `Version ${idx + 2}`}
                      </span>
                    </div>
                    {log.old_value && (
                      <div className="text-xs line-through text-slate-400">
                        <b>Previous:</b> "{log.old_value}"
                      </div>
                    )}
                    <div className="text-xs font-semibold text-[#0078d4]">
                      <b>Updated To:</b> "{log.new_value}"
                    </div>
                    <div className="text-xs text-slate-400">
                      Edited by: <b>{log.edited_by_user || log.edited_by_role}</b>
                    </div>
                  </div>
                ))}

                {(!encDetails?.audit_logs || encDetails.audit_logs.length === 0) && (
                  <div className="p-4 rounded-xl text-center text-xs bg-slate-50 border border-black/[0.04] text-slate-400">
                    No triage modifications recorded for this visit. Intake complaint matches patient's initial self-reported reason.
                  </div>
                )}
              </div>
            </div>

        </Modal>
      )}

      {/* Document Preview Modal */}
      {selectedDoc && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 animate-in fade-in duration-200" onClick={() => setSelectedDoc(null)}>
          <div
            className="w-full max-w-4xl bg-white rounded-2xl shadow-2xl overflow-hidden border border-black/15 flex flex-col text-slate-800 shadow-[0_20px_40px_rgba(0,0,0,0.15)]"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div className="flex items-center justify-between border-b border-black/10 px-5 py-4 bg-slate-50">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="grid h-8 w-8 place-items-center rounded-lg bg-[#0078d4]/10 text-[#0078d4] shrink-0">
                  <FileText size={16} />
                </div>
                <div className="text-left min-w-0">
                  <h3 className="text-sm font-extrabold text-slate-800 truncate">{selectedDoc.title}</h3>
                  <p className="text-xs text-slate-400 font-bold">{selectedDoc.date} · {selectedDoc.doc_type}</p>
                </div>
              </div>
              <button
                onClick={() => setSelectedDoc(null)}
                className="border border-black/[0.08] hover:bg-slate-100 py-1 px-2.5 text-xs font-bold rounded-lg text-slate-400 transition"
              >
                ✕ Close
              </button>
            </div>

            {/* Modal Body */}
            <div className="flex-1 p-3 sm:p-4 bg-slate-100 overflow-y-auto max-h-[70vh] min-h-[280px] sm:min-h-[420px]">
              <iframe
                src={selectedDoc.uri}
                title={selectedDoc.title}
                className="w-full h-[55vh] min-h-[260px] sm:h-[550px] rounded-xl bg-white border border-black/[0.08]"
              />
            </div>

            {/* Modal Footer */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-black/10 px-4 sm:px-5 py-3.5 bg-slate-50">
              <span className="text-xs text-slate-400 font-semibold truncate">
                💡 Document URL: <a href={selectedDoc.uri} target="_blank" rel="noopener noreferrer" className="text-[#0078d4] hover:underline font-bold">{selectedDoc.uri}</a>
              </span>
              <div className="flex gap-2">
                <a
                  href={selectedDoc.uri}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="bg-[#0078d4] hover:bg-[#0078d4]/90 text-white-force font-bold text-xs py-1.5 px-4 rounded-lg inline-flex items-center gap-1.5 shadow-[0_2px_8px_rgba(0,120,212,0.15)] transition"
                >
                  Open in New Tab
                </a>
                <button
                  onClick={() => setSelectedDoc(null)}
                  className="bg-white hover:bg-slate-150 border border-black/[0.08] text-slate-650 font-bold text-xs py-1.5 px-4 rounded-lg transition"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Radiology / Uploaded Scan Viewer Lightbox Modal */}
      {imagingPreview && (
        <div
          className="fixed inset-0 z-[70] flex items-center justify-center bg-black/75 backdrop-blur-sm p-4 animate-in fade-in duration-150"
          onClick={() => setImagingPreview(null)}
        >
          <div
            className="flex max-h-[92vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-slate-700 bg-slate-950 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-3 border-b border-slate-800 px-5 py-3">
              <div className="min-w-0">
                <h3 className="truncate text-sm font-extrabold text-white-force">{imagingPreview.title}</h3>
                {imagingPreview.notes && (
                  <p className="truncate text-xs text-slate-400">{imagingPreview.notes}</p>
                )}
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <a
                  href={imagingPreview.uri}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-1 text-xs font-bold text-slate-200 hover:bg-slate-800 transition"
                >
                  Open Full File
                </a>
                <button
                  type="button"
                  onClick={() => setImagingPreview(null)}
                  className="rounded-lg bg-slate-800 px-3 py-1 text-xs font-bold text-slate-200 hover:bg-slate-700 transition"
                >
                  ✕ Close
                </button>
              </div>
            </div>

            <div className="min-h-0 flex-1 overflow-auto bg-black p-4 flex items-center justify-center">
              <img
                src={imagingPreview.uri}
                alt={imagingPreview.title}
                className="max-h-[70vh] w-auto max-w-full rounded-xl object-contain"
              />
            </div>

            {(imagingPreview.summary || (imagingPreview.labOrderId && !isReadOnlyRole)) && (
              <div className="border-t border-slate-800 bg-slate-900 px-5 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
                <div className="text-slate-200 whitespace-pre-wrap flex-1">
                  {imagingPreview.summary || "External patient image uploaded — run Local AI analysis or review clinically."}
                </div>
                {imagingPreview.labOrderId && !isReadOnlyRole && (
                  <button
                    type="button"
                    disabled={analyzingStudyId === imagingPreview.labOrderId}
                    onClick={async () => {
                      if (!imagingPreview.labOrderId) return;
                      setAnalyzingStudyId(imagingPreview.labOrderId);
                      try {
                        const res = await api.localAnalyzeLabOrder(imagingPreview.labOrderId);
                        await qc.invalidateQueries({ queryKey: ["p360", journey.patientId] });
                        if (journey.encounterId) await qc.invalidateQueries({ queryKey: ["lab", journey.encounterId] });
                        void refetchP360();
                        if (res?.analysis?.primary_finding) {
                          setImagingPreview((prev) =>
                            prev ? { ...prev, summary: `${res.analysis.primary_finding} (${res.analysis.confidence_score}%)` } : null
                          );
                        }
                      } catch (err) {
                        console.error(err);
                      } finally {
                        setAnalyzingStudyId(null);
                      }
                    }}
                    className="shrink-0 rounded-xl bg-[#0078d4] hover:bg-[#106ebe] px-4 py-2 font-extrabold text-white-force transition"
                  >
                    {analyzingStudyId === imagingPreview.labOrderId ? "Analyzing..." : "⚡ Analyze Scan with Local AI"}
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
