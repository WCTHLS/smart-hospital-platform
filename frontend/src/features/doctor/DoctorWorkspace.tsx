import { useEffect, useRef, useState, Fragment } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useSearchParams } from "react-router-dom";
import {
  FileText, Share2, Mic, FlaskConical, Pill, ArrowLeft, Sparkles, History,
  Stethoscope, User, ShieldAlert, Phone, ChevronDown, ChevronUp, CheckCircle2,
  Plus, AlertTriangle, ExternalLink, ScanLine, MoreHorizontal, UserCheck,
  Activity, Clock, BookOpen, HeartPulse, ShieldCheck, Download, Filter, Eye,
  PlusCircle, RefreshCw, ClipboardList, Send, PhoneCall, CheckSquare, Building2, HardDrive, MapPin, Settings
} from "lucide-react";
import { api, ApiError } from "../../lib/api";
import { useJourney } from "../../lib/store";
import { LiveDot, Tag } from "../../components/ui";
import { getOsSession } from "../os/osSession";

import DoctorQueue from "./components/DoctorQueue";
import AmbientSoap from "./components/AmbientSoap";
import OrdersAndLabs from "./components/OrdersAndLabs";
import Prescription from "./components/Prescription";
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
const cardClass = "rounded-2xl border border-black/[0.08] bg-white p-4 text-slate-800 shadow-[0_2px_12px_rgba(0,0,0,0.02)]";

function Spark({ color = "#0078d4", seed = "vital" }: { color?: string; seed?: string }) {
  // Generate a deterministic unique-looking sparkline path based on the value/seed
  let hash = 0;
  for (let i = 0; i < seed.length; i++) {
    hash = seed.charCodeAt(i) + ((hash << 5) - hash);
  }
  const points = [];
  const step = 8.25;
  for (let i = 0; i <= 8; i++) {
    const x = i * step;
    // Generate a smooth-looking Y value between 4 and 16 using sinusoids
    const y = Math.abs(Math.sin(hash + i) * 11) + 4.5;
    points.push(`${x.toFixed(1)},${y.toFixed(1)}`);
  }
  return (
    <svg width="66" height="20" viewBox="0 0 66 20" fill="none" className="shrink-0 mx-auto mt-1">
      <polyline
        points={points.join(" ")}
        stroke={color} strokeWidth="1.6" fill="none" strokeLinecap="round" strokeLinejoin="round" opacity="0.85"
      />
    </svg>
  );
}

/* --------------------------------------------------------- Helper sub-components --- */
function LocalPill({ tone, children }: { tone: string; children: React.ReactNode }) {
  return (
    <span
      className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-extrabold border"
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

function Bar({ pct, tone = "#0078d4" }: { pct: number; tone?: string }) {
  return (
    <div className="w-full bg-black/[0.04] h-1.5 rounded-full overflow-hidden">
      <div className="h-full rounded-full transition-all duration-300" style={{ width: `${pct}%`, backgroundColor: tone }} />
    </div>
  );
}

function FilterChip({ icon: Icon, label }: { icon?: any; label: string }) {
  return (
    <button
      type="button"
      className="flex items-center gap-1 rounded-lg border border-black/[0.08] bg-white/70 px-2.5 py-1 text-[11px] font-semibold text-slate-600 hover:bg-slate-50 transition"
    >
      {Icon && <Icon size={12} />}
      {label}
    </button>
  );
}

function PanelHead({ title, action, onAction }: { title: string; action?: string; onAction?: () => void }) {
  return (
    <div className="mb-2 flex items-center justify-between pb-1 border-b border-black/[0.04]">
      <h3 className="text-[12.5px] font-extrabold text-[#0c3b63]">{title}</h3>
      {action && (
        <button type="button" onClick={onAction} className="text-[11px] font-bold text-[#0078d4] hover:underline">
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
        <span className="text-[#0078d4] font-bold text-[13px] ml-2">
          {open ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
        </span>
      </button>

      {open && (
        <div className="p-3.5 border-t border-black/[0.06] space-y-3.5 text-[11.5px] leading-relaxed text-slate-600">
          {isLoading ? (
            <div className="text-center py-2 text-slate-400 font-medium">Retrieving raw EMR records...</div>
          ) : details ? (
            <>
              {/* Vitals */}
              {details.vitals ? (
                <div>
                  <div className="font-bold text-[10px] uppercase tracking-wider text-slate-400 mb-1">Vitals:</div>
                  <div className="grid grid-cols-2 gap-2 text-[10.5px] sm:grid-cols-3">
                    <div className="bg-white border border-black/[0.04] p-1.5 rounded-lg text-center"><small className="text-slate-400 font-semibold">BP</small><br /><b className="text-slate-800">{details.vitals.bp}</b></div>
                    <div className="bg-white border border-black/[0.04] p-1.5 rounded-lg text-center"><small className="text-slate-400 font-semibold">SpO₂</small><br /><b className="text-slate-800">{details.vitals.spo2}%</b></div>
                    <div className="bg-white border border-black/[0.04] p-1.5 rounded-lg text-center"><small className="text-slate-400 font-semibold">Temp</small><br /><b className="text-slate-800">{details.vitals.temperature}°F</b></div>
                  </div>
                </div>
              ) : (
                <div>
                  <div className="font-bold text-[10px] uppercase tracking-wider text-slate-400 mb-0.5">Vitals:</div>
                  <span className="text-slate-400 italic">No vitals captured.</span>
                </div>
              )}

              {/* Diagnosed Conditions */}
              {details.note?.icd10_codes?.length > 0 && (
                <div>
                  <div className="font-bold text-[10px] uppercase tracking-wider text-slate-400 mb-1">Diagnosed Condition(s):</div>
                  <div className="flex flex-wrap gap-1.5 mb-2">
                    {details.note.icd10_codes.map((icd: any) => (
                      <span key={icd.code} className="text-[10px] bg-rose-500/10 text-rose-600 font-extrabold px-2.5 py-0.5 rounded-xl border border-rose-500/20">
                        ⚠ {icd.label} ({icd.code})
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {/* SOAP Note Text */}
              {details.note ? (
                <div>
                  <div className="font-bold text-[10px] uppercase tracking-wider text-slate-400 mb-1">Clinical Note (SOAP):</div>
                  <div className="p-3 rounded-xl bg-white border border-black/[0.04] text-[11px] whitespace-pre-line text-slate-600">
                    {details.note.final_text}
                  </div>
                </div>
              ) : (
                <div>
                  <div className="font-bold text-[10px] uppercase tracking-wider text-slate-400 mb-0.5">Clinical Note (SOAP):</div>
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
  const [savingNotes, setSavingNotes] = useState(false);
  const [notesSuccess, setNotesSuccess] = useState(false);

  // Add chronic problem state
  const [newIssueName, setNewIssueName] = useState("");
  const [newIssueOnset, setNewIssueOnset] = useState("");
  const [addingIssue, setAddingIssue] = useState(false);

  // AI summary trigger state
  const [generatingSummary, setGeneratingSummary] = useState(false);
  const [busy, setBusy] = useState(false);

  // Checklist tasks status
  const [task1Checked, setTask1Checked] = useState(false);
  const [task2Checked, setTask2Checked] = useState(false);
  const [task3Checked, setTask3Checked] = useState(false);
  const [task4Checked, setTask4Checked] = useState(false);

  const [searchParams, setSearchParams] = useSearchParams();
  const view = searchParams.get("view");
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

  // Fetch global lab orders for feeds
  const { data: globalLabOrders } = useQuery({
    queryKey: ["global-lab-orders"],
    queryFn: () => api.labOrders(),
    enabled: !journey.encounterId && (view === "labs" || view === "radiology"),
    refetchInterval: 5000,
  });

  // Fetch global prescriptions for feed
  const { data: globalPrescriptions } = useQuery({
    queryKey: ["global-prescriptions"],
    queryFn: () => api.prescriptions(),
    enabled: !journey.encounterId && view === "prescriptions",
    refetchInterval: 5000,
  });

  // Removed EMR view parameters redirection to allow global workspace rendering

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

  // Fetch Active Encounter consultation notes
  useQuery({
    queryKey: ["active-encounter", journey.encounterId],
    queryFn: async () => {
      if (!journey.encounterId) return null;
      const res = await api.encounter(journey.encounterId);
      if (res && res.notes) {
        setAdviceNotes(res.notes);
      }
      return res;
    },
    enabled: !!journey.encounterId,
  });

  const parentEncounterId = encDetails?.parent_encounter_id;
  const { data: parentEncounter } = useQuery({
    queryKey: ["parent-encounter-notes", parentEncounterId],
    queryFn: () => api.encounter(parentEncounterId!),
    enabled: !!parentEncounterId,
  });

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
  };

  const handleDirectDischarge = async () => {
    if (!journey.encounterId) return;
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

  const handleHoldForLabs = () => {
    handleResetJourney();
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
      if (res && res.notes) {
        setAdviceNotes(res.notes);
      }
      setNotesSuccess(true);
    } catch (err) {
      console.error(err);
      alert("Failed to save consultation notes.");
    } finally {
      setSavingNotes(false);
    }
  };

  const handleAddIssue = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newIssueName.trim()) return;
    setAddingIssue(true);
    try {
      await api.addPatientIssue(journey.patientId!, {
        issue_name: newIssueName.trim(),
        onset_info: newIssueOnset.trim() || undefined,
      });
      setNewIssueName("");
      setNewIssueOnset("");
      qc.invalidateQueries({ queryKey: ["p360", journey.patientId] });
    } catch (err) {
      console.error(err);
      alert("Failed to add medical issue.");
    } finally {
      setAddingIssue(false);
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

  // Helper to open patient and direct to correct EMR tab
  const handleSelectPatientWithTab = (enc: any, targetTab: string) => {
    handleSelectPatient(enc);
    setTab(targetTab);
    setSearchParams({}, { replace: true });
  };

  const renderGlobalLabsFeed = () => {
    const patientIds = queue?.map((enc: any) => enc.patient.patient_id) || [];
    const filteredOrders = globalLabOrders?.filter((o: any) =>
      o.category !== "RADIOLOGY" && patientIds.includes(o.patient_id)
    ) || [];

    return (
      <div className="space-y-4 text-left animate-in fade-in duration-300">
        <div className="flex items-center justify-between pb-1 border-b border-black/[0.05]">
          <div>
            <h2 className="grad-text-page text-lg font-extrabold flex items-center gap-2">
              <FlaskConical className="text-[#107C10]" size={20} /> Laboratory Pathology Feed
            </h2>
            <p className="text-xs text-slate-400">Track all pathology tests ordered and resulted for your patients today.</p>
          </div>
        </div>

        <div className="rounded-2xl border border-black/[0.08] bg-white p-4 shadow-[0_2px_12px_rgba(0,0,0,0.02)]">
          {filteredOrders.length === 0 ? (
            <div className="text-center py-10 text-slate-400 font-semibold">No active lab orders found for today.</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-slate-800 text-[12.5px]">
                <thead>
                  <tr className="border-b border-black/[0.08] pb-2 text-[10.5px] font-extrabold uppercase tracking-wider text-slate-400">
                    <th className="text-left pb-2 pr-3">Token</th>
                    <th className="text-left pb-2 pr-3">Patient Name</th>
                    <th className="text-left pb-2 pr-3">Test Name</th>
                    <th className="text-left pb-2 pr-3">Date</th>
                    <th className="text-left pb-2 pr-3">Status</th>
                    <th className="text-right pb-2">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-black/[0.03]">
                  {filteredOrders.map((o: any) => {
                    const enc = queue?.find((e: any) => e.patient.patient_id === o.patient_id);
                    return (
                      <tr key={o.lab_order_id} className="hover:bg-slate-50/50 transition">
                        <td className="py-3 pr-3 font-extrabold text-slate-700">
                          {o.token_number ? `A-${o.token_number}` : "—"}
                        </td>
                        <td className="py-3 pr-3 font-bold text-[#0c3b63]">
                          {o.patient_name}
                        </td>
                        <td className="py-3 pr-3 font-semibold text-slate-650">
                          {o.test_name}
                        </td>
                        <td className="py-3 pr-3 text-slate-500">
                          {o.ordered_ts ? new Date(o.ordered_ts).toLocaleDateString([], { day: '2-digit', month: 'short' }) : "—"}
                        </td>
                        <td className="py-3 pr-3">
                          <span className={`inline-flex rounded-full px-2 py-0.5 text-[10px] font-extrabold border ${o.status === "RESULTED"
                            ? "bg-emerald-500/10 text-emerald-600 border-emerald-500/20"
                            : "bg-amber-500/10 text-amber-600 border-amber-500/20"
                            }`}>
                            {o.status === "RESULTED" ? "Resulted" : "Pending"}
                          </span>
                        </td>
                        <td className="py-3 text-right">
                          <button
                            type="button"
                            onClick={() => enc && handleSelectPatientWithTab(enc, "labs")}
                            className="bg-[#107C10] hover:bg-[#107C10]/90 text-white font-extrabold text-[11px] py-1 px-3 rounded-lg transition"
                          >
                            View Result →
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    );
  };

  const renderGlobalRadiologyFeed = () => {
    const patientIds = queue?.map((enc: any) => enc.patient.patient_id) || [];
    const filteredOrders = globalLabOrders?.filter((o: any) =>
      o.category === "RADIOLOGY" && patientIds.includes(o.patient_id)
    ) || [];

    return (
      <div className="space-y-4 text-left animate-in fade-in duration-300">
        <div className="flex items-center justify-between pb-1 border-b border-black/[0.05]">
          <div>
            <h2 className="grad-text-page text-lg font-extrabold flex items-center gap-2">
              <ScanLine className="text-[#038387]" size={20} /> Radiology Imaging Feed
            </h2>
            <p className="text-xs text-slate-400">Review CT, MRI, and X-ray imaging reports and active PACS scans.</p>
          </div>
        </div>

        <div className="rounded-2xl border border-black/[0.08] bg-white p-4 shadow-[0_2px_12px_rgba(0,0,0,0.02)]">
          {filteredOrders.length === 0 ? (
            <div className="text-center py-10 text-slate-400 font-semibold">No active imaging orders found.</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-slate-800 text-[12.5px]">
                <thead>
                  <tr className="border-b border-black/[0.08] pb-2 text-[10.5px] font-extrabold uppercase tracking-wider text-slate-400">
                    <th className="text-left pb-2 pr-3">Token</th>
                    <th className="text-left pb-2 pr-3">Patient Name</th>
                    <th className="text-left pb-2 pr-3">Scan Type</th>
                    <th className="text-left pb-2 pr-3">Date</th>
                    <th className="text-left pb-2 pr-3">Severity</th>
                    <th className="text-left pb-2 pr-3">Status</th>
                    <th className="text-right pb-2">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-black/[0.03]">
                  {filteredOrders.map((o: any) => {
                    const enc = queue?.find((e: any) => e.patient.patient_id === o.patient_id);
                    const aiFlag = o.ai_analysis_summary?.includes("HIGH") ? "HIGH" : o.ai_analysis_summary?.includes("MODERATE") ? "MODERATE" : "NORMAL";
                    return (
                      <tr key={o.lab_order_id} className="hover:bg-slate-50/50 transition">
                        <td className="py-3 pr-3 font-extrabold text-slate-700">
                          {o.token_number ? `A-${o.token_number}` : "—"}
                        </td>
                        <td className="py-3 pr-3 font-bold text-[#0c3b63]">
                          {o.patient_name}
                        </td>
                        <td className="py-3 pr-3 font-semibold text-slate-650">
                          {o.test_name}
                        </td>
                        <td className="py-3 pr-3 text-slate-500">
                          {o.ordered_ts ? new Date(o.ordered_ts).toLocaleDateString([], { day: '2-digit', month: 'short' }) : "—"}
                        </td>
                        <td className="py-3 pr-3">
                          {o.status === "RESULTED" && (
                            <span className={`inline-flex rounded-full px-2 py-0.5 text-[10px] font-extrabold border ${aiFlag === "HIGH"
                              ? "bg-rose-500/10 text-rose-600 border-rose-500/20"
                              : aiFlag === "MODERATE"
                                ? "bg-amber-500/10 text-amber-600 border-amber-500/20"
                                : "bg-emerald-500/10 text-emerald-600 border-emerald-500/20"
                              }`}>
                              {aiFlag}
                            </span>
                          )}
                          {o.status !== "RESULTED" && <span className="text-slate-400">—</span>}
                        </td>
                        <td className="py-3 pr-3">
                          <span className={`inline-flex rounded-full px-2 py-0.5 text-[10px] font-extrabold border ${o.status === "RESULTED"
                            ? "bg-sky-500/10 text-sky-600 border-sky-500/20"
                            : "bg-amber-500/10 text-amber-600 border-amber-500/20"
                            }`}>
                            {o.status === "RESULTED" ? "Resulted" : "Pending"}
                          </span>
                        </td>
                        <td className="py-3 text-right">
                          <button
                            type="button"
                            onClick={() => enc && handleSelectPatientWithTab(enc, "imaging")}
                            className="bg-[#038387] hover:bg-[#038387]/90 text-white font-extrabold text-[11px] py-1 px-3 rounded-lg transition"
                          >
                            View PACS Scan →
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    );
  };

  const renderGlobalPrescriptionsFeed = () => {
    const patientIds = queue?.map((enc: any) => enc.patient.patient_id) || [];
    const filteredPrescriptions = globalPrescriptions?.filter((rx: any) =>
      patientIds.includes(rx.patient_id)
    ) || [];

    return (
      <div className="space-y-4 text-left animate-in fade-in duration-300">
        <div className="flex items-center justify-between pb-1 border-b border-black/[0.05]">
          <div>
            <h2 className="grad-text-page text-lg font-extrabold flex items-center gap-2">
              <Pill className="text-[#CA5010]" size={20} /> Clinical Prescriptions Feed
            </h2>
            <p className="text-xs text-slate-400">Review, modify, or authorize active patient prescriptions and pharmacotherapy orders.</p>
          </div>
        </div>

        <div className="rounded-2xl border border-black/[0.08] bg-white p-4 shadow-[0_2px_12px_rgba(0,0,0,0.02)]">
          {filteredPrescriptions.length === 0 ? (
            <div className="text-center py-10 text-slate-400 font-semibold">No active prescriptions found.</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-slate-800 text-[12.5px]">
                <thead>
                  <tr className="border-b border-black/[0.08] pb-2 text-[10.5px] font-extrabold uppercase tracking-wider text-slate-400">
                    <th className="text-left pb-2 pr-3">Patient Name</th>
                    <th className="text-left pb-2 pr-3">Meds Summary</th>
                    <th className="text-left pb-2 pr-3">Date</th>
                    <th className="text-left pb-2 pr-3">Status</th>
                    <th className="text-right pb-2">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-black/[0.03]">
                  {filteredPrescriptions.map((rx: any) => {
                    const enc = queue?.find((e: any) => e.patient.patient_id === rx.patient_id);
                    const medsSummary = rx.items?.map((it: any) => it.drug_name).join(", ") || "No items";
                    return (
                      <tr key={rx.rx_id} className="hover:bg-slate-50/50 transition">
                        <td className="py-3 pr-3 font-bold text-[#0c3b63]">
                          {rx.patient_name}
                        </td>
                        <td className="py-3 pr-3 font-semibold text-slate-650 max-w-[280px] truncate" title={medsSummary}>
                          {medsSummary}
                        </td>
                        <td className="py-3 pr-3 text-slate-500">
                          {rx.created_ts ? new Date(rx.created_ts).toLocaleDateString([], { day: '2-digit', month: 'short' }) : "—"}
                        </td>
                        <td className="py-3 pr-3">
                          <span className={`inline-flex rounded-full px-2 py-0.5 text-[10px] font-extrabold border ${rx.status === "APPROVED" || rx.status === "PREPAID" || rx.status === "DISPENSED"
                            ? "bg-emerald-500/10 text-emerald-600 border-emerald-500/20"
                            : "bg-amber-500/10 text-amber-600 border-amber-500/20"
                            }`}>
                            {rx.status}
                          </span>
                        </td>
                        <td className="py-3 text-right">
                          <button
                            type="button"
                            onClick={() => enc && handleSelectPatientWithTab(enc, "medications")}
                            className="bg-[#CA5010] hover:bg-[#CA5010]/90 text-white font-extrabold text-[11px] py-1 px-3 rounded-lg transition"
                          >
                            Review Rx →
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    );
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
            <span>
              Checked in to <b>{e.department || "General"} Department</b> (Reason: {e.reason || "Consultation / Test"}).
            </span>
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
                    <div key={idx} className="text-slate-500 font-semibold text-[10.5px] leading-relaxed">
                      <b>Notes:</b> {a.value}
                    </div>
                  );
                }
                return (
                  <div key={idx} className="text-[10.5px]">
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

  const riskLevel = p360Data?.riskLevel ?? "Moderate";
  const riskColor = riskLevel === "High" ? "#D13438" : riskLevel === "Moderate" ? "#CA5010" : "#16a34a";
  const initials = (journey.patientName || "?")
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase())
    .join("") || "?";

  // Table styles
  const th = "border-b border-black/[0.08] pb-2 text-[10.5px] font-extrabold uppercase tracking-wider text-slate-400";
  const cellHead = "pb-2 pr-3";

  return (
    <div className="space-y-4" style={{ fontFamily: '"Segoe UI Variable Text","Segoe UI",Inter,system-ui,sans-serif' }}>

      {/* -------------------------------------------------- Main Responsive Grid */}
      <div className="grid min-w-0 gap-4 lg:grid-cols-[minmax(0,1fr)_310px]">

        {/* Left: Patient 360 Grid */}
        <div className="space-y-4 min-w-0">

          <div className="text-left">
            <div className={`${cardClass} text-left shadow-[0_4px_16px_rgba(0,0,0,0.015)]`}>

              {/* Read-Only RBAC Banner */}
              {isReadOnlyRole && (
                <div className="mb-3 rounded-xl border border-sky-200 bg-sky-50/70 px-3.5 py-2 text-xs font-bold text-[#0c3b63] flex items-center justify-between gap-2">
                  <span className="flex items-center gap-2">
                    <Eye size={14} className="text-[#0078d4] shrink-0" />
                    Read-Only Chart View ({osSession?.name || "Clinical Staff"} · {osSession?.roleLabel || osSession?.role || "Nurse"}) — Editing is restricted to Triage.
                  </span>
                </div>
              )}

              {/* Title Header Row with Actions */}
              <div className="mb-4 flex items-center justify-between pb-3 border-b border-black/[0.05]">
                <div className="flex items-center gap-2">
                  <h2 className="text-[15.5px] font-extrabold text-[#0c3b63]">Patient 360 – Clinical Workspace</h2>
                  <span
                    className="flex items-center gap-1 rounded-full px-2 py-0.5 text-[9.5px] font-extrabold border"
                    style={{
                      color: riskColor,
                      backgroundColor: `${riskColor}15`,
                      borderColor: `${riskColor}40`,
                    }}
                  >
                    <AlertTriangle size={11} /> {riskLevel} Risk
                  </span>
                </div>
                <div className="flex items-center gap-1.5 flex-wrap">
                  <button
                    type="button"
                    onClick={() => setTab("overview")}
                    className="flex items-center gap-1 rounded-lg border border-black/[0.08] bg-white hover:bg-slate-50 px-2.5 py-1.5 text-[11.5px] font-extrabold text-slate-600 transition shadow-[0_1px_2px_rgba(0,0,0,0.02)]"
                  >
                    <FileText size={13} className="text-slate-400" /> Patient Overview
                  </button>
                  {!isReadOnlyRole && (
                    <>
                      <span className="text-slate-200 font-extrabold h-4 w-px mx-1" />
                      <button
                        type="button"
                        disabled={directDischarging}
                        onClick={handleDirectDischarge}
                        className="bg-emerald-600 hover:bg-emerald-700 text-white-force text-[11px] font-extrabold px-3 py-1.5 rounded-lg flex items-center gap-1.5 transition shadow-xs disabled:opacity-50 cursor-pointer"
                        title="Finalize consultation and discharge patient"
                      >
                        <CheckCircle2 size={12} /> {directDischarging ? "Discharging..." : "Complete & Discharge"}
                      </button>
                    </>
                  )}
                  <button
                    type="button"
                    onClick={handleBackToQueue}
                    className="border border-black/[0.08] bg-white text-slate-700 text-[11px] font-extrabold px-3 py-1.5 rounded-lg hover:bg-slate-50 flex items-center gap-1 transition shadow-[0_1px_2px_rgba(0,0,0,0.02)]"
                  >
                    <ArrowLeft size={11} className="text-slate-450" /> Back
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowHistoryModal(true)}
                    className="border border-black/[0.08] bg-white text-slate-700 text-[11px] font-extrabold px-3 py-1.5 rounded-lg hover:bg-slate-50 flex items-center gap-1 transition shadow-[0_1px_2px_rgba(0,0,0,0.02)]"
                  >
                    <History size={11} className="text-slate-450" /> Audit Log
                  </button>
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
                      className="bg-[#0078d4] hover:bg-[#0078d4]/90 text-white-force font-extrabold text-[12px] py-2 px-4 rounded-lg shadow-lg cursor-pointer inline-flex items-center gap-1.5 transition"
                    >
                      {busy ? "Capturing..." : "Capture Consent & Unlock EMR"}
                    </button>
                  )}
                </div>
              ) : (
                <>
                  {/* Demographics details + AI Summary Grid */}
                  <div className="grid gap-4 lg:grid-cols-[1.15fr_1fr] border-b border-black/[0.05] pb-4">

                    {/* Left Column: Demographics Details Box */}
                    <div className="flex gap-4 text-left items-start">
                      <div className="grid h-[92px] w-[92px] shrink-0 place-items-center rounded-2xl border border-black/[0.06] bg-slate-50 text-[30px] font-extrabold text-[#0078d4] shadow-inner">
                        {initials}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2.5 flex-wrap">
                          <span className="text-[20px] font-extrabold text-slate-850">{journey.patientName}</span>

                          {/* Patient switcher dropdown */}
                          <select
                            value={journey.encounterId || ""}
                            onChange={(e) => {
                              const enc = queue?.find((x: any) => x.encounter_id === e.target.value);
                              if (enc) handleSelectPatient(enc);
                            }}
                            className="cursor-pointer rounded-md border border-black/[0.08] bg-white py-1 pl-2 pr-6 text-[12px] font-bold text-slate-500 outline-none focus:border-[#0078d4] shadow-[0_1px_2px_rgba(0,0,0,0.01)]"
                          >
                            <option value="" disabled>Switch patient...</option>
                            {queue?.map((enc: any) => {
                              const reason = enc.triage?.chief_complaint || enc.reason || enc.patient_original_reason || "";
                              return (
                                <option key={enc.encounter_id} value={enc.encounter_id}>
                                  {enc.patient.name} {enc.token?.number ? `· Token ${enc.token.number}` : ""} {reason ? `(${reason})` : ""}
                                </option>
                              );
                            })}
                          </select>
                        </div>

                        <div className="mt-0.5 text-[14px] font-bold text-slate-500 leading-tight">
                          {[
                            encDetails?.patient?.age != null ? `${encDetails.patient.age} Y` : null,
                            encDetails?.patient?.gender === "Female" ? "Female" : "Male",
                            encDetails?.patient?.mrn ? `MRN: ${encDetails.patient.mrn}` : null,
                          ].filter(Boolean).join(" · ")}
                        </div>

                        <div className="text-[13px] text-slate-400 font-semibold mt-0.5">
                          Phone: {p360Data?.patient?.mobile || "No Mobile"}
                        </div>

                        {/* Chief Complaint / Reason for Visit Banner */}
                        <div className="mt-2.5 rounded-xl border border-sky-300/80 bg-gradient-to-r from-sky-50 via-blue-50/50 to-white p-2.5 text-left shadow-2xs">
                          <div className="flex items-center gap-1.5 text-[11px] font-black uppercase tracking-wider text-[#0078d4]">
                            <Activity size={13} className="text-[#0078d4]" />
                            <span>Chief Complaint / Reason for Visit:</span>
                          </div>
                          <div className="mt-1 text-[14.5px] font-extrabold text-slate-900 pl-5 leading-snug">
                            "{activeChiefComplaint}"
                          </div>
                          {encDetails?.triage?.symptom_summary && encDetails.triage.symptom_summary !== activeChiefComplaint && (
                            <div className="mt-1 text-[11.5px] font-semibold text-slate-600 pl-5">
                              <b>Triage note:</b> {encDetails.triage.symptom_summary}
                            </div>
                          )}
                        </div>

                        {/* Core variables sub-grid */}
                        <div className="mt-3.5 grid grid-cols-2 gap-x-4 gap-y-2 border-t border-black/[0.04] pt-3">
                          <div>
                            <div className="text-[11px] font-extrabold uppercase tracking-wider text-slate-400">Blood Group</div>
                            <div className="text-[14px] font-bold text-slate-700 mt-0.5">{p360Data?.patient?.blood_group || "Not Recorded"}</div>
                          </div>
                          <div>
                            <div className="text-[11px] font-extrabold uppercase tracking-wider text-slate-400">Allergies</div>
                            <div className="text-[14px] font-bold text-rose-600 mt-0.5 truncate max-w-[180px]">{allergyText.length > 0 ? allergyText[0] : "None"}</div>
                            <div className="text-[11.5px] text-rose-500 font-semibold truncate max-w-[160px]">{allergyText.slice(1).join(", ") || "No warnings"}</div>
                          </div>
                          <div>
                            <div className="text-[11px] font-extrabold uppercase tracking-wider text-slate-400">Insurance</div>
                            <div className="text-[14px] font-bold text-slate-700 mt-0.5 truncate max-w-[180px]">{p360Data?.patient?.insurance_provider || "Not Recorded"}</div>
                          </div>
                          <div>
                            <div className="text-[11px] font-extrabold uppercase tracking-wider text-slate-400">Department</div>
                            <div className="text-[14px] font-bold text-slate-700 mt-0.5">{encDetails?.department || journey.department || "OPD"}</div>
                            <div className="text-[11.5px] text-[#0078d4] font-bold">{encDetails?.visit_type || "Consultation"}</div>
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* Right Column: AI Patient Summary Box */}
                    <div className="rounded-xl border border-[#0078d4]/15 bg-[#0078d4]/5 p-3 flex flex-col justify-between text-left">
                      <div>
                        <div className="mb-1.5 flex items-center justify-between pb-1 border-b border-[#0078d4]/10">
                          <span className="flex items-center gap-1.5 text-[13.5px] font-bold text-[#0a5aa8]"><Sparkles size={13} /> AI Patient Summary</span>
                          {!isReadOnlyRole && (
                            <button onClick={handleGenerateSummary} disabled={generatingSummary} className="text-[11.5px] text-[#0078d4] font-bold">
                              {generatingSummary ? "..." : "Refresh"}
                            </button>
                          )}
                        </div>
                        <p className="text-[13px] leading-relaxed text-slate-655 font-semibold">
                          {p360Data?.ai_summary?.result?.summary || "Summary has not been generated for this patient yet. Click Refresh."}
                        </p>
                      </div>
                      <div className="mt-2.5 grid grid-cols-2 gap-2">
                        <div className="rounded-lg bg-white/70 p-2 border border-black/[0.03]">
                          <div className="text-[11px] font-extrabold uppercase tracking-wider text-slate-400">Clinical Risk</div>
                          <div className="text-[14px] font-bold mt-0.5" style={{ color: riskColor }}>{riskLevel}</div>
                        </div>
                        <div className="rounded-lg bg-white/70 p-2 border border-black/[0.03]">
                          <div className="text-[11px] font-extrabold uppercase tracking-wider text-slate-400">Abnormal Results</div>
                          <div className="text-[14px] font-bold text-slate-800 mt-0.5">{p360Data?.abnormalLabs ?? 0}</div>
                        </div>
                      </div>
                    </div>

                  </div>

                  {/* Tab Bar & Content (Spans Full Width under header row) */}
                  <div className="mt-4 flex gap-x-4 gap-y-1 overflow-x-auto border-b border-black/[0.07] pb-1.5 text-left">
                    {NEW_TABS.map((t) => (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => setTab(t.id)}
                        className="relative shrink-0 whitespace-nowrap pb-1.5 text-[15px] font-extrabold transition outline-none"
                        style={{ color: tab === t.id ? "#0078d4" : "#64748b" }}
                      >
                        {t.label}
                        {tab === t.id && <span className="absolute inset-x-0 -bottom-px h-[2px] rounded bg-[#0078d4]" />}
                      </button>
                    ))}
                  </div>

                  <div className="mt-4 min-w-0">
                    {/* TIMELINE TAB */}
                    {tab === "timeline" && (
                      <div className="space-y-4 animate-in fade-in duration-200 text-left">
                        <div className="flex items-center justify-between pb-1 border-b border-black/[0.04]">
                          <h4 className="text-[15.5px] font-extrabold text-[#0c3b63]">Clinical Timeline &amp; Events</h4>
                        </div>

                        <div className="max-h-[380px] overflow-y-auto pr-1.5 space-y-4 mt-2 custom-scrollbar">
                          {timelineEvents.map((ev: any) => (
                            <div key={ev.id} className="flex gap-3">
                              <div className="flex w-14 shrink-0 flex-col items-end pt-1.5 text-right text-[11.5px] font-bold text-slate-400">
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
                                  <span className="text-[13.5px] font-extrabold text-slate-700">{ev.title}</span>
                                  <LocalPill tone={ev.statusColor}>{ev.status}</LocalPill>
                                </div>
                                <p className="mt-1 text-[12.5px] text-slate-500 font-semibold leading-normal">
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
                        <div className="grid gap-4 lg:grid-cols-3">

                          {/* Current Problems */}
                          <div className={`${cardClass}`}>
                            <PanelHead title="Current Problems" action="View All" onAction={() => setTab("overview")} />
                            <div className="mb-2.5 rounded-lg border border-sky-200 bg-sky-50/70 p-2.5">
                              <div className="text-[10px] font-black uppercase tracking-wider text-[#0078d4]">Presenting Acute Complaint</div>
                              <div className="text-[13.5px] font-extrabold text-slate-850 mt-0.5">
                                "{activeChiefComplaint}"
                              </div>
                            </div>
                            <div className="text-[10.5px] font-bold uppercase tracking-wider text-slate-400 mb-1">Chronic Co-morbidities</div>
                            <ol className="space-y-1.5 text-[11.5px] font-semibold text-slate-600">
                              {activeProblems.map((p: any, i: number) => (
                                <li key={i} className="flex justify-between items-center">
                                  <span>{i + 1}. {p.issue_name}</span>
                                  {i === 0 && <LocalPill tone="#0078d4">Primary</LocalPill>}
                                </li>
                              ))}
                              {activeProblems.length === 0 && <li className="text-slate-400 italic text-[11px]">No chronic co-morbidities recorded.</li>}
                            </ol>
                          </div>

                          {/* Recent Vitals */}
                          <div className={`${cardClass}`}>
                            <PanelHead title="Recent Vitals" action="View Trends" onAction={() => setTab("vitals")} />
                            <div className="space-y-2">
                              {[
                                { label: "BP", value: p360Data?.latest_vitals?.bp || "—", color: "#0078d4" },
                                { label: "HR", value: p360Data?.latest_vitals?.heart_rate ? `${p360Data.latest_vitals.heart_rate} bpm` : "—", color: "#D13438" },
                                { label: "SpO₂", value: p360Data?.latest_vitals?.spo2 ? `${p360Data.latest_vitals.spo2}%` : "—", color: "#16a34a" },
                                { label: "Temp", value: p360Data?.latest_vitals?.temperature ? `${p360Data.latest_vitals.temperature}°F` : "—", color: "#CA5010" },
                                { label: "RR", value: p360Data?.latest_vitals?.respiratory_rate ? `${p360Data.latest_vitals.respiratory_rate} /min` : "—", color: "#8764B8" },
                                { label: "Weight", value: p360Data?.latest_vitals?.weight_kg ? `${p360Data.latest_vitals.weight_kg} kg` : "—", color: "#038387" },
                                { label: "Height", value: p360Data?.latest_vitals?.height_cm ? `${p360Data.latest_vitals.height_cm} cm` : "—", color: "#0078d4" },
                              ].map((v) => (
                                <div key={v.label} className="flex items-center justify-between text-[11.5px] font-semibold text-slate-600">
                                  <span className="text-slate-400 font-bold w-10">{v.label}</span>
                                  <span className="text-slate-700 flex-1">{v.value}</span>
                                  <Spark color={v.color} seed={`${v.label}-${v.value}`} />
                                </div>
                              ))}
                            </div>
                          </div>

                          {/* Active Medications */}
                          <div className={`${cardClass}`}>
                            <PanelHead title="Active Medications" action="View All" onAction={() => setTab("medications")} />
                            <div className="space-y-1.5 text-[11.5px] text-slate-600 font-semibold">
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
                        <div className="grid gap-4 lg:grid-cols-[1.8fr_1fr]">

                          {/* Latest Lab Results */}
                          <div className={`${cardClass}`}>
                            <PanelHead title="Latest Lab Results" action="View All" onAction={() => setTab("labs")} />
                            <div className="space-y-1.5">
                              {recentLabs.slice(0, 5).map((l: any, i: number) => {
                                const isAbnormal = l.flag !== "N";
                                return (
                                  <div key={i} className="flex items-center justify-between text-[11.5px] font-semibold text-slate-600">
                                    <span className="truncate flex-1">{l.test}</span>
                                    <span className="text-slate-850 mr-2">{l.value} {l.unit}</span>
                                    <LocalPill tone={isAbnormal ? "#D13438" : "#16a34a"}>{l.flag === "N" ? "Normal" : l.flag}</LocalPill>
                                  </div>
                                );
                              })}
                              {recentLabs.length === 0 && <div className="text-[11px] text-slate-400 py-2 italic text-center">No lab results.</div>}
                            </div>
                          </div>

                          {/* Care Team */}
                          <div className={`${cardClass}`}>
                            <PanelHead title="Care Team" action="View All" onAction={() => setTab("care_plan")} />
                            <div className="space-y-2 h-[120px] overflow-y-auto pr-1">
                              <div className="flex items-center gap-2">
                                <span className="grid h-7 w-7 shrink-0 place-items-center rounded-lg bg-[#0078d4]/10 text-[10px] font-bold text-[#0078d4]">{journey.doctorName ? journey.doctorName.split(" ").slice(-1)[0][0] : "D"}</span>
                                <div className="min-w-0 flex-1">
                                  <div className="truncate text-[12px] font-extrabold text-slate-700">{journey.doctorName || encDetails?._doctorName || "Attending Physician"}</div>
                                  <div className="text-[10px] text-slate-400 font-bold">Attending Physician</div>
                                </div>
                                <span className="text-[9px] bg-emerald-500/10 text-emerald-600 font-extrabold px-1.5 py-0.5 rounded">Active</span>
                              </div>
                              <div className="flex items-center gap-2">
                                <span className="grid h-7 w-7 shrink-0 place-items-center rounded-lg bg-emerald-500/10 text-[10px] font-bold text-emerald-600">{encDetails?.triage?.edited_by_user ? encDetails.triage.edited_by_user.split(" ").slice(-1)[0][0] : "T"}</span>
                                <div className="min-w-0 flex-1">
                                  <div className="truncate text-[12px] font-extrabold text-slate-700">{encDetails?.triage?.edited_by_user || "Triage Team"}</div>
                                  <div className="text-[10px] text-slate-400 font-bold">Triage Clinician</div>
                                </div>
                                <span className="text-[9px] bg-slate-500/10 text-slate-500 font-extrabold px-1.5 py-0.5 rounded">Intake</span>
                              </div>
                            </div>
                          </div>

                        </div>

                      </div>
                    )}

                    {/* VITALS TAB */}
                    {tab === "vitals" && (
                      <div className="space-y-4 animate-in fade-in duration-200">
                        {p360Data?.latest_vitals ? (
                          <div className="grid gap-2.5 grid-cols-2 sm:grid-cols-3 lg:grid-cols-5">
                            {[
                              { label: "Blood Pressure", value: p360Data.latest_vitals.bp || "—", unit: "mmHg", color: "#0078d4" },
                              { label: "Heart Rate", value: p360Data.latest_vitals.heart_rate != null ? String(p360Data.latest_vitals.heart_rate) : "—", unit: "bpm", color: "#D13438" },
                              { label: "SpO₂", value: p360Data.latest_vitals.spo2 != null ? `${p360Data.latest_vitals.spo2}%` : "—", unit: "%", color: "#16a34a" },
                              { label: "Temperature", value: p360Data.latest_vitals.temperature != null ? `${p360Data.latest_vitals.temperature}°F` : "—", unit: "°F", color: "#CA5010" },
                              { label: "Resp Rate", value: p360Data.latest_vitals.respiratory_rate != null ? String(p360Data.latest_vitals.respiratory_rate) : "—", unit: "/min", color: "#8764B8" },
                              { label: "Weight", value: p360Data.latest_vitals.weight_kg != null ? String(p360Data.latest_vitals.weight_kg) : "—", unit: "kg", color: "#038387" },
                              { label: "Height", value: p360Data.latest_vitals.height_cm != null ? String(p360Data.latest_vitals.height_cm) : "—", unit: "cm", color: "#0078d4" },
                            ].map((v) => (
                              <div key={v.label} className={`${cardClass} p-3 flex flex-col justify-between h-[100px]`}>
                                <div className="flex items-center justify-between text-slate-500 font-bold text-[11px]">{v.label}</div>
                                <div className="mt-1 flex items-baseline gap-1">
                                  <span className="text-[20px] font-extrabold text-slate-800" style={{ fontVariantNumeric: "tabular-nums" }}>{v.value}</span>
                                  <span className="text-[11px] text-slate-400 font-semibold">{v.unit}</span>
                                </div>
                                <Spark color={v.color} seed={`${v.label}-${v.value}`} />
                              </div>
                            ))}
                          </div>
                        ) : (
                          <div className={`${cardClass} text-center py-6 text-slate-400 font-semibold`}>No vitals recorded for this visit.</div>
                        )}

                        <div className={`${cardClass} p-4 text-left`}>
                          <PanelHead title="Historical Readings" />
                          <div className="overflow-x-auto">
                            <table className="w-full min-w-[520px] text-left text-[11.5px]">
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
                            <table className="w-full min-w-[640px] text-left text-[11.5px]">
                              <thead>
                                <tr className={th}>
                                  <th className={cellHead}>Test</th>
                                  <th className={cellHead}>Result</th>
                                  <th className={cellHead}>Unit</th>
                                  <th className={cellHead}>Reference Range</th>
                                  <th className={cellHead}>Status</th>
                                  <th className={cellHead}>Trend</th>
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
                                      <td className="py-2.5 pr-3"><Spark color={tone} /></td>
                                      <td className="py-2.5 text-slate-400">{l.date}</td>
                                    </tr>
                                  );
                                })}
                                {recentLabs.length === 0 && (
                                  <tr>
                                    <td colSpan={7} className="py-6 text-center text-slate-400 font-medium italic">No lab results found.</td>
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

                        <div className="grid gap-3 lg:grid-cols-[1.3fr_1fr] text-left">
                          <div>
                            <div className="mb-2 text-[12px] font-bold text-slate-700">Imaging Studies ({recentImaging.length})</div>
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
                                        <span className="absolute bottom-1.5 right-1.5 rounded bg-black/70 px-1.5 py-0.5 text-[9.5px] font-bold text-white-force flex items-center gap-1">
                                          <Eye size={10} /> View Scan
                                        </span>
                                      </div>
                                    ) : (
                                      <div className="grid h-20 place-items-center bg-slate-100 text-slate-600"><ScanLine size={18} /></div>
                                    )}
                                    <div className="p-2.5 text-xs">
                                      <div className="truncate font-extrabold text-slate-800">{im.test}</div>
                                      <div className="text-[9.5px] text-slate-400">{im.date}</div>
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
                              {recentImaging.length === 0 && <div className="text-slate-400 font-medium italic py-6 col-span-3 text-center">No imaging records.</div>}
                            </div>
                          </div>

                          <div className={`${cardClass} p-3 flex flex-col justify-between gap-2.5`}>
                            <div>
                              <div className="mb-1.5 flex items-center justify-between">
                                <span className="text-[12px] font-bold text-slate-700">{recentImaging[0]?.test || "Imaging Summary"}</span>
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
                                    className="text-[11px] font-extrabold text-[#0078d4] hover:underline flex items-center gap-1"
                                  >
                                    <Eye size={12} /> Open Scan
                                  </button>
                                )}
                              </div>
                              <div className="mt-2 rounded-lg border border-slate-200 bg-slate-50 p-3 text-[11.5px] leading-relaxed text-slate-700 whitespace-pre-wrap">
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
                            <div className="rounded-lg bg-slate-50 border border-slate-200 px-3 py-2 text-[11px] font-bold text-slate-500">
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
                                <div className="mt-1 text-[10px] text-slate-400 font-semibold">{d.date} · {d.doc_type}</div>
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* CARE PLAN TAB */}
                    {tab === "care_plan" && (
                      <div className={`${cardClass} py-5 text-left space-y-4 animate-in fade-in duration-200`}>
                        <div className="text-[12.5px] font-extrabold text-slate-800 border-b border-black/[0.05] pb-2">Active Care Plan &amp; Follow-Up</div>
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
                                onChange={(e) => { setAdviceNotes(e.target.value); setNotesSuccess(false); }}
                                placeholder="Enter active clinical advice..."
                              />
                              <div className="flex justify-end gap-1.5">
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
        <div className="space-y-3 lg:sticky lg:top-4 lg:self-start min-w-0">
          <div className="flex items-center gap-1.5 px-1 text-[11px] font-extrabold uppercase tracking-wider text-slate-400">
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
                  <div className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400">Triage Acuity</div>
                  <div className="font-bold text-slate-800 mt-0.5">
                    {encDetails?.triage?.acuity_level ? `ESI Level ${encDetails.triage.acuity_level}` : "Awaiting Triage"}
                  </div>
                </div>
                <div className="rounded-lg bg-slate-50 border border-slate-200/80 p-2.5">
                  <div className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400">Allergies &amp; Alerts</div>
                  <div className="font-bold text-slate-800 mt-0.5">
                    {allergyText.length > 0 ? allergyText.join(", ") : "No known allergies recorded"}
                  </div>
                </div>
                <div className="rounded-lg bg-slate-50 border border-slate-200/80 p-2.5">
                  <div className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400">Clinical Risk</div>
                  <div className="font-extrabold mt-0.5" style={{ color: riskColor }}>{riskLevel}</div>
                </div>
              </div>
              <p className="text-[11px] text-slate-500 leading-relaxed">
                Lab ordering, e-prescribing, clinical notes, and discharge controls are restricted to consulting physicians. Use the <b>Triage</b> tab to update triage vitals &amp; ESI acuity.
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
        </div>
      </div>

      {/* Intake Audit History Modal */}
      {showHistoryModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 animate-in fade-in duration-200">
          <div className="w-full max-w-xl rounded-2xl p-6 shadow-2xl space-y-4 bg-white backdrop-blur-lg border border-black/15 text-slate-800 shadow-[0_20px_40px_rgba(0,0,0,0.15)]">
            <div className="flex items-center justify-between border-b border-black/10 pb-3">
              <h3 className="text-lg font-extrabold flex items-center gap-2 text-slate-800">
                <History className="text-[#0078d4]" size={20} /> Clinical Complaint Audit History
              </h3>
              <button
                onClick={() => setShowHistoryModal(false)}
                className="border border-black/[0.08] hover:bg-slate-50 py-1 px-2.5 text-xs font-bold rounded-lg text-slate-400"
              >
                ✕ Close
              </button>
            </div>

            <div className="text-xs space-y-3">
              <div className="p-3.5 rounded-xl bg-[#0078d4]/5 border border-[#0078d4]/10">
                <div className="font-bold text-xs text-slate-400">Current Active Clinical Complaint (Triage Assessment):</div>
                <div className="text-sm font-extrabold mt-1 text-[#0078d4]">
                  {encDetails?.triage?.chief_complaint || journey.chiefComplaint || "No complaint recorded"}
                </div>
              </div>

              <div className="space-y-2.5 max-h-[340px] overflow-y-auto pr-1">
                <h4 className="font-bold text-[10px] uppercase tracking-wider text-slate-400">Audit Timeline & Version Edits</h4>

                {/* Patient Original Entry */}
                <div className="p-3 rounded-xl bg-white border border-black/[0.05] space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-emerald-600 flex items-center gap-1.5 text-xs">
                      👤 Patient Intake (Initial Booking)
                    </span>
                    <span className="text-[10px] font-bold text-slate-400">Version 1</span>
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
                      <span className="text-[10px] font-bold text-slate-400">
                        {log.created_ts ? new Date(log.created_ts).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : `Version ${idx + 2}`}
                      </span>
                    </div>
                    {log.old_value && (
                      <div className="text-[11px] line-through text-slate-400">
                        <b>Previous:</b> "{log.old_value}"
                      </div>
                    )}
                    <div className="text-xs font-semibold text-[#0078d4]">
                      <b>Updated To:</b> "{log.new_value}"
                    </div>
                    <div className="text-[10px] text-slate-400">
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

            <div className="pt-2 text-right">
              <button
                onClick={() => setShowHistoryModal(false)}
                className="bg-[#0078d4] hover:bg-[#0078d4]/90 text-white font-bold text-xs py-1.5 px-4 rounded-lg"
              >
                Done
              </button>
            </div>
          </div>
        </div>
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
                  <p className="text-[10px] text-slate-400 font-bold">{selectedDoc.date} · {selectedDoc.doc_type}</p>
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
            <div className="flex-1 p-4 bg-slate-100 overflow-y-auto max-h-[70vh] min-h-[500px]">
              <iframe
                src={selectedDoc.uri}
                title={selectedDoc.title}
                className="w-full h-[550px] rounded-xl bg-white border border-black/[0.08]"
              />
            </div>

            {/* Modal Footer */}
            <div className="flex items-center justify-between border-t border-black/10 px-5 py-3.5 bg-slate-50">
              <span className="text-[10.5px] text-slate-400 font-semibold truncate">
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
                  <p className="truncate text-[11px] text-slate-400">{imagingPreview.notes}</p>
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
