import WorkspaceAssistant, { AssistantButton } from "../../components/WorkspaceAssistant";
import { useState, useEffect, useMemo, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  HeartPulse, Users, Clock, ShieldAlert, ChevronDown, ChevronUp, Check, X, 
  AlertTriangle, Stethoscope, Search, Filter, RefreshCw, Sparkles, Send,
  Plus, Printer, ArrowRight, Activity, Zap, CheckCircle2, MoreVertical,
  Bed, UserPlus, FileText, Pill, FlaskConical, Scan, AlertCircle, Phone, Lock,
  Layers, CheckSquare
} from "lucide-react";
import { api } from "../../lib/api";
import { useJourney } from "../../lib/store";
import { getOsSession, osInitials } from "../os/osSession";

export default function TriageWorkspace() {
  const qc = useQueryClient();
  const nav = useNavigate();
  const journey = useJourney();
  const setJourney = useJourney((s) => s.set);

  // Profile / Staff selection
  const [assistantOpen, setAssistantOpen] = useState(false);
  const [selectedStaffId, setSelectedStaffId] = useState(() => localStorage.getItem("selected_triage_staff_id") || "STAFF-NURSE-01");

  // Selected encounter & patient state
  const [selectedEncounterId, setSelectedEncounterId] = useState<string | null>(null);
  const assessmentRef = useRef<HTMLDivElement | null>(null);
  const complaintInputRef = useRef<HTMLInputElement | null>(null);
  const [focusPulse, setFocusPulse] = useState(false);
  const [statusFilter, setStatusFilter] = useState<"all" | "pending" | "triaged">("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [areaFilter, setAreaFilter] = useState("all");
  const [sortBy, setSortBy] = useState<"arrival" | "acuity" | "name">("arrival");

  // Triage assessment form values
  const [selectedEsi, setSelectedEsi] = useState<string>("3");
  const [chiefComplaint, setChiefComplaint] = useState("");
  const [duration, setDuration] = useState("");
  const [vitals, setVitals] = useState({
    bp_systolic: "",
    bp_diastolic: "",
    heart_rate: "",
    rr: "",
    spo2: "",
    temperature: "",
    weight_kg: "",
    height_cm: "",
  });
  const [vitalsSuggested, setVitalsSuggested] = useState(false);
  const [suggestSource, setSuggestSource] = useState<string | null>(null);

  // Pain score (0-10)
  const [painScore, setPainScore] = useState<number>(0);

  // Sepsis Screening (qSOFA)
  const [qsofaRR, setQsofaRR] = useState<boolean>(false); // RR >= 22
  const [qsofaSBP, setQsofaSBP] = useState<boolean>(false); // SBP <= 100
  const [qsofaAMS, setQsofaAMS] = useState<boolean>(false); // Altered Mental Status

  // Allergies & Notes
  const [allergies, setAllergies] = useState<string[]>([]);
  const [newAllergy, setNewAllergy] = useState("");
  const [showAddAllergy, setShowAddAllergy] = useState(false);
  const [notes, setNotes] = useState("");

  // Routing & Doctor Assignment / Override
  const [assignedSpecialty, setAssignedSpecialty] = useState("General Medicine");
  const [assignedDoctorId, setAssignedDoctorId] = useState("");
  const [overrideReason, setOverrideReason] = useState("");
  const [showRoutingModal, setShowRoutingModal] = useState(false);
  const [routingSuccessMsg, setRoutingSuccessMsg] = useState<string | null>(null);

  // UI States & Copilot
  const [busy, setBusy] = useState(false);
  const [copilotTab, setCopilotTab] = useState<"insights" | "tasks" | "ask">("insights");
  const [copilotQuery, setCopilotQuery] = useState("");
  const [copilotResponses, setCopilotResponses] = useState<Array<{ role: string; text: string }>>([]);
  const [copilotThinking, setCopilotThinking] = useState(false);
  const [actionNotice, setActionNotice] = useState<string | null>(null);
  const [patientDetailsCollapsed, setPatientDetailsCollapsed] = useState(false);
  const [quickActionMenuOpen, setQuickActionMenuOpen] = useState(false);
  const [rowMenuOpen, setRowMenuOpen] = useState<string | null>(null);
  const [hoveredHour, setHoveredHour] = useState<number | null>(null);

  // Queries
  const { data: staff } = useQuery({
    queryKey: ["triage-staff"],
    queryFn: api.triageStaff,
  });

  const { data: doctors } = useQuery({
    queryKey: ["doctors"],
    queryFn: api.doctors,
  });

  const { data: pendingQueue = [], refetch: refetchPending } = useQuery({
    queryKey: ["triage-queue"],
    queryFn: api.pendingTriageEncounters,
    refetchInterval: 4000,
  });

  const { data: recentQueue = [], refetch: refetchRecent } = useQuery({
    queryKey: ["triage-recent-queue"],
    queryFn: api.recentTriageEncounters,
    refetchInterval: 4000,
  });

  // Staff profile state
  const osSession = getOsSession();
  const activeStaff = useMemo(() => {
    // If logged in via OS session
    if (osSession?.name) {
      return {
        name: osSession.name,
        specialty: osSession.roleLabel || osSession.specialty || (osSession.role === "NURSE" ? "Triage Nurse" : "Clinical Staff"),
        staff_id: osSession.staffId || "session-staff",
      };
    }
    // If triage nurses loaded from backend
    if (staff && staff.length > 0) {
      const match = staff.find((m: any) => m.staff_id === selectedStaffId);
      if (match) return match;
      return staff[0];
    }
    // Fallback to verified seed triage nurse
    return {
      name: "Priya Sharma",
      specialty: "Triage Nurse",
      staff_id: "HPR-2001",
    };
  }, [staff, selectedStaffId, osSession]);

  const staffInitials = useMemo(() => {
    if (!activeStaff?.name) return "TN";
    return osInitials(activeStaff.name);
  }, [activeStaff]);

  // Compute qSOFA score
  const qsofaScore = (qsofaRR ? 1 : 0) + (qsofaSBP ? 1 : 0) + (qsofaAMS ? 1 : 0);

  // Combine full queue: pending at the TOP, followed by already triaged encounters (excluding test users)
  const fullQueue = useMemo(() => {
    const isTest = (p: any) => {
      const name = (p?.name || "").toLowerCase();
      return name.includes("testuser") || name.includes("antigravity") || name.includes("test user");
    };
    const pendingWithFlag = pendingQueue
      .filter((e: any) => !isTest(e.patient))
      .map((e: any) => ({ ...e, isPending: true }));
    const recentWithFlag = recentQueue
      .filter((e: any) => !isTest(e.patient))
      .map((e: any) => ({ ...e, isPending: false }));
    return [...pendingWithFlag, ...recentWithFlag];
  }, [pendingQueue, recentQueue]);

  // Dynamic KPI and Analytics computations from actual backend data
  const stats = useMemo(() => {
    const pendingCount = pendingQueue.length;
    const triagedCount = recentQueue.length;
    const totalArrivals = pendingCount + triagedCount;

    let level1Count = 0;
    let level2Count = 0;
    let level3Count = 0;
    let level4Count = 0;
    let level5Count = 0;

    fullQueue.forEach((e: any) => {
      const lvl = e.triage?.acuity_level ? String(e.triage.acuity_level) : "";
      if (lvl === "1") level1Count++;
      else if (lvl === "2") level2Count++;
      else if (lvl === "3") level3Count++;
      else if (lvl === "4") level4Count++;
      else if (lvl === "5") level5Count++;
    });

    const highPriority = level1Count + level2Count;
    const mediumPriority = level3Count;
    const lowPriority = level4Count + level5Count;
    const criticalResus = level1Count;

    return {
      pendingCount,
      triagedCount,
      totalArrivals,
      highPriority,
      mediumPriority,
      lowPriority,
      criticalResus,
      level1Count,
      level2Count,
      level3Count,
      level4Count,
      level5Count,
    };
  }, [pendingQueue, recentQueue, fullQueue]);

  // Hourly distribution for peak hours chart (real arrivals only)
  const hourlyData = useMemo(() => {
    const buckets = [
      { label: "12 AM", hour: 0, count: 0 },
      { label: "2 AM", hour: 2, count: 0 },
      { label: "4 AM", hour: 4, count: 0 },
      { label: "6 AM", hour: 6, count: 0 },
      { label: "8 AM", hour: 8, count: 0 },
      { label: "10 AM", hour: 10, count: 0 },
      { label: "12 PM", hour: 12, count: 0 },
      { label: "2 PM", hour: 14, count: 0 },
      { label: "4 PM", hour: 16, count: 0 },
      { label: "6 PM", hour: 18, count: 0 },
      { label: "8 PM", hour: 20, count: 0 },
      { label: "10 PM", hour: 22, count: 0 },
    ];

    fullQueue.forEach((e: any) => {
      if (e.arrival) {
        const d = new Date(e.arrival);
        const h = d.getHours();
        const bIdx = Math.floor(h / 2);
        if (buckets[bIdx]) buckets[bIdx].count += 1;
      }
    });

    const maxCount = Math.max(...buckets.map((b) => b.count), 1);
    return { buckets, maxCount };
  }, [fullQueue]);

  // Filtered queue based on status, area, search, and sorting
  const filteredQueue = useMemo(() => {
    let list = [...fullQueue];

    // Status filter
    if (statusFilter === "pending") {
      list = list.filter((e) => e.isPending);
    } else if (statusFilter === "triaged") {
      list = list.filter((e) => !e.isPending);
    }

    // Search query
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      list = list.filter((e: any) =>
        e.patient?.name?.toLowerCase().includes(q) ||
        e.patient?.mrn?.toLowerCase().includes(q) ||
        e.triage?.chief_complaint?.toLowerCase().includes(q) ||
        e.reason?.toLowerCase().includes(q)
      );
    }

    // Area / Department
    if (areaFilter !== "all") {
      list = list.filter((e: any) => e.department?.toLowerCase().includes(areaFilter));
    }

    // Sort: by default pending first, then by chosen criteria
    list.sort((a, b) => {
      if (a.isPending && !b.isPending) return -1;
      if (!a.isPending && b.isPending) return 1;

      if (sortBy === "acuity") {
        const aLvl = Number(a.triage?.acuity_level || 3);
        const bLvl = Number(b.triage?.acuity_level || 3);
        return aLvl - bLvl;
      } else if (sortBy === "name") {
        return (a.patient?.name || "").localeCompare(b.patient?.name || "");
      } else {
        // arrival time
        return new Date(b.arrival || 0).getTime() - new Date(a.arrival || 0).getTime();
      }
    });

    return list;
  }, [fullQueue, statusFilter, searchQuery, areaFilter, sortBy]);

  // Selected encounter data
  const selectedEncounter = useMemo(() => {
    if (!selectedEncounterId) {
      return filteredQueue[0] || fullQueue[0] || null;
    }
    return fullQueue.find((e: any) => e.encounter_id === selectedEncounterId) || filteredQueue[0] || null;
  }, [selectedEncounterId, filteredQueue, fullQueue]);

  // Load encounter data when patient changes
  useEffect(() => {
    if (selectedEncounter) {
      setSelectedEncounterId(selectedEncounter.encounter_id);
      const reason = selectedEncounter.triage?.chief_complaint || selectedEncounter.reason || "";
      setChiefComplaint(reason);
      setDuration(selectedEncounter.triage?.duration || "");
      setSelectedEsi(selectedEncounter.triage?.acuity_level ? String(selectedEncounter.triage.acuity_level) : "3");
      setAssignedSpecialty(selectedEncounter.triage?.specialty || selectedEncounter.department || "General Medicine");
      setAllergies(selectedEncounter.patient?.allergies || []);
      setNotes(selectedEncounter.triage?.nurse_notes || selectedEncounter.triage?.symptom_summary || "");
      if (selectedEncounter.vitals) {
        const bpSys = selectedEncounter.vitals.bp_systolic ?? "";
        const rrVal = selectedEncounter.vitals.respiratory_rate ?? selectedEncounter.vitals.resp_rate ?? selectedEncounter.vitals.rr ?? "";
        setVitals({
          bp_systolic: String(bpSys),
          bp_diastolic: String(selectedEncounter.vitals.bp_diastolic ?? ""),
          heart_rate: String(selectedEncounter.vitals.heart_rate ?? ""),
          rr: String(rrVal),
          spo2: String(selectedEncounter.vitals.spo2 ?? ""),
          temperature: String(selectedEncounter.vitals.temperature ?? ""),
          weight_kg: String(selectedEncounter.vitals.weight_kg ?? ""),
          height_cm: String(selectedEncounter.vitals.height_cm ?? ""),
        });
        setQsofaSBP(Number(bpSys) > 0 && Number(bpSys) <= 100);
        setQsofaRR(Number(rrVal) >= 22);
        setVitalsSuggested(false);
      } else {
        setVitals({ bp_systolic: "", bp_diastolic: "", heart_rate: "", rr: "", spo2: "", temperature: "", weight_kg: "", height_cm: "" });
        setQsofaSBP(false);
        setQsofaRR(false);
      }

      setJourney({
        patientId: selectedEncounter.patient?.patient_id,
        patientName: selectedEncounter.patient?.name,
        encounterId: selectedEncounter.encounter_id,
        department: selectedEncounter.department || "Emergency",
      });
    }
  }, [selectedEncounter?.encounter_id]);

  // Select patient function
  const handleSelectPatient = async (encounter: any) => {
    setSelectedEncounterId(encounter.encounter_id);
    const reason = encounter.triage?.chief_complaint || encounter.reason || "";
    setChiefComplaint(reason);
    setSelectedEsi(encounter.triage?.acuity_level ? String(encounter.triage.acuity_level) : "3");
    setAssignedSpecialty(encounter.triage?.specialty || encounter.department || "General Medicine");
    setAllergies(encounter.patient?.allergies || []);
    setNotes(encounter.triage?.nurse_notes || encounter.triage?.symptom_summary || "");

    if (encounter.vitals) {
      setVitals({
        bp_systolic: String(encounter.vitals.bp_systolic ?? ""),
        bp_diastolic: String(encounter.vitals.bp_diastolic ?? ""),
        heart_rate: String(encounter.vitals.heart_rate ?? ""),
        rr: String(encounter.vitals.respiratory_rate ?? encounter.vitals.resp_rate ?? encounter.vitals.rr ?? ""),
        spo2: String(encounter.vitals.spo2 ?? ""),
        temperature: String(encounter.vitals.temperature ?? ""),
        weight_kg: String(encounter.vitals.weight_kg ?? ""),
        height_cm: String(encounter.vitals.height_cm ?? ""),
      });
      setVitalsSuggested(false);
    } else if (encounter.patient?.patient_id) {
      try {
        const p360 = await api.patient360(encounter.patient.patient_id);
        if (p360?.latest_vitals) {
          const lv = p360.latest_vitals;
          const [sys, dia] = String(lv.bp || "120/80").split("/").map((n) => n.trim());
          setVitals({
            bp_systolic: sys || "120",
            bp_diastolic: dia || "80",
            heart_rate: String(lv.heart_rate ?? "76"),
            rr: String(lv.respiratory_rate ?? lv.resp_rate ?? lv.rr ?? "18"),
            spo2: String(lv.spo2 ?? "98"),
            temperature: String(lv.temperature ?? "98.6"),
            weight_kg: String(lv.weight_kg ?? "68"),
            height_cm: String(lv.height_cm ?? "165"),
          });
          setVitalsSuggested(true);
          setSuggestSource("Prior Medical Records");
        }
      } catch {
        // baseline
      }
    }
  };

  // Scroll directly to Assessment inputs when clicking patient row or Start Triage
  const handleStartTriageEntry = (encounter: any) => {
    void handleSelectPatient(encounter);
    setFocusPulse(true);
    window.setTimeout(() => {
      assessmentRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
      complaintInputRef.current?.focus();
    }, 60);
    window.setTimeout(() => setFocusPulse(false), 1400);
  };

  // Vital change handler
  const handleVitalChange = (field: keyof typeof vitals, val: string) => {
    setVitals((prev) => ({ ...prev, [field]: val }));
    setVitalsSuggested(false);
  };

  // Submit / Complete Triage
  const handleCompleteTriage = async () => {
    if (!selectedEncounter) {
      alert("Please select a patient from the triage queue first.");
      return;
    }
    setBusy(true);
    try {
      const payloadVitals = {
        bp_systolic: Number(vitals.bp_systolic) || 120,
        bp_diastolic: Number(vitals.bp_diastolic) || 80,
        heart_rate: Number(vitals.heart_rate) || 75,
        respiratory_rate: Number(vitals.rr) || 18,
        spo2: Number(vitals.spo2) || 98,
        temperature: Number(vitals.temperature) || 98.6,
        weight_kg: Number(vitals.weight_kg) || 68,
        height_cm: Number(vitals.height_cm) || 165,
      };

      const res = await api.triage(selectedEncounter.encounter_id, {
        encounter_id: selectedEncounter.encounter_id,
        symptom_text: chiefComplaint,
        duration: duration || "1 day",
        vitals: payloadVitals,
        nurse_notes: notes.trim() || undefined,
        allergies: allergies.length > 0 ? allergies : undefined,
      });

      // If user manually chose an ESI or doctor that differs, apply override
      if (selectedEsi && (selectedEsi !== res.triage?.result?.acuity_level || assignedDoctorId)) {
        const targetDoctorId = assignedDoctorId || res.doctor?.id || doctors?.[0]?.doctor_id;
        const targetSpecialty = assignedSpecialty || res.triage?.result?.specialty || doctors?.[0]?.specialty || "General Medicine";
        if (targetDoctorId) {
          await api.overrideTriage(selectedEncounter.encounter_id, {
            acuity_level: selectedEsi,
            specialty: targetSpecialty,
            doctor_id: targetDoctorId,
            reason: overrideReason.trim() || `Clinical Assessment confirmed ESI Level ${selectedEsi}`,
            overridden_by: selectedStaffId,
          });
        }
      }

      setActionNotice(`✓ Triage completed for ${selectedEncounter.patient?.name}. Consultation Token: ${res.token?.number || "Issued"}`);
      qc.invalidateQueries({ queryKey: ["triage-queue"] });
      qc.invalidateQueries({ queryKey: ["triage-recent-queue"] });
      qc.invalidateQueries({ queryKey: ["doctor-queue"] });
      qc.invalidateQueries({ queryKey: ["encounter-details", selectedEncounter.encounter_id] });
      qc.invalidateQueries({ queryKey: ["p360"] });

      setTimeout(() => setActionNotice(null), 5000);
    } catch (err: any) {
      alert(err?.message || "Failed to complete triage.");
    } finally {
      setBusy(false);
    }
  };

  // Change Doctor / Routing Override Submit
  const handleSaveRoutingOverride = async () => {
    if (!selectedEncounter) return;
    if (!assignedDoctorId && !assignedSpecialty) {
      alert("Please select a doctor and specialty.");
      return;
    }
    setBusy(true);
    try {
      const doc = doctors?.find((d: any) => d.doctor_id === assignedDoctorId) || doctors?.find((d: any) => d.specialty === assignedSpecialty);
      if (!doc) {
        alert("Please choose an available doctor for this specialty.");
        return;
      }

      await api.overrideTriage(selectedEncounter.encounter_id, {
        acuity_level: selectedEsi,
        specialty: assignedSpecialty || doc.specialty,
        doctor_id: doc.doctor_id,
        reason: overrideReason.trim() || "Triage routing updated by clinical staff",
        overridden_by: selectedStaffId,
      });

      setRoutingSuccessMsg(`Routing updated to Dr. ${doc.name} (${assignedSpecialty})`);
      setShowRoutingModal(false);
      qc.invalidateQueries({ queryKey: ["triage-queue"] });
      qc.invalidateQueries({ queryKey: ["triage-recent-queue"] });
      qc.invalidateQueries({ queryKey: ["doctor-queue"] });

      setTimeout(() => setRoutingSuccessMsg(null), 4000);
    } catch (err: any) {
      alert(err?.message || "Failed to update routing.");
    } finally {
      setBusy(false);
    }
  };

  // Add allergy
  const handleAddAllergy = () => {
    if (newAllergy.trim() && !allergies.includes(newAllergy.trim())) {
      setAllergies([...allergies, newAllergy.trim()]);
      setNewAllergy("");
      setShowAddAllergy(false);
    }
  };

  // Remove allergy
  const handleRemoveAllergy = (item: string) => {
    setAllergies(allergies.filter((a) => a !== item));
  };

  // Send Live Copilot Query
  const handleSendCopilot = async () => {
    if (!copilotQuery.trim() || copilotThinking) return;
    const userQ = copilotQuery.trim();
    setCopilotResponses((prev) => [...prev, { role: "user", text: userQ }]);
    setCopilotQuery("");
    setCopilotThinking(true);
    try {
      const res = await api.aiCopilot({
        message: userQ,
        role: "nurse",
        patient_id: selectedEncounter?.patient?.patient_id || null,
        encounter_id: selectedEncounter?.encounter_id || null,
        context_note: `ESI Level: ${selectedEsi}, Chief complaint: ${chiefComplaint || "Not entered"}, BP: ${vitals.bp_systolic || "-"}/${vitals.bp_diastolic || "-"}, HR: ${vitals.heart_rate || "-"}, SpO2: ${vitals.spo2 || "-"}%, RR: ${vitals.rr || "-"}`,
      });
      setCopilotResponses((prev) => [...prev, { role: "assistant", text: res.reply }]);
    } catch (err: any) {
      setCopilotResponses((prev) => [...prev, { role: "assistant", text: err?.message || "Copilot request failed." }]);
    } finally {
      setCopilotThinking(false);
    }
  };

  // ESI Color Config
  const ESI_CONFIG = [
    { level: "1", label: "1 Resus", color: "#ef4444", bg: "#fef2f2", border: "#fca5a5", desc: "Resuscitation" },
    { level: "2", label: "2 Emergent", color: "#f97316", bg: "#fff7ed", border: "#fdba74", desc: "Emergent" },
    { level: "3", label: "3 Urgent", color: "#eab308", bg: "#fefce8", border: "#fde047", desc: "Urgent" },
    { level: "4", label: "4 Less Urgent", color: "#22c55e", bg: "#f0fdf4", border: "#86efac", desc: "Less Urgent" },
    { level: "5", label: "5 Non-Urgent", color: "#3b82f6", bg: "#eff6ff", border: "#93c5fd", desc: "Non-Urgent" },
  ];

  // Specialty list & Available Doctors
  const specialties = useMemo(() => {
    if (!doctors?.length) return ["Cardiology", "Emergency", "General Medicine", "Orthopaedics", "Pulmonology", "Neurology"];
    return Array.from(new Set(doctors.map((d: any) => d.specialty).filter(Boolean))).sort() as string[];
  }, [doctors]);

  const availableDoctors = useMemo(() => {
    if (!doctors?.length) return [];
    return doctors.filter((d: any) => d.specialty === assignedSpecialty && d.available);
  }, [doctors, assignedSpecialty]);

  // Donut chart segment calculations
  const totalDonut = stats.level1Count + stats.level2Count + stats.level3Count + stats.level4Count + stats.level5Count;
  const p1 = Math.round((stats.level1Count / totalDonut) * 100);
  const p2 = Math.round((stats.level2Count / totalDonut) * 100);
  const p3 = Math.round((stats.level3Count / totalDonut) * 100);
  const p4 = Math.round((stats.level4Count / totalDonut) * 100);
  const p5 = 100 - (p1 + p2 + p3 + p4);

  return (
    <div className="min-h-screen bg-[#f8fafc] text-slate-800 pb-12 select-none">
      {/* Top Banner Notice */}
      {actionNotice && (
        <div className="fixed top-20 right-6 z-50 flex items-center gap-2 bg-emerald-600 text-white-force px-4 py-2.5 rounded-xl shadow-xl font-bold text-xs animate-in slide-in-from-top-4 duration-200">
          <CheckCircle2 size={16} />
          <span>{actionNotice}</span>
        </div>
      )}

      {routingSuccessMsg && (
        <div className="fixed top-20 right-6 z-50 flex items-center gap-2 bg-blue-600 text-white-force px-4 py-2.5 rounded-xl shadow-xl font-bold text-xs animate-in slide-in-from-top-4 duration-200">
          <CheckCircle2 size={16} />
          <span>{routingSuccessMsg}</span>
        </div>
      )}

      {/* Main Container */}
      <div className="space-y-4">
        
        {/* Workspace Title Bar */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white p-4 rounded-2xl border border-black/[0.06] shadow-xs">
          <div>
            <h1 className="text-2xl font-black text-slate-900 tracking-tight flex items-center gap-2.5">
              <span className="grid h-8 w-8 place-items-center rounded-xl bg-blue-50 text-blue-600">
                <HeartPulse size={20} />
              </span>
              Triage
            </h1>
            <p className="text-xs text-slate-500 font-medium mt-0.5">
              Assess, prioritize and initiate care for incoming patients.
            </p>
          </div>

          {/* Quick Header Indicators & Actions */}
          <div className="flex min-w-0 flex-wrap items-center gap-2.5 sm:gap-4">
            <AssistantButton title="Triage Copilot" onClick={() => setAssistantOpen(true)} />
            <div className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-slate-50 border border-slate-200/70 text-xs">
              <span className="text-slate-400 font-semibold">ER Status:</span>
              <span className="flex items-center gap-1.5 font-bold text-emerald-600">
                <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
                Operational
              </span>
            </div>

            <div className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-slate-50 border border-slate-200/70 text-xs">
              <span className="text-slate-400 font-semibold">Pending Queue:</span>
              <span className="font-bold text-slate-700 flex items-center gap-1">
                {stats.pendingCount} waiting <Activity size={12} className="text-blue-500" />
              </span>
            </div>

            <div className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-slate-50 border border-slate-200/70 text-xs">
              <span className="text-slate-400 font-semibold">Patients in Queue:</span>
              <span className="font-extrabold text-blue-600">{stats.pendingCount}</span>
            </div>

            <div className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-slate-50 border border-slate-200/70 text-xs">
              <span className="text-slate-400 font-semibold">Triage in Progress:</span>
              <span className="font-extrabold text-amber-600">{stats.triagedCount}</span>
            </div>

            {/* Staff Profile Pill */}
            <div className="flex items-center gap-2.5 pl-2 border-l border-slate-200">
              <span className="grid h-8 w-8 place-items-center rounded-xl bg-blue-600 text-xs font-black text-white-force shadow-2xs">
                {staffInitials}
              </span>
              <div className="text-left">
                <div className="flex min-w-0 flex-wrap items-center gap-1.5 text-sm font-semibold text-slate-900">
                  <span>{activeStaff.name}</span>
                  {staff && staff.length > 1 && (
                    <select
                      aria-label="Triage nurse"
                      value={selectedStaffId}
                      onChange={(e) => {
                        setSelectedStaffId(e.target.value);
                        localStorage.setItem("selected_triage_staff_id", e.target.value);
                      }}
                      className="min-w-0 max-w-full text-xs font-semibold text-slate-600 bg-transparent border-0 cursor-pointer hover:text-slate-800"
                    >
                      {staff.map((s: any) => (
                        <option key={s.staff_id} value={s.staff_id}>
                          {s.name} ({s.room || "Triage"})
                        </option>
                      ))}
                    </select>
                  )}
                </div>
                <div className="text-xs text-slate-500 font-medium leading-tight">
                  {activeStaff.specialty || "Triage Nurse"}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* 6 Top Stat Cards - Computed dynamically from actual data */}
        <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-6 gap-3">
          {/* Card 1: In Queue */}
          <div 
            onClick={() => setStatusFilter("pending")}
            className={`p-3.5 rounded-2xl border transition cursor-pointer ${
              statusFilter === "pending" ? "bg-white border-blue-500/40 shadow-xs ring-2 ring-blue-500/10" : "bg-white border-black/[0.06] hover:border-slate-300 shadow-xs"
            }`}
          >
            <div className="flex items-center justify-between text-slate-500">
              <span className="grid h-8 w-8 place-items-center rounded-xl bg-blue-50 text-blue-600">
                <Users size={16} />
              </span>
              <span className="text-xs font-bold text-blue-600 hover:underline">View Queue</span>
            </div>
            <div className="mt-2 text-2xl font-black text-slate-900">{stats.pendingCount}</div>
            <div className="text-xs font-medium text-slate-500">In Queue</div>
          </div>

          {/* Card 2: In Triage */}
          <div 
            onClick={() => setStatusFilter("triaged")}
            className={`p-3.5 rounded-2xl border transition cursor-pointer ${
              statusFilter === "triaged" ? "bg-white border-purple-500/40 shadow-xs ring-2 ring-purple-500/10" : "bg-white border-black/[0.06] hover:border-slate-300 shadow-xs"
            }`}
          >
            <div className="flex items-center justify-between text-slate-500">
              <span className="grid h-8 w-8 place-items-center rounded-xl bg-purple-50 text-purple-600">
                <Stethoscope size={16} />
              </span>
              <span className="text-xs font-bold text-purple-600 hover:underline">View List</span>
            </div>
            <div className="mt-2 text-2xl font-black text-slate-900">{stats.triagedCount}</div>
            <div className="text-xs font-medium text-slate-500">In Triage</div>
          </div>

          {/* Card 3: High Priority Level 1 & 2 */}
          <div className="p-3.5 rounded-2xl bg-white border border-black/[0.06] shadow-xs">
            <div className="flex items-center justify-between text-slate-500">
              <span className="grid h-8 w-8 place-items-center rounded-xl bg-red-50 text-red-600">
                <AlertTriangle size={16} />
              </span>
              <span className="text-xs font-bold text-red-600">Level 1 & 2</span>
            </div>
            <div className="mt-2 text-2xl font-black text-red-600">{stats.highPriority}</div>
            <div className="text-xs font-medium text-slate-500">High Priority</div>
          </div>

          {/* Card 4: Medium Priority Level 3 */}
          <div className="p-3.5 rounded-2xl bg-white border border-black/[0.06] shadow-xs">
            <div className="flex items-center justify-between text-slate-500">
              <span className="grid h-8 w-8 place-items-center rounded-xl bg-amber-50 text-amber-600">
                <AlertCircle size={16} />
              </span>
              <span className="text-xs font-bold text-amber-600">Level 3</span>
            </div>
            <div className="mt-2 text-2xl font-black text-amber-600">{stats.mediumPriority}</div>
            <div className="text-xs font-medium text-slate-500">Medium Priority</div>
          </div>

          {/* Card 5: Low Priority Level 4 & 5 */}
          <div className="p-3.5 rounded-2xl bg-white border border-black/[0.06] shadow-xs">
            <div className="flex items-center justify-between text-slate-500">
              <span className="grid h-8 w-8 place-items-center rounded-xl bg-emerald-50 text-emerald-600">
                <CheckCircle2 size={16} />
              </span>
              <span className="text-xs font-bold text-emerald-600">Level 4 & 5</span>
            </div>
            <div className="mt-2 text-2xl font-black text-emerald-600">{stats.lowPriority}</div>
            <div className="text-xs font-medium text-slate-500">Low Priority</div>
          </div>

          {/* Card 6: Critical / Resus */}
          <div className="p-3.5 rounded-2xl bg-white border border-black/[0.06] shadow-xs">
            <div className="flex items-center justify-between text-slate-500">
              <span className="grid h-8 w-8 place-items-center rounded-xl bg-cyan-50 text-cyan-600">
                <HeartPulse size={16} />
              </span>
              <span className="text-xs font-bold text-cyan-600">Active</span>
            </div>
            <div className="mt-2 text-2xl font-black text-cyan-600">{stats.criticalResus}</div>
            <div className="text-xs font-medium text-slate-500">Critical / Resus</div>
          </div>
        </div>

        {/* Full-Width Triage Queue Table Panel */}
        <div className="bg-white rounded-2xl border border-black/[0.06] shadow-xs p-4 space-y-3">
          {/* Panel Header */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-extrabold text-slate-900 flex items-center gap-2">
                Triage Queue
              </h2>
              <span className="text-xs text-slate-400 font-medium">
                Showing {filteredQueue.length} patient{filteredQueue.length === 1 ? "" : "s"} ({stats.pendingCount} pending at top)
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {/* Status Filter Dropdown */}
              <select
                aria-label="Queue status"
                value={statusFilter}
                onChange={(e: any) => setStatusFilter(e.target.value)}
                className="text-xs font-bold bg-white text-slate-800 border border-slate-300 rounded-xl px-3 py-1.5 shadow-2xs outline-none cursor-pointer hover:border-slate-400"
                style={{ backgroundColor: "#ffffff", color: "#1e293b" }}
              >
                <option value="all" className="bg-white text-slate-800">All Status (Full Queue)</option>
                <option value="pending" className="bg-white text-slate-800">Pending Triage ({stats.pendingCount})</option>
                <option value="triaged" className="bg-white text-slate-800">Triaged ({stats.triagedCount})</option>
              </select>

              <select
                aria-label="Queue area"
                value={areaFilter}
                onChange={(e) => setAreaFilter(e.target.value)}
                className="text-xs font-bold bg-white text-slate-800 border border-slate-300 rounded-xl px-3 py-1.5 shadow-2xs outline-none cursor-pointer hover:border-slate-400"
                style={{ backgroundColor: "#ffffff", color: "#1e293b" }}
              >
                <option value="all" className="bg-white text-slate-800">All Areas (OPD / ED)</option>
                <option value="emergency" className="bg-white text-slate-800">Emergency</option>
                <option value="triage" className="bg-white text-slate-800">Triage Bay</option>
                <option value="cardiology" className="bg-white text-slate-800">Cardiology</option>
              </select>

              <select
                aria-label="Sort triage queue"
                value={sortBy}
                onChange={(e: any) => setSortBy(e.target.value)}
                className="text-xs font-bold bg-white text-slate-800 border border-slate-300 rounded-xl px-3 py-1.5 shadow-2xs outline-none cursor-pointer hover:border-slate-400"
                style={{ backgroundColor: "#ffffff", color: "#1e293b" }}
              >
                <option value="arrival" className="bg-white text-slate-800">Sort: Arrival Time</option>
                <option value="acuity" className="bg-white text-slate-800">Sort: Acuity</option>
                <option value="name" className="bg-white text-slate-800">Sort: Name</option>
              </select>

              <button
                onClick={() => { refetchPending(); refetchRecent(); }}
                className="p-1.5 rounded-xl border border-slate-300 bg-white text-slate-600 hover:bg-slate-50 transition shadow-2xs"
                title="Refresh Queue"
              >
                <RefreshCw size={13} />
              </button>
            </div>
          </div>

          {/* Search input */}
          <div className="relative max-w-md">
            <Search size={13} className="absolute left-3 top-2.5 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search patient by name, MRN, complaint..."
              className="w-full pl-8 pr-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-xl outline-none focus:bg-white focus:border-blue-500"
            />
          </div>

          {/* Table of Queue Patients */}
          <div className="overflow-x-auto rounded-xl border border-slate-100 min-[1100px]:max-h-[420px] min-[1100px]:overflow-y-auto">
            <table role="table" className="worklist-table w-full min-[1100px]:min-w-[900px] text-left border-collapse text-xs">
              <thead role="rowgroup" className="sticky top-0 bg-slate-50/95 backdrop-blur-xs z-10 border-b border-slate-200/80">
                <tr role="row" className="text-slate-500 font-bold uppercase tracking-wider text-xs whitespace-nowrap">
                  <th role="columnheader" scope="col" className="py-2.5 px-3 w-10">#</th>
                  <th role="columnheader" scope="col" className="py-2.5 px-3">Patient</th>
                  <th role="columnheader" scope="col" className="py-2.5 px-3">Age / Sex</th>
                  <th role="columnheader" scope="col" className="py-2.5 px-3">Chief Complaint</th>
                  <th role="columnheader" scope="col" className="py-2.5 px-3">Triage Level</th>
                  <th role="columnheader" scope="col" className="py-2.5 px-3">Arrival</th>
                  <th role="columnheader" scope="col" className="py-2.5 px-3">Wait</th>
                  <th role="columnheader" scope="col" className="py-2.5 px-3">Status</th>
                  <th role="columnheader" scope="col" className="py-2.5 px-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody role="rowgroup" className="divide-y divide-slate-100">
                {filteredQueue.length === 0 ? (
                  <tr role="row">
                    <td role="cell" colSpan={9} className="text-center py-8 text-slate-400 font-medium">
                      No patients matched the search filter.
                    </td>
                  </tr>
                ) : (
                  filteredQueue.map((enc: any, index: number) => {
                    const isSelected = selectedEncounterId === enc.encounter_id;
                    const explicitLevel = enc.triage?.acuity_level ? String(enc.triage.acuity_level) : null;
                    const levelObj = explicitLevel ? ESI_CONFIG.find((e) => e.level === explicitLevel) : null;
                    const arrivalDate = enc.arrival ? new Date(enc.arrival) : null;
                    const arrivalTimeStr = arrivalDate ? arrivalDate.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) : "—";
                    const waitMins = arrivalDate ? Math.max(0, Math.round((Date.now() - arrivalDate.getTime()) / 60000)) : null;
                    const waitLabel = waitMins == null ? "—" : waitMins >= 60 ? `${Math.floor(waitMins / 60)}h ${waitMins % 60}m` : `${waitMins} min`;

                    return (
                      <tr role="row"
                        key={enc.encounter_id}
                        onClick={() => handleStartTriageEntry(enc)}
                        className={`cursor-pointer transition group ${
                          isSelected
                            ? "bg-sky-50/70 font-semibold border-l-4 border-l-[#0078d4]"
                            : enc.isPending
                            ? "hover:bg-amber-50/40 bg-white"
                            : "hover:bg-slate-50/80 bg-slate-50/20"
                        }`}
                      >
                        <td role="cell" data-label="Queue number" className="py-2.5 px-3 text-slate-400 font-bold whitespace-nowrap">{index + 1}</td>
                        <td role="cell" data-label="Patient" className="py-2.5 px-3 whitespace-nowrap">
                          <div className="flex items-center gap-2.5">
                            <div className="h-7 w-7 rounded-full bg-slate-100 text-slate-700 font-extrabold grid place-items-center text-xs shrink-0">
                              {(enc.patient?.name || "PT").slice(0, 2).toUpperCase()}
                            </div>
                            <div>
                              <div className="font-extrabold text-slate-900 leading-tight">
                                {enc.patient?.name || "Patient"}
                              </div>
                              <div className="text-xs text-slate-400 font-mono">
                                {enc.patient?.mrn || "No MRN"}
                              </div>
                            </div>
                          </div>
                        </td>
                        <td role="cell" data-label="Age / sex" className="py-2.5 px-3 text-slate-600 whitespace-nowrap font-medium">
                          {enc.patient?.age != null ? `${enc.patient.age} Y` : "—"} / {enc.patient?.gender ? enc.patient.gender.slice(0, 1) : "—"}
                        </td>
                        <td role="cell" data-label="Chief complaint" className="py-2.5 px-3 text-slate-800 max-w-[240px] truncate font-medium" title={enc.triage?.chief_complaint || enc.reason || ""}>
                          {enc.triage?.chief_complaint || enc.reason || "Presenting complaint"}
                        </td>
                        <td role="cell" data-label="Triage level" className="py-2.5 px-3 whitespace-nowrap">
                          {levelObj ? (
                            <span
                              className="inline-flex items-center gap-1.5 rounded-md px-2.5 py-0.5 text-xs font-bold border whitespace-nowrap"
                              style={{
                                backgroundColor: levelObj.bg,
                                color: levelObj.color,
                                borderColor: levelObj.border,
                              }}
                            >
                              <span className="h-1.5 w-1.5 rounded-full shrink-0" style={{ backgroundColor: levelObj.color }} />
                              Level {levelObj.level} · {levelObj.desc}
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1.5 rounded-md px-2.5 py-0.5 text-xs font-bold border bg-slate-100 text-slate-600 border-slate-200 whitespace-nowrap">
                              <span className="h-1.5 w-1.5 rounded-full bg-amber-500 shrink-0" />
                              Awaiting Triage
                            </span>
                          )}
                        </td>
                        <td role="cell" data-label="Arrival" className="py-2.5 px-3 text-slate-600 font-mono text-xs whitespace-nowrap">{arrivalTimeStr}</td>
                        <td role="cell" data-label="Wait" className="py-2.5 px-3 whitespace-nowrap">
                          <span className={`font-extrabold ${waitMins == null ? "text-slate-400" : waitMins > 30 ? "text-red-600" : waitMins > 10 ? "text-amber-600" : "text-emerald-600"}`}>
                            {waitLabel}
                          </span>
                        </td>
                        <td role="cell" data-label="Status" className="py-2.5 px-3 whitespace-nowrap">
                          <span className={`inline-flex items-center gap-1.5 text-xs font-bold whitespace-nowrap ${enc.isPending ? "text-amber-700" : "text-emerald-700"}`}>
                            <span className={`h-1.5 w-1.5 rounded-full shrink-0 ${enc.isPending ? "bg-amber-500 animate-pulse" : "bg-emerald-500"}`} />
                            {enc.isPending ? "Pending Triage" : "Triaged"}
                          </span>
                        </td>
                        <td role="cell" className="py-2.5 px-3 text-right whitespace-nowrap">
                          <div className="inline-flex items-center justify-end gap-1.5">
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleStartTriageEntry(enc);
                              }}
                              className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-extrabold transition shadow-2xs ${
                                enc.isPending
                                  ? "bg-[#0078d4] hover:bg-[#106ebe] text-white-force"
                                  : "border border-slate-200 bg-white hover:bg-slate-50 text-slate-700"
                              }`}
                            >
                              <Stethoscope size={12} />
                              {enc.isPending ? "Start Triage" : "Edit Triage"}
                            </button>

                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                void handleSelectPatient(enc);
                                setShowRoutingModal(true);
                              }}
                              title="Change Doctor Routing"
                              className="p-1.5 rounded-lg border border-slate-200 bg-white text-purple-600 hover:bg-purple-50 hover:border-purple-200 transition"
                            >
                              <ArrowRight size={13} />
                            </button>

                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setActionNotice(`Printing wristband for ${enc.patient?.name || "patient"}...`);
                                setTimeout(() => setActionNotice(null), 3000);
                              }}
                              title="Print Wristband"
                              className="p-1.5 rounded-lg border border-slate-200 bg-white text-emerald-600 hover:bg-emerald-50 hover:border-emerald-200 transition"
                            >
                              <Printer size={13} />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>

          {/* Status filter toggle pills */}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100 text-xs">
            <span className="text-slate-500 font-semibold">Filter Queue View:</span>
            <div className="inline-flex items-center gap-1.5 p-1 bg-slate-100/90 rounded-xl border border-slate-200/70">
              <button
                type="button"
                onClick={() => setStatusFilter("all")}
                className={`px-3 py-1 rounded-lg text-xs font-bold transition ${
                  statusFilter === "all"
                    ? "bg-[#0078d4] text-white-force shadow-2xs font-extrabold"
                    : "bg-transparent text-slate-600 hover:text-slate-900 hover:bg-white/70"
                }`}
              >
                Full Queue ({fullQueue.length})
              </button>
              <button
                type="button"
                onClick={() => setStatusFilter("pending")}
                className={`px-3 py-1 rounded-lg text-xs font-bold transition ${
                  statusFilter === "pending"
                    ? "bg-amber-500 text-white-force shadow-2xs font-extrabold"
                    : "bg-transparent text-amber-700 hover:text-amber-900 hover:bg-amber-100/60"
                }`}
              >
                Pending Only ({stats.pendingCount})
              </button>
              <button
                type="button"
                onClick={() => setStatusFilter("triaged")}
                className={`px-3 py-1 rounded-lg text-xs font-bold transition ${
                  statusFilter === "triaged"
                    ? "bg-emerald-600 text-white-force shadow-2xs font-extrabold"
                    : "bg-transparent text-emerald-700 hover:text-emerald-900 hover:bg-emerald-100/60"
                }`}
              >
                Triaged Only ({stats.triagedCount})
              </button>
            </div>
          </div>
        </div>

        {/* 2-Column Main Clinical Workspace Grid: Patient Assessment + Analytics (8 cols) | AI Copilot & Actions (4 cols) */}
        <div className="grid min-w-0 grid-cols-1 xl:grid-cols-12 gap-4 items-start">
          <div className="xl:col-span-8 space-y-4">
            {/* Patient Details & Triage Assessment appear here */}

            {/* Patient Details Banner Card */}
            <div className="bg-white rounded-2xl border border-black/[0.06] shadow-xs p-4 space-y-3">
              <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                <h3 className="text-sm font-extrabold text-slate-900">Patient Details</h3>
                <button
                  type="button"
                  onClick={() => setPatientDetailsCollapsed(!patientDetailsCollapsed)}
                  className="text-slate-400 hover:text-slate-600"
                >
                  {patientDetailsCollapsed ? <ChevronDown size={16} /> : <ChevronUp size={16} />}
                </button>
              </div>

              {!patientDetailsCollapsed && (
                <div className="flex items-start gap-3">
                  <div className="h-12 w-12 rounded-2xl bg-slate-100 text-slate-600 font-extrabold grid place-items-center text-sm shrink-0">
                    {(selectedEncounter?.patient?.name || "—").slice(0, 2).toUpperCase()}
                  </div>

                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between">
                      <h4 className="text-base font-black text-slate-900 truncate">
                        {selectedEncounter?.patient?.name || "No Patient Selected"}
                      </h4>
                      <span className={`rounded-full px-2 py-0.5 text-xs font-extrabold border ${selectedEncounter?.isPending ? "bg-amber-50 text-amber-700 border-amber-200" : selectedEncounter ? "bg-emerald-50 text-emerald-700 border-emerald-200" : "bg-slate-100 text-slate-600 border-slate-200"}`}>
                        {selectedEncounter ? (selectedEncounter.isPending ? "Pending Triage" : "Triaged") : "Waiting"}
                      </span>
                    </div>

                    <div className="text-xs text-slate-500 font-medium mt-0.5">
                      {selectedEncounter?.patient?.age ?? "—"} Y · {selectedEncounter?.patient?.gender || "—"} · MRN: {selectedEncounter?.patient?.mrn || "—"}
                    </div>

                    <div className="text-xs text-slate-500 mt-1">
                      Phone: <span className="font-mono">{selectedEncounter?.patient?.mobile || "—"}</span>
                    </div>

                    <div className="text-xs text-slate-400 mt-0.5">
                      Arrived: {selectedEncounter?.arrival ? new Date(selectedEncounter.arrival).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) : "—"}
                    </div>

                    <div className="text-xs text-slate-500 font-medium mt-0.5">
                      Station: <span className="text-slate-800 font-bold">{activeStaff?.room || "Triage Room 1"}{activeStaff?.floor ? ` (${activeStaff.floor})` : ""}</span>
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Triage Assessment Form Card */}
            <div
              ref={assessmentRef}
              className={`bg-white rounded-2xl border shadow-xs p-4 space-y-4 transition-all duration-300 ${
                focusPulse ? "ring-2 ring-[#0078d4]/40 border-[#0078d4]/50" : "border-black/[0.06]"
              }`}
            >
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-extrabold text-slate-900">Triage Assessment</h3>
                {selectedEncounter?.token?.number && (
                  <span className="text-xs font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-lg border border-emerald-200">
                    Token: {selectedEncounter.token.number}
                  </span>
                )}
              </div>

              {/* Triage Level (ESI) 5 Selectable Buttons */}
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-slate-700">Triage Level (ESI)</label>
                <div className="grid grid-cols-5 gap-1.5">
                  {ESI_CONFIG.map((esi) => {
                    const isSelected = selectedEsi === esi.level;
                    return (
                      <button
                        key={esi.level}
                        type="button"
                        onClick={() => setSelectedEsi(esi.level)}
                        className={`py-2 px-1 rounded-xl text-center transition font-bold border flex flex-col items-center justify-center ${
                          isSelected
                            ? "shadow-sm text-white-force"
                            : "bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100"
                        }`}
                        style={{
                          backgroundColor: isSelected ? esi.color : undefined,
                          borderColor: isSelected ? esi.color : undefined,
                        }}
                      >
                        <span className="text-xs">{esi.level}</span>
                        <span className="text-xs/none truncate w-full">{esi.desc}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Chief Complaint Input */}
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-slate-700">Chief Complaint</label>
                <div className="relative">
                  <input
                    ref={complaintInputRef}
                    type="text"
                    aria-label="Chief complaint"
                    value={chiefComplaint}
                    onChange={(e) => setChiefComplaint(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs font-semibold text-slate-800 pr-8 focus:bg-white focus:border-blue-500 outline-none"
                    placeholder="Enter presenting complaint..."
                  />
                  {chiefComplaint && (
                    <button
                      type="button"
                      onClick={() => setChiefComplaint("")}
                      className="absolute right-2.5 top-2.5 text-slate-400 hover:text-slate-600"
                    >
                      <X size={14} />
                    </button>
                  )}
                </div>
              </div>

              {/* Vital Signs Grid (5 measurement cards) */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-bold text-slate-700">Vital Signs</label>
                  {vitalsSuggested && (
                    <span className="text-xs text-amber-600 font-bold bg-amber-50 px-2 py-0.5 rounded-md border border-amber-200">
                      Suggested from {suggestSource}
                    </span>
                  )}
                </div>

                <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 xl:grid-cols-5">
                  {/* BP */}
                  <div className="p-2 rounded-xl bg-slate-50 border border-slate-200 text-center">
                    <div className="text-xs/none font-bold text-slate-400 uppercase">BP</div>
                    <div className="flex items-center justify-center my-0.5">
                      <input
                        type="text"
                        aria-label="Blood pressure in millimeters of mercury"
                        value={`${vitals.bp_systolic}/${vitals.bp_diastolic}`}
                        onChange={(e) => {
                          const [s, d] = e.target.value.split("/");
                          handleVitalChange("bp_systolic", s || "");
                          if (d !== undefined) handleVitalChange("bp_diastolic", d || "");
                        }}
                        className="w-full text-center text-xs font-extrabold text-slate-900 bg-transparent outline-none"
                      />
                    </div>
                    <div className="text-xs/none text-slate-400">mmHg</div>
                  </div>

                  {/* HR */}
                  <div className="p-2 rounded-xl bg-slate-50 border border-slate-200 text-center">
                    <div className="text-xs/none font-bold text-slate-400 uppercase">HR</div>
                    <input
                      type="number"
                      aria-label="Heart rate"
                      value={vitals.heart_rate}
                      onChange={(e) => handleVitalChange("heart_rate", e.target.value)}
                      className="w-full text-center text-xs font-extrabold text-red-600 bg-transparent outline-none my-0.5"
                    />
                    <div className="text-xs/none text-slate-400">bpm</div>
                  </div>

                  {/* RR */}
                  <div className="p-2 rounded-xl bg-slate-50 border border-slate-200 text-center">
                    <div className="text-xs/none font-bold text-slate-400 uppercase">RR</div>
                    <input
                      type="number"
                      aria-label="Respiratory rate"
                      value={vitals.rr}
                      onChange={(e) => handleVitalChange("rr", e.target.value)}
                      className="w-full text-center text-xs font-extrabold text-slate-900 bg-transparent outline-none my-0.5"
                    />
                    <div className="text-xs/none text-slate-400">/min</div>
                  </div>

                  {/* SpO2 */}
                  <div className="p-2 rounded-xl bg-slate-50 border border-slate-200 text-center">
                    <div className="text-xs/none font-bold text-slate-400 uppercase">SpO₂</div>
                    <input
                      type="number"
                      aria-label="Oxygen saturation"
                      value={vitals.spo2}
                      onChange={(e) => handleVitalChange("spo2", e.target.value)}
                      className="w-full text-center text-xs font-extrabold text-slate-900 bg-transparent outline-none my-0.5"
                    />
                    <div className="text-xs/none text-slate-400">%</div>
                  </div>

                  {/* Temp */}
                  <div className="p-2 rounded-xl bg-slate-50 border border-slate-200 text-center">
                    <div className="text-xs/none font-bold text-slate-400 uppercase">Temp</div>
                    <input
                      type="number"
                      step="0.1"
                      aria-label="Temperature"
                      value={vitals.temperature}
                      onChange={(e) => handleVitalChange("temperature", e.target.value)}
                      className="w-full text-center text-xs font-extrabold text-slate-900 bg-transparent outline-none my-0.5"
                    />
                    <div className="text-xs/none text-slate-400">°F</div>
                  </div>

                  {/* Weight */}
                  <div className="p-2 rounded-xl bg-slate-50 border border-slate-200 text-center">
                    <div className="text-xs/none font-bold text-slate-400 uppercase">Weight</div>
                    <input
                      type="number"
                      aria-label="Weight in kilograms"
                      value={vitals.weight_kg}
                      onChange={(e) => handleVitalChange("weight_kg", e.target.value)}
                      className="w-full text-center text-xs font-extrabold text-slate-900 bg-transparent outline-none my-0.5"
                    />
                    <div className="text-xs/none text-slate-400">kg</div>
                  </div>

                  {/* Height */}
                  <div className="p-2 rounded-xl bg-slate-50 border border-slate-200 text-center">
                    <div className="text-xs/none font-bold text-slate-400 uppercase">Height</div>
                    <input
                      type="number"
                      aria-label="Height in centimeters"
                      value={vitals.height_cm}
                      onChange={(e) => handleVitalChange("height_cm", e.target.value)}
                      className="w-full text-center text-xs font-extrabold text-slate-900 bg-transparent outline-none my-0.5"
                    />
                    <div className="text-xs/none text-slate-400">cm</div>
                  </div>
                </div>
              </div>

              {/* Pain Score (0-10) Bar */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-bold text-slate-700">Pain Score (0-10)</label>
                  <span className="text-xs font-extrabold text-red-600">{painScore} / 10</span>
                </div>

                <div className="grid grid-cols-6 gap-1 sm:grid-cols-11">
                  {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((score) => {
                    const isSelected = painScore === score;
                    const isHigh = score >= 7;
                    const isMed = score >= 4 && score < 7;
                    return (
                      <button
                        key={score}
                        type="button"
                        onClick={() => setPainScore(score)}
                        className={`h-7 rounded-lg text-xs font-bold transition ${
                          isSelected
                            ? isHigh
                              ? "bg-red-600 text-white-force shadow-xs"
                              : isMed
                              ? "bg-amber-500 text-white-force shadow-xs"
                              : "bg-emerald-600 text-white-force shadow-xs"
                            : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                        }`}
                      >
                        {score}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Sepsis Screening (qSOFA) */}
              <div className="space-y-2 pt-1 border-t border-slate-100">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-bold text-slate-700">Sepsis Screening (qSOFA)</label>
                </div>

                <div className="grid grid-cols-12 gap-3 items-center">
                  <div className="col-span-8 space-y-2 text-xs">
                    {/* Item 1 */}
                    <div className="flex items-center justify-between">
                      <span className="text-slate-600 font-medium">1. RR ≥ 22 /min</span>
                      <div className="flex rounded-lg overflow-hidden border border-slate-200">
                        <button
                          type="button"
                          onClick={() => setQsofaRR(true)}
                          className={`px-2.5 py-0.5 text-xs font-bold ${
                            qsofaRR ? "bg-red-600 text-white-force" : "bg-slate-50 text-slate-600"
                          }`}
                        >
                          Yes
                        </button>
                        <button
                          type="button"
                          onClick={() => setQsofaRR(false)}
                          className={`px-2.5 py-0.5 text-xs font-bold ${
                            !qsofaRR ? "bg-slate-600 text-white" : "bg-slate-50 text-slate-600"
                          }`}
                        >
                          No
                        </button>
                      </div>
                    </div>

                    {/* Item 2 */}
                    <div className="flex items-center justify-between">
                      <span className="text-slate-600 font-medium">2. SBP ≤ 100 mmHg</span>
                      <div className="flex rounded-lg overflow-hidden border border-slate-200">
                        <button
                          type="button"
                          onClick={() => setQsofaSBP(true)}
                          className={`px-2.5 py-0.5 text-xs font-bold ${
                            qsofaSBP ? "bg-red-600 text-white-force" : "bg-slate-50 text-slate-600"
                          }`}
                        >
                          Yes
                        </button>
                        <button
                          type="button"
                          onClick={() => setQsofaSBP(false)}
                          className={`px-2.5 py-0.5 text-xs font-bold ${
                            !qsofaSBP ? "bg-slate-600 text-white" : "bg-slate-50 text-slate-600"
                          }`}
                        >
                          No
                        </button>
                      </div>
                    </div>

                    {/* Item 3 */}
                    <div className="flex items-center justify-between">
                      <span className="text-slate-600 font-medium">3. Altered Mental Status</span>
                      <div className="flex rounded-lg overflow-hidden border border-slate-200">
                        <button
                          type="button"
                          onClick={() => setQsofaAMS(true)}
                          className={`px-2.5 py-0.5 text-xs font-bold ${
                            qsofaAMS ? "bg-red-600 text-white-force" : "bg-slate-50 text-slate-600"
                          }`}
                        >
                          Yes
                        </button>
                        <button
                          type="button"
                          onClick={() => setQsofaAMS(false)}
                          className={`px-2.5 py-0.5 text-xs font-bold ${
                            !qsofaAMS ? "bg-slate-600 text-white" : "bg-slate-50 text-slate-600"
                          }`}
                        >
                          No
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* Sepsis Risk Badge on the Right */}
                  <div className="col-span-4 p-2.5 rounded-xl bg-amber-50 border border-amber-200/80 text-center">
                    <div className="text-xs font-bold text-amber-700 uppercase">Sepsis Risk</div>
                    <div className="text-xs font-black text-amber-800 mt-0.5 flex items-center justify-center gap-1">
                      <AlertTriangle size={12} className="text-amber-600" />
                      {qsofaScore >= 2 ? "High Risk" : qsofaScore === 1 ? "Moderate" : "Low Risk"}
                    </div>
                    <div className="text-xs text-slate-500 mt-0.5 font-medium">Score: {qsofaScore}</div>
                    <button type="button" className="text-xs/none text-blue-600 font-bold hover:underline mt-1 block w-full">
                      View Details
                    </button>
                  </div>
                </div>
              </div>

              {/* Allergies & Notes */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1 border-t border-slate-100">
                <div className="space-y-1">
                  <label className="text-xs font-bold text-slate-700">Allergies</label>
                  <div className="flex flex-wrap gap-1.5">
                    {allergies.map((alg) => (
                      <span key={alg} className="inline-flex items-center gap-1 rounded-md bg-slate-100 border border-slate-200 px-2 py-1 text-xs font-bold text-slate-700">
                        {alg}
                        <button type="button" onClick={() => handleRemoveAllergy(alg)} className="text-slate-400 hover:text-slate-600">
                          <X size={12} />
                        </button>
                      </span>
                    ))}
                    {showAddAllergy ? (
                      <div className="flex items-center gap-1 mt-1">
                        <input
                          type="text"
                          value={newAllergy}
                          onChange={(e) => setNewAllergy(e.target.value)}
                          onKeyDown={(e) => e.key === "Enter" && handleAddAllergy()}
                          className="w-24 text-xs bg-white border border-slate-300 rounded px-1.5 py-0.5 outline-none"
                          placeholder="e.g. Sulfa"
                        />
                        <button type="button" onClick={handleAddAllergy} className="text-xs bg-blue-600 text-white-force px-1.5 py-0.5 rounded font-bold">Add</button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setShowAddAllergy(true)}
                        className="text-xs text-blue-600 font-bold px-1.5 py-0.5 rounded border border-dashed border-blue-300 hover:bg-blue-50"
                      >
                        + Add
                      </button>
                    )}
                  </div>
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-bold text-slate-700">Notes</label>
                  <input
                    type="text"
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Enter notes..."
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-2.5 py-1.5 text-xs font-medium text-slate-800 outline-none focus:bg-white focus:border-blue-500"
                  />
                </div>
              </div>

              {/* Bottom Actions: Save, Complete Triage, Send to Treatment Area */}
              <div className="space-y-2 pt-2 border-t border-slate-100">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleCompleteTriage}
                    disabled={busy}
                    className="flex-1 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-extrabold rounded-xl transition"
                  >
                    Save
                  </button>

                  <button
                    type="button"
                    onClick={handleCompleteTriage}
                    disabled={busy}
                    className="flex-[2] py-2.5 bg-[#0078d4] hover:bg-[#106ebe] text-white-force text-xs font-extrabold rounded-xl shadow-xs transition flex items-center justify-center gap-1.5"
                  >
                    {busy ? "Processing Triage..." : (selectedEncounter?.isPending ? "Complete Triage" : "Update / Save Triage")} <ChevronDown size={14} />
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => setShowRoutingModal(true)}
                  className="w-full py-2 bg-slate-50 hover:bg-slate-100 border border-slate-200 text-slate-700 text-xs font-extrabold rounded-xl transition flex items-center justify-center gap-1.5"
                >
                  <ArrowRight size={14} className="text-blue-600" /> Review / Change Doctor Routing & Treatment Area
                </button>
              </div>
            </div>

            {/* Triage Analytics (Today) Panel */}
            <div className="bg-white rounded-2xl border border-black/[0.06] shadow-xs p-4 space-y-4">
              <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                <h3 className="text-sm font-extrabold text-slate-900">Triage Analytics (Today)</h3>
                <span className="text-xs font-bold text-slate-400">Live Hospital Metrics</span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200/60">
                  <div className="text-xs text-slate-500 font-medium">Total Arrivals</div>
                  <div className="text-lg font-black text-slate-900 mt-0.5">{stats.totalArrivals}</div>
                  <div className="text-xs text-slate-500 font-semibold">Checked in today</div>
                </div>

                <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200/60">
                  <div className="text-xs text-slate-500 font-medium">Seen / Triaged</div>
                  <div className="text-lg font-black text-slate-900 mt-0.5">{stats.triagedCount}</div>
                  <div className="text-xs text-emerald-600 font-semibold">Triage completed</div>
                </div>

                <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200/60">
                  <div className="text-xs text-slate-500 font-medium">Awaiting Triage</div>
                  <div className="text-lg font-black text-slate-900 mt-0.5">{stats.pendingCount}</div>
                  <div className="text-xs text-amber-600 font-semibold">Pending queue</div>
                </div>

                <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200/60">
                  <div className="text-xs text-slate-500 font-medium">Critical / Resus</div>
                  <div className="text-lg font-black text-slate-900 mt-0.5">{stats.criticalResus}</div>
                  <div className="text-xs text-slate-500 font-semibold">ESI Level 1 active</div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
                {/* Peak Hours Bar Chart */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-slate-800">Arrivals by Hour</span>
                    {hoveredHour !== null && (
                      <span className="text-xs font-bold text-blue-600 bg-blue-50 px-2 py-0.5 rounded">
                        {hourlyData.buckets[hoveredHour]?.label}: {hourlyData.buckets[hoveredHour]?.count} arrivals
                      </span>
                    )}
                  </div>

                  {hoveredHour === null && (() => {
                    const peakBucket = hourlyData.buckets.reduce(
                      (best, b) => (b.count > (best?.count ?? -1) ? b : best),
                      hourlyData.buckets[0]
                    );
                    return (
                      <div className="flex justify-center">
                        <span className="bg-blue-50 text-blue-700 border border-blue-200 text-xs font-extrabold px-3 py-0.5 rounded-lg shadow-2xs flex items-center gap-1.5">
                          <span className="h-1.5 w-1.5 rounded-full bg-blue-600" />
                          {peakBucket && peakBucket.count > 0
                            ? `Peak: ${peakBucket.label} · ${peakBucket.count} arrival${peakBucket.count === 1 ? "" : "s"}`
                            : "No arrivals plotted yet"}
                        </span>
                      </div>
                    );
                  })()}

                  <div className="h-32 w-full pt-2">
                    <svg viewBox="0 0 300 100" className="w-full h-full overflow-visible">
                      {hourlyData.buckets.map((b, i) => {
                        const barWidth = 16;
                        const gap = (300 - barWidth * hourlyData.buckets.length) / (hourlyData.buckets.length + 1);
                        const x = gap + i * (barWidth + gap);
                        const height = b.count > 0 && hourlyData.maxCount > 0 ? Math.max(10, (b.count / hourlyData.maxCount) * 80) : 6;
                        const y = 90 - height;
                        const isPeak = b.count > 0 && b.count === hourlyData.maxCount;

                        return (
                          <g
                            key={i}
                            onMouseEnter={() => setHoveredHour(i)}
                            onMouseLeave={() => setHoveredHour(null)}
                            className="cursor-pointer"
                          >
                            <rect
                              x={x}
                              y={y}
                              width={barWidth}
                              height={height}
                              rx={3}
                              fill={isPeak ? "#2563eb" : b.count > 0 ? "#60a5fa" : "#e2e8f0"}
                              className="transition-colors hover:fill-blue-500"
                            />
                            <text
                              x={x + barWidth / 2}
                              y={98}
                              textAnchor="middle"
                              fontSize="6"
                              fill="#94a3b8"
                              fontWeight="600"
                            >
                              {b.label.split(" ")[0]}
                            </text>
                          </g>
                        );
                      })}
                      <line x1="0" y1="90" x2="300" y2="90" stroke="#e2e8f0" strokeWidth="1" />
                    </svg>
                  </div>
                </div>

                {/* Donut Chart: Patients by Triage Level */}
                <div className="space-y-2">
                  <div className="text-xs font-bold text-slate-800">Patients by Triage Level</div>

                  <div className="flex items-center gap-3">
                    <div className="relative h-28 w-28 shrink-0 grid place-items-center">
                      <svg viewBox="0 0 42 42" className="h-28 w-28 -rotate-90">
                        <circle cx="21" cy="21" r="15.915" fill="none" stroke="#f1f5f9" strokeWidth="5" />
                        <circle cx="21" cy="21" r="15.915" fill="none" stroke="#ef4444" strokeWidth="5" strokeDasharray={`${p1} ${100 - p1}`} strokeDashoffset="0" />
                        <circle cx="21" cy="21" r="15.915" fill="none" stroke="#f97316" strokeWidth="5" strokeDasharray={`${p2} ${100 - p2}`} strokeDashoffset={`${-p1}`} />
                        <circle cx="21" cy="21" r="15.915" fill="none" stroke="#eab308" strokeWidth="5" strokeDasharray={`${p3} ${100 - p3}`} strokeDashoffset={`${-(p1 + p2)}`} />
                        <circle cx="21" cy="21" r="15.915" fill="none" stroke="#22c55e" strokeWidth="5" strokeDasharray={`${p4} ${100 - p4}`} strokeDashoffset={`${-(p1 + p2 + p3)}`} />
                        <circle cx="21" cy="21" r="15.915" fill="none" stroke="#3b82f6" strokeWidth="5" strokeDasharray={`${p5} ${100 - p5}`} strokeDashoffset={`${-(p1 + p2 + p3 + p4)}`} />
                      </svg>
                      <div className="absolute text-center pointer-events-none">
                        <div className="text-sm font-black text-slate-900 leading-none">{totalDonut}</div>
                        <div className="text-xs/none text-slate-400 font-bold">Total</div>
                      </div>
                    </div>

                    <div className="space-y-1 text-xs font-medium text-slate-600 flex-1">
                      <div className="flex items-center justify-between">
                        <span className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-red-500 shrink-0" /><span>Level 1 (Resus)</span></span>
                        <b className="text-slate-900">{stats.level1Count} ({p1}%)</b>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-orange-500 shrink-0" /><span>Level 2 (Emergent)</span></span>
                        <b className="text-slate-900">{stats.level2Count} ({p2}%)</b>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-yellow-500 shrink-0" /><span>Level 3 (Urgent)</span></span>
                        <b className="text-slate-900">{stats.level3Count} ({p3}%)</b>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-emerald-500 shrink-0" /><span>Level 4 (Less Urgent)</span></span>
                        <b className="text-slate-900">{stats.level4Count} ({p4}%)</b>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-blue-500 shrink-0" /><span>Level 5 (Non-Urgent)</span></span>
                        <b className="text-slate-900">{stats.level5Count} ({p5}%)</b>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>

          </div>

          {/* =========================================================
              RIGHT COLUMN (4 Cols): AI Copilot, Recommended Actions, Quick Actions
             ========================================================= */}
          <div className="xl:col-span-4 space-y-4">
            
            {/* AI Copilot Card */}
            <WorkspaceAssistant title="Triage Copilot" open={assistantOpen} onClose={() => setAssistantOpen(false)}>
              <div className="bg-white rounded-2xl border border-black/[0.06] shadow-xs p-4 space-y-3">
              <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                <div className="flex items-center gap-1.5 font-black text-sm text-slate-900">
                  <Sparkles size={16} className="text-blue-600" />
                  <span>AI Copilot</span>
                  <span className="bg-blue-50 text-blue-600 text-xs/none font-bold px-1.5 py-0.2 rounded">Beta</span>
                </div>
                <MoreVertical size={14} className="text-slate-400" />
              </div>

              {/* Copilot Tabs */}
              <div className="flex rounded-xl bg-slate-100 p-0.5 text-xs font-bold">
                <button
                  type="button"
                  onClick={() => setCopilotTab("insights")}
                  className={`flex-1 py-1 rounded-lg transition ${
                    copilotTab === "insights" ? "bg-white text-slate-900 shadow-xs" : "text-slate-500 hover:text-slate-800"
                  }`}
                >
                  Insights
                </button>
                <button
                  type="button"
                  onClick={() => setCopilotTab("tasks")}
                  className={`flex-1 py-1 rounded-lg transition ${
                    copilotTab === "tasks" ? "bg-white text-slate-900 shadow-xs" : "text-slate-500 hover:text-slate-800"
                  }`}
                >
                  Tasks ({stats.pendingCount})
                </button>
                <button
                  type="button"
                  onClick={() => setCopilotTab("ask")}
                  className={`flex-1 py-1 rounded-lg transition ${
                    copilotTab === "ask" ? "bg-white text-slate-900 shadow-xs" : "text-slate-500 hover:text-slate-800"
                  }`}
                >
                  Ask Copilot
                </button>
              </div>

              {/* Copilot Tab Content */}
              {copilotTab === "insights" && (
                <div className="space-y-2.5 text-xs">
                  <div className="p-2.5 rounded-xl bg-sky-50/70 border border-sky-200/60 space-y-1">
                    <div className="font-extrabold text-sky-800 flex items-center gap-1">
                      <Activity size={12} className="text-sky-600" /> Queue Overview
                    </div>
                    <p className="text-xs text-slate-600">
                      {stats.pendingCount} pending triage · {stats.triagedCount} completed today.
                    </p>
                  </div>

                  {selectedEncounter && (
                    <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200/70 space-y-1">
                      <div className="font-extrabold text-slate-800">Selected Patient Vitals Check</div>
                      <p className="text-xs text-slate-600">
                        {vitals.spo2 && Number(vitals.spo2) < 94 ? "⚠️ SpO2 < 94% detected — prioritize respiratory check. " : ""}
                        {vitals.bp_systolic && Number(vitals.bp_systolic) >= 140 ? "⚠️ Elevated systolic BP recorded. " : ""}
                        {(!vitals.bp_systolic && !vitals.heart_rate && !vitals.spo2)
                          ? "Vitals not recorded yet for this encounter."
                          : "Recorded vitals ready for ESI validation."}
                      </p>
                    </div>
                  )}

                  {qsofaScore >= 2 && (
                    <div className="p-2.5 rounded-xl bg-red-50/70 border border-red-200/70 space-y-1">
                      <div className="font-extrabold text-red-700 flex items-center gap-1">
                        <AlertTriangle size={12} className="text-red-600" /> Positive qSOFA Screen ({qsofaScore}/3)
                      </div>
                      <p className="text-xs text-slate-600">
                        Alert attending physician for sepsis protocol evaluation.
                      </p>
                    </div>
                  )}
                </div>
              )}

              {copilotTab === "tasks" && (
                <div className="space-y-2 text-xs">
                  {pendingQueue.length === 0 ? (
                    <div className="p-4 text-center text-xs text-slate-400 border border-dashed border-slate-200 rounded-xl">
                      No pending patients awaiting triage.
                    </div>
                  ) : (
                    pendingQueue.slice(0, 6).map((enc: any) => (
                      <button
                        key={enc.encounter_id}
                        type="button"
                        onClick={() => handleSelectPatient(enc)}
                        className="w-full text-left p-2 rounded-xl bg-slate-50 hover:bg-sky-50 border border-slate-200/70 flex items-center justify-between transition"
                      >
                        <span className="font-semibold text-slate-800 truncate">{enc.patient?.name || "Patient"}</span>
                        <span className="text-xs font-bold text-amber-700 bg-amber-50 px-2 py-0.5 rounded shrink-0">Needs Triage</span>
                      </button>
                    ))
                  )}
                </div>
              )}

              {copilotTab === "ask" && (
                <div className="space-y-2 text-xs">
                  <div className="max-h-40 overflow-y-auto space-y-2 p-1">
                    {copilotResponses.map((r, i) => (
                      <div
                        key={i}
                        className={`p-2 rounded-xl ${
                          r.role === "user" ? "bg-blue-600 text-white-force ml-4" : "bg-slate-100 text-slate-800 mr-2"
                        }`}
                      >
                        {r.text}
                      </div>
                    ))}
                    {copilotThinking && (
                      <div className="text-xs text-slate-400 italic">Copilot is analyzing patient record…</div>
                    )}
                  </div>
                  <div className="flex items-center gap-1.5 pt-1">
                    <input
                      type="text"
                      value={copilotQuery}
                      onChange={(e) => setCopilotQuery(e.target.value)}
                      onKeyDown={(e) => e.key === "Enter" && handleSendCopilot()}
                      placeholder="Ask copilot about this patient..."
                      className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-1.5 text-xs outline-none focus:bg-white"
                    />
                    <button
                      type="button"
                      onClick={handleSendCopilot}
                      className="p-2 bg-blue-600 text-white-force rounded-xl hover:bg-blue-700 transition"
                    >
                      <Send size={13} />
                    </button>
                  </div>
                </div>
              )}
            </div>
            </WorkspaceAssistant>

            {/* Dynamic Recommended Triage Actions */}
            <div className="bg-white rounded-2xl border border-black/[0.06] shadow-xs p-4 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-extrabold text-slate-900">Recommended Triage Actions</h3>
                {selectedEncounter && (
                  <span className="text-xs font-bold text-slate-400">Complaint-guided</span>
                )}
              </div>

              <div className="space-y-2 text-xs">
                {(() => {
                  const text = (chiefComplaint || selectedEncounter?.reason || "").toLowerCase();
                  const actions: { label: string; buttonLabel: string; noteText: string }[] = [];

                  if (vitals.spo2 && Number(vitals.spo2) > 0 && Number(vitals.spo2) < 94) {
                    actions.push({
                      label: "Re-check SpO₂ & respiratory effort",
                      buttonLabel: "Log Note",
                      noteText: "SpO2 < 94% flagged — repeat pulse oximetry and respiratory monitoring initiated.",
                    });
                  }

                  if (/chest|cardiac|palpit|angina|heart/.test(text)) {
                    actions.push(
                      { label: "Obtain baseline 12-lead ECG", buttonLabel: "Log Note", noteText: "Baseline 12-lead ECG requested at triage." },
                      { label: "Monitor BP & pulse rate closely", buttonLabel: "Log Note", noteText: "Frequent BP & cardiac rhythm monitoring added to intake." },
                      { label: "Verify chest pain onset & radiation", buttonLabel: "Log Note", noteText: "Chest pain character, onset, and radiation documented." },
                    );
                  } else if (/knee|joint|orth|fracture|sprain|back|shoulder|ankle|bone|leg/.test(text)) {
                    actions.push(
                      { label: "Document Pain Score (0–10) & mobility", buttonLabel: "Log Note", noteText: "Assessed pain intensity, weight-bearing tolerance, and joint mobility." },
                      { label: "Inspect swelling / redness / trauma history", buttonLabel: "Log Note", noteText: "Checked affected site for swelling, tenderness, and injury history." },
                      { label: "Route to Orthopaedics / General Consult", buttonLabel: "Routing", noteText: "" },
                    );
                  } else if (/fever|cold|cough|breath|wheez|flu|sore|throat/.test(text)) {
                    actions.push(
                      { label: "Verify Temperature & SpO₂", buttonLabel: "Log Note", noteText: "Oral/tympanic temperature and SpO2 verified at triage." },
                      { label: "Document symptom onset duration", buttonLabel: "Log Note", noteText: "Fever/respiratory symptom duration and red flags recorded." },
                      { label: "Assess hydration & respiratory rate", buttonLabel: "Log Note", noteText: "Hydration status and resting RR assessed." },
                    );
                  } else {
                    actions.push(
                      { label: "Verify full baseline vital signs", buttonLabel: "Log Note", noteText: "Baseline BP, HR, RR, SpO2, and temperature verified." },
                      { label: "Confirm allergies & pain score", buttonLabel: "Log Note", noteText: "Known drug allergies and pain score confirmed with patient." },
                      { label: "Review assigned consulting doctor", buttonLabel: "Routing", noteText: "" },
                    );
                  }

                  return actions.slice(0, 4).map((act) => (
                    <div key={act.label} className="flex items-center justify-between gap-2 p-1.5 rounded-xl hover:bg-slate-50 transition">
                      <div className="flex items-center gap-2 font-semibold text-slate-700 min-w-0">
                        <CheckCircle2 size={14} className="text-blue-600 shrink-0" />
                        <span className="truncate">{act.label}</span>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          if (act.buttonLabel === "Routing") {
                            setShowRoutingModal(true);
                            return;
                          }
                          setNotes((prev) => (prev ? `${prev}\n• ${act.noteText}` : `• ${act.noteText}`));
                          setActionNotice(`Added to triage notes: ${act.label}`);
                          setTimeout(() => setActionNotice(null), 3000);
                        }}
                        className="px-2.5 py-1 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 font-bold text-slate-700 text-xs shadow-2xs shrink-0"
                      >
                        {act.buttonLabel}
                      </button>
                    </div>
                  ));
                })()}
              </div>
            </div>

            {/* Quick Actions Grid */}
            <div className="bg-white rounded-2xl border border-black/[0.06] shadow-xs p-4 space-y-3">
              <h3 className="text-xs font-extrabold text-slate-900">Quick Actions</h3>

              <div className="grid grid-cols-2 gap-2 text-xs">
                <button
                  type="button"
                  onClick={() => nav("/reception")}
                  className="p-2.5 rounded-xl border border-slate-200 hover:bg-slate-50 text-left font-bold text-slate-700 flex items-center gap-2 transition"
                >
                  <UserPlus size={14} className="text-blue-600" /> View Reception
                </button>

                <button
                  type="button"
                  onClick={() => nav("/copilot")}
                  className="p-2.5 rounded-xl border border-slate-200 hover:bg-slate-50 text-left font-bold text-slate-700 flex items-center gap-2 transition"
                >
                  <Search size={14} className="text-slate-600" /> Patient Directory
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setActionNotice(selectedEncounter?.patient?.name ? `Wristband print queued for ${selectedEncounter.patient.name}.` : "Select a patient first to print wristband.");
                    setTimeout(() => setActionNotice(null), 3000);
                  }}
                  className="p-2.5 rounded-xl border border-slate-200 hover:bg-slate-50 text-left font-bold text-slate-700 flex items-center gap-2 transition"
                >
                  <Printer size={14} className="text-purple-600" /> Print Wristband
                </button>

                <button
                  type="button"
                  onClick={() => nav("/care-team")}
                  className="p-2.5 rounded-xl border border-slate-200 hover:bg-slate-50 text-left font-bold text-slate-700 flex items-center gap-2 transition"
                >
                  <Users size={14} className="text-amber-600" /> Care Team Roster
                </button>

                <button
                  type="button"
                  onClick={() => nav("/lab")}
                  className="p-2.5 rounded-xl border border-slate-200 hover:bg-slate-50 text-left font-bold text-slate-700 flex items-center gap-2 transition"
                >
                  <FlaskConical size={14} className="text-teal-600" /> View Lab Status
                </button>

                <button
                  type="button"
                  onClick={() => nav("/radiology")}
                  className="p-2.5 rounded-xl border border-slate-200 hover:bg-slate-50 text-left font-bold text-slate-700 flex items-center gap-2 transition"
                >
                  <Scan size={14} className="text-cyan-600" /> View Imaging
                </button>
              </div>
            </div>

            {/* Live Station & Queue Snapshot */}
            <div className="bg-white rounded-2xl border border-black/[0.06] shadow-xs p-4 space-y-3">
              <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                <h3 className="text-xs font-extrabold text-slate-900">Department Queue Snapshot</h3>
                <button type="button" onClick={() => nav("/command")} className="text-xs font-bold text-blue-600 hover:underline">
                  Command Center
                </button>
              </div>

              <div className="grid grid-cols-3 gap-2 text-center">
                <div className="p-2 rounded-xl bg-slate-50 border border-slate-200/80">
                  <div className="text-xs/none font-bold text-slate-400 uppercase">Awaiting</div>
                  <div className="text-base font-black text-amber-600 my-0.5">{stats.pendingCount}</div>
                  <div className="text-xs/none text-slate-500 font-bold">In Triage</div>
                </div>

                <div className="p-2 rounded-xl bg-slate-50 border border-slate-200/80">
                  <div className="text-xs/none font-bold text-slate-400 uppercase">Triaged</div>
                  <div className="text-base font-black text-emerald-600 my-0.5">{stats.triagedCount}</div>
                  <div className="text-xs/none text-slate-500 font-bold">Today</div>
                </div>

                <div className="p-2 rounded-xl bg-slate-50 border border-slate-200/80">
                  <div className="text-xs/none font-bold text-slate-400 uppercase">Doctors</div>
                  <div className="text-base font-black text-slate-900 my-0.5">{doctors?.filter((d: any) => d.available).length || 0}</div>
                  <div className="text-xs/none text-emerald-600 font-bold">Available</div>
                </div>
              </div>
            </div>

          </div>
        </div>

        {/* Footer */}
        <div className="text-center pt-6 text-xs text-slate-400 font-medium border-t border-slate-200/60">
          Confidential — For authorized users only
        </div>
      </div>

      {/* Routing & Doctor Review / Change Modal */}
      {showRoutingModal && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in duration-200">
          <div className="bg-white rounded-3xl border border-slate-200 shadow-2xl max-w-lg w-full p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h3 className="text-lg font-black text-slate-900">Review / Change Doctor Routing</h3>
                <p className="text-xs text-slate-500">
                  Change clinical department assignment, consulting physician, and ESI triage priority.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowRoutingModal(false)}
                className="p-1 rounded-xl text-slate-400 hover:text-slate-600 hover:bg-slate-100"
              >
                <X size={18} />
              </button>
            </div>

            <div className="space-y-3 text-xs">
              {/* ESI Selector */}
              <div className="space-y-1">
                <label className="font-bold text-slate-700">Corrected ESI Acuity Level</label>
                <select
                  aria-label="Triage level"
                  value={selectedEsi}
                  onChange={(e) => setSelectedEsi(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 font-bold text-slate-800 outline-none"
                >
                  <option value="1">ESI 1 - Resuscitation (Immediate Life Threat)</option>
                  <option value="2">ESI 2 - Emergent (High Risk / Severe Pain / Confusion)</option>
                  <option value="3">ESI 3 - Urgent (Multiple Resources Needed)</option>
                  <option value="4">ESI 4 - Less Urgent (One Resource Needed)</option>
                  <option value="5">ESI 5 - Non-Urgent (No Resources Needed)</option>
                </select>
              </div>

              {/* Department / Specialty */}
              <div className="space-y-1">
                <label className="font-bold text-slate-700">Target Specialty Department</label>
                <select
                  aria-label="Assigned specialty"
                  value={assignedSpecialty}
                  onChange={(e) => {
                    const nextSpec = e.target.value;
                    setAssignedSpecialty(nextSpec);
                    const firstDoc = doctors?.find((d: any) => d.specialty === nextSpec && d.available);
                    if (firstDoc) setAssignedDoctorId(firstDoc.doctor_id);
                  }}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 font-bold text-slate-800 outline-none"
                >
                  {specialties.map((spec) => (
                    <option key={spec} value={spec}>{spec}</option>
                  ))}
                </select>
              </div>

              {/* Assigned Doctor */}
              <div className="space-y-1">
                <label className="font-bold text-slate-700">Assigned Attending Doctor</label>
                <select
                  aria-label="Assigned doctor"
                  value={assignedDoctorId}
                  onChange={(e) => setAssignedDoctorId(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 font-bold text-slate-800 outline-none"
                >
                  <option value="">-- Choose Consulting Physician --</option>
                  {availableDoctors.map((doc: any) => (
                    <option key={doc.doctor_id} value={doc.doctor_id}>
                      {doc.name} · {doc.room || "Room 1"} (Floor {doc.floor || "1"})
                    </option>
                  ))}
                </select>
              </div>

              {/* Reason for Override */}
              <div className="space-y-1">
                <label className="font-bold text-slate-700">Reason for Routing / Acuity Override (Required)</label>
                <textarea
                  rows={3}
                  aria-label="Reason for routing change"
                  value={overrideReason}
                  onChange={(e) => setOverrideReason(e.target.value)}
                  placeholder="e.g. Patient presents with acute diaphoresis and high troponin requiring immediate Cardiology triage..."
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl p-3 text-xs font-medium text-slate-800 outline-none focus:bg-white focus:border-blue-500"
                />
              </div>
            </div>

            <div className="flex items-center gap-3 pt-3 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setShowRoutingModal(false)}
                className="flex-1 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold rounded-xl text-xs transition"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleSaveRoutingOverride}
                disabled={busy}
                className="flex-1 py-2.5 bg-blue-600 hover:bg-blue-700 text-white-force font-bold rounded-xl text-xs transition shadow-xs"
              >
                {busy ? "Saving Routing..." : "Confirm & Route Patient"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
