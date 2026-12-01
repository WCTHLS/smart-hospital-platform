import { useState, useEffect, useMemo, useRef, Fragment, ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import { useLocation, useNavigate, useSearchParams } from "react-router-dom";
import {
  Search, Plus, Sparkles, Bell, ChevronDown, Users,
  ClipboardList, UserCog, FlaskConical, ScanLine, Pill as PillIcon, Scissors, HeartPulse,
  Ambulance, Receipt, Boxes, FileText, Map as MapIcon, Building2, Package, CheckSquare,
  MessageSquare, TriangleAlert, BedDouble, LogOut, IndianRupee, MoreHorizontal,
  Share2, ExternalLink, Send, Maximize2, Activity, ShieldAlert,
  FileWarning, ArrowUpRight, Stethoscope, Download, Filter, Eye, Mic, Folder, Calendar,
  Settings, Phone, Pencil, RefreshCw, Clock, ChevronRight,
  TestTubes, Droplet, Beaker, FileCheck, XCircle,
  TrendingUp, CheckCircle2, CalendarPlus, Ticket, ShieldCheck, MapPin, UserRound, ArrowLeft, Camera, AlertCircle,
  Heart, Info, Video, Navigation, CreditCard, LoaderCircle, Check, Shield, UserCheck, Stethoscope as DoctorIcon, User, History,
  FolderOpen, Upload, Trash2, Save, Lock, FileUp, Mail, Home,
  PanelLeftClose, PanelLeft, Menu, HardDrive
} from "lucide-react";
import { api, ApiError } from "../../lib/api";
import { loadRazorpayScript, type RazorpaySuccess } from "../../lib/razorpay";
import { useJourney } from "../../lib/store";
import { useRealtime } from "../../lib/realtime";
import { getPortalPatient, savePortalPatient, clearPortalPatient } from "../../lib/patientAuth";

import StageTracker from "./components/StageTracker";
import ConsultationSummary from "./components/ConsultationSummary";
import VitalsSection from "./components/VitalsSection";
import PrescriptionsSection from "./components/PrescriptionsSection";
import LabReportsSection from "./components/LabReportsSection";
import LabOrdersAlert from "./components/LabOrdersAlert";
import CareTeamSection from "./components/CareTeamSection";
import DoctorNotesSection from "./components/DoctorNotesSection";
import CareTimelineSection from "./components/CareTimelineSection";
import { BillingSection } from "./components/AppointmentBillCard";

const PATIENT_SIDEBAR_NAV = [
  // MAIN MENU
  { tab: "My Health Overview", label: "Overview", icon: Home, section: "MAIN" },
  { tab: "Appointments", label: "Appointments", icon: Calendar, section: "MAIN" },
  { tab: "Care Timeline", label: "Care Timeline", icon: History, section: "MAIN" },
  { tab: "My Care Team", label: "My Care Team", icon: Users, section: "MAIN" },
  { tab: "Doctor Notes", label: "Doctor Notes", icon: FileText, section: "MAIN" },
  { tab: "My Vitals", label: "Vitals", icon: HeartPulse, section: "MAIN" },
  { tab: "My Lab Reports", label: "Labs & Scans", icon: FlaskConical, section: "MAIN" },
  { tab: "My Prescriptions", label: "Prescriptions", icon: PillIcon, section: "MAIN" },
  { tab: "Billing", label: "Billing", icon: Receipt, section: "MAIN" },
  { tab: "My Documents", label: "Documents", icon: FolderOpen, section: "MAIN" },

  // ACCOUNT
  { tab: "My Profile", label: "My Profile", icon: User, section: "ACCOUNT" },
];

const PATIENT_TABS = [
  { id: "My Health Overview", label: "My Health Overview", icon: Activity },
  { id: "Appointments", label: "Appointments", icon: Calendar },
  { id: "My Care Team", label: "My Care Team", icon: Users },
  { id: "Book Consultation", label: "Book Consultation", icon: CalendarPlus },
  { id: "My Vitals", label: "My Vitals", icon: HeartPulse },
  { id: "My Lab Reports", label: "My Lab Reports", icon: FlaskConical },
  { id: "My Prescriptions", label: "My Prescriptions", icon: PillIcon },
  { id: "Billing", label: "Billing", icon: Receipt },
  { id: "My Documents", label: "My Documents", icon: FolderOpen },
  { id: "Doctor Notes", label: "Doctor Notes", icon: FileText },
  { id: "Care Timeline", label: "Care Timeline", icon: History },
  { id: "My Profile", label: "My Profile", icon: User },
];

const QUICK_ASK = [
  "Explain my latest lab or scan results",
  "Summarize my active medications",
  "What are my latest vital signs?",
  "Summarize my recent consultation notes",
];

const card = "rounded-2xl border border-black/[0.06] bg-white shadow-[0_1px_3px_rgba(28,33,51,.04)]";

function initials(name?: string) {
  if (!name) return "DR";
  return name.replace(/^Dr\.\s*/i, "").split(" ").map((n) => n[0]).slice(0, 2).join("").toUpperCase();
}

function Pill({ tone, children }: { tone: string; children: ReactNode }) {
  return (
    <span
      className="inline-flex items-center px-2 py-0.5 rounded-full text-[10.5px] font-bold shrink-0 tracking-wide"
      style={{
        backgroundColor: `${tone}15`,
        color: tone,
        border: `1px solid ${tone}30`,
      }}
    >
      {children}
    </span>
  );
}

function Spark({ color = "#0078d4" }: { color?: string }) {
  return (
    <svg className="w-14 h-4 overflow-visible" viewBox="0 0 60 16">
      <path
        d="M 0 10 Q 15 4 30 11 T 60 7"
        fill="none"
        stroke={color}
        strokeWidth="2.2"
        strokeLinecap="round"
      />
    </svg>
  );
}

function PanelHead({ title, action, onAction }: { title: string; action?: string; onAction?: () => void }) {
  return (
    <div className="mb-2 flex items-center justify-between">
      <h3 className="text-[12.5px] font-extrabold text-[#0c3b63]">{title}</h3>
      {action && (
        <button
          type="button"
          onClick={onAction}
          className="text-[11px] font-semibold text-[#0078d4] hover:underline"
        >
          {action} ›
        </button>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ MAIN COMPONENT */

export default function PatientDashboard() {
  const nav = useNavigate();
  const location = useLocation();
  const journey = useJourney();
  const events = useRealtime((s) => s.events);
  const portalSession = getPortalPatient();
  const portalPatientId = portalSession?.patient_id || "demo-patient-001";
  const portalPatientName = portalSession?.name || "Patient";

  const [searchParams, setSearchParams] = useSearchParams();
  const rawParam = searchParams.get("tab") || searchParams.get("view");
  const normalizeTab = (raw?: string | null) => {
    if (!raw) return "My Health Overview";
    const lower = raw.toLowerCase().trim();
    if (lower === "map" || lower === "hospital map") return "Hospital Map";
    if (lower === "departments") return "Departments";
    if (lower === "assets") return "Assets";
    if (lower === "alerts") return "Alerts";
    if (lower === "tasks") return "Tasks";
    if (lower === "messages") return "Messages";
    if (lower === "settings") return "Settings";
    if (lower === "doctor notes" || lower === "doctor's notes" || lower === "notes" || lower === "doctor-notes") return "Doctor Notes";
    return raw;
  };
  const urlTab = normalizeTab(rawParam);
  const [tab, setTabState] = useState(() => urlTab || "My Health Overview");

  useEffect(() => {
    if (rawParam) {
      const normalized = normalizeTab(rawParam);
      if (normalized !== tab) {
        setTabState(normalized);
      }
    }
  }, [rawParam, tab]);

  const setTab = (newTab: string) => {
    setTabState(newTab);
    setSearchParams({ tab: newTab });
  };
  const [sidebarOpen, setSidebarOpen] = useState(() => typeof window !== "undefined" ? window.innerWidth >= 1024 : true);
  const [copilotTab, setCopilotTab] = useState("Health Tips");
  const [search, setSearch] = useState("");
  const [chatInput, setChatInput] = useState("");
  const [copilotBusy, setCopilotBusy] = useState(false);
  const [chatMessages, setChatMessages] = useState<Array<{ role: "user" | "assistant"; text: string; time: string }>>([
    {
      role: "assistant",
      text: `Hello ${portalPatientName}! I am your personal AI Health Assistant. Ask me about your recorded labs, medications, vitals, or doctor's notes.`,
      time: "Just now",
    },
  ]);

  // Checkin Flow States
  const [checkinStep, setCheckinStep] = useState<"appointments" | "details">("appointments");
  const [selectedCheckinAppt, setSelectedCheckinAppt] = useState<any | null>(null);
  const [checkingIn, setCheckingIn] = useState(false);
  const [discardingApptId, setDiscardingApptId] = useState<string | null>(null);
  const [checkInError, setCheckInError] = useState("");
  const [checkInSuccess, setCheckInSuccess] = useState("");
  const [checkinReason, setCheckinReason] = useState("");
  const [checkinSpecialty, setCheckinSpecialty] = useState("");
  const [showWalkinCheckin, setShowWalkinCheckin] = useState(false);

  // Booking Flow States (ClinIQ Multi-Step DB Sync)
  const [showBookingModal, setShowBookingModal] = useState(false);
  const [bookingStep, setBookingStep] = useState<"form" | "slots" | "confirm" | "success">("form");
  const [bookingDate, setBookingDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [bookingReason, setBookingReason] = useState("");
  const [bookingSpecialty, setBookingSpecialty] = useState("");
  const [availableSlots, setAvailableSlots] = useState<any[]>([]);
  const [selectedSlot, setSelectedSlot] = useState<any | null>(null);
  const [confirmedAppointment, setConfirmedAppointment] = useState<any | null>(null);
  const [findingSlots, setFindingSlots] = useState(false);
  const [bookingLoading, setBookingLoading] = useState(false);
  const [bookingError, setBookingError] = useState("");
  const [bookingSuccessMsg, setBookingSuccessMsg] = useState("");

  // Follow-Up Specific Consultation State (Complimentary ₹0 fee lab review)
  const [isFollowUpBooking, setIsFollowUpBooking] = useState(false);
  const [followUpDoctorId, setFollowUpDoctorId] = useState<string | null>(null);
  const [followUpDoctorName, setFollowUpDoctorName] = useState<string | null>(null);
  const [followUpEncounterId, setFollowUpEncounterId] = useState<string | null>(null);
  const [followUpTestNames, setFollowUpTestNames] = useState<string | null>(null);
  const [followUpConsultType, setFollowUpConsultType] = useState<"PHYSICAL" | "ECONSULT">("PHYSICAL");

  // Pending Rx Outside Purchase / Dismiss Modal State
  const [dismissRxModalTarget, setDismissRxModalTarget] = useState<any | null>(null);
  const [dismissRxReason, setDismissRxReason] = useState("Bought from outside pharmacy");
  const [dismissRxCustom, setDismissRxCustom] = useState("");
  const [dismissRxBusy, setDismissRxBusy] = useState(false);

  // Profile Editable Demographics State (First Name, Last Name, Gender, DOB, Email, Address)
  const [profileFirstName, setProfileFirstName] = useState("");
  const [profileLastName, setProfileLastName] = useState("");
  const [profileGender, setProfileGender] = useState("Male");
  const [profileEmail, setProfileEmail] = useState("");
  const [profileAddress, setProfileAddress] = useState("");
  const [profileDob, setProfileDob] = useState("");
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileSaveSuccess, setProfileSaveSuccess] = useState("");
  const [profileSaveError, setProfileSaveError] = useState("");

  // Profile Photo Upload State & Handlers
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [profilePhoto, setProfilePhoto] = useState<string | null>(() => portalSession?.profile_photo || null);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [photoError, setPhotoError] = useState("");
  const [photoSuccess, setPhotoSuccess] = useState("");

  const handlePhotoSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const validTypes = ["image/jpeg", "image/png", "image/webp", "image/jpg"];
    if (!validTypes.includes(file.type.toLowerCase())) {
      setPhotoError("Please select a valid image file (JPG, PNG, or WebP).");
      return;
    }

    if (file.size > 8 * 1024 * 1024) {
      setPhotoError("Image file size should not exceed 8MB.");
      return;
    }

    setPhotoError("");
    setPhotoSuccess("");
    setUploadingPhoto(true);

    const reader = new FileReader();
    reader.onload = (event) => {
      const img = new Image();
      img.onload = async () => {
        try {
          // Client-side auto compression to max 800x800 for instant snappy performance
          const maxDim = 800;
          let { width, height } = img;
          if (width > maxDim || height > maxDim) {
            if (width > height) {
              height = Math.round((height * maxDim) / width);
              width = maxDim;
            } else {
              width = Math.round((width * maxDim) / height);
              height = maxDim;
            }
          }

          const canvas = document.createElement("canvas");
          canvas.width = width;
          canvas.height = height;
          const ctx = canvas.getContext("2d");
          if (!ctx) throw new Error("Could not initialize canvas context");
          ctx.drawImage(img, 0, 0, width, height);

          const base64Data = canvas.toDataURL("image/jpeg", 0.85);

          await api.updatePatientProfilePhoto(portalPatientId, base64Data);
          setProfilePhoto(base64Data);

          const curSession = getPortalPatient();
          if (curSession) {
            savePortalPatient({ ...curSession, profile_photo: base64Data });
          }

          setPhotoSuccess("Profile picture updated successfully!");
          await refetchP360();
          setTimeout(() => setPhotoSuccess(""), 4000);
        } catch (err: any) {
          setPhotoError(err?.message || "Failed to update profile picture.");
        } finally {
          setUploadingPhoto(false);
          if (fileInputRef.current) fileInputRef.current.value = "";
        }
      };
      img.onerror = () => {
        setPhotoError("Failed to parse selected image file.");
        setUploadingPhoto(false);
      };
      img.src = event.target?.result as string;
    };
    reader.readAsDataURL(file);
  };

  const handleRemovePhoto = async () => {
    setUploadingPhoto(true);
    setPhotoError("");
    setPhotoSuccess("");
    try {
      await api.updatePatientProfilePhoto(portalPatientId, null);
      setProfilePhoto(null);
      const curSession = getPortalPatient();
      if (curSession) {
        savePortalPatient({ ...curSession, profile_photo: undefined });
      }
      setPhotoSuccess("Profile picture removed.");
      await refetchP360();
      setTimeout(() => setPhotoSuccess(""), 4000);
    } catch (err: any) {
      setPhotoError(err?.message || "Failed to remove profile picture.");
    } finally {
      setUploadingPhoto(false);
    }
  };

  // Allergies & Chronic Issues Management State
  const [showAddAllergyModal, setShowAddAllergyModal] = useState(false);
  const [newAllergySubstance, setNewAllergySubstance] = useState("");
  const [newAllergySeverity, setNewAllergySeverity] = useState("MILD");
  const [newAllergyReaction, setNewAllergyReaction] = useState("");
  const [addingAllergy, setAddingAllergy] = useState(false);
  const [allergyError, setAllergyError] = useState("");

  const [showAddIssueModal, setShowAddIssueModal] = useState(false);
  const [newIssueName, setNewIssueName] = useState("");
  const [newIssueOnset, setNewIssueOnset] = useState("");
  const [addingIssue, setAddingIssue] = useState(false);
  const [issueError, setIssueError] = useState("");

  // Document Upload & Management State
  const [docUploadFile, setDocUploadFile] = useState<File | null>(null);
  const [docUploadType, setDocUploadType] = useState("LAB_REPORT");
  const [docUploadTitle, setDocUploadTitle] = useState("");
  const [uploadingDoc, setUploadingDoc] = useState(false);
  const [docUploadSuccess, setDocUploadSuccess] = useState("");
  const [docUploadError, setDocUploadError] = useState("");
  const [docFilter, setDocFilter] = useState("ALL");

  // Query patient records with active live-polling
  const { data: p360, refetch: refetchP360 } = useQuery({
    queryKey: ["portal-p360", portalPatientId],
    queryFn: () => api.patient360(portalPatientId),
    enabled: !!portalPatientId,
    refetchInterval: 3000,
    retry: 1,
  });

  const { data: appointmentData, refetch: refetchAppointments } = useQuery({
    queryKey: ["portal-upcoming-appointments", portalPatientId],
    queryFn: () => api.upcomingAppointments(portalPatientId),
    enabled: !!portalPatientId,
    refetchInterval: 3000,
    retry: 1,
  });

  const { data: todayApptData, refetch: refetchTodayAppointments, isLoading: loadingTodayAppts } = useQuery({
    queryKey: ["portal-today-appointments", portalPatientId],
    queryFn: () => api.todayAppointments(portalPatientId),
    enabled: !!portalPatientId,
    refetchInterval: 3000,
    retry: 1,
  });

  // Listen to realtime websocket events for live synchronization
  useEffect(() => {
    if (events.length > 0) {
      refetchP360();
      refetchAppointments();
      refetchTodayAppointments();
    }
  }, [events.length, refetchP360, refetchAppointments, refetchTodayAppointments]);

  const localTodayIso = new Date().toLocaleDateString("en-CA");
  const episodes = p360?.episodes ?? [];
  const latestEpisode = episodes[0];
  const latestEpisodeDate = (latestEpisode?.date || p360?.active_encounter?.arrival_ts || p360?.active_encounter?.date || "").slice(0, 10);
  const isLatestEpisodeToday = !latestEpisodeDate || latestEpisodeDate >= localTodayIso;
  const rawToken = isLatestEpisodeToday ? (latestEpisode?.token || p360?.active_token) : p360?.active_token;
  const currentToken = typeof rawToken === "string" ? rawToken : (rawToken?.number || "");
  const tokenObject = typeof rawToken === "object" && rawToken ? rawToken : (currentToken ? { number: currentToken, room: "Consultation Room", floor: "Floor 1", eta_minutes: 10 } : null);
  const appointments = appointmentData?.appointments ?? [];
  const todayAppointments = todayApptData?.appointments ?? [];

  // Determine if patient has checked in and has an active hospital visit today (never mark past-day unclosed visits as Live Today)
  const isCheckedInAndActive = useMemo(() => {
    const hasTodayToken = Boolean(
      p360?.active_tokens?.some((t: any) => !t.is_lab && !t.is_pharmacy)
    );
    if (hasTodayToken) return true;
    const rawSt = (
      (isLatestEpisodeToday ? latestEpisode?.status : "") ||
      p360?.active_encounter?.status ||
      ""
    ).toUpperCase().replace(/-/g, "_");
    if (!rawSt) return false;
    if (["DISCHARGED", "COMPLETED", "CANCELLED", "MISSED", "EXPIRED", "BOOKED", "SCHEDULED", "CONFIRMED"].includes(rawSt)) {
      return false;
    }
    return isLatestEpisodeToday;
  }, [p360?.active_tokens, isLatestEpisodeToday, latestEpisode?.status, p360?.active_encounter?.status]);

  const rawCareTeam = (p360?.care_team && p360.care_team.length > 0) ? p360.care_team : (p360?.past_doctors || []);
  const careTeam = useMemo(() => {
    return [...rawCareTeam].sort((a: any, b: any) => {
      const aRole = ((a.role || "") + " " + (a.role_title || "") + " " + (a.badge || "")).toUpperCase();
      const bRole = ((b.role || "") + " " + (b.role_title || "") + " " + (b.badge || "")).toUpperCase();
      const aDoc = aRole.includes("DOCTOR") || aRole.includes("PHYSICIAN") || (a.name || "").startsWith("Dr.") ? 1 : 0;
      const bDoc = bRole.includes("DOCTOR") || bRole.includes("PHYSICIAN") || (b.name || "").startsWith("Dr.") ? 1 : 0;
      return bDoc - aDoc;
    });
  }, [rawCareTeam]);

  // Split appointments into Upcoming & Today (active / ongoing visits on top) vs Past appointments
  const { upcomingAndTodayAppointments, pastAppointmentsList } = useMemo(() => {
    const all = [
      ...(p360?.all_appointments || []),
      ...(appointmentData?.appointments || []),
      ...(todayApptData?.appointments || [])
    ];
    const uniqueMap = new Map<string, any>();
    for (const a of all) {
      if (a.appointment_id && !uniqueMap.has(a.appointment_id)) {
        uniqueMap.set(a.appointment_id, a);
      }
    }

    // Also merge clinical encounters without creating duplicates
    if (p360?.encounters && Array.isArray(p360.encounters)) {
      for (const enc of p360.encounters) {
        if (enc.visit_type === "LAB" || (enc.department || "").toLowerCase() === "diagnostics" || !enc.doctor_name) {
          continue;
        }

        const encKey = enc.appointment_id || enc.encounter_id;
        let existing = encKey ? uniqueMap.get(encKey) : null;

        // If not found by direct ID, check if an existing appointment has the same date and doctor/department
        if (!existing) {
          const encDate = (enc.arrival_ts || enc.date || "").slice(0, 10);
          const encDoc = (enc.doctor_name || "").toLowerCase().replace(/^dr\.\s*/, "").trim();
          for (const item of uniqueMap.values()) {
            const itemDate = (item.scheduled_start || item.date || "").slice(0, 10);
            const itemDoc = (item.doctor?.name || item.doctor_name || "").toLowerCase().replace(/^dr\.\s*/, "").trim();
            if (encDate && itemDate && encDate === itemDate && encDoc && itemDoc && (itemDoc.includes(encDoc) || encDoc.includes(itemDoc))) {
              existing = item;
              break;
            }
          }
        }

        if (existing) {
          // Merge encounter details into the existing appointment entry instead of duplicating
          existing.encounter_id = enc.encounter_id;
          if (enc.status && enc.status !== "DISCHARGED") {
            existing.status = enc.status;
          }
        } else if (encKey) {
          uniqueMap.set(encKey, {
            appointment_id: encKey,
            encounter_id: enc.encounter_id,
            doctor: {
              name: enc.doctor_name.startsWith("Dr.") ? enc.doctor_name : `Dr. ${enc.doctor_name}`,
              specialty: enc.department || "General Medicine",
            },
            specialty: enc.department || "General Medicine",
            status: enc.status || "DISCHARGED",
            scheduled_start: enc.arrival_ts || `${enc.date || "2026-08-20"}T10:00:00Z`,
            reason: enc.reason || "Clinical Consultation",
          });
        }
      }
    }

    const combined = Array.from(uniqueMap.values());
    const todayIsoStr = new Date().toLocaleDateString("en-CA");

    const upcoming: any[] = [];
    const past: any[] = [];

    for (const a of combined) {
      // Filter out pure lab queue entries that might have been accidentally booked under appointments
      const aReason = (a.reason || "").toLowerCase();
      if (a.appointment_type === "LAB" || aReason === "laboratory tests") {
        continue;
      }

      const apptDate = a.scheduled_start
        ? new Date(a.scheduled_start).toLocaleDateString("en-CA")
        : todayIsoStr;
      const rawStatus = (a.status || "").toUpperCase().replace(/-/g, "_");

      // Past calendar-day appointments (even if left BOOKED/CHECKED_IN/TRIAGED) belong in Past (as Missed/Expired), NEVER Upcoming
      const isFinished = ["COMPLETED", "DISCHARGED", "CANCELLED", "MISSED", "EXPIRED"].includes(rawStatus);
      const isStalePast = apptDate < todayIsoStr;

      if (isFinished || isStalePast) {
        const displayAppt =
          isStalePast && !["COMPLETED", "DISCHARGED", "CANCELLED"].includes(rawStatus)
            ? { ...a, status: "MISSED" }
            : a;
        past.push(displayAppt);
      } else {
        upcoming.push(a);
      }
    }

    // Sort upcoming: today/active first, then by date/time ascending
    upcoming.sort((a, b) => {
      const aDate = a.scheduled_start ? a.scheduled_start.slice(0, 10) : todayIsoStr;
      const bDate = b.scheduled_start ? b.scheduled_start.slice(0, 10) : todayIsoStr;
      const aIsToday = aDate === todayIsoStr || a.is_today ? 0 : 1;
      const bIsToday = bDate === todayIsoStr || b.is_today ? 0 : 1;
      if (aIsToday !== bIsToday) return aIsToday - bIsToday;
      return (a.scheduled_start || "").localeCompare(b.scheduled_start || "");
    });

    // Sort past: newest completed visits first
    past.sort((a, b) => (b.scheduled_start || "").localeCompare(a.scheduled_start || ""));

    return {
      upcomingAndTodayAppointments: upcoming,
      pastAppointmentsList: past,
    };
  }, [p360?.all_appointments, p360?.encounters, appointmentData?.appointments, todayApptData?.appointments]);

  // Dynamically compute the active stage for Live Visit Tracker
  const activeEncounterStatus = (
    latestEpisode?.status ||
    p360?.active_encounter?.status ||
    p360?.patient?.status ||
    todayAppointments[0]?.status ||
    ""
  ).toUpperCase().replace(/-/g, "_");

  const currentStageIndex = useMemo(() => {
    if (activeEncounterStatus === "DISCHARGED" || activeEncounterStatus === "COMPLETED") return 6;
    if (activeEncounterStatus === "RX_ISSUED" || activeEncounterStatus === "PHARMACY" || activeEncounterStatus === "PHARMACY_PENDING" || activeEncounterStatus === "RX_READY") return 5;
    if (activeEncounterStatus === "UNDER_REVIEW" || activeEncounterStatus === "LAB_COMPLETED") return 4;
    if (activeEncounterStatus === "DIAGNOSTICS" || activeEncounterStatus === "LAB" || activeEncounterStatus === "LAB_ORDERED" || activeEncounterStatus === "LAB_PENDING") return 3;
    if (activeEncounterStatus === "IN_CONSULT" || activeEncounterStatus === "IN_CONSULTATION" || activeEncounterStatus === "CONSULTING" || activeEncounterStatus === "WITH_DOCTOR") return 2;
    if (activeEncounterStatus === "TRIAGED" || activeEncounterStatus === "EMERGENCY") return 1;
    if (activeEncounterStatus === "CHECKED_IN" || activeEncounterStatus === "CHECKEDIN" || activeEncounterStatus === "ARRIVED") return 0;
    return 1;
  }, [activeEncounterStatus]);

  // Group slots by doctor for selection
  const doctorSlotGroups = useMemo(() => {
    const grouped: Record<string, { doctor: any; slots: any[] }> = {};
    for (const slot of availableSlots) {
      if (!grouped[slot.doctor_id]) {
        grouped[slot.doctor_id] = { doctor: slot, slots: [slot] };
      } else {
        grouped[slot.doctor_id].slots.push(slot);
      }
    }
    return Object.values(grouped);
  }, [availableSlots]);

  // Live Database bindings
  const clinicalSummary = p360?.clinical_summary || p360?.patient?.summary || p360?.ai_summary?.result?.summary || (p360?.recent_notes && p360?.recent_notes[0]?.text);

  const vitalsData = p360?.latest_vitals;
  let bpCard = null;
  if (vitalsData?.bp || (vitalsData?.bp_systolic && vitalsData?.bp_diastolic)) {
    const sys = vitalsData.bp_systolic || parseInt(String(vitalsData.bp).split("/")[0], 10);
    const dia = vitalsData.bp_diastolic || parseInt(String(vitalsData.bp).split("/")[1], 10);
    const isAbnormal = Boolean((sys && (sys >= 140 || sys < 90)) || (dia && (dia >= 90 || dia < 60)));
    bpCard = {
      label: "Blood Pressure",
      short: "BP",
      value: vitalsData.bp || `${sys}/${dia}`,
      unit: "mmHg",
      isAbnormal,
      status: isAbnormal ? (sys >= 140 ? "Elevated BP" : "Low BP") : "Optimal Range",
    };
  }

  let hrCard = null;
  if (vitalsData?.heart_rate != null) {
    const hr = Number(vitalsData.heart_rate);
    const isAbnormal = hr < 60 || hr > 100;
    hrCard = {
      label: "Heart Rate",
      short: "HR",
      value: String(hr),
      unit: "bpm",
      isAbnormal,
      status: isAbnormal ? (hr > 100 ? "Tachycardia" : "Bradycardia") : "Normal Rhythm",
    };
  }

  let spo2Card = null;
  if (vitalsData?.spo2 != null) {
    const spo2 = Number(vitalsData.spo2);
    const isAbnormal = spo2 < 95;
    spo2Card = {
      label: "Oxygen Saturation",
      short: "SpO₂",
      value: String(spo2),
      unit: "%",
      isAbnormal,
      status: isAbnormal ? "Hypoxia (Low)" : "Normal / High",
    };
  }

  let tempCard = null;
  if (vitalsData?.temperature != null) {
    const temp = Number(vitalsData.temperature);
    const isAbnormal = temp > 99.5 || temp < 97.0;
    tempCard = {
      label: "Body Temperature",
      short: "Temp",
      value: String(temp),
      unit: "°F",
      isAbnormal,
      status: isAbnormal ? (temp > 99.5 ? "Fever / Elevated" : "Low Temp") : "Normal",
    };
  }

  let rrCard = null;
  if (vitalsData?.respiratory_rate != null) {
    const rr = Number(vitalsData.respiratory_rate);
    const isAbnormal = rr < 12 || rr > 20;
    rrCard = {
      label: "Breathing Rate",
      short: "RR",
      value: String(rr),
      unit: "/min",
      isAbnormal,
      status: isAbnormal ? (rr > 20 ? "Elevated RR" : "Low RR") : "Normal",
    };
  } else if (vitalsData?.bmi != null) {
    const bmi = Number(vitalsData.bmi);
    const isAbnormal = bmi < 18.5 || bmi >= 30;
    rrCard = {
      label: "Body Mass Index",
      short: "BMI",
      value: String(bmi),
      unit: "kg/m²",
      isAbnormal,
      status: isAbnormal ? (bmi >= 30 ? "High BMI" : "Low BMI") : "Normal BMI",
    };
  }

  const liveVitals = [bpCard, hrCard, spo2Card, tempCard, rrCard].filter(Boolean);

  const [viewingReportModal, setViewingReportModal] = useState<any | null>(null);

  const labReports = p360?.lab_reports || [];
  const scansAndDiagnostics = p360?.scans_diagnostics || [];
  const pendingLabOrders = labReports.filter((l: any) => l.status === "CREATED" || l.status === "PENDING" || l.raw_status === "CREATED" || l.raw_status === "PENDING");
  const pendingScanOrders = scansAndDiagnostics.filter((s: any) => s.status === "CREATED" || s.status === "PENDING" || s.raw_status === "CREATED" || s.raw_status === "PENDING");
  const allPendingOrders = useMemo(() => {
    const map = new Map<string, any>();
    for (const o of [...(p360?.pending_lab_orders || []), ...pendingLabOrders, ...pendingScanOrders]) {
      const id = o.lab_order_id || o.order_id || o.id;
      if (id && !map.has(id)) {
        map.set(id, o);
      }
    }
    return Array.from(map.values());
  }, [p360?.pending_lab_orders, pendingLabOrders, pendingScanOrders]);
  const activeMeds = p360?.medications || [];

  // Helper to determine status type: ACTION_REQUIRED, BOOKED, or COMPLETED
  const getInvestigationStatus = (item: any) => {
    const st = (item.status || item.raw_status || "").toUpperCase();
    const isDone = st === "COMPLETED" || st === "RESULTED" || st === "DISCHARGED" || Boolean(item.attachment_uri || item.attachment_name);
    if (isDone) {
      const isAbnormal = item.flag && item.flag !== "N";
      return {
        type: "COMPLETED" as const,
        label: isAbnormal ? `Abnormal (${item.flag})` : "Completed",
        badgeColor: isAbnormal ? "bg-red-100 text-red-800 border-red-200" : "bg-emerald-100 text-emerald-800 border-emerald-200",
        tone: isAbnormal ? "#D13438" : "#16a34a",
      };
    }
    const isBooked = st === "CONFIRMED" || st === "BOOKED" || st === "SCHEDULED" || st === "PREPAID" || st === "SAMPLE_COLLECTED";
    if (isBooked) {
      return {
        type: "BOOKED" as const,
        label: "Booked",
        badgeColor: "bg-blue-100 text-[#0078d4] border-blue-200",
        tone: "#0078d4",
      };
    }
    return {
      type: "ACTION_REQUIRED" as const,
      label: "Action Required",
      badgeColor: "bg-amber-100 text-amber-800 border-amber-300",
      tone: "#ca8a04",
    };
  };

  // 1. Active Triage Token (Nurse Intake & Vitals) - Disappears once triage is completed or doctor token is issued
  const activeTriageToken = useMemo(() => {
    const rawSt = (
      (isLatestEpisodeToday ? latestEpisode?.status : "") ||
      p360?.active_encounter?.status ||
      ""
    ).toUpperCase().replace(/-/g, "_");

    if (
      [
        "TRIAGED",
        "EMERGENCY",
        "IN_CONSULT",
        "IN_CONSULTATION",
        "CONSULTING",
        "WITH_DOCTOR",
        "WAITING_DOCTOR",
        "CONSULTATION",
        "DIAGNOSTICS",
        "LAB",
        "LAB_ORDERED",
        "LAB_PENDING",
        "LAB_COMPLETED",
        "UNDER_REVIEW",
        "RX_ISSUED",
        "PHARMACY",
        "PHARMACY_PENDING",
        "RX_READY",
        "COMPLETED",
        "DISCHARGED",
        "CANCELLED",
        "MISSED",
        "EXPIRED",
        "ADMITTED",
      ].includes(rawSt)
    ) {
      return null;
    }

    if (p360?.active_tokens && Array.isArray(p360.active_tokens)) {
      const hasDoctorToken = p360.active_tokens.some(
        (t: any) =>
          !t.is_lab &&
          !t.is_pharmacy &&
          !t.is_triage &&
          (t.department || "").toLowerCase() !== "triage" &&
          (t.department || "").toLowerCase() !== "pharmacy" &&
          (t.department || "").toLowerCase() !== "laboratory" &&
          !["DONE", "COMPLETED", "CANCELLED", "EXPIRED"].includes((t.status || "").toUpperCase())
      );
      if (hasDoctorToken) return null;

      const tok = p360.active_tokens.find(
        (t: any) =>
          (t.is_triage ||
            (t.department || "").toLowerCase() === "triage" ||
            (t.number && t.number.startsWith("T-"))) &&
          !["TRIAGED", "IN_CONSULT", "COMPLETED", "DISCHARGED", "MISSED", "EXPIRED", "CANCELLED"].includes(
            (t.encounter_status || "").toUpperCase()
          )
      );
      if (tok && !["DONE", "COMPLETED", "CANCELLED", "EXPIRED"].includes((tok.status || "").toUpperCase())) return tok;
    }

    if (isLatestEpisodeToday && ["CHECKED_IN", "WAITING", "ARRIVED", "CHECKEDIN"].includes(rawSt) && currentToken) {
      return {
        number: currentToken,
        room: tokenObject?.room || "Triage Room",
        floor: tokenObject?.floor || "Ground Floor",
        department: "Triage & Intake",
        status: "WAITING",
        visit_date: latestEpisode?.date,
        reason: latestEpisode?.reason,
        eta_minutes: tokenObject?.eta_minutes || 5,
      };
    }
    return null;
  }, [p360?.active_tokens, isLatestEpisodeToday, latestEpisode, p360?.active_encounter?.status, currentToken, tokenObject]);

  // 2. Active Doctor Consultation Token (only for active consultation tokens on today/upcoming visits)
  const activeDoctorToken = useMemo(() => {
    if (p360?.active_tokens && Array.isArray(p360.active_tokens)) {
      const tok = p360.active_tokens.find(
        (t: any) =>
          !t.is_lab &&
          !t.is_pharmacy &&
          !t.is_triage &&
          (t.department || "").toLowerCase() !== "triage" &&
          (t.department || "").toLowerCase() !== "pharmacy" &&
          (t.department || "").toLowerCase() !== "laboratory" &&
          !["MISSED", "EXPIRED", "CANCELLED", "DISCHARGED", "COMPLETED"].includes((t.encounter_status || "").toUpperCase())
      );
      if (tok && !["DONE", "COMPLETED", "CANCELLED", "EXPIRED"].includes((tok.status || "").toUpperCase())) return tok;
    }
    const rawSt = (
      (isLatestEpisodeToday ? latestEpisode?.status : "") ||
      p360?.active_encounter?.status ||
      ""
    ).toUpperCase().replace(/-/g, "_");
    if (!isLatestEpisodeToday || ["DISCHARGED", "COMPLETED", "CANCELLED", "MISSED", "EXPIRED"].includes(rawSt)) {
      return null;
    }
    if (
      [
        "TRIAGED",
        "EMERGENCY",
        "IN_CONSULT",
        "IN_CONSULTATION",
        "CONSULTING",
        "WITH_DOCTOR",
        "WAITING_DOCTOR",
        "CONSULTATION",
      ].includes(rawSt) &&
      (latestEpisode?.doctor_token || currentToken)
    ) {
      return {
        number: latestEpisode?.doctor_token || currentToken,
        room: latestEpisode?.token?.room || careTeam[0]?.room || "OPD Room",
        floor: latestEpisode?.token?.floor || careTeam[0]?.floor || "Floor 1",
        doctor_name: latestEpisode?.doctor_name || careTeam[0]?.name || "Attending Physician",
        department: latestEpisode?.department || careTeam[0]?.specialty || "Consultation",
        reason: latestEpisode?.reason,
        visit_date: latestEpisode?.date,
        status:
          rawSt === "IN_CONSULT" ||
            rawSt === "IN_CONSULTATION" ||
            rawSt === "CONSULTING" ||
            rawSt === "WITH_DOCTOR"
            ? "IN_PROGRESS"
            : "READY",
        eta_minutes: 5,
      };
    }
    return null;
  }, [p360?.active_tokens, isLatestEpisodeToday, latestEpisode, p360?.active_encounter?.status, currentToken, careTeam]);

  // 3. Active Lab Token (Issued ONLY upon lab check-in, vanishes when all lab tests are completed)
  const activeLabToken = useMemo(() => {
    if (p360?.active_tokens && Array.isArray(p360.active_tokens)) {
      const labTok = p360.active_tokens.find(
        (t: any) =>
          t.is_lab ||
          (t.number && t.number.startsWith("L-")) ||
          (t.department || "").toLowerCase() === "laboratory" ||
          t.visit_type === "LAB"
      );
      if (labTok && labTok.status !== "DONE" && labTok.status !== "COMPLETED") return labTok;
    }
    if (p360?.active_token && (p360.active_token.is_lab || (p360.active_token.number && p360.active_token.number.startsWith("L-")) || p360.active_token.visit_type === "LAB")) {
      if (p360.active_token.status !== "DONE" && p360.active_token.status !== "COMPLETED") {
        return p360.active_token;
      }
    }
    // If any lab or scan is actively CHECKED_IN / SAMPLE_COLLECTED / IN_PROGRESS and not yet resulted/completed:
    const hasCheckedInLab = [...labReports, ...scansAndDiagnostics].some((o: any) => {
      const st = (o.status || o.raw_status || "").toUpperCase();
      const isDone = st === "COMPLETED" || st === "RESULTED" || st === "DISCHARGED" || Boolean(o.attachment_uri);
      return (st === "CHECKED_IN" || st === "SAMPLE_COLLECTED" || st === "IN_PROGRESS") && !isDone;
    });
    if (hasCheckedInLab) {
      return {
        number: "L-101",
        room: "Phlebotomy / Lab 1",
        floor: "Ground Floor",
        department: "Laboratory & Diagnostics",
        status: "WAITING",
        eta_minutes: 10,
      };
    }
    return null;
  }, [p360?.active_token, p360?.active_tokens, labReports, scansAndDiagnostics]);

  // Booked lab orders that are confirmed/prepaid but not yet checked in
  const pendingLabCheckInOrders = useMemo(() => {
    return [...labReports, ...scansAndDiagnostics].filter((o: any) => {
      const st = (o.status || o.raw_status || "").toUpperCase();
      const isDone = st === "COMPLETED" || st === "RESULTED" || st === "DISCHARGED" || Boolean(o.attachment_uri);
      return (st === "CONFIRMED" || st === "PREPAID" || st === "BOOKED") && !isDone && !activeLabToken;
    });
  }, [labReports, scansAndDiagnostics, activeLabToken]);

  const [labCheckInBusy, setLabCheckInBusy] = useState(false);
  const handleLabCheckIn = async (customDate?: string, customSlot?: string) => {
    const pId = p360?.patient?.patient_id || portalPatientId;
    if (!pId) return;
    setLabCheckInBusy(true);
    try {
      const targetOrder = pendingLabCheckInOrders[0];
      const bDate = customDate || targetOrder?.booking_date || new Date().toISOString().slice(0, 10);
      const bSlot = customSlot || targetOrder?.booking_slot || "09:00 AM";
      const res = await api.labCheckIn({
        patient_id: pId,
        booking_date: bDate,
        booking_slot: bSlot,
      });
      await refetchP360();
      alert(`✓ Checked in successfully for Lab & Diagnostics! Your Token is ${res.token_number || "L-101"}`);
    } catch (err: any) {
      alert(err?.message || "Failed to check in for lab.");
    } finally {
      setLabCheckInBusy(false);
    }
  };

  // Identify consultations / appointments where ALL ordered lab & radiology tests are completed/resulted
  const { completedFollowUpOpportunities, reviewedDiagnosticEncounterIds } = useMemo(() => {
    const allTests = [...(labReports || []), ...(scansAndDiagnostics || [])];
    if (allTests.length === 0) {
      return { completedFollowUpOpportunities: [] as any[], reviewedDiagnosticEncounterIds: [] as string[] };
    }

    const groups: Record<string, {
      key: string;
      encounterId?: string;
      appointmentId?: string;
      doctorName: string;
      doctorSpecialty: string;
      doctorId?: string;
      date: string;
      reason: string;
      maxResultedMs: number;
      tests: { name: string; status: string; value?: string; attachment_uri?: string }[];
    }> = {};

    for (const test of allTests) {
      const gKey = test.appointment?.appointment_id || test.encounter_id || test.doctor?.name || "consultation";
      const docName = test.doctor?.name || (careTeam?.[0]?.name) || "Attending Doctor";
      const docSpec = test.doctor?.specialty || (careTeam?.[0]?.specialty) || "Specialist";
      const docId = (test.doctor as any)?.doctor_id || (careTeam?.[0]?.staff_id);
      const rawTs = (test as any).resulted_ts || test.appointment?.date || test.date;
      const parsedMs = rawTs ? new Date(rawTs).getTime() : 0;
      const testMs = Number.isFinite(parsedMs) ? parsedMs : 0;

      if (!groups[gKey]) {
        groups[gKey] = {
          key: gKey,
          encounterId: test.encounter_id,
          appointmentId: test.appointment?.appointment_id,
          doctorName: docName,
          doctorSpecialty: docSpec,
          doctorId: docId,
          date: test.appointment?.date || test.date || "Recent",
          reason: test.appointment?.reason || "Clinical Assessment & Diagnostics",
          maxResultedMs: testMs,
          tests: [],
        };
      } else if (testMs > groups[gKey].maxResultedMs) {
        groups[gKey].maxResultedMs = testMs;
      }
      groups[gKey].tests.push({
        name: test.test || test.name || "Investigation",
        status: (test.status || test.raw_status || "COMPLETED").toUpperCase(),
        value: test.value || test.finding || undefined,
        attachment_uri: test.attachment_uri || undefined,
      });
    }

    const completedGroups = Object.values(groups).filter((g) => {
      if (g.tests.length === 0) return false;
      return g.tests.every(
        (t) => t.status === "COMPLETED" || t.status === "RESULTED" || t.status === "DISCHARGED"
      );
    });

    const isSameDoctor = (
      g: { doctorId?: string; doctorName: string },
      otherDocId?: string | null,
      otherDocName?: string | null
    ) => {
      if (g.doctorId && otherDocId) return g.doctorId === otherDocId;
      if (g.doctorName && otherDocName) return g.doctorName.toLowerCase() === otherDocName.toLowerCase();
      return true;
    };

    const reviewedIds: string[] = [];
    const nowMs = Date.now();
    const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;

    const eligible = completedGroups.filter((g) => {
      const hasUpcomingAppt = upcomingAndTodayAppointments.some((appt: any) => {
        const st = (appt.status || "").toUpperCase();
        if (["DISCHARGED", "COMPLETED", "CANCELLED", "MISSED", "EXPIRED"].includes(st)) {
          return false;
        }
        if (appt.encounter_id && g.encounterId && appt.encounter_id === g.encounterId) {
          return false;
        }
        if (appt.appointment_id && g.appointmentId && appt.appointment_id === g.appointmentId) {
          return false;
        }

        const apptReason = (appt.reason || "").toLowerCase();
        const isFollowUpType =
          appt.appointment_type === "FOLLOWUP" ||
          appt.appointment_type === "E_CONSULT" ||
          appt.appointment_type === "REVISIT" ||
          apptReason.includes("e-consult") ||
          apptReason.includes("follow-up") ||
          apptReason.includes("follow up") ||
          apptReason.includes("review test results") ||
          Boolean(appt.is_reconsult && st !== "DISCHARGED");

        return isFollowUpType && isSameDoctor(g, appt.doctor_id, appt.doctor?.name);
      });

      const hasActiveEconsultEncounter = (p360?.encounters || []).some((e: any) => {
        const st = (e.status || "").toUpperCase();
        if (["DISCHARGED", "COMPLETED", "CANCELLED", "MISSED", "EXPIRED"].includes(st)) return false;
        if (e.visit_type !== "E_CONSULT" && e.visit_type !== "REVISIT") return false;
        const notesMatch = g.encounterId && typeof e.notes === "string" && e.notes.includes(g.encounterId);
        return notesMatch || isSameDoctor(g, e.doctor_id, e.doctor_name);
      });

      // Also hide once a follow-up / E-Consult / revisit reviewing these reports has already completed & been discharged
      const allApptsList = (p360?.all_appointments || pastAppointmentsList || []) as any[];
      const hasCompletedFollowUpEnc = (p360?.encounters || []).some((e: any) => {
        const st = (e.status || "").toUpperCase();
        if (!["DISCHARGED", "COMPLETED"].includes(st)) return false;
        if (g.encounterId && e.encounter_id === g.encounterId) return false;
        const notesMatch = Boolean(g.encounterId && typeof e.notes === "string" && e.notes.includes(g.encounterId));
        const reasonLower = (e.reason || "").toLowerCase();
        const isReviewKind =
          e.visit_type === "E_CONSULT" ||
          e.visit_type === "REVISIT" ||
          e.visit_type === "FOLLOWUP" ||
          reasonLower.includes("e-consult") ||
          reasonLower.includes("follow-up") ||
          reasonLower.includes("follow up") ||
          reasonLower.includes("review test");
        if (!notesMatch && !isReviewKind) return false;
        if (!isSameDoctor(g, e.doctor_id, e.doctor_name)) return false;
        if (notesMatch) return true;
        const encTimeStr = e.end_ts || e.arrival_ts || e.date;
        const encTimeMs = encTimeStr ? new Date(encTimeStr).getTime() : 0;
        return g.maxResultedMs <= 0 || encTimeMs >= g.maxResultedMs - 60000;
      });

      const hasCompletedFollowUpAppt = allApptsList.some((appt: any) => {
        const st = (appt.status || "").toUpperCase();
        if (!["DISCHARGED", "COMPLETED"].includes(st)) return false;
        if (appt.encounter_id && g.encounterId && appt.encounter_id === g.encounterId) return false;
        if (appt.appointment_id && g.appointmentId && appt.appointment_id === g.appointmentId) return false;
        const reasonLower = (appt.reason || "").toLowerCase();
        const isReviewKind =
          appt.appointment_type === "E_CONSULT" ||
          appt.appointment_type === "REVISIT" ||
          appt.appointment_type === "FOLLOWUP" ||
          reasonLower.includes("e-consult") ||
          reasonLower.includes("follow-up") ||
          reasonLower.includes("follow up") ||
          reasonLower.includes("review test");
        if (!isReviewKind) return false;
        if (!isSameDoctor(g, appt.doctor?.doctor_id || appt.doctor_id, appt.doctor?.name)) return false;
        const apptTimeStr = appt.scheduled_end || appt.scheduled_start || appt.date;
        const apptTimeMs = apptTimeStr ? new Date(apptTimeStr).getTime() : 0;
        return g.maxResultedMs <= 0 || apptTimeMs >= g.maxResultedMs - 3600000;
      });

      if (hasCompletedFollowUpEnc || hasCompletedFollowUpAppt) {
        if (g.encounterId) reviewedIds.push(g.encounterId);
        return false;
      }

      // Free follow-up window applies only to recent diagnostics (within 7 days)
      const isRecentWithinWindow = g.maxResultedMs <= 0 || nowMs - g.maxResultedMs <= SEVEN_DAYS_MS;

      return !hasUpcomingAppt && !hasActiveEconsultEncounter && isRecentWithinWindow;
    });

    return {
      completedFollowUpOpportunities: eligible,
      reviewedDiagnosticEncounterIds: reviewedIds,
    };
  }, [labReports, scansAndDiagnostics, careTeam, upcomingAndTodayAppointments, pastAppointmentsList, p360?.encounters, p360?.all_appointments]);

  // Scheduled follow-ups / active direct E-Consults matched to completed diagnostic groups
  const scheduledDiagnosticFollowUps = useMemo(() => {
    const allTests = [...(labReports || []), ...(scansAndDiagnostics || [])];
    if (allTests.length === 0) return [];
    const bookedAppts = upcomingAndTodayAppointments.filter((appt: any) => {
      const st = (appt.status || "").toUpperCase();
      if (["DISCHARGED", "COMPLETED", "CANCELLED", "MISSED", "EXPIRED"].includes(st)) return false;
      const reasonLower = (appt.reason || "").toLowerCase();
      return (
        appt.appointment_type === "FOLLOWUP" ||
        appt.appointment_type === "E_CONSULT" ||
        appt.appointment_type === "REVISIT" ||
        reasonLower.includes("e-consult") ||
        reasonLower.includes("follow-up") ||
        reasonLower.includes("review test results")
      );
    });
    const activeEconsultEncs = (p360?.encounters || [])
      .filter((e: any) => {
        const st = (e.status || "").toUpperCase();
        return e.visit_type === "E_CONSULT" && !["DISCHARGED", "COMPLETED", "CANCELLED", "MISSED", "EXPIRED"].includes(st);
      })
      .map((e: any) => ({
        encounter_id: e.encounter_id,
        appointment_type: "E_CONSULT",
        channel: "VIDEO",
        status: e.status,
        doctor_id: e.doctor_id,
        doctor: { name: e.doctor_name || "Attending Doctor" },
        date: e.date || "Today",
        time: "In Report Review Queue",
        reason: e.notes || "",
      }));
    return [...bookedAppts, ...activeEconsultEncs];
  }, [labReports, scansAndDiagnostics, upcomingAndTodayAppointments, p360?.encounters]);

  // 4. Active Pharmacy Pickup Token (Issued when prescription is prepaid, vanishes when dispensed)
  const activePharmacyToken = useMemo(() => {
    if (p360?.prescriptions && Array.isArray(p360.prescriptions)) {
      for (const rx of p360.prescriptions) {
        if (
          rx.pickup_token &&
          rx.status !== "DISPENSED" &&
          rx.status !== "COLLECTED" &&
          rx.status !== "EXTERNAL_PURCHASE" &&
          rx.status !== "DISMISSED" &&
          rx.pickup_token.status !== "COMPLETED"
        ) {
          return {
            number: rx.pickup_token.number,
            room: rx.pickup_token.room || "Pharmacy Counter 3",
            floor: rx.pickup_token.floor || "Ground Floor",
            department: "Pharmacy",
            status: rx.pickup_token.status || "WAITING",
            rx_id: rx.rx_id,
          };
        }
      }
    }
    if (p360?.active_tokens && Array.isArray(p360.active_tokens)) {
      const phaTok = p360.active_tokens.find(
        (t: any) =>
          t.is_pharmacy ||
          (t.number && t.number.startsWith("PHA-")) ||
          (t.department || "").toLowerCase() === "pharmacy"
      );
      if (phaTok && phaTok.status !== "DONE" && phaTok.status !== "COMPLETED" && phaTok.status !== "CANCELLED") return phaTok;
    }
    return null;
  }, [p360?.prescriptions, p360?.active_tokens]);

  // 5. Prescribed medications pending payment & collection (Doctor prescribed, not prepaid/dispensed/dismissed)
  const pendingPrescriptionsToPay = useMemo(() => {
    if (!p360?.prescriptions || !Array.isArray(p360.prescriptions)) return [];
    return p360.prescriptions.filter((rx: any) => {
      const isDismissed =
        rx.status === "EXTERNAL_PURCHASE" || rx.status === "DISMISSED";
      const isDispensed =
        rx.status === "DISPENSED" ||
        rx.status === "COLLECTED" ||
        rx.pickup_token?.status === "COMPLETED";
      const isPrepaid = rx.status === "PREPAID" || Boolean(rx.pickup_token) || isDispensed;
      return !isDismissed && !isPrepaid && !isDispensed && (rx.items?.length || 0) > 0;
    });
  }, [p360?.prescriptions]);

  // Sync profile editable fields when p360 changes
  useEffect(() => {
    if (p360?.patient) {
      if (p360.patient.first_name !== undefined) {
        setProfileFirstName(p360.patient.first_name || "");
      }
      if (p360.patient.last_name !== undefined) {
        setProfileLastName(p360.patient.last_name || "");
      }
      if (p360.patient.gender !== undefined) {
        setProfileGender(p360.patient.gender || "Male");
      }
      if (p360.patient.email !== undefined) {
        setProfileEmail(p360.patient.email || "");
      }
      if (p360.patient.address !== undefined) {
        setProfileAddress(p360.patient.address || "");
      }
      if (p360.patient.dob !== undefined) {
        setProfileDob(p360.patient.dob || "");
      }
      if (p360.patient.profile_photo !== undefined) {
        setProfilePhoto(p360.patient.profile_photo || null);
      }
    }
  }, [
    p360?.patient?.first_name,
    p360?.patient?.last_name,
    p360?.patient?.gender,
    p360?.patient?.email,
    p360?.patient?.address,
    p360?.patient?.dob,
    p360?.patient?.profile_photo,
  ]);

  // Compute latest appointment journey events dynamically from real DB records
  const latestCareJourneyEvents = useMemo(() => {
    if (!p360) return [];

    const careTeamAppts = p360.care_team_by_appointment || [];
    const encounters = p360.encounters || [];
    const prescriptions = p360.prescriptions || [];
    const labReports = p360.lab_reports || [];
    const scansList = p360.scans_diagnostics || [];
    const vitalsHistory = p360.vitals_history || [];
    const doctorNotes = p360.doctor_notes_by_appointment || [];

    // Find the latest appointment or encounter
    const baseLatest = careTeamAppts[0] || (encounters[0] ? {
      appointment_id: encounters[0].appointment_id || `ENC-${encounters[0].encounter_id.slice(0, 8)}`,
      encounter_id: encounters[0].encounter_id,
      date: encounters[0].arrival_ts ? new Date(encounters[0].arrival_ts).toLocaleDateString([], { day: "2-digit", month: "short", year: "numeric" }) : "Recent Visit",
      doctor_name: encounters[0].doctor_name || "Consultant Doctor",
      department: encounters[0].department || "General Medicine",
      reason: encounters[0].notes && !encounters[0].notes.startsWith("parent:") ? encounters[0].notes : "Clinical Consultation",
      status: encounters[0].status || "COMPLETED",
    } : null);

    if (!baseLatest) return [];

    const apptId = baseLatest.appointment_id;
    const encId = baseLatest.encounter_id;
    const encObj = encounters.find((e: any) => (encId && e.encounter_id === encId) || (apptId && e.appointment_id === apptId));
    const baseArrival = encObj?.arrival_ts ? new Date(encObj.arrival_ts) : new Date();

    const evs: any[] = [];

    // 1. Appointment Booked
    const bookedTime = new Date(baseArrival.getTime() - 40 * 60000);
    evs.push({
      date: bookedTime.toLocaleDateString([], { day: "2-digit", month: "short", year: "numeric" }),
      time: bookedTime.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
      kind: "Appointment Booked",
      detail: `Confirmed with ${baseLatest.doctor_name || "Doctor"} (${baseLatest.department || "OPD"})`,
      icon: Calendar,
      tone: "#0078d4",
      stageRank: 1,
    });

    // 2. Patient Check-in
    if (encObj?.arrival_ts) {
      const checkinTime = new Date(encObj.arrival_ts);
      evs.push({
        date: checkinTime.toLocaleDateString([], { day: "2-digit", month: "short", year: "numeric" }),
        time: checkinTime.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
        kind: "Patient Check-in",
        detail: `Checked in to ${encObj.department || baseLatest.department || "General Medicine"}`,
        icon: User,
        tone: "#16a34a",
        stageRank: 2,
      });
    }

    // 3. Triage & Vitals
    const matchingVital = vitalsHistory.find(
      (v: any) => (encId && v.encounter_id === encId) || (apptId && v.appointment?.appointment_id === apptId)
    );
    if (matchingVital) {
      const vDate = matchingVital.captured_ts ? new Date(matchingVital.captured_ts) : new Date(baseArrival.getTime() + 8 * 60000);
      evs.push({
        date: vDate.toLocaleDateString([], { day: "2-digit", month: "short", year: "numeric" }),
        time: matchingVital.captured_time || vDate.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
        kind: "Triage & Vitals",
        detail: `BP ${matchingVital.bp || "120/70"}, HR ${matchingVital.heart_rate || "78"} bpm, SpO2 ${matchingVital.spo2 || "98"}%`,
        icon: HeartPulse,
        tone: "#e11d48",
        stageRank: 3,
      });
    }

    // 4. Doctor Assessment
    const docNote = doctorNotes.find(
      (dn: any) => (encId && dn.encounter_id === encId) || (apptId && dn.appointment_id === apptId)
    );
    if (docNote && (docNote.assessment || docNote.doctor_name)) {
      const consultTime = new Date(baseArrival.getTime() + 18 * 60000);
      evs.push({
        date: consultTime.toLocaleDateString([], { day: "2-digit", month: "short", year: "numeric" }),
        time: consultTime.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
        kind: "Doctor Assessment",
        detail: `Consultation completed by ${docNote.doctor_name || baseLatest.doctor_name}`,
        icon: Stethoscope,
        tone: "#0078d4",
        stageRank: 4,
      });
    }

    // 5. Prescriptions Authorized
    const matchingRx = prescriptions.filter(
      (rx: any) => (encId && rx.encounter_id === encId) || (apptId && rx.appointment?.appointment_id === apptId)
    );
    if (matchingRx.length > 0) {
      const rx = matchingRx[0];
      const rxTime = rx.created_ts ? new Date(rx.created_ts) : new Date(baseArrival.getTime() + 25 * 60000);
      const drugSummary = (rx.items || []).map((i: any) => i.drug_name).slice(0, 2).join(", ");
      evs.push({
        date: rxTime.toLocaleDateString([], { day: "2-digit", month: "short", year: "numeric" }),
        time: rxTime.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
        kind: "Prescription E-Signed",
        detail: drugSummary ? `E-Signed: ${drugSummary}` : "Medications prescribed",
        icon: PillIcon,
        tone: "#16a34a",
        stageRank: 5,
      });
    }

    // 6. Labs / Scans
    const matchingLabs = [...labReports, ...scansList].filter(
      (l: any) => (encId && l.encounter_id === encId) || (apptId && l.appointment?.appointment_id === apptId)
    );
    if (matchingLabs.length > 0) {
      const l = matchingLabs[0];
      const labTime = l.date ? new Date(l.date) : new Date(baseArrival.getTime() + 32 * 60000);
      evs.push({
        date: labTime.toLocaleDateString([], { day: "2-digit", month: "short", year: "numeric" }),
        time: labTime.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
        kind: "Labs & Diagnostics",
        detail: `${l.name || l.test || "Diagnostics"} (${l.status || "Completed"})`,
        icon: FlaskConical,
        tone: "#8764B8",
        stageRank: 6,
      });
    }

    // 7. Discharge / Completed
    if (encObj && (encObj.status === "DISCHARGED" || encObj.status === "COMPLETED" || baseLatest.status === "COMPLETED")) {
      const dischargeTime = new Date(baseArrival.getTime() + 45 * 60000);
      evs.push({
        date: dischargeTime.toLocaleDateString([], { day: "2-digit", month: "short", year: "numeric" }),
        time: dischargeTime.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
        kind: "Discharge & Advice",
        detail: "Consultation concluded with home care instructions",
        icon: CheckCircle2,
        tone: "#16a34a",
        stageRank: 7,
      });
    }

    return evs;
  }, [p360]);

  // Handle Save Patient Demographics (First Name, Last Name, Gender, Email, Address, DOB)
  const handleSaveDemographics = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setSavingProfile(true);
    setProfileSaveSuccess("");
    setProfileSaveError("");
    try {
      await api.updatePatientProfile(portalPatientId, {
        first_name: profileFirstName.trim() || undefined,
        last_name: profileLastName.trim() || undefined,
        gender: profileGender || undefined,
        email: profileEmail.trim() || undefined,
        address: profileAddress.trim() || undefined,
        dob: profileDob || undefined,
      });
      setProfileSaveSuccess("Profile demographics updated successfully!");
      await refetchP360();
      setTimeout(() => setProfileSaveSuccess(""), 4000);
    } catch (err: any) {
      setProfileSaveError(err.message || "Failed to update profile demographics.");
    } finally {
      setSavingProfile(false);
    }
  };

  // Allergy Handlers
  const handleAddAllergy = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newAllergySubstance.trim()) {
      setAllergyError("Please specify the allergen name.");
      return;
    }
    setAddingAllergy(true);
    setAllergyError("");
    try {
      await api.addPatientAllergy(portalPatientId, {
        substance: newAllergySubstance.trim(),
        severity: newAllergySeverity,
        reaction: newAllergyReaction.trim() || undefined,
      });
      setNewAllergySubstance("");
      setNewAllergyReaction("");
      setShowAddAllergyModal(false);
      await refetchP360();
    } catch (err: any) {
      setAllergyError(err.message || "Failed to add allergy record.");
    } finally {
      setAddingAllergy(false);
    }
  };

  const handleRemoveAllergy = async (allergyIdentifier: string) => {
    try {
      await api.deletePatientAllergy(portalPatientId, allergyIdentifier);
      await refetchP360();
    } catch (err: any) {
      alert(err.message || "Failed to remove allergy record.");
    }
  };

  // Medical History / Condition Handlers
  const handleAddIssue = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newIssueName.trim()) {
      setIssueError("Please specify the condition or diagnosis name.");
      return;
    }
    setAddingIssue(true);
    setIssueError("");
    try {
      await api.addPatientIssue(portalPatientId, {
        issue_name: newIssueName.trim(),
        onset_info: newIssueOnset.trim() || "Active Medical History",
        status: "ACTIVE",
      });
      setNewIssueName("");
      setNewIssueOnset("");
      setShowAddIssueModal(false);
      await refetchP360();
    } catch (err: any) {
      setIssueError(err.message || "Failed to add chronic medical condition.");
    } finally {
      setAddingIssue(false);
    }
  };

  const handleRemoveIssue = async (issueIdentifier: string) => {
    try {
      await api.deletePatientIssue(portalPatientId, issueIdentifier);
      await refetchP360();
    } catch (err: any) {
      alert(err.message || "Failed to remove condition from history.");
    }
  };

  // Document Upload & Management Handlers
  const handleUploadDocument = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!docUploadFile) {
      setDocUploadError("Please select a document file to upload.");
      return;
    }
    setUploadingDoc(true);
    setDocUploadSuccess("");
    setDocUploadError("");
    try {
      await api.uploadPatientDocument(
        portalPatientId,
        docUploadFile,
        docUploadType,
        docUploadTitle.trim() || docUploadFile.name
      );
      setDocUploadSuccess("Successfully uploaded!");
      setDocUploadFile(null);
      setDocUploadTitle("");
      await refetchP360();
      setTimeout(() => setDocUploadSuccess(""), 5000);
    } catch (err: any) {
      setDocUploadError(err.message || "Failed to upload medical document.");
    } finally {
      setUploadingDoc(false);
    }
  };

  const handleDeleteDocument = async (docId: string) => {
    if (!window.confirm("Are you sure you want to delete this document from your records?")) return;
    try {
      await api.deletePatientDocument(portalPatientId, docId);
      await refetchP360();
    } catch (err: any) {
      alert(err.message || "Failed to delete document.");
    }
  };

  const handleSignOut = () => {
    clearPortalPatient();
    journey.reset();
    nav("/patient/login?redirect=/patient", { replace: true });
  };

  // Check-In Handlers (Aligned with ClinIQ Backend & DB)
  const handleSelectCheckinAppt = (item: any) => {
    setSelectedCheckinAppt(item);
    setCheckinStep("details");
    setCheckInError("");
    setCheckInSuccess("");
  };

  const handleCompleteCheckIn = async (appointmentId?: string, reason?: string) => {
    setCheckingIn(true);
    setCheckInError("");
    setCheckInSuccess("");
    try {
      const apptId = appointmentId || selectedCheckinAppt?.appointment_id;
      const rsn = reason || selectedCheckinAppt?.reason || checkinReason;
      const apptChannel = selectedCheckinAppt?.channel === "VIDEO" || selectedCheckinAppt?.appointment_type === "E_CONSULT" ? "VIDEO" : "PORTAL";
      const res = await api.checkin({
        patient_id: portalPatientId,
        appointment_id: apptId,
        mobile: portalSession?.mobile || "0300-1234567",
        channel: apptChannel,
        reason: rsn,
      });

      journey.set({
        patientId: res.patient?.patient_id || portalPatientId,
        patientName: res.patient?.name || portalPatientName,
        encounterId: res.encounter_id,
      });

      await refetchP360();
      await refetchTodayAppointments();
      const issuedToken = res.token || res.token_number || res.token_data?.number || res.doctor_token;
      if (issuedToken) {
        setCheckInSuccess(`Check-in complete! Your live Token is ${issuedToken} for Consultation.`);
      } else {
        setCheckInSuccess("Check-in complete! Your live visit is now active.");
      }
      setCheckinStep("appointments");
      setSelectedCheckinAppt(null);
      setShowWalkinCheckin(false);
    } catch (e: any) {
      setCheckInError(e?.message || (e instanceof ApiError ? e.message : "Check-in failed. Please try again or visit reception counter."));
    } finally {
      setCheckingIn(false);
    }
  };

  // Appointment Booking Handlers (Live Doctor Slots + Razorpay Payment + DB Sync)
  const handleFindSlots = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setFindingSlots(true);
    setBookingError("");
    setSelectedSlot(null);
    try {
      const result = await api.appointmentSlots({
        patient_id: portalPatientId,
        appointment_date: bookingDate,
        reason: bookingReason,
      });
      setBookingSpecialty(result.specialty || "General Medicine");
      setAvailableSlots(result.slots ?? []);
      setBookingStep("slots");
    } catch (err: any) {
      setBookingError(err?.message || "Failed to retrieve available doctor slots for this date.");
    } finally {
      setFindingSlots(false);
    }
  };

  // Trigger Follow-up Consultation Booking (Physical = free slot picker; E-Consult = instant direct Report Review queue)
  const handleOpenFollowUpBooking = async (
    doctorName?: string,
    specialty?: string,
    doctorId?: string,
    testNames?: string,
    encounterId?: string,
    consultationType: "PHYSICAL" | "ECONSULT" = "PHYSICAL"
  ) => {
    const resolvedDocId =
      doctorId ||
      (careTeam?.find((c: any) => c.name && doctorName && c.name.toLowerCase() === doctorName.toLowerCase())?.staff_id) ||
      careTeam?.[0]?.staff_id ||
      null;
    const resolvedEncId =
      encounterId ||
      p360?.encounters?.find((e: any) => e.visit_type !== "E_CONSULT" && e.visit_type !== "LAB")?.encounter_id ||
      null;

    if (consultationType === "ECONSULT" && portalPatientId && resolvedDocId && resolvedEncId) {
      try {
        setBookingLoading(true);
        setBookingError("");
        const res = await api.requestEconsult(portalPatientId, {
          doctor_id: resolvedDocId,
          parent_encounter_id: resolvedEncId,
        });
        await Promise.all([refetchP360(), refetchAppointments(), refetchTodayAppointments()]);
        if (res?.token_number) {
          setCheckInSuccess(`Online E-Consult requested (${res.token_number}) — Sent directly to ${doctorName || "your doctor"} for report review.`);
        }
        return;
      } catch (err: any) {
        alert(err?.message || "Could not start instant E-Consult. Please try again.");
        return;
      } finally {
        setBookingLoading(false);
      }
    }

    setIsFollowUpBooking(true);
    setFollowUpDoctorId(resolvedDocId);
    setFollowUpDoctorName(doctorName || null);
    setFollowUpEncounterId(resolvedEncId);
    setFollowUpTestNames(testNames || null);
    setFollowUpConsultType(consultationType);

    const spec = specialty || "General Medicine";
    const todayStr = new Date().toISOString().slice(0, 10);
    const typeLabel = consultationType === "ECONSULT" ? "Online E-Consultation" : "In-Person Follow-Up";
    const reasonText = `${typeLabel} to review test results${testNames ? ` (${testNames})` : ""}`;

    setBookingDate(todayStr);
    setBookingSpecialty(spec);
    setBookingReason(reasonText);
    setTab("Book Consultation");
    setBookingStep("slots");
    setFindingSlots(true);
    setBookingError("");
    setSelectedSlot(null);

    try {
      const result = await api.appointmentSlots({
        patient_id: portalPatientId,
        appointment_date: todayStr,
        reason: reasonText,
      });
      setAvailableSlots(result.slots ?? []);
    } catch (err: any) {
      setBookingError(err?.message || "Failed to retrieve available doctor slots for this date.");
    } finally {
      setFindingSlots(false);
    }
  };

  const handleConfirmAndPay = async () => {
    if (!selectedSlot) return;
    setBookingLoading(true);
    setBookingError("");
    try {
      let bookedAppt: any = null;

      // For Follow-Up Consultations (Free / ₹0 OPD Fee), bypass Razorpay and book immediately!
      if (isFollowUpBooking || selectedSlot.opd_fee === 0) {
        const directRes = await api.bookAppointment({
          patient_id: portalPatientId,
          doctor_id: selectedSlot.doctor_id,
          specialty: selectedSlot.specialty,
          scheduled_start: selectedSlot.scheduled_start,
          scheduled_end: selectedSlot.scheduled_end,
          reason: bookingReason,
          appointment_type: followUpConsultType === "ECONSULT" ? "E_CONSULT" : "FOLLOWUP",
          channel: followUpConsultType === "ECONSULT" ? "VIDEO" : "PORTAL",
          encounter_id: followUpEncounterId || undefined,
        });
        bookedAppt = directRes.appointment || directRes;
      } else {
        // Standard paid consultation booking with Razorpay checkout
        let Razorpay = (window as any).Razorpay;
        if (!Razorpay) {
          const loaded = await loadRazorpayScript();
          if (loaded) Razorpay = (window as any).Razorpay;
        }

        try {
          const order = await api.createRazorpayOrder({
            patient_id: portalPatientId,
            doctor_id: selectedSlot.doctor_id,
            scheduled_start: selectedSlot.scheduled_start,
            scheduled_end: selectedSlot.scheduled_end,
            reason: bookingReason,
            specialty: selectedSlot.specialty,
            appointment_type: "OPD",
            channel: "PORTAL",
            checkout_email: portalSession?.email || "patient@cliniq.health",
          });

          let payment: RazorpaySuccess;
          if (order.key_id === "mock_sandbox_key" || !Razorpay) {
            payment = {
              razorpay_payment_id: `pay_mock_${Math.random().toString(36).substring(2, 11)}`,
              razorpay_order_id: order.order_id,
              razorpay_signature: "mock_signature_sandbox",
            };
          } else {
            payment = await new Promise<RazorpaySuccess>((resolve, reject) => {
              let settled = false;
              const checkout = new Razorpay({
                key: order.key_id,
                amount: order.amount,
                currency: order.currency,
                name: "ClinIQ Healthcare",
                description: `${selectedSlot.specialty} consultation with ${selectedSlot.doctor_name}`,
                order_id: order.order_id,
                prefill: order.prefill,
                theme: { color: "#0078d4" },
                modal: {
                  confirm_close: true,
                  ondismiss: () => {
                    if (!settled) reject(new Error("Payment was cancelled. Your appointment has not been booked."));
                  },
                },
                handler: (response: RazorpaySuccess) => {
                  settled = true;
                  resolve(response);
                },
              });
              checkout.on("payment.failed", (response: any) => {
                settled = true;
                reject(new Error(response?.error?.description || "Payment failed. Please try again."));
              });
              checkout.open();
            });
          }

          const result = await api.verifyRazorpayPayment(payment);
          bookedAppt = result.appointment;
        } catch (payErr: any) {
          // Direct appointment booking fallback to ensure seamless DB sync
          const directRes = await api.bookAppointment({
            patient_id: portalPatientId,
            doctor_id: selectedSlot.doctor_id,
            specialty: selectedSlot.specialty,
            scheduled_start: selectedSlot.scheduled_start,
            scheduled_end: selectedSlot.scheduled_end,
            reason: bookingReason,
            channel: "PORTAL",
          });
          bookedAppt = directRes.appointment || directRes;
        }
      }

      setConfirmedAppointment(bookedAppt);
      setBookingStep("success");
      setBookingSuccessMsg(
        isFollowUpBooking
          ? `Your complimentary follow-up consultation is confirmed for ${bookingDate} with ${selectedSlot.doctor_name}.`
          : `Your appointment is confirmed for ${bookingDate} with ${selectedSlot.doctor_name}.`
      );
      await refetchAppointments();
      await refetchTodayAppointments();
      await refetchP360();
    } catch (err: any) {
      setBookingError(err?.message || "Failed to complete appointment booking. Please try again.");
    } finally {
      setBookingLoading(false);
    }
  };

  const resetBookingFlow = () => {
    setBookingStep("form");
    setSelectedSlot(null);
    setAvailableSlots([]);
    setBookingError("");
    setConfirmedAppointment(null);
    setBookingSuccessMsg("");
    setBookingReason("");
    setBookingSpecialty("");
    setIsFollowUpBooking(false);
    setFollowUpDoctorId(null);
    setFollowUpDoctorName(null);
    setFollowUpEncounterId(null);
    setFollowUpTestNames(null);
    setFollowUpConsultType("PHYSICAL");
  };

  const handleDiscardAppointment = async (appointmentId: string) => {
    if (!appointmentId || discardingApptId) return;
    setDiscardingApptId(appointmentId);
    setCheckInError("");
    setCheckInSuccess("");
    try {
      await api.cancelAppointment(appointmentId);
      setCheckInSuccess("Appointment discarded and queue token cleared.");
      await Promise.all([refetchTodayAppointments(), refetchAppointments(), refetchP360()]);
    } catch (err: any) {
      setCheckInError(err?.message || "Unable to discard appointment.");
    } finally {
      setDiscardingApptId(null);
    }
  };

  const sendCopilotChat = async (textToSend?: string) => {
    const q = (textToSend || chatInput).trim();
    if (!q || copilotBusy) return;
    const nowTime = new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
    setChatMessages((prev) => [...prev, { role: "user" as const, text: q, time: nowTime }]);
    if (!textToSend) setChatInput("");
    setCopilotTab("Ask Assistant");
    setCopilotBusy(true);
    try {
      const res = await api.aiCopilot({
        message: q,
        role: "patient",
        patient_id: portalPatientId,
        context_note: `Active patient portal tab: ${tab}. Upcoming appointments: ${upcomingAndTodayAppointments.length}.`,
      });
      setChatMessages((prev) => [
        ...prev,
        {
          role: "assistant" as const,
          text: res.reply,
          time: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
        },
      ]);
    } catch (err: any) {
      setChatMessages((prev) => [
        ...prev,
        { role: "assistant" as const, text: err?.message || "Unable to reach health assistant right now.", time: nowTime },
      ]);
    } finally {
      setCopilotBusy(false);
    }
  };

  const patientName = p360?.patient?.name || portalSession?.name || "Patient";
  const patientAge = p360?.patient?.age ? `${p360.patient.age} Y` : "—";
  const patientGender = p360?.patient?.gender || "Not Specified";
  const patientMRN = p360?.patient?.mrn || "—";
  const patientPhone = p360?.patient?.mobile || portalSession?.mobile || "—";
  const patientBloodGroup = p360?.patient?.blood_group;

  // Real DB encounters / appointments for visit date
  const latestEnc = (p360?.encounters && p360.encounters.length > 0) ? p360.encounters[0] : (latestEpisode || null);
  const nextAppt = (todayAppointments && todayAppointments.length > 0) ? todayAppointments[0] : ((upcomingAndTodayAppointments && upcomingAndTodayAppointments.length > 0) ? upcomingAndTodayAppointments[0] : null);

  let visitLabel = "Latest Visit";
  let visitDate = "No Visits Recorded";
  let visitTimeOrSub = "Book appointment below";

  if (latestEnc) {
    visitLabel = latestEnc.visit_type === "IPD" ? "Admitted On" : "Latest Visit";
    const encDate = latestEnc.arrival_ts || latestEnc.date;
    if (encDate) {
      visitDate = new Date(encDate).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
      visitTimeOrSub = latestEnc.arrival_ts
        ? new Date(latestEnc.arrival_ts).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
        : (latestEnc.department || "Outpatient");
    }
  } else if (nextAppt) {
    visitLabel = "Next Appointment";
    if (nextAppt.scheduled_start) {
      visitDate = new Date(nextAppt.scheduled_start).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
      visitTimeOrSub = new Date(nextAppt.scheduled_start).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
    }
  }

  // Real DB Attending Doctor
  const dbDoc = (careTeam && careTeam.length > 0 ? careTeam[0] : null) || (latestEpisode?.doctor_name ? { name: latestEpisode.doctor_name, specialty: latestEpisode.department || "Specialist" } : null) || (nextAppt?.doctor ? { name: nextAppt.doctor.name, specialty: nextAppt.specialty || nextAppt.doctor.specialty } : null);
  const attendingDocName = dbDoc?.name || "Not Assigned";
  const attendingDocRole = dbDoc ? (dbDoc.specialty || dbDoc.role || dbDoc.department || "Attending Physician") : "Assigned on booking";

  // Real DB Allergies
  const allergiesList = p360?.allergies || [];
  const hasAllergies = allergiesList.length > 0;
  const allergySummary = hasAllergies ? allergiesList.map((a: any) => a.substance).join(", ") : "No Known Allergies";
  const allergySub = hasAllergies
    ? (allergiesList[0].severity ? `Severity: ${allergiesList[0].severity}` : `${allergiesList.length} recorded`)
    : "None recorded in DB";

  return (
    <div className="min-h-[calc(100vh-5rem)] text-slate-700 font-sans">
      {/* Mobile backdrop */}
      {sidebarOpen && (
        <button
          type="button"
          onClick={() => setSidebarOpen(false)}
          className="fixed inset-0 z-20 bg-black/50 backdrop-blur-xs lg:hidden"
          aria-label="Close menu"
        />
      )}

      {/* ================= PATIENT WORKSPACE SIDE PANEL (Matches Doctor Workspace ClinIQ Glass Theme) ================= */}
      <aside
        className={`fixed bottom-0 left-0 top-16 z-20 flex w-[236px] flex-col gap-1 p-4 overflow-y-auto select-none scrollbar-thin transition-transform duration-200 ${sidebarOpen ? "translate-x-0" : "-translate-x-full"
          }`}
        style={{
          borderRight: "1px solid var(--line)",
          backgroundImage: "var(--glass-highlight), var(--glass-sheen), linear-gradient(rgba(255,255,255,.55), rgba(255,255,255,.55))",
          backdropFilter: "blur(28px) saturate(180%)",
        }}
      >
        {/* Top Header Row with Title + Collapse button */}
        <div className="mb-2 px-3 flex items-center justify-between">
          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
            Main Menu
          </span>
          <button
            type="button"
            onClick={() => setSidebarOpen(false)}
            title="Collapse Sidebar"
            className="grid h-6 w-6 place-items-center rounded-md text-slate-400 hover:text-slate-700 hover:bg-black/5 transition cursor-pointer"
          >
            <PanelLeftClose size={15} />
          </button>
        </div>

        <div className="space-y-0.5">
          {PATIENT_SIDEBAR_NAV.filter((n) => n.section === "MAIN").map((n) => {
            const isActive =
              (n.tab === "My Health Overview" && (!tab || tab === "My Health Overview")) ||
              tab === n.tab ||
              (n.tab === "Appointments" && tab === "Book Consultation") ||
              (n.tab === "My Lab Reports" && (tab === "Scans & Imaging" || tab === "My Lab Reports"));

            return (
              <button
                key={n.label}
                type="button"
                onClick={() => {
                  setTab(n.tab);
                  if (window.innerWidth < 1024) setSidebarOpen(false);
                }}
                className="flex w-full items-center gap-2.5 rounded-xl px-3 py-1.5 text-[12.5px] font-bold transition text-left cursor-pointer"
                style={{
                  color: isActive ? "#0078d4" : "var(--muted)",
                  background: isActive ? "rgba(0,120,212,.08)" : "transparent",
                  border: isActive ? "1px solid rgba(0,120,212,.15)" : "1px solid transparent",
                }}
              >
                <n.icon size={15} className={isActive ? "text-[#0078d4] shrink-0" : "text-slate-450 shrink-0"} />
                <span className="truncate">{n.label}</span>
              </button>
            );
          })}
        </div>

        {/* ACCOUNT & SETTINGS */}
        <div className="mb-2 mt-4 px-3 text-[10px] font-bold uppercase tracking-wider text-slate-400">
          Account &amp; Settings
        </div>

        <div className="space-y-0.5">
          {PATIENT_SIDEBAR_NAV.filter((n) => n.section === "ACCOUNT").map((n) => {
            const isActive = tab === n.tab;
            return (
              <button
                key={n.label}
                type="button"
                onClick={() => {
                  setTab(n.tab);
                  if (window.innerWidth < 1024) setSidebarOpen(false);
                }}
                className="flex w-full items-center gap-2.5 rounded-xl px-3 py-1.5 text-[12.5px] font-bold transition text-left cursor-pointer"
                style={{
                  color: isActive ? "#0078d4" : "var(--muted)",
                  background: isActive ? "rgba(0,120,212,.08)" : "transparent",
                  border: isActive ? "1px solid rgba(0,120,212,.15)" : "1px solid transparent",
                }}
              >
                <n.icon size={15} className={isActive ? "text-[#0078d4] shrink-0" : "text-slate-450 shrink-0"} />
                <span className="truncate">{n.label}</span>
              </button>
            );
          })}

          <button
            type="button"
            onClick={handleSignOut}
            className="flex w-full items-center gap-2.5 rounded-xl px-3 py-1.5 text-[12.5px] font-bold text-slate-500 hover:bg-rose-50 hover:text-rose-600 transition text-left mt-1 cursor-pointer"
          >
            <LogOut size={15} className="shrink-0 text-slate-400" />
            <span>Log Out</span>
          </button>
        </div>
      </aside>

      {/* ================= MAIN CONTENT + AI ASSISTANT ================= */}
      <div className={`min-w-0 transition-[padding] duration-200 ${sidebarOpen ? "lg:pl-[240px]" : "pl-0"}`}>
        {!sidebarOpen && (
          <div className="mb-3 flex items-center justify-between">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-[12px] font-bold text-slate-700 shadow-xs hover:border-[#0078d4] hover:text-[#0078d4] hover:shadow-sm transition"
            >
              <PanelLeft size={15} className="text-[#0078d4]" />
              <span>Show Navigation Menu</span>
            </button>
          </div>
        )}

        <div className="grid gap-4 xl:grid-cols-[1fr_320px]">
          {/* CENTER / LEFT: HERO BANNER + TABS + OVERVIEW */}
          <div className="space-y-4 min-w-0">
            {/* ================= PATIENT PROFILE CARD ================= */}
            <div className={`${card} p-4 sm:p-5 bg-white`}>
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                {/* Profile Details */}
                <div className="flex items-start gap-4">
                  <button
                    type="button"
                    onClick={() => setTab("My Profile")}
                    title="View and update profile photo"
                    className="relative group shrink-0 text-left cursor-pointer"
                  >
                    <div className="grid h-16 w-16 place-items-center rounded-2xl bg-gradient-to-tr from-slate-100 to-slate-200 text-slate-600 border border-black/[0.08] shadow-sm font-bold text-xl overflow-hidden group-hover:ring-2 group-hover:ring-[#0078d4] transition">
                      {profilePhoto ? (
                        <img src={profilePhoto} alt={patientName} className="h-full w-full object-cover" />
                      ) : (
                        <Users size={30} className="text-slate-400" />
                      )}
                    </div>
                    <span className="absolute -bottom-1 -right-1 h-4 w-4 rounded-full bg-emerald-500 border-2 border-white shadow-2xs" />
                  </button>

                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h2 className="text-[19px] font-extrabold tracking-tight text-slate-800">{patientName}</h2>
                      {patientGender.toLowerCase() === "female" && (
                        <span className="text-pink-500 text-sm font-bold" title="Female">♀</span>
                      )}
                      {patientGender.toLowerCase() === "male" && (
                        <span className="text-blue-500 text-sm font-bold" title="Male">♂</span>
                      )}
                      <span className="inline-flex items-center gap-1 rounded-md bg-blue-50 px-2 py-0.5 text-[11px] font-bold text-[#0078d4]">
                        {isCheckedInAndActive ? "Checked In" : (latestEnc?.visit_type === "IPD" ? "Active Inpatient" : "Outpatient")}
                      </span>
                    </div>

                    <div className="mt-1 flex items-center gap-2 text-[12px] text-slate-500 flex-wrap">
                      {patientAge !== "—" && (
                        <>
                          <span className="font-semibold">{patientAge}</span>
                          <span>·</span>
                        </>
                      )}
                      <span>{patientGender}</span>
                      <span>·</span>
                      <span>My MRN: <b className="text-slate-700">{patientMRN}</b></span>
                    </div>

                    <div className="mt-2 flex items-center gap-3 text-[11.5px] text-slate-500 flex-wrap">
                      <span className="flex items-center gap-1"><Phone size={12} className="text-slate-400" /> {patientPhone}</span>
                      {patientBloodGroup && patientBloodGroup !== "UNK" && patientBloodGroup !== "Not Set" && (
                        <span className="flex items-center gap-1"><Droplet size={12} className="text-red-500" /> Blood Group: {patientBloodGroup}</span>
                      )}
                      {p360?.patient?.email && (
                        <span className="flex items-center gap-1"><Mail size={12} className="text-slate-400" /> {p360.patient.email}</span>
                      )}
                      {p360?.patient?.address && (
                        <span className="flex items-center gap-1"><MapPin size={12} className="text-slate-400" /> {p360.patient.address}</span>
                      )}
                    </div>
                  </div>
                </div>

                {/* Patient Care Meta from DB (Visit Date, Doctor, Known Allergies) */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 border-t lg:border-t-0 lg:border-l border-slate-100 lg:pl-6 pt-3 lg:pt-0">
                  <div>
                    <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">{visitLabel}</div>
                    <div className="text-[12.5px] font-extrabold text-slate-800 mt-0.5">{visitDate}</div>
                    <div className="text-[10.5px] text-slate-400">{visitTimeOrSub}</div>
                  </div>

                  <div>
                    <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">{isCheckedInAndActive ? "My Attending Doctor" : "Last Consulted Doctor"}</div>
                    <div className="text-[12.5px] font-extrabold text-slate-800 mt-0.5">{attendingDocName}</div>
                    <div className={`text-[10.5px] font-semibold ${dbDoc ? "text-[#0078d4]" : "text-slate-400"}`}>{attendingDocRole}</div>
                  </div>

                  <div>
                    <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Known Allergies</div>
                    <div className={`text-[12.5px] font-extrabold mt-0.5 ${hasAllergies ? "text-[#D13438]" : "text-emerald-700"}`}>{allergySummary}</div>
                    <div className="text-[10.5px] text-slate-400">{allergySub}</div>
                  </div>
                </div>
              </div>

              {/* Quick Actions inside Card */}
              <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between flex-wrap gap-2">
                <div className="flex items-center gap-2 flex-wrap">
                  {/* 1. Triage Token Pill */}
                  {activeTriageToken && (
                    <button
                      type="button"
                      onClick={() => setTab("Appointments")}
                      className="flex items-center gap-2 rounded-xl bg-blue-50/90 border border-blue-200 hover:bg-blue-100/70 px-3 py-1.5 text-[11.5px] font-bold text-[#0078d4] transition shadow-2xs"
                    >
                      <Ticket size={14} className="text-[#0078d4]" />
                      <span>Token: <b className="text-slate-900 text-[13px]">{activeTriageToken.number}</b></span>
                      <span className="text-slate-300">|</span>
                      <span className="text-slate-600 font-medium">Destination: <b className="text-slate-800">{activeTriageToken.room}</b></span>
                      <span className="rounded-full bg-emerald-100 text-emerald-700 px-1.5 py-0.2 text-[9.5px] font-bold">● Active</span>
                    </button>
                  )}

                  {/* 2. Doctor Consultation Token Pill */}
                  {activeDoctorToken && (
                    <button
                      type="button"
                      onClick={() => setTab("Appointments")}
                      className="flex items-center gap-2 rounded-xl bg-teal-50/90 border border-teal-200 hover:bg-teal-100/70 px-3 py-1.5 text-[11.5px] font-bold text-teal-700 transition shadow-2xs"
                    >
                      <User size={14} className="text-teal-600" />
                      <span>Doctor Token: <b className="text-slate-900 text-[13px]">{activeDoctorToken.number}</b></span>
                      <span className="text-slate-300">|</span>
                      <span className="text-slate-600 font-medium">Destination: <b className="text-slate-800">{activeDoctorToken.room}</b></span>
                      <span className="rounded-full bg-teal-100 text-teal-700 px-1.5 py-0.2 text-[9.5px] font-bold">● Ready</span>
                    </button>
                  )}

                  {/* 3. Lab Queue Token Pill OR Check-in Button */}
                  {activeLabToken ? (
                    <button
                      type="button"
                      onClick={() => setTab("My Lab Reports")}
                      className="flex items-center gap-2 rounded-xl bg-sky-50/90 border border-sky-200 hover:bg-sky-100/70 px-3 py-1.5 text-[11.5px] font-bold text-[#0078d4] transition shadow-2xs"
                    >
                      <FlaskConical size={14} className="text-[#0078d4]" />
                      <span>Lab Token: <b className="text-slate-900 text-[13px]">{activeLabToken.number}</b></span>
                      <span className="text-slate-300">|</span>
                      <span className="text-slate-600 font-medium">Destination: <b className="text-slate-800">{activeLabToken.room}</b></span>
                      <span className="rounded-full bg-emerald-100 text-emerald-700 px-1.5 py-0.2 text-[9.5px] font-bold">● Checked In</span>
                    </button>
                  ) : pendingLabCheckInOrders.length > 0 ? (
                    <button
                      type="button"
                      onClick={() => handleLabCheckIn()}
                      disabled={labCheckInBusy}
                      className="flex items-center gap-2 rounded-xl bg-sky-50 hover:bg-sky-100/80 border border-sky-200/80 px-3 py-1.5 text-[11.5px] font-bold text-[#0078d4] transition shadow-2xs cursor-pointer"
                    >
                      <FlaskConical size={14} className="text-[#0078d4]" />
                      <span>{labCheckInBusy ? "Checking In..." : "Check In for Lab Test"}</span>
                      <span className="rounded-full bg-sky-100 text-[#0078d4] px-1.5 py-0.2 text-[9px] font-extrabold border border-sky-200/60">Slot Booked</span>
                    </button>
                  ) : null}

                  {/* 4. Pharmacy Pickup Token Pill */}
                  {activePharmacyToken && (
                    <button
                      type="button"
                      onClick={() => setTab("My Prescriptions")}
                      className="flex items-center gap-2 rounded-xl bg-emerald-50/90 border border-emerald-200 hover:bg-emerald-100/70 px-3 py-1.5 text-[11.5px] font-bold text-emerald-700 transition shadow-2xs"
                    >
                      <PillIcon size={14} className="text-emerald-600" />
                      <span>Pharmacy Token: <b className="text-slate-900 text-[13px]">{activePharmacyToken.number}</b></span>
                      <span className="text-slate-300">|</span>
                      <span className="text-slate-600 font-medium">Destination: <b className="text-slate-800">{activePharmacyToken.room}</b></span>
                      <span className="rounded-full bg-amber-100 text-amber-800 px-1.5 py-0.2 text-[9.5px] font-bold">● Packaging</span>
                    </button>
                  )}

                  {/* Prescription Status Summary Pill */}
                  {activeMeds.length > 0 ? (
                    <button
                      type="button"
                      onClick={() => setTab("My Prescriptions")}
                      className="flex items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50/70 hover:bg-emerald-100/70 px-2.5 py-1.5 text-[11.5px] font-semibold text-emerald-800 transition"
                    >
                      <PillIcon size={13} className="text-emerald-600" /> {activeMeds.length} Active Prescription{activeMeds.length === 1 ? "" : "s"}
                    </button>
                  ) : pendingPrescriptionsToPay.length > 0 ? (
                    <button
                      type="button"
                      onClick={() => setTab("My Prescriptions")}
                      className="flex items-center gap-1.5 rounded-lg border border-amber-300 bg-amber-50 hover:bg-amber-100/80 px-2.5 py-1.5 text-[11.5px] font-bold text-amber-900 transition"
                    >
                      <PillIcon size={13} className="text-amber-600" /> {pendingPrescriptionsToPay.length} Rx Pending Payment
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setTab("My Prescriptions")}
                      className="flex items-center gap-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 px-2.5 py-1.5 text-[11.5px] font-semibold text-slate-700 transition"
                    >
                      <PillIcon size={13} className="text-slate-400" /> 0 Active Prescriptions
                    </button>
                  )}
                </div>

                <div className="flex items-center gap-1 text-slate-400">
                  <button type="button" onClick={() => refetchP360()} title="Refresh Data" className="grid h-7 w-7 place-items-center rounded-lg border border-slate-200 hover:bg-slate-50">
                    <RefreshCw size={13} />
                  </button>
                  <button type="button" onClick={() => setTab("My Lab Reports")} title="View Labs" className="grid h-7 w-7 place-items-center rounded-lg border border-slate-200 hover:bg-slate-50">
                    <FlaskConical size={13} />
                  </button>
                  <button type="button" onClick={handleSignOut} title="Log Out" className="grid h-7 w-7 place-items-center rounded-lg border border-slate-200 hover:bg-red-50 text-slate-400 hover:text-red-600">
                    <LogOut size={13} />
                  </button>
                </div>
              </div>
            </div>

            {/* ================= TAB BAR ================= */}
            <div className="flex gap-x-1.5 sm:gap-x-2 overflow-x-auto border-b border-slate-200/80 pb-2 scrollbar-none">
              {PATIENT_TABS.map((t) => {
                const Icon = t.icon;
                const isActive = tab === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setTab(t.id)}
                    className={`relative flex items-center gap-1.5 shrink-0 whitespace-nowrap px-3 py-1.5 rounded-xl text-[12.5px] font-bold transition-all ${isActive
                      ? "bg-blue-50/90 text-[#0066fe] border border-blue-200/60 shadow-2xs"
                      : "text-slate-600 hover:text-slate-900 hover:bg-slate-100/70 border border-transparent"
                      }`}
                  >
                    <Icon size={15} className={isActive ? "text-[#0066fe]" : "text-slate-400"} />
                    <span>{t.label}</span>
                    {isActive && (
                      <span className="absolute inset-x-2 -bottom-2 h-0.5 rounded-full bg-[#0066fe]" />
                    )}
                  </button>
                );
              })}
            </div>

            {/* ================= TAB CONTENTS ================= */}

            {/* 1. MY HEALTH OVERVIEW (Patient-Centric CliniQ Style) */}
            {tab === "My Health Overview" && (
              <div className="space-y-4">
                {/* ACTION REQUIRED: COMPACT LAB ORDERS BANNER */}
                {allPendingOrders.length > 0 && (
                  <div className="rounded-2xl border border-amber-300 bg-amber-50/90 p-3.5 shadow-2xs flex flex-col sm:flex-row sm:items-center justify-between gap-3 animate-in fade-in">
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="grid h-8 w-8 shrink-0 place-items-center rounded-xl bg-amber-500 text-white-force font-bold text-sm shadow-2xs">
                        !
                      </span>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <h4 className="font-extrabold text-[13.5px] text-amber-950">
                            Action Required: Diagnostic &amp; Lab Tests Ordered
                          </h4>
                          <span className="rounded-full bg-amber-100 text-amber-800 border border-amber-300 px-2 py-0.5 text-[10px] font-bold">
                            {allPendingOrders.length} Pending
                          </span>
                        </div>
                        <p className="text-[12px] text-amber-900/90 mt-0.5">
                          Your doctor has ordered diagnostic tests. Select tests to book a hospital slot or upload external reports.
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setTab("My Lab Reports")}
                      className="inline-flex items-center justify-center gap-1.5 shrink-0 px-4 py-2 rounded-xl bg-[#0078d4] hover:bg-[#0a6ec2] text-white-force font-bold text-[12.5px] shadow-sm transition cursor-pointer"
                    >
                      View Tests ›
                    </button>
                  </div>
                )}

                {/* LIVE ACTIVE QUEUE TOKEN & FOLLOW-UP ACTION BANNERS */}
                <div className="space-y-3">
                  {/* 1. LIVE TRIAGE TOKEN BANNER */}
                  {activeTriageToken && (
                    <div className="rounded-2xl border border-blue-200 bg-gradient-to-r from-blue-50/90 via-sky-50/40 to-white p-4 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3 animate-in fade-in">
                      <div className="flex items-center gap-3.5 min-w-0">
                        <div className="grid h-12 w-14 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-[#0078d4] to-[#0c3b63] text-white-force font-black text-[16px] shadow-xs">
                          {activeTriageToken.number}
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="text-[14px] font-extrabold text-slate-900">Active Triage &amp; Intake Queue Token</span>
                            <span className="rounded-full bg-emerald-100 text-emerald-700 border border-emerald-200 px-2.5 py-0.5 text-[10.5px] font-bold">
                              ● Live Check-In Active
                            </span>
                          </div>
                          <p className="text-[12px] text-slate-600 mt-0.5">
                            Please proceed to <b>{activeTriageToken.room}</b> ({activeTriageToken.floor}) for vitals &amp; triage
                            {activeTriageToken.visit_date ? ` · Scheduled ${activeTriageToken.visit_date}${activeTriageToken.scheduled_time ? ` at ${activeTriageToken.scheduled_time}` : ""}` : ""}
                            {activeTriageToken.reason ? ` · Reason: ${activeTriageToken.reason}` : ""}.
                          </p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => setTab("Appointments")}
                        className="shrink-0 px-4 py-2 rounded-xl bg-[#0078d4] hover:bg-[#0a6ec2] text-white-force font-bold text-[12px] transition shadow-xs cursor-pointer"
                      >
                        Go to Live Queue ›
                      </button>
                    </div>
                  )}

                  {/* 2. LIVE DOCTOR CONSULTATION TOKEN BANNER */}
                  {activeDoctorToken && (
                    <div className="rounded-2xl border border-teal-200 bg-gradient-to-r from-teal-50/90 via-emerald-50/40 to-white p-4 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3 animate-in fade-in">
                      <div className="flex items-center gap-3.5 min-w-0">
                        <div className="grid h-12 w-14 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-teal-600 to-emerald-800 text-white-force font-black text-[16px] shadow-xs">
                          {activeDoctorToken.number}
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="text-[14px] font-extrabold text-slate-900">Active Doctor Consultation Token</span>
                            <span className="rounded-full bg-teal-100 text-teal-700 border border-teal-200 px-2.5 py-0.5 text-[10.5px] font-bold">
                              ● Ready for Consultation
                            </span>
                          </div>
                          <p className="text-[12px] text-slate-600 mt-0.5">
                            Proceed to <b>{activeDoctorToken.room}</b> ({activeDoctorToken.floor}) to consult <b>{activeDoctorToken.doctor_name || attendingDocName}</b>
                            {activeDoctorToken.visit_date ? ` · ${activeDoctorToken.visit_date}${activeDoctorToken.scheduled_time ? ` at ${activeDoctorToken.scheduled_time}` : ""}` : ""}
                            {activeDoctorToken.reason ? ` · For: ${activeDoctorToken.reason}` : ""}.
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        {activeDoctorToken.appointment_id && (
                          <button
                            type="button"
                            disabled={discardingApptId === activeDoctorToken.appointment_id}
                            onClick={() => handleDiscardAppointment(activeDoctorToken.appointment_id)}
                            className="px-3 py-2 rounded-xl border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-700 font-bold text-[12px] transition cursor-pointer"
                          >
                            {discardingApptId === activeDoctorToken.appointment_id ? "Cancelling..." : "Cancel Visit"}
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => setTab("Appointments")}
                          className="px-4 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white-force font-bold text-[12px] transition shadow-xs cursor-pointer"
                        >
                          View Visit Details ›
                        </button>
                      </div>
                    </div>
                  )}

                  {/* 3. LIVE LABORATORY TOKEN BANNER OR CHECK-IN BANNER */}
                  {activeLabToken ? (
                    <div className="rounded-2xl border border-indigo-200 bg-gradient-to-r from-indigo-50/90 via-blue-50/40 to-white p-4 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3 animate-in fade-in">
                      <div className="flex items-center gap-3.5 min-w-0">
                        <div className="grid h-12 w-14 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-[#0078d4] to-[#3730a3] text-white-force font-black text-[16px] shadow-xs">
                          {activeLabToken.number}
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="text-[14px] font-extrabold text-slate-900">Active Laboratory Queue Token</span>
                            <span className="rounded-full bg-emerald-100 text-emerald-700 border border-emerald-200 px-2.5 py-0.5 text-[10.5px] font-bold">
                              ● Checked In
                            </span>
                          </div>
                          <p className="text-[12px] text-slate-600 mt-0.5">
                            Please proceed to <b>{activeLabToken.room}</b> ({activeLabToken.floor}) for sample collection.
                          </p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => setTab("My Lab Reports")}
                        className="shrink-0 px-4 py-2 rounded-xl bg-[#0078d4] hover:bg-[#0a6ec2] text-white-force font-bold text-[12px] transition shadow-xs cursor-pointer"
                      >
                        View Test Details ›
                      </button>
                    </div>
                  ) : pendingLabCheckInOrders.length > 0 ? (
                    <div className="rounded-2xl border border-sky-200/80 bg-gradient-to-r from-sky-50/70 via-blue-50/40 to-white p-4 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3 animate-in fade-in">
                      <div className="flex items-center gap-3.5 min-w-0">
                        <div className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-sky-100 text-[#0078d4] border border-sky-200 shadow-2xs">
                          <FlaskConical size={20} />
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="text-[13.5px] font-extrabold text-slate-800">Lab &amp; Diagnostic Slot Booked</span>
                            <span className="rounded-full bg-sky-100 text-[#0078d4] border border-sky-200 px-2.5 py-0.5 text-[10px] font-bold">
                              ● {pendingLabCheckInOrders[0]?.booking_date || "Today"} · {pendingLabCheckInOrders[0]?.booking_slot || "09:00 AM"}
                            </span>
                          </div>
                          <p className="text-[12px] text-slate-600 mt-0.5">
                            {pendingLabCheckInOrders.map((o: any) => o.test || o.name).join(", ")}. Click Check In when you arrive at the hospital to receive your token.
                          </p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleLabCheckIn()}
                        disabled={labCheckInBusy}
                        className="shrink-0 px-4 py-2 rounded-xl bg-[#0078d4] hover:bg-[#0a6ec2] text-white-force font-bold text-[12px] transition shadow-xs flex items-center gap-1.5 disabled:opacity-50 cursor-pointer"
                      >
                        <FlaskConical size={14} />
                        <span>{labCheckInBusy ? "Checking In..." : "Check In for Lab Test"}</span>
                      </button>
                    </div>
                  ) : null}

                  {/* 4. LIVE PHARMACY PICKUP TOKEN BANNER */}
                  {activePharmacyToken && (
                    <div className="rounded-2xl border border-emerald-200 bg-gradient-to-r from-emerald-50/90 via-teal-50/40 to-white p-4 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3 animate-in fade-in">
                      <div className="flex items-center gap-3.5 min-w-0">
                        <div className="grid h-12 w-14 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-emerald-600 to-teal-800 text-white-force font-black text-[16px] shadow-xs">
                          {activePharmacyToken.number}
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="text-[14px] font-extrabold text-slate-900">Active Pharmacy Pickup Token</span>
                            <span className="rounded-full bg-amber-100 text-amber-800 border border-amber-200 px-2.5 py-0.5 text-[10.5px] font-bold">
                              ● Packaging / Ready for Pickup
                            </span>
                          </div>
                          <p className="text-[12px] text-slate-600 mt-0.5">
                            Please proceed to <b>{activePharmacyToken.room}</b> ({activePharmacyToken.floor}) to collect your dispensed medications.
                          </p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => setTab("My Prescriptions")}
                        className="shrink-0 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white-force font-bold text-[12px] transition shadow-xs cursor-pointer"
                      >
                        View Prescription Slip ›
                      </button>
                    </div>
                  )}

                  {/* 5. ALL LAB TESTS COMPLETED — FREE FOLLOW-UP CONSULTATION BANNER */}
                  {completedFollowUpOpportunities.length > 0 && !activeLabToken && (
                    <div
                      onClick={() => setTab("My Lab Reports")}
                      role="button"
                      tabIndex={0}
                      onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") setTab("My Lab Reports"); }}
                      className="rounded-2xl border border-emerald-300 bg-gradient-to-r from-emerald-50/90 via-teal-50/50 to-blue-50/30 p-4 shadow-xs hover:shadow-md hover:border-emerald-400 transition flex flex-col sm:flex-row sm:items-center justify-between gap-3 animate-in fade-in cursor-pointer"
                    >
                      <div className="flex items-center gap-3.5 min-w-0">
                        <div className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-emerald-600 text-white-force font-black shadow-xs">
                          <CheckCircle2 size={22} />
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="text-[14px] font-extrabold text-slate-900">All Diagnostic Results Ready for Review</span>
                            <span className="rounded-full bg-emerald-100 text-emerald-800 border border-emerald-300/80 px-2.5 py-0.5 text-[10.5px] font-bold">
                              ● Free Follow-Up · ₹0 OPD Fee
                            </span>
                            <span className="text-[11px] font-bold text-[#0078d4] underline-offset-2 hover:underline">
                              View Reports ›
                            </span>
                          </div>
                          <p className="text-[12px] text-slate-600 mt-0.5">
                            All prescribed investigations ({completedFollowUpOpportunities[0].tests.map((t: any) => t.name).join(", ")}) are ready for clinical review with <b>{completedFollowUpOpportunities[0].doctorName}</b> ({completedFollowUpOpportunities[0].doctorSpecialty}).
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0 flex-wrap sm:flex-nowrap">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleOpenFollowUpBooking(
                              completedFollowUpOpportunities[0].doctorName,
                              completedFollowUpOpportunities[0].doctorSpecialty,
                              completedFollowUpOpportunities[0].doctorId,
                              completedFollowUpOpportunities[0].tests.map((t: any) => t.name).join(", "),
                              completedFollowUpOpportunities[0].encounterId,
                              "PHYSICAL"
                            );
                          }}
                          className="px-3.5 py-2.5 rounded-xl bg-[#0078d4] hover:bg-[#0a6ec2] text-white-force font-bold text-[12px] transition shadow-xs flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
                        >
                          <CalendarPlus size={14} />
                          <span>In-Person Visit (₹0)</span>
                        </button>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleOpenFollowUpBooking(
                              completedFollowUpOpportunities[0].doctorName,
                              completedFollowUpOpportunities[0].doctorSpecialty,
                              completedFollowUpOpportunities[0].doctorId,
                              completedFollowUpOpportunities[0].tests.map((t: any) => t.name).join(", "),
                              completedFollowUpOpportunities[0].encounterId,
                              "ECONSULT"
                            );
                          }}
                          className="px-3.5 py-2.5 rounded-xl bg-purple-600 hover:bg-purple-700 text-white-force font-bold text-[12px] transition shadow-xs flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
                        >
                          <Video size={14} />
                          <span>Online E-Consult (₹0)</span>
                        </button>
                      </div>
                    </div>
                  )}

                  {/* 5b. DIAGNOSTIC RESULTS READY WITH FOLLOW-UP / E-CONSULT ALREADY BOOKED */}
                  {completedFollowUpOpportunities.length === 0 && scheduledDiagnosticFollowUps.length > 0 && !activeLabToken && (
                    <div
                      onClick={() => setTab("My Lab Reports")}
                      role="button"
                      tabIndex={0}
                      onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") setTab("My Lab Reports"); }}
                      className="rounded-2xl border border-purple-200 bg-gradient-to-r from-purple-50/85 via-indigo-50/45 to-white p-4 shadow-xs hover:shadow-md hover:border-purple-300 transition flex flex-col sm:flex-row sm:items-center justify-between gap-3 animate-in fade-in cursor-pointer"
                    >
                      <div className="flex items-center gap-3.5 min-w-0">
                        <div className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-purple-600 text-white-force font-black shadow-xs">
                          <CheckCircle2 size={22} />
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="text-[14px] font-extrabold text-slate-900">
                              Diagnostic Results Ready ·{" "}
                              {scheduledDiagnosticFollowUps[0].appointment_type === "E_CONSULT" || scheduledDiagnosticFollowUps[0].channel === "VIDEO"
                                ? "Online E-Consult Scheduled"
                                : "Follow-Up Visit Scheduled"}
                            </span>
                            <span className="rounded-full bg-purple-100 text-purple-800 border border-purple-200 px-2.5 py-0.5 text-[10.5px] font-bold">
                              ✓ Confirmed {scheduledDiagnosticFollowUps[0].date || ""}{scheduledDiagnosticFollowUps[0].time ? ` · ${scheduledDiagnosticFollowUps[0].time}` : ""}
                            </span>
                          </div>
                          <p className="text-[12px] text-slate-600 mt-0.5">
                            Reviewing with <b>{scheduledDiagnosticFollowUps[0].doctor?.name || "Attending Doctor"}</b>. Click here to inspect your uploaded reports.
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setTab("My Lab Reports");
                          }}
                          className="px-3.5 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 font-bold text-[12px] transition cursor-pointer whitespace-nowrap"
                        >
                          View Reports
                        </button>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setTab("Appointments");
                          }}
                          className="px-3.5 py-2 rounded-xl bg-purple-600 hover:bg-purple-700 text-white-force font-bold text-[12px] transition shadow-xs cursor-pointer whitespace-nowrap"
                        >
                          View Appointment ›
                        </button>
                      </div>
                    </div>
                  )}

                  {/* 6. PRESCRIBED MEDICATIONS PENDING PAYMENT / PICKUP */}
                  {pendingPrescriptionsToPay.length > 0 && !activePharmacyToken && (
                    <div className="rounded-2xl border border-amber-300 bg-gradient-to-r from-amber-50/95 via-orange-50/40 to-white p-4 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3 animate-in fade-in">
                      <div className="flex items-center gap-3.5 min-w-0">
                        <div className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-amber-500 text-white-force font-black shadow-xs">
                          <PillIcon size={22} />
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="text-[14px] font-extrabold text-slate-900">Action Required: Prescribed Medications Pending Payment</span>
                            <span className="rounded-full bg-amber-100 text-amber-900 border border-amber-300 px-2.5 py-0.5 text-[10.5px] font-bold">
                              ● Payment &amp; Pickup Required
                            </span>
                          </div>
                          <p className="text-[12px] text-slate-600 mt-0.5">
                            {pendingPrescriptionsToPay[0]?.doctor?.name ? `Prescribed by ${pendingPrescriptionsToPay[0]?.doctor?.name}: ` : ""}
                            <b>{pendingPrescriptionsToPay[0]?.items?.map((i: any) => i.drug_name || i.name).filter(Boolean).slice(0, 3).join(", ")}</b>
                            {(pendingPrescriptionsToPay[0]?.items?.length || 0) > 3 ? ` and ${(pendingPrescriptionsToPay[0]?.items?.length || 0) - 3} more` : ""}.
                            Pay online to generate your pharmacy queue token, or discard if bought outside.
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0 flex-wrap sm:flex-nowrap">
                        <button
                          type="button"
                          onClick={() => {
                            setDismissRxModalTarget(pendingPrescriptionsToPay[0]);
                            setDismissRxReason("Bought from outside pharmacy");
                            setDismissRxCustom("");
                          }}
                          className="px-3.5 py-2.5 rounded-xl border border-amber-300 bg-white hover:bg-amber-50 text-amber-900 font-bold text-[12px] transition cursor-pointer whitespace-nowrap"
                        >
                          Bought Outside / Discard
                        </button>
                        <button
                          type="button"
                          onClick={() => setTab("My Prescriptions")}
                          className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white-force font-bold text-[12.5px] shadow-sm transition cursor-pointer whitespace-nowrap"
                        >
                          <CreditCard size={15} />
                          <span>Pay &amp; Collect Medicines</span>
                        </button>
                      </div>
                    </div>
                  )}

                  {/* Outside Purchase / Discard Pending Medicine Modal */}
                  {dismissRxModalTarget && (
                    <div className="fixed inset-0 z-[9999] flex items-center justify-center p-4 bg-slate-950/75 backdrop-blur-sm animate-in fade-in duration-150">
                      <div className="w-full max-w-md rounded-2xl bg-white p-5 shadow-2xl border border-slate-200 space-y-4 text-xs">
                        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                          <div>
                            <h3 className="text-[14px] font-extrabold text-slate-900">Discard Pharmacy Payment</h3>
                            <p className="text-[11px] text-slate-500 mt-0.5">
                              {dismissRxModalTarget.doctor?.name ? `Prescribed by ${dismissRxModalTarget.doctor.name}` : "Hospital Pharmacy Order"}
                            </p>
                          </div>
                          <button
                            type="button"
                            disabled={dismissRxBusy}
                            onClick={() => setDismissRxModalTarget(null)}
                            className="h-7 w-7 rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700 font-bold"
                          >
                            ✕
                          </button>
                        </div>

                        <div className="space-y-2">
                          <label className="block font-bold text-slate-700">Why are you discarding this order?</label>
                          {[
                            "Bought from outside pharmacy",
                            "Already have these medicines at home",
                            "Doctor advised not to take / discontinued",
                            "Other",
                          ].map((opt) => (
                            <label
                              key={opt}
                              className={`flex items-center gap-2.5 rounded-xl border px-3 py-2 cursor-pointer transition font-semibold ${
                                dismissRxReason === opt
                                  ? "border-[#0078d4] bg-sky-50/70 text-[#0c3b63]"
                                  : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                              }`}
                            >
                              <input
                                type="radio"
                                name="overview-rx-dismiss-reason"
                                checked={dismissRxReason === opt}
                                onChange={() => setDismissRxReason(opt)}
                                className="accent-[#0078d4]"
                              />
                              <span>{opt}</span>
                            </label>
                          ))}

                          {dismissRxReason === "Other" && (
                            <input
                              type="text"
                              value={dismissRxCustom}
                              onChange={(e) => setDismissRxCustom(e.target.value)}
                              placeholder="Enter reason..."
                              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs font-medium text-slate-800 outline-none focus:border-[#0078d4]"
                            />
                          )}
                        </div>

                        <div className="flex gap-2 pt-1">
                          <button
                            type="button"
                            disabled={dismissRxBusy}
                            onClick={() => setDismissRxModalTarget(null)}
                            className="flex-1 py-2.5 rounded-xl border border-slate-200 font-bold text-slate-700 hover:bg-slate-50 transition"
                          >
                            Cancel
                          </button>
                          <button
                            type="button"
                            disabled={dismissRxBusy}
                            onClick={async () => {
                              const reason =
                                dismissRxReason === "Other"
                                  ? dismissRxCustom.trim() || "Bought elsewhere"
                                  : dismissRxReason;
                              setDismissRxBusy(true);
                              try {
                                await api.dismissPrescription(dismissRxModalTarget.rx_id, reason);
                                setDismissRxModalTarget(null);
                                setDismissRxCustom("");
                                await refetchP360();
                              } catch (err: any) {
                                alert(err?.message || "Failed to discard prescription.");
                              } finally {
                                setDismissRxBusy(false);
                              }
                            }}
                            className="flex-1 py-2.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white-force font-extrabold transition shadow-xs"
                          >
                            {dismissRxBusy ? "Saving..." : "Confirm & Discard"}
                          </button>
                        </div>
                      </div>
                    </div>
                  )}
                </div>

                {/* FIRST ROW: AI Health Summary, My Latest Vitals, My Care Team */}
                <div className="grid gap-4 lg:grid-cols-3">
                  {/* 1. AI Health Summary */}
                  <div className={`${card} p-4 flex flex-col justify-between min-h-[210px]`}>
                    <div>
                      <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-100">
                        <div className="flex items-center gap-1.5 min-w-0">
                          <Sparkles size={15} className="text-[#0078d4] shrink-0" />
                          <h3 className="text-[13px] font-extrabold text-[#0c3b63] truncate">AI Health Summary</h3>
                          <span className="text-[10px] font-semibold text-slate-400 truncate">(Clinical Summary)</span>
                        </div>
                        <span className="text-[10.5px] font-semibold text-slate-400 shrink-0">Clinical Chart Summary</span>
                      </div>
                      <div className="mt-3">
                        {clinicalSummary ? (
                          <p className="text-[12px] text-slate-700 leading-relaxed line-clamp-5">{clinicalSummary}</p>
                        ) : (
                          <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-3 text-[11.5px] italic text-slate-500 leading-relaxed">
                            No clinical summary recorded in your chart yet. Summary will appear once your physician approves your consultation notes.
                          </div>
                        )}
                      </div>
                    </div>
                    <div className="mt-3 pt-2 border-t border-slate-100 flex items-center justify-between text-[10.5px] text-slate-400">
                      <span>Chart Summary</span>
                      <button type="button" onClick={() => setTab("Doctor Notes")} className="font-semibold text-[#0078d4] hover:underline">
                        Approved Clinician Notes ›
                      </button>
                    </div>
                  </div>

                  {/* 2. My Latest Vitals */}
                  <div className={`${card} p-4 flex flex-col justify-between min-h-[210px]`}>
                    <div>
                      <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-100">
                        <div className="flex items-center gap-1.5 min-w-0">
                          <h3 className="text-[13px] font-extrabold text-[#0c3b63]">My Latest Vitals</h3>
                          {p360?.latest_vitals?.captured_ts && (
                            <span className="text-[10.5px] font-medium text-slate-400">
                              · {new Date(p360.latest_vitals.captured_ts).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                            </span>
                          )}
                        </div>
                        <button type="button" onClick={() => setTab("My Vitals")} className="text-[11px] font-semibold text-[#0078d4] hover:underline shrink-0">
                          View Trends ›
                        </button>
                      </div>
                      {liveVitals.length > 0 ? (
                        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2 mt-3">
                          {liveVitals.map((v: any) => (
                            <div
                              key={v.short}
                              className={`rounded-xl border p-2 text-center flex flex-col justify-between transition ${v.isAbnormal
                                ? "bg-red-50/90 border-red-200 text-red-700 shadow-2xs"
                                : "border-black/[0.05] bg-slate-50/60 text-slate-800"
                                }`}
                            >
                              <div className="flex items-center justify-between gap-0.5">
                                <span className={`text-[9.5px] font-bold uppercase ${v.isAbnormal ? "text-red-500" : "text-slate-400"}`}>{v.short}</span>
                                {v.isAbnormal && (
                                  <span className="inline-flex items-center px-1 rounded bg-red-200/70 text-red-800 text-[7.5px] font-extrabold">
                                    Abnormal
                                  </span>
                                )}
                              </div>
                              <div className="my-1">
                                <div className={`text-[13.5px] font-extrabold tabular-nums ${v.isAbnormal ? "text-red-700" : "text-slate-800"}`}>{v.value}</div>
                                <div className={`text-[9px] font-medium ${v.isAbnormal ? "text-red-500" : "text-slate-400"}`}>{v.unit}</div>
                              </div>
                              <div className="flex justify-center"><Spark color={v.isAbnormal ? "#D13438" : "#16a34a"} /></div>
                              <div className={`mt-1 text-[8.5px] font-semibold truncate ${v.isAbnormal ? "text-red-700 font-bold" : "text-emerald-600"}`}>{v.status}</div>
                            </div>
                          ))}
                        </div>
                      ) : (
                        <div className="py-6 text-center text-slate-400 text-[11.5px] bg-slate-50 rounded-xl border border-dashed border-slate-200 mt-3">
                          No vital signs recorded yet.
                        </div>
                      )}
                    </div>
                    <div className="mt-3 pt-2 border-t border-slate-100 flex items-center justify-between text-[10.5px] text-slate-400">
                      <span>Recorded by Triage Nurse</span>
                      <span className="font-semibold text-slate-500">{liveVitals.length} Parameters</span>
                    </div>
                  </div>

                  {/* 3. My Care Team */}
                  <div className={`${card} p-4 flex flex-col justify-between min-h-[210px]`}>
                    <div>
                      <PanelHead title="My Care Team" action="View All" onAction={() => setTab("My Care Team")} />
                      {careTeam.length > 0 ? (
                        <div className="space-y-1.5 mt-1">
                          {careTeam.slice(0, 3).map((m: any) => {
                            const r = (m.role || m.role_title || "").toUpperCase();
                            const isDoctor = r.includes("DOCTOR") || r.includes("PHYSICIAN") || (m.name || "").startsWith("Dr.");
                            const isNurse = r.includes("NURSE") || r.includes("TRIAGE");
                            const isReception = r.includes("RECEPTION");

                            const avatarBg = isDoctor
                              ? "bg-blue-100 text-blue-700 font-black"
                              : isNurse
                                ? "bg-emerald-100 text-emerald-700 font-black"
                                : isReception
                                  ? "bg-amber-100 text-amber-800 font-black"
                                  : "bg-purple-100 text-purple-700 font-black";

                            const pillTone = isDoctor ? "#0078d4" : isNurse ? "#16a34a" : isReception ? "#CA5010" : "#7c3aed";

                            return (
                              <div
                                key={m.staff_id || m.name}
                                onClick={() => setTab("My Care Team")}
                                className="flex items-center gap-2 p-1.5 rounded-xl hover:bg-slate-50 cursor-pointer transition border border-transparent hover:border-slate-200/80"
                                title="View in My Care Team"
                              >
                                <div className={`grid h-8 w-8 shrink-0 place-items-center rounded-lg text-[11px] ${avatarBg}`}>
                                  {initials(m.name)}
                                </div>
                                <div className="min-w-0 flex-1">
                                  <div className="truncate text-[12px] font-bold text-slate-800">{m.name}</div>
                                  <div className="text-[10px] text-slate-400 truncate">
                                    {m.specialty || m.department || (isDoctor ? "Consultant" : "Healthcare Professional")}
                                    {m.room ? ` · ${m.room}` : ""}
                                  </div>
                                </div>
                                <Pill tone={isDoctor ? "#16a34a" : pillTone}>
                                  {isDoctor ? "Consultant" : (m.badge || (isNurse ? "Triage" : "Staff"))}
                                </Pill>
                              </div>
                            );
                          })}
                        </div>
                      ) : (
                        <div className="py-5 text-center text-slate-400 text-[11.5px] bg-slate-50 rounded-xl border border-dashed border-slate-200">
                          No healthcare staff recorded on file.
                        </div>
                      )}
                    </div>
                    <div className="text-[10.5px] text-slate-400 border-t border-slate-100 pt-2 flex items-center justify-between">
                      <span>Clinical Staff</span>
                      <span className="font-semibold text-slate-500">{careTeam.length} Professional{careTeam.length === 1 ? "" : "s"}</span>
                    </div>
                  </div>
                </div>

                {/* SECOND ROW: My Lab Reports, Scans & Diagnostics, My Medicines, Health Conditions */}
                <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                  {/* 1. My Lab Reports */}
                  <div className={`${card} p-3.5 h-[185px] flex flex-col justify-between`}>
                    <div>
                      <PanelHead title="My Lab Reports" action="View All" onAction={() => setTab("My Lab Reports")} />
                      {labReports.length > 0 ? (
                        <div className="space-y-1.5 mt-1">
                          {labReports.slice(0, 2).map((l: any, idx: number) => {
                            const statusInfo = getInvestigationStatus(l);
                            return (
                              <div
                                key={l.lab_order_id || idx}
                                onClick={() => setTab("My Lab Reports")}
                                className={`flex items-center justify-between p-1.5 rounded-lg cursor-pointer transition border ${statusInfo.type === "ACTION_REQUIRED"
                                  ? "bg-amber-50/90 border-amber-300 hover:bg-amber-100/80 shadow-xs"
                                  : statusInfo.type === "BOOKED"
                                    ? "bg-blue-50/60 border-blue-200 hover:bg-blue-100/50"
                                    : "bg-transparent border-transparent hover:bg-slate-50"
                                  }`}
                                title="Click to view in My Lab Reports"
                              >
                                <div className="min-w-0 pr-2">
                                  <span className="font-semibold text-slate-800 text-[11.5px] truncate block">{l.test || l.name}</span>
                                  <span className="text-[9.5px] text-slate-400 truncate block">{l.panel || "Laboratory Investigation"}</span>
                                </div>
                                <div className="flex items-center gap-1.5 shrink-0">
                                  {statusInfo.type === "ACTION_REQUIRED" ? (
                                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[9.5px] font-extrabold bg-amber-100 text-amber-800 border border-amber-300">
                                      Action Required
                                    </span>
                                  ) : statusInfo.type === "BOOKED" ? (
                                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[9.5px] font-extrabold bg-blue-100 text-[#0078d4] border border-blue-200">
                                      Booked
                                    </span>
                                  ) : (
                                    <Pill tone={statusInfo.tone}>
                                      {statusInfo.label}
                                    </Pill>
                                  )}
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      ) : (
                        <div className="py-5 text-center text-slate-400 text-[11.5px]">
                          No laboratory test reports found.
                        </div>
                      )}
                    </div>
                    <div className="text-[10px] text-slate-400 border-t border-slate-100 pt-1.5 flex items-center justify-between">
                      <span>Latest: {labReports[0]?.date || "Recent"}</span>
                      <span>{labReports.length} test{labReports.length === 1 ? "" : "s"} total</span>
                    </div>
                  </div>

                  {/* 2. Scans & Diagnostics */}
                  <div className={`${card} p-3.5 h-[185px] flex flex-col justify-between`}>
                    <div>
                      <PanelHead title="Scans & Diagnostics" action="View All" onAction={() => setTab("My Lab Reports")} />
                      {scansAndDiagnostics.length > 0 ? (
                        <div className="space-y-1.5 mt-1">
                          {scansAndDiagnostics.slice(0, 2).map((im: any, idx: number) => {
                            const statusInfo = getInvestigationStatus(im);
                            return (
                              <div
                                key={im.report_id || idx}
                                onClick={() => setTab("My Lab Reports")}
                                className={`flex items-center gap-2 p-1.5 rounded-lg cursor-pointer transition border ${statusInfo.type === "ACTION_REQUIRED"
                                  ? "bg-amber-50/90 border-amber-300 hover:bg-amber-100/80 shadow-xs"
                                  : statusInfo.type === "BOOKED"
                                    ? "bg-blue-50/60 border-blue-200 hover:bg-blue-100/50"
                                    : "bg-transparent border-transparent hover:bg-slate-50"
                                  }`}
                                title="Click to view in My Lab Reports"
                              >
                                <div className="grid h-7 w-7 shrink-0 place-items-center rounded-lg bg-slate-800 text-white-force">
                                  <ScanLine size={13} />
                                </div>
                                <div className="min-w-0 flex-1">
                                  <div className="truncate text-[11.5px] font-bold text-slate-800">{im.name}</div>
                                  <div className="text-[9.5px] text-slate-400 truncate">{im.date || im.finding || "Diagnostic Imaging"}</div>
                                </div>
                                {statusInfo.type === "ACTION_REQUIRED" ? (
                                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[9.5px] font-extrabold bg-amber-100 text-amber-800 border border-amber-300 shrink-0">
                                    Action Required
                                  </span>
                                ) : statusInfo.type === "BOOKED" ? (
                                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[9.5px] font-extrabold bg-blue-100 text-[#0078d4] border border-blue-200 shrink-0">
                                    Booked
                                  </span>
                                ) : (
                                  <Pill tone="#16a34a">
                                    {im.status || "Completed"}
                                  </Pill>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      ) : (
                        <div className="py-5 text-center text-slate-400 text-[11.5px]">
                          No imaging scans found.
                        </div>
                      )}
                    </div>
                    <div className="text-[10px] text-slate-400 border-t border-slate-100 pt-1.5 flex items-center justify-between">
                      <span>Latest: {scansAndDiagnostics[0]?.date || "Recent"}</span>
                      <span>{scansAndDiagnostics.length} scan{scansAndDiagnostics.length === 1 ? "" : "s"} total</span>
                    </div>
                  </div>

                  {/* 3. My Medicines (Active or Prescribed Pending Payment) */}
                  <div className={`${card} p-3.5 h-[185px] flex flex-col justify-between`}>
                    <div>
                      <div className="mb-2 flex items-center justify-between">
                        <h3 className="text-[12px] font-extrabold text-[#0c3b63]">
                          My Medicines ({activeMeds.length > 0 ? `${activeMeds.length} Active` : pendingPrescriptionsToPay.length > 0 ? `${pendingPrescriptionsToPay[0]?.items?.length || 1} Prescribed` : "0 Active"})
                        </h3>
                        <button type="button" onClick={() => setTab("My Prescriptions")} className="text-[11px] font-semibold text-[#0078d4] hover:underline">
                          View All ›
                        </button>
                      </div>
                      {activeMeds.length > 0 ? (
                        <div className="space-y-1.5 mt-1">
                          {activeMeds.slice(0, 2).map((m: any, idx: number) => (
                            <div key={m.medication_id || m.name || idx} className="flex items-center justify-between text-[11.5px] p-1.5 rounded-lg bg-slate-50/70 border border-slate-100">
                              <span className="font-semibold text-slate-700 truncate max-w-[110px]">{m.name || m.drug_name}</span>
                              <div className="flex items-center gap-1 text-slate-500 text-[10px]">
                                <span className="font-medium">{m.dose || m.dosage}</span>
                                <span className="text-slate-300">·</span>
                                <span className="font-bold text-slate-600">{m.freq || "Daily"}</span>
                              </div>
                            </div>
                          ))}
                        </div>
                      ) : pendingPrescriptionsToPay.length > 0 ? (
                        <div className="space-y-1.5 mt-1">
                          {(pendingPrescriptionsToPay[0]?.items || []).slice(0, 2).map((m: any, idx: number) => (
                            <div
                              key={m.rx_item_id || m.drug_name || idx}
                              onClick={() => setTab("My Prescriptions")}
                              className="flex items-center justify-between text-[11.5px] p-1.5 rounded-lg bg-amber-50/80 border border-amber-200 cursor-pointer hover:bg-amber-100/70 transition"
                            >
                              <span className="font-semibold text-slate-800 truncate max-w-[115px]">{m.drug_name || m.name}</span>
                              <span className="text-[9.5px] font-bold text-amber-800 bg-amber-100 px-1.5 py-0.5 rounded">Pay &amp; Pickup</span>
                            </div>
                          ))}
                        </div>
                      ) : (
                        <div className="py-5 text-center text-slate-400 text-[11.5px]">
                          No active medications recorded.
                        </div>
                      )}
                    </div>
                    <div className="text-[10px] text-slate-400 border-t border-slate-100 pt-1.5 flex items-center justify-between">
                      <span>Prescriptions on file</span>
                      <span className="font-semibold text-slate-600">
                        {activeMeds.length > 0
                          ? `${activeMeds.length} active item${activeMeds.length === 1 ? "" : "s"}`
                          : pendingPrescriptionsToPay.length > 0
                            ? `${pendingPrescriptionsToPay.length} awaiting payment`
                            : "0 active items"}
                      </span>
                    </div>
                  </div>

                  {/* 4. Health Conditions */}
                  <div className={`${card} p-3.5 h-[185px] flex flex-col justify-between`}>
                    <div>
                      <PanelHead title="Health Conditions" action="Details" onAction={() => setTab("My Profile")} />
                      {p360?.issues && p360.issues.length > 0 ? (
                        <ol className="space-y-1.5 mt-1">
                          {p360.issues.slice(0, 2).map((p: any, i: number) => (
                            <li key={p.issue_id || p.issue_name || i} className="flex items-center justify-between gap-1.5 text-[11.5px] text-slate-700 p-1 rounded-lg bg-slate-50/70 border border-slate-100">
                              <span className="font-bold text-slate-800 truncate">{p.issue_name}</span>
                              {p.status === "ACTIVE" ? <Pill tone="#0078d4">Active</Pill> : <span className="text-[10px] text-slate-400">{p.status || "Recorded"}</span>}
                            </li>
                          ))}
                        </ol>
                      ) : (
                        <div className="py-5 text-center text-slate-400 text-[11.5px]">
                          No health conditions recorded.
                        </div>
                      )}
                    </div>
                    <div className="text-[10px] text-slate-400 border-t border-slate-100 pt-1.5 flex items-center justify-between">
                      <span>Clinical Assessment</span>
                      <span className="font-semibold text-slate-600">{(p360?.issues || []).length} condition{((p360?.issues || []).length === 1) ? "" : "s"}</span>
                    </div>
                  </div>
                </div>

                {/* THIRD ROW: My Care Journey & Visits */}
                <div className={`${card} p-4`}>
                  <PanelHead title="My Care Journey & Visits" action="Full Timeline" onAction={() => setTab("Care Timeline")} />
                  {latestCareJourneyEvents.length === 0 ? (
                    <div className="py-5 text-center text-slate-400 text-[11.5px]">
                      No care timeline events recorded yet.
                    </div>
                  ) : (
                    <div className="overflow-x-auto pb-1">
                      <div className="flex items-center min-w-[760px] gap-2">
                        {latestCareJourneyEvents.map((e: any, idx: number) => (
                          <Fragment key={e.kind + idx}>
                            <div className="flex-1 rounded-xl border border-slate-100 bg-slate-50/50 p-2.5 hover:bg-white hover:border-slate-200 transition shadow-2xs">
                              <div className="text-[9.5px] text-slate-400 font-medium">{e.date}</div>
                              <div className="text-[9px] text-slate-400">{e.time || "—"}</div>
                              <div className="mt-1.5 flex items-center gap-1.5">
                                <span className="grid h-5 w-5 place-items-center rounded-md" style={{ background: `${e.tone}18`, color: e.tone }}>
                                  <e.icon size={11} />
                                </span>
                                <span className="text-[11px] font-bold text-slate-700 truncate">{e.kind}</span>
                              </div>
                              <div className="mt-0.5 text-[10px] text-slate-500 truncate" title={e.detail}>{e.detail}</div>
                            </div>
                            {idx < latestCareJourneyEvents.length - 1 && (
                              <div className="w-4 h-0.5 border-t border-dashed border-slate-300 shrink-0" />
                            )}
                          </Fragment>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* 2. APPOINTMENTS TAB */}
            {tab === "Appointments" && (
              <div className="space-y-4">
                {isCheckedInAndActive && (
                  <div className={`${card} p-5 bg-gradient-to-br from-white to-blue-50/30 space-y-4 animate-in fade-in duration-200`}>
                    <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                      <div>
                        <div className="flex items-center gap-2 flex-wrap">
                          <h2 className="text-[18px] font-extrabold text-slate-800">Live Hospital Visit Journey &amp; Queue Status</h2>
                          <span className="rounded-full bg-emerald-100 text-emerald-700 px-2.5 py-0.5 text-[11px] font-bold">
                            Live Active Visit
                          </span>
                        </div>
                        <p className="text-[12.5px] text-slate-500 mt-1">
                          {(activeDoctorToken || activeTriageToken)?.doctor_name
                            ? `${(activeDoctorToken || activeTriageToken)?.doctor_name} · ${(activeDoctorToken || activeTriageToken)?.visit_date || "Today"}${(activeDoctorToken || activeTriageToken)?.scheduled_time ? ` at ${(activeDoctorToken || activeTriageToken)?.scheduled_time}` : ""}${(activeDoctorToken || activeTriageToken)?.reason ? ` · Reason: ${(activeDoctorToken || activeTriageToken)?.reason}` : ""}`
                            : "Track your live consultation steps, triage routing, counter calls, and real-time queue position."}
                        </p>
                      </div>

                      <div className="flex items-center gap-3">
                        <div className="rounded-2xl bg-gradient-to-br from-[#0078d4] to-[#0c3b63] p-4 text-white-force text-center min-w-[160px] shadow-md">
                          <div className="text-[10px] font-bold uppercase tracking-wider text-blue-200">Your Active Token</div>
                          <div className="text-[26px] font-black tracking-tight text-white-force">{currentToken}</div>
                          <div className="text-[10px] font-medium text-emerald-300">
                            ● {(activeDoctorToken || activeTriageToken)?.visit_date || "Today"} · Live in Queue
                          </div>
                        </div>
                      </div>
                    </div>

                    <div className="pt-2 border-t border-slate-100">
                      <div className="flex items-center justify-between mb-2">
                        <h3 className="text-[13px] font-bold text-slate-800 flex items-center gap-1.5">
                          <Sparkles size={15} className="text-[#0078d4]" /> My Visit Journey Tracker
                        </h3>
                        <span className="text-[11px] font-semibold text-slate-400">
                          Destination: <b className="text-slate-700">{tokenObject?.room || "Consultation Room"}</b>
                        </span>
                      </div>
                      <StageTracker stage={currentStageIndex} token={tokenObject} />
                    </div>
                  </div>
                )}

                {checkInSuccess && (
                  <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 text-[12.5px] font-semibold flex items-center gap-2">
                    <CheckCircle2 size={16} /> {checkInSuccess}
                  </div>
                )}
                {checkInError && (
                  <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-red-700 text-[12.5px] font-semibold flex items-center gap-2">
                    <AlertCircle size={16} /> {checkInError}
                  </div>
                )}

                {checkinStep === "appointments" && (
                  <div className={`${card} p-5 space-y-4`}>
                    <div className="flex items-center justify-between border-b border-slate-100 pb-3 flex-wrap gap-2">
                      <div>
                        <h3 className="text-[16px] font-extrabold text-slate-800 flex items-center gap-2">
                          <Calendar size={18} className="text-[#0078d4]" /> Appointments
                        </h3>
                        <p className="text-[12px] text-slate-500 mt-0.5">
                          Scheduled doctor consultations for today and upcoming dates.
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            refetchTodayAppointments();
                            refetchAppointments();
                            refetchP360();
                          }}
                          className="text-[11.5px] font-semibold text-[#0078d4] bg-blue-50 px-3 py-1.5 rounded-lg flex items-center gap-1 hover:bg-blue-100 transition cursor-pointer"
                        >
                          <RefreshCw size={12} /> Refresh
                        </button>
                        <button
                          type="button"
                          onClick={() => setTab("Book Consultation")}
                          className="text-[11.5px] font-bold text-white-force bg-[#0078d4] hover:bg-[#0a6ec2] px-3.5 py-1.5 rounded-lg flex items-center gap-1.5 shadow-xs transition cursor-pointer"
                        >
                          <CalendarPlus size={13} /> Book Consultation
                        </button>
                      </div>
                    </div>

                    {loadingTodayAppts && (
                      <div className="py-8 text-center text-slate-400 text-[12.5px]">
                        Loading scheduled consultations from medical chart...
                      </div>
                    )}

                    {!loadingTodayAppts && upcomingAndTodayAppointments.length === 0 && (
                      <div className="py-8 text-center text-slate-400 text-[12.5px] bg-slate-50 rounded-xl border border-dashed border-slate-200">
                        No upcoming appointments scheduled. Click &quot;Book Consultation&quot; to schedule a visit.
                      </div>
                    )}

                    {upcomingAndTodayAppointments.length > 0 && (
                      <div className="max-h-[300px] overflow-y-auto pr-1 space-y-2.5 scrollbar-thin">
                        {upcomingAndTodayAppointments.map((appt: any) => {
                          const rawStatus = (appt.status || "BOOKED").toUpperCase().replace(/-/g, "_");
                          const isNotCheckedIn = rawStatus === "BOOKED" || rawStatus === "CONFIRMED" || rawStatus === "SCHEDULED";

                          const apptDateIso = appt.scheduled_start
                            ? new Date(appt.scheduled_start).toLocaleDateString("en-CA")
                            : "";
                          const todayIso = new Date().toLocaleDateString("en-CA");
                          const isToday = apptDateIso === todayIso || appt.is_today || !appt.scheduled_start;

                          let statusBadge = (
                            <span className="px-2.5 py-0.5 rounded-md text-[10px] font-bold bg-amber-50 text-amber-700 border border-amber-200 uppercase">
                              BOOKED
                            </span>
                          );

                          if (rawStatus === "CHECKED_IN" || rawStatus === "CHECKEDIN" || rawStatus === "ARRIVED" || rawStatus === "WAITING") {
                            statusBadge = (
                              <span className="px-2.5 py-0.5 rounded-md text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200 uppercase">
                                CHECKED IN
                              </span>
                            );
                          } else if (rawStatus === "TRIAGED" || rawStatus === "TRIAGE" || rawStatus === "EMERGENCY") {
                            statusBadge = (
                              <span className="px-2.5 py-0.5 rounded-md text-[10px] font-bold bg-purple-50 text-purple-700 border border-purple-200 uppercase">
                                TRIAGED
                              </span>
                            );
                          } else if (
                            rawStatus === "IN_CONSULTATION" ||
                            rawStatus === "CONSULTING" ||
                            rawStatus === "IN_CONSULT" ||
                            rawStatus === "INCONSULT" ||
                            rawStatus === "WITH_DOCTOR" ||
                            rawStatus === "WAITING_DOCTOR" ||
                            rawStatus === "CONSULTATION"
                          ) {
                            statusBadge = (
                              <span className="px-2.5 py-0.5 rounded-md text-[10px] font-bold bg-blue-50 text-[#0078d4] border border-blue-200 uppercase">
                                IN CONSULT
                              </span>
                            );
                          } else if (
                            rawStatus === "DIAGNOSTICS" ||
                            rawStatus === "LAB" ||
                            rawStatus === "LAB_ORDERED" ||
                            rawStatus === "LAB_PENDING" ||
                            rawStatus === "LAB_COMPLETED" ||
                            rawStatus === "UNDER_REVIEW"
                          ) {
                            statusBadge = (
                              <span className="px-2.5 py-0.5 rounded-md text-[10px] font-bold bg-teal-50 text-teal-700 border border-teal-200 uppercase">
                                DIAGNOSTICS
                              </span>
                            );
                          } else if (
                            rawStatus === "RX_ISSUED" ||
                            rawStatus === "PHARMACY" ||
                            rawStatus === "PHARMACY_PENDING" ||
                            rawStatus === "RX_READY"
                          ) {
                            statusBadge = (
                              <span className="px-2.5 py-0.5 rounded-md text-[10px] font-bold bg-indigo-50 text-indigo-700 border border-indigo-200 uppercase">
                                PHARMACY
                              </span>
                            );
                          }

                          const apptDateStr = appt.scheduled_start
                            ? new Date(appt.scheduled_start).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })
                            : "Today";
                          const apptTimeStr = appt.scheduled_start
                            ? new Date(appt.scheduled_start).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
                            : "10:30 AM";

                          return (
                            <div
                              key={appt.appointment_id}
                              className={`p-3.5 rounded-xl border transition ${isToday
                                ? "bg-blue-50/40 border-blue-200 shadow-xs"
                                : "bg-slate-50/60 border-slate-200 hover:bg-slate-50"
                                } flex flex-col sm:flex-row sm:items-center justify-between gap-3`}
                            >
                              <div className="min-w-0">
                                <div className="flex items-center gap-2 flex-wrap">
                                  <span className="font-bold text-[13.5px] text-slate-800">{appt.doctor?.name || "Assigned Doctor"}</span>
                                  <Pill tone="#0078d4">{appt.specialty || "Specialist"}</Pill>
                                  {statusBadge}
                                  {isToday && (
                                    <span className="px-2 py-0.5 rounded text-[10px] font-extrabold bg-blue-600 text-white-force uppercase tracking-wider">
                                      Today&apos;s Visit
                                    </span>
                                  )}
                                  {(appt.channel === "VIDEO" || appt.appointment_type === "E_CONSULT") && (
                                    <span className="px-2 py-0.5 rounded text-[10px] font-extrabold bg-purple-600 text-white-force uppercase tracking-wider flex items-center gap-1">
                                      <Video size={11} /> Online E-Consult
                                    </span>
                                  )}
                                </div>
                                <div className="text-[11.5px] text-slate-500 mt-1 flex items-center gap-2.5 flex-wrap">
                                  <span className={`flex items-center gap-1 font-semibold ${isToday ? "text-[#0078d4]" : "text-slate-700"}`}>
                                    <Calendar size={12} className={isToday ? "text-[#0078d4]" : "text-slate-400"} /> {apptDateStr}
                                  </span>
                                  <span>·</span>
                                  <span className="flex items-center gap-1">
                                    <Clock size={12} className="text-slate-400" /> {apptTimeStr}
                                  </span>
                                  <span>·</span>
                                  <span>Mode: <b>{(appt.channel === "VIDEO" || appt.appointment_type === "E_CONSULT") ? "Online Video (Telehealth)" : [appt.doctor?.room, appt.doctor?.floor].filter(Boolean).join(" / ") || "OPD-04"}</b></span>
                                  <span>·</span>
                                  <span className="text-slate-600 truncate max-w-[240px]">Reason: {appt.reason || "Consultation"}</span>
                                </div>
                              </div>

                              <div className="shrink-0 flex items-center gap-2">
                                {isNotCheckedIn ? (
                                  <div className="flex items-center gap-1.5">
                                    <button
                                      type="button"
                                      disabled={discardingApptId === appt.appointment_id}
                                      onClick={() => handleDiscardAppointment(appt.appointment_id)}
                                      className="rounded-lg border border-slate-200 bg-white hover:bg-rose-50 hover:text-rose-700 hover:border-rose-200 text-slate-600 font-bold text-[11px] px-2.5 py-2 transition cursor-pointer"
                                    >
                                      {discardingApptId === appt.appointment_id ? "..." : "Cancel"}
                                    </button>
                                    <button
                                      type="button"
                                      disabled={checkingIn}
                                      onClick={() => handleSelectCheckinAppt(appt)}
                                      className="flex items-center justify-center gap-1.5 rounded-lg bg-[#0078d4] hover:bg-[#0a6ec2] text-white-force font-bold text-[12px] px-4 py-2 shadow-sm transition cursor-pointer"
                                    >
                                      Check In <ChevronRight size={14} />
                                    </button>
                                  </div>
                                ) : rawStatus === "TRIAGED" || rawStatus === "TRIAGE" || rawStatus === "EMERGENCY" ? (
                                  <div className="flex items-center gap-1.5">
                                    <button
                                      type="button"
                                      disabled={discardingApptId === appt.appointment_id}
                                      onClick={() => handleDiscardAppointment(appt.appointment_id)}
                                      className="rounded-lg border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-700 font-bold text-[11px] px-2.5 py-1.5 transition cursor-pointer"
                                    >
                                      {discardingApptId === appt.appointment_id ? "..." : "Discard"}
                                    </button>
                                    <span className="inline-flex items-center gap-1 rounded-lg bg-purple-50 border border-purple-200 px-3 py-1.5 text-[11px] font-bold text-purple-700">
                                      <Check size={13} /> Triaged
                                    </span>
                                  </div>
                                ) : rawStatus === "IN_CONSULT" ||
                                  rawStatus === "IN_CONSULTATION" ||
                                  rawStatus === "CONSULTING" ||
                                  rawStatus === "WITH_DOCTOR" ||
                                  rawStatus === "WAITING_DOCTOR" ? (
                                  <span className="inline-flex items-center gap-1 rounded-lg bg-blue-50 border border-blue-200 px-3 py-1.5 text-[11px] font-bold text-[#0078d4]">
                                    <Check size={13} /> In Consultation
                                  </span>
                                ) : rawStatus === "DIAGNOSTICS" ||
                                  rawStatus === "LAB" ||
                                  rawStatus === "LAB_ORDERED" ||
                                  rawStatus === "LAB_PENDING" ||
                                  rawStatus === "UNDER_REVIEW" ? (
                                  <span className="inline-flex items-center gap-1 rounded-lg bg-teal-50 border border-teal-200 px-3 py-1.5 text-[11px] font-bold text-teal-700">
                                    <Check size={13} /> Diagnostics Active
                                  </span>
                                ) : rawStatus === "RX_ISSUED" ||
                                  rawStatus === "PHARMACY" ||
                                  rawStatus === "RX_READY" ? (
                                  <span className="inline-flex items-center gap-1 rounded-lg bg-indigo-50 border border-indigo-200 px-3 py-1.5 text-[11px] font-bold text-indigo-700">
                                    <Check size={13} /> Rx Dispensing
                                  </span>
                                ) : (
                                  <span className="inline-flex items-center gap-1 rounded-lg bg-emerald-50 border border-emerald-200 px-3 py-1.5 text-[11px] font-bold text-emerald-700">
                                    <Check size={13} /> Checked In
                                  </span>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                )}

                {checkinStep === "details" && selectedCheckinAppt && (
                  <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-4">
                    <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                      <h3 className="text-[14px] font-bold text-slate-800 flex items-center gap-2">
                        <CheckCircle2 size={18} className="text-[#0078d4]" /> Review Consultation &amp; Confirm Check-In
                      </h3>
                      <button
                        type="button"
                        onClick={() => setCheckinStep("appointments")}
                        className="text-[11.5px] font-semibold text-slate-500 hover:text-slate-800 flex items-center gap-1"
                      >
                        <ArrowLeft size={13} /> Back
                      </button>
                    </div>

                    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 text-[12px]">
                      <div className="p-3 rounded-lg bg-slate-50">
                        <span className="text-[10px] font-bold uppercase text-slate-400">Assigned Doctor</span>
                        <div className="font-bold text-slate-800 mt-0.5">{selectedCheckinAppt.doctor?.name || selectedCheckinAppt.doctor_name || "Assigned Physician"}</div>
                      </div>
                      <div className="p-3 rounded-lg bg-slate-50">
                        <span className="text-[10px] font-bold uppercase text-slate-400">Specialty</span>
                        <div className="font-bold text-[#0078d4] mt-0.5">{selectedCheckinAppt.specialty || selectedCheckinAppt.department || "General Consultation"}</div>
                      </div>
                      <div className="p-3 rounded-lg bg-slate-50">
                        <span className="text-[10px] font-bold uppercase text-slate-400">Scheduled Time</span>
                        <div className="font-bold text-slate-800 mt-0.5">
                          {selectedCheckinAppt.scheduled_start ? new Date(selectedCheckinAppt.scheduled_start).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) : "Today"}
                        </div>
                      </div>
                      <div className="p-3 rounded-lg bg-slate-50">
                        <span className="text-[10px] font-bold uppercase text-slate-400">Room / Counter Location</span>
                        <div className="font-bold text-slate-800 mt-0.5">
                          {[selectedCheckinAppt.doctor?.room, selectedCheckinAppt.doctor?.floor].filter(Boolean).join(" / ") || "OPD Consultation"}
                        </div>
                      </div>
                      <div className="p-3 rounded-lg bg-slate-50 sm:col-span-2">
                        <span className="text-[10px] font-bold uppercase text-slate-400">Reason for Visit</span>
                        <div className="font-medium text-slate-700 mt-0.5">{selectedCheckinAppt.reason || "Routine Consultation"}</div>
                      </div>
                    </div>

                    <div className="pt-3 border-t border-slate-100 flex items-center justify-between flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => setCheckinStep("appointments")}
                        className="py-2 px-4 rounded-lg border border-slate-200 text-slate-600 font-bold text-[12px] hover:bg-slate-50"
                      >
                        ‹ Change Selection
                      </button>
                      <button
                        type="button"
                        disabled={checkingIn}
                        onClick={() => handleCompleteCheckIn(selectedCheckinAppt.appointment_id, selectedCheckinAppt.reason)}
                        className="py-2 px-6 rounded-lg bg-[#0078d4] hover:bg-[#0a6ec2] text-white-force font-bold text-[12.5px] shadow-sm flex items-center gap-2 transition cursor-pointer"
                      >
                        {checkingIn ? <RefreshCw className="animate-spin" size={15} /> : <CheckCircle2 size={15} />}
                        {checkingIn ? "Checking In..." : "Complete Check-In & Get Token"}
                      </button>
                    </div>
                  </div>
                )}

                {/* CARD 2: Past Appointments Card */}
                <div className={`${card} p-5 space-y-3`}>
                  <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
                    <div>
                      <h3 className="text-[14.5px] font-extrabold text-slate-800 flex items-center gap-2">
                        <History size={16} className="text-[#0078d4]" /> Past Appointments
                      </h3>
                      <p className="text-[11.5px] text-slate-500 mt-0.5">
                        Previous visits, discharged consultations, and any missed/expired bookings.
                      </p>
                    </div>
                    <span className="text-[11px] font-semibold text-slate-400">
                      {pastAppointmentsList.length} Past Visit{pastAppointmentsList.length === 1 ? "" : "s"}
                    </span>
                  </div>

                  {pastAppointmentsList.length === 0 ? (
                    <div className="py-6 text-center text-slate-400 text-[12px] bg-slate-50 rounded-xl border border-dashed border-slate-200">
                      No past appointments found in your medical chart.
                    </div>
                  ) : (
                    <div className="max-h-[260px] overflow-y-auto pr-1 space-y-2 scrollbar-thin">
                      {pastAppointmentsList.map((pa: any, pIdx: number) => {
                        const paRawStatus = (pa.status || "COMPLETED").toUpperCase().replace(/-/g, "_");
                        const isDischarged = paRawStatus === "DISCHARGED";
                        const isCancelled = paRawStatus === "CANCELLED";
                        const isMissed = paRawStatus === "MISSED" || paRawStatus === "EXPIRED";

                        const paDateStr = pa.scheduled_start
                          ? new Date(pa.scheduled_start).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })
                          : "Past Date";
                        const paTimeStr = pa.scheduled_start
                          ? new Date(pa.scheduled_start).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
                          : "—";

                        return (
                          <div
                            key={pa.appointment_id || pIdx}
                            className={`p-3 rounded-xl border flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition ${
                              isMissed
                                ? "border-amber-200 bg-amber-50/50 hover:bg-amber-50/80"
                                : "border-slate-100 bg-slate-50/70 hover:bg-slate-50"
                            }`}
                          >
                            <div className="min-w-0">
                              <div className="flex items-center gap-2 flex-wrap">
                                <span className="font-bold text-[13px] text-slate-800">
                                  {pa.doctor?.name || pa.doctor_name || "Specialist Physician"}
                                </span>
                                <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-slate-100 text-slate-600">
                                  {pa.specialty || pa.doctor?.specialty || "General Medicine"}
                                </span>
                                {isCancelled ? (
                                  <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-red-50 text-red-700 border border-red-200">
                                    Cancelled
                                  </span>
                                ) : isMissed ? (
                                  <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-amber-100 text-amber-800 border border-amber-300">
                                    Missed / Token Expired
                                  </span>
                                ) : isDischarged ? (
                                  <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-50 text-emerald-800 border border-emerald-200">
                                    Discharged
                                  </span>
                                ) : (
                                  <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-slate-100 text-slate-700 border border-slate-200">
                                    Completed
                                  </span>
                                )}
                              </div>
                              <div className="text-[11px] text-slate-500 mt-1 flex items-center gap-2.5 flex-wrap">
                                <span className="flex items-center gap-1 font-medium text-slate-700">
                                  <Calendar size={11} className="text-slate-400" /> {paDateStr}
                                </span>
                                <span>·</span>
                                <span>{paTimeStr}</span>
                                <span>·</span>
                                <span className="text-slate-600 truncate max-w-[260px]">Reason: {pa.reason || "Consultation"}</span>
                              </div>
                            </div>

                            <div className="shrink-0 flex items-center gap-1.5">
                              {isMissed ? (
                                <>
                                  <button
                                    type="button"
                                    disabled={discardingApptId === pa.appointment_id}
                                    onClick={() => handleDiscardAppointment(pa.appointment_id)}
                                    className="rounded-lg border border-slate-200 bg-white hover:bg-rose-50 hover:text-rose-700 hover:border-rose-200 text-slate-600 font-bold text-[11px] px-2.5 py-1 transition cursor-pointer"
                                  >
                                    {discardingApptId === pa.appointment_id ? "Discarding..." : "Discard"}
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setBookingReason(pa.reason || "");
                                      setBookingSpecialty(pa.specialty || pa.doctor?.specialty || "");
                                      setTab("Book Consultation");
                                    }}
                                    className="rounded-lg bg-[#0078d4] hover:bg-[#0a6ec2] text-white-force font-bold text-[11px] px-2.5 py-1 transition cursor-pointer"
                                  >
                                    Rebook
                                  </button>
                                </>
                              ) : isCancelled ? (
                                <span className="text-[11px] font-bold text-red-700 flex items-center gap-1 bg-red-50/80 px-2.5 py-1 rounded-lg">
                                  <AlertCircle size={12} /> Cancelled
                                </span>
                              ) : (
                                <span className="text-[11px] font-bold text-slate-600 flex items-center gap-1 bg-slate-100 px-2.5 py-1 rounded-lg">
                                  <CheckCircle2 size={12} /> Closed
                                </span>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            )}

{/* 3. BOOK CONSULTATION TAB (ClinIQ Multi-Step DB Sync) */}
{
  tab === "Book Consultation" && (
    <div className={`${card} p-5 max-w-2xl mx-auto space-y-4`}>
      <div className="mb-2">
        <h2 className="text-[18px] font-extrabold text-slate-800">Book Doctor Consultation / Follow-Up</h2>
        <p className="text-[12.5px] text-slate-500">Live doctor schedule discovery & instant booking synchronized with your medical chart.</p>
      </div>

      {/* Stepper indicator */}
      <div className="flex items-center gap-2 pb-2 border-b border-slate-100">
        <span className={`px-2.5 py-1 rounded-md text-[11px] font-bold ${bookingStep === "form" ? "bg-[#0078d4] text-white-force" : "bg-slate-100 text-slate-600"}`}>
          1. Reason & Date
        </span>
        <span className="text-slate-300">›</span>
        <span className={`px-2.5 py-1 rounded-md text-[11px] font-bold ${bookingStep === "slots" ? "bg-[#0078d4] text-white-force" : "bg-slate-100 text-slate-600"}`}>
          2. Doctor & Time
        </span>
        <span className="text-slate-300">›</span>
        <span className={`px-2.5 py-1 rounded-md text-[11px] font-bold ${bookingStep === "confirm" ? "bg-[#0078d4] text-white-force" : "bg-slate-100 text-slate-600"}`}>
          3. Payment & Confirm
        </span>
      </div>

      {bookingError && (
        <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-red-700 text-[12.5px] font-semibold flex items-center gap-2">
          <AlertCircle size={16} /> {bookingError}
        </div>
      )}

      {/* STEP 1: Reason & Date */}
      {bookingStep === "form" && (
        <form onSubmit={handleFindSlots} className="space-y-4">
          <div>
            <label className="text-[11px] font-bold text-slate-500 uppercase">Consultation Date</label>
            <input
              type="date"
              value={bookingDate}
              min={new Date().toISOString().slice(0, 10)}
              onChange={(e) => setBookingDate(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-300 bg-white p-3 text-[13px] text-slate-800 outline-none focus:border-[#0078d4] focus:ring-1 focus:ring-[#0078d4] shadow-sm"
            />
          </div>

          <div>
            <label className="text-[11px] font-bold text-slate-500 uppercase">Reason for Visit / Health Concern</label>
            <textarea
              rows={3}
              value={bookingReason}
              onChange={(e) => setBookingReason(e.target.value)}
              placeholder="Describe how you are feeling or the purpose of your check-up..."
              className="mt-1 w-full rounded-xl border border-slate-300 bg-white p-3 text-[13px] text-slate-800 placeholder:text-slate-400 outline-none focus:border-[#0078d4] focus:ring-1 focus:ring-[#0078d4] shadow-sm resize-none"
            />
          </div>

          <button
            type="submit"
            disabled={findingSlots}
            className="w-full flex items-center justify-center gap-2 rounded-lg bg-[#0078d4] hover:bg-[#0a6ec2] text-white-force font-bold text-[13px] py-2.5 transition shadow-sm"
          >
            {findingSlots ? <RefreshCw className="animate-spin" size={16} /> : <CalendarPlus size={16} />}
            {findingSlots ? "Finding Available Doctors..." : "Find Available Doctor Slots"}
          </button>
        </form>
      )}

      {/* STEP 2: Doctor & Slot Selection */}
      {bookingStep === "slots" && (
        <div className="space-y-4">
          {isFollowUpBooking && (
            <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-[12px] space-y-2.5 shadow-xs">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 font-bold">
                  <CheckCircle2 size={16} className="text-emerald-600 shrink-0" />
                  <span>Complimentary Follow-Up Consultation · <b>₹0 OPD Fee</b> (Lab Review)</span>
                </div>
                <span className="bg-emerald-600 text-white-force text-[10px] font-black px-2 py-0.5 rounded-full uppercase tracking-wider">
                  Free Follow-Up
                </span>
              </div>
              <div className="flex items-center gap-2 pt-2 border-t border-emerald-200/80">
                <span className="text-[11px] font-bold text-emerald-800">Select Mode:</span>
                <button
                  type="button"
                  onClick={() => setFollowUpConsultType("PHYSICAL")}
                  className={`px-3 py-1.5 rounded-lg text-[11.5px] font-extrabold flex items-center gap-1.5 transition cursor-pointer ${followUpConsultType === "PHYSICAL"
                    ? "bg-[#0078d4] text-white-force shadow-2xs"
                    : "bg-white text-slate-700 border border-slate-200 hover:bg-slate-50"
                    }`}
                >
                  <CalendarPlus size={13} /> In-Person Visit
                </button>
                <button
                  type="button"
                  onClick={() => setFollowUpConsultType("ECONSULT")}
                  className={`px-3 py-1.5 rounded-lg text-[11.5px] font-extrabold flex items-center gap-1.5 transition cursor-pointer ${followUpConsultType === "ECONSULT"
                    ? "bg-purple-600 text-white-force shadow-2xs"
                    : "bg-white text-slate-700 border border-slate-200 hover:bg-slate-50"
                    }`}
                >
                  <Video size={13} /> Online E-Consult (Video)
                </button>
              </div>
            </div>
          )}

          <div className="flex items-center justify-between">
            <span className="text-[12.5px] font-bold text-slate-700">
              Available Specialist Slots ({bookingSpecialty}) on {bookingDate}
            </span>
            <button
              type="button"
              onClick={() => setBookingStep("form")}
              className="text-[11.5px] font-bold text-[#0078d4] hover:underline"
            >
              ‹ Change Date
            </button>
          </div>

          {availableSlots.length === 0 ? (
            <div className="py-8 text-center text-slate-400 text-[12.5px] bg-slate-50 rounded-xl border border-dashed border-slate-200">
              No open slots available for this specialty on {bookingDate}. Please try another date.
            </div>
          ) : (
            <div className="space-y-3 max-h-96 overflow-y-auto pr-1">
              {doctorSlotGroups.map(({ doctor, slots }) => (
                <div key={doctor.doctor_id} className="p-3.5 rounded-xl border border-slate-200 bg-white space-y-2.5 shadow-sm">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2.5">
                      <div className="grid h-9 w-9 place-items-center rounded-xl bg-[#0078d4]/10 text-[11px] font-bold text-[#0078d4]">
                        {initials(doctor.doctor_name)}
                      </div>
                      <div>
                        <div className="font-bold text-[13px] text-slate-800">{doctor.doctor_name}</div>
                        <div className="text-[10.5px] text-slate-400">
                          {doctor.specialty} · Room: {doctor.room || "OPD-04"} · Fee: {isFollowUpBooking ? "₹0 (Free Follow-Up)" : `₹${doctor.opd_fee || 500}`}
                        </div>
                      </div>
                    </div>
                    <Pill tone="#16a34a">{isFollowUpBooking ? "Free Follow-Up" : "Available"}</Pill>
                  </div>

                  {/* Horizontal left to right scrolling slot row */}
                  <div className="flex gap-2 overflow-x-auto pb-2 pt-1 border-t border-slate-100 scrollbar-thin">
                    {slots.map((s: any) => {
                      const isSelected = selectedSlot?.scheduled_start === s.scheduled_start && selectedSlot?.doctor_id === s.doctor_id;
                      const timeStr = new Date(s.scheduled_start).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
                      return (
                        <button
                          key={s.scheduled_start}
                          type="button"
                          onClick={() => setSelectedSlot(s)}
                          className={`shrink-0 py-1.5 px-3 rounded-lg text-[11.5px] font-bold border transition whitespace-nowrap ${isSelected
                            ? "bg-[#0078d4] border-[#0078d4] text-white-force shadow-sm"
                            : "border-slate-200 hover:border-[#0078d4] text-slate-700 bg-slate-50/70 hover:bg-white"
                            }`}
                        >
                          {timeStr}
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          )}

          <div className="pt-2 flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => setBookingStep("form")}
              className="py-2 px-4 rounded-lg border border-slate-200 text-slate-600 font-bold text-[12px] hover:bg-slate-50"
            >
              ‹ Back
            </button>
            <button
              type="button"
              disabled={!selectedSlot}
              onClick={() => setBookingStep("confirm")}
              className="py-2 px-6 rounded-lg bg-[#0078d4] hover:bg-[#0a6ec2] text-white-force font-bold text-[12.5px] shadow-sm disabled:opacity-50 transition"
            >
              Continue to Review ›
            </button>
          </div>
        </div>
      )}

      {/* STEP 3: Confirm & Pay */}
      {bookingStep === "confirm" && selectedSlot && (
        <div className="space-y-4">
          <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3 text-[12px]">
            <div className="flex items-center justify-between border-b border-slate-200/60 pb-2">
              <h3 className="font-extrabold text-[13px] text-slate-800">
                Consultation Booking Summary
              </h3>
              {isFollowUpBooking && (
                <span className="bg-emerald-600 text-white-force text-[10px] font-black px-2 py-0.5 rounded-full uppercase tracking-wider">
                  Complimentary Follow-Up
                </span>
              )}
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <span className="text-[10px] font-bold uppercase text-slate-400">Doctor</span>
                <div className="font-bold text-slate-800">{selectedSlot.doctor_name}</div>
              </div>
              <div>
                <span className="text-[10px] font-bold uppercase text-slate-400">Specialty</span>
                <div className="font-bold text-[#0078d4]">{selectedSlot.specialty}</div>
              </div>
              <div>
                <span className="text-[10px] font-bold uppercase text-slate-400">Date</span>
                <div className="font-bold text-slate-800">{bookingDate}</div>
              </div>
              <div>
                <span className="text-[10px] font-bold uppercase text-slate-400">Time Slot</span>
                <div className="font-bold text-slate-800">
                  {new Date(selectedSlot.scheduled_start).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                </div>
              </div>
              <div>
                <span className="text-[10px] font-bold uppercase text-slate-400">Mode</span>
                <div className="font-bold">
                  {followUpConsultType === "ECONSULT" ? (
                    <span className="inline-flex items-center gap-1 text-purple-700 font-extrabold">
                      <Video size={12} /> Online E-Consult (Video)
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 text-slate-800 font-bold">
                      <CalendarPlus size={12} /> In-Person Visit
                    </span>
                  )}
                </div>
              </div>
              <div>
                <span className="text-[10px] font-bold uppercase text-slate-400">Location</span>
                <div className="font-bold text-slate-800">
                  {followUpConsultType === "ECONSULT" ? "Online Video Room (Telehealth)" : (selectedSlot.room || "OPD Consultation Room 4")}
                </div>
              </div>
              <div>
                <span className="text-[10px] font-bold uppercase text-slate-400">Consultation Fee</span>
                <div className="font-extrabold text-emerald-600">
                  {isFollowUpBooking || selectedSlot.opd_fee === 0 ? "₹0 (Free Follow-Up · No Payment)" : `₹${selectedSlot.opd_fee || 500}`}
                </div>
              </div>
            </div>
          </div>

          <div className="pt-2 flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => setBookingStep("slots")}
              className="py-2 px-4 rounded-lg border border-slate-200 text-slate-600 font-bold text-[12px] hover:bg-slate-50"
            >
              ‹ Change Slot
            </button>
            <button
              type="button"
              disabled={bookingLoading}
              onClick={handleConfirmAndPay}
              className="py-2.5 px-6 rounded-lg bg-[#0078d4] hover:bg-[#0a6ec2] text-white-force font-bold text-[13px] shadow-sm flex items-center gap-2 transition"
            >
              {bookingLoading ? <RefreshCw className="animate-spin" size={16} /> : (isFollowUpBooking ? (followUpConsultType === "ECONSULT" ? <Video size={16} /> : <CalendarPlus size={16} />) : <CreditCard size={16} />)}
              {bookingLoading ? "Processing Booking..." : (isFollowUpBooking ? (followUpConsultType === "ECONSULT" ? "Confirm Free Online E-Consult" : "Confirm Free Follow-Up Appointment") : `Pay ₹${selectedSlot.opd_fee || 500} & Confirm Booking`)}
            </button>
          </div>
        </div>
      )}

      {/* STEP 4: Success Confirmation */}
      {bookingStep === "success" && (
        <div className="p-5 rounded-2xl bg-emerald-50/80 border border-emerald-200 text-center space-y-3">
          <div className="grid h-12 w-12 place-items-center rounded-full bg-emerald-600 text-white-force mx-auto">
            <CheckCircle2 size={24} />
          </div>
          <h3 className="text-[16px] font-extrabold text-emerald-900">
            {isFollowUpBooking
              ? followUpConsultType === "ECONSULT"
                ? "Online E-Consult Booked Successfully!"
                : "Follow-Up Consultation Booked Successfully!"
              : "Consultation Booked Successfully!"}
          </h3>
          <p className="text-[12.5px] text-emerald-800 max-w-md mx-auto">
            Your {isFollowUpBooking ? "complimentary follow-up" : ""}{" "}
            {followUpConsultType === "ECONSULT" ? "video e-consultation" : "appointment"} with{" "}
            <b>{selectedSlot?.doctor_name || "Doctor"}</b> has been confirmed for <b>{bookingDate}</b>.
          </p>
          <div className="pt-2 flex justify-center gap-3">
            <button
              type="button"
              onClick={() => {
                resetBookingFlow();
                setTab("Appointments");
              }}
              className="py-2 px-4 rounded-lg bg-[#0078d4] text-white-force font-bold text-[12px] shadow-sm"
            >
              View in Appointments ›
            </button>
            <button
              type="button"
              onClick={resetBookingFlow}
              className="py-2 px-4 rounded-lg border border-emerald-300 text-emerald-800 font-bold text-[12px] hover:bg-emerald-100/50"
            >
              Book Another
            </button>
          </div>
        </div>
      )}
    </div>
  )
}

{/* 3. MY CARE TEAM TAB */ }
{
  tab === "My Care Team" && (
    <CareTeamSection
      careTeam={p360?.care_team || []}
      careTeamByAppointment={p360?.care_team_by_appointment || []}
      onBookWithDoctor={() => {
        setTab("Book Consultation");
      }}
    />
  )
}

{/* 4. MY VITALS TAB */ }
{
  tab === "My Vitals" && (
    <VitalsSection
      vitalsHistory={p360?.vitals_history || []}
      latestVitals={p360?.latest_vitals}
      patientName={portalPatientName}
    />
  )
}

{/* 5. MY LAB REPORTS TAB (Includes Laboratory Tests + Scans & Diagnostic Imaging) */ }
{
  tab === "My Lab Reports" && (
    <div className="space-y-4">
      {/* ACTION REQUIRED: LAB ORDERS BOOKING & UPLOAD ALERT */}
      {allPendingOrders.length > 0 && (
        <LabOrdersAlert
          orders={allPendingOrders}
          refetchLab={() => refetchP360()}
          refetchP360={() => refetchP360()}
          patientId={portalPatientId}
          onNavigateToTab={(t) => setTab(t)}
        />
      )}

      {/* ACTIVE LAB QUEUE TOKEN BANNER (Shown once checked in) */}
      {activeLabToken && (
        <div className="rounded-2xl border border-sky-200 bg-gradient-to-r from-sky-50/90 via-blue-50/40 to-white p-4 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-3 animate-in fade-in">
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="grid h-12 w-14 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-[#0078d4] to-[#0c3b63] text-white-force font-black text-[16px] shadow-sm">
              {activeLabToken.number}
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-[14px] font-extrabold text-slate-900">Active Laboratory Queue Token</span>
                <span className="rounded-full bg-emerald-100 text-emerald-700 border border-emerald-200 px-2.5 py-0.5 text-[10.5px] font-bold">
                  ● Checked In
                </span>
              </div>
              <p className="text-[12px] text-slate-600 mt-0.5">
                Please proceed to <b>{activeLabToken.room}</b> ({activeLabToken.floor}) for sample collection.
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <span className="text-[11px] font-bold text-slate-500 bg-white/80 border border-slate-200 px-3 py-1.5 rounded-lg">
              Est. Wait: ~{activeLabToken.eta_minutes || 10} min
            </span>
          </div>
        </div>
      )}

      {/* PENDING LAB CHECK-IN BANNER (Shown when slot is booked before check-in) */}
      {!activeLabToken && pendingLabCheckInOrders.length > 0 && (
        <div className="rounded-2xl border border-sky-200/80 bg-gradient-to-r from-sky-50/70 via-blue-50/40 to-white p-4 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3 animate-in fade-in">
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-sky-100 text-[#0078d4] border border-sky-200 shadow-2xs">
              <FlaskConical size={20} />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-[13.5px] font-extrabold text-slate-800">Lab &amp; Diagnostic Slot Booked</span>
                <span className="rounded-full bg-sky-100 text-[#0078d4] border border-sky-200 px-2.5 py-0.5 text-[10px] font-bold">
                  ● {pendingLabCheckInOrders[0]?.booking_date || "Today"} · {pendingLabCheckInOrders[0]?.booking_slot || "09:00 AM"}
                </span>
              </div>
              <p className="text-[12px] text-slate-600 mt-0.5">
                {pendingLabCheckInOrders.map((o: any) => o.test || o.name).join(", ")}. Click Check In when you arrive at the hospital to receive your token.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => handleLabCheckIn()}
            disabled={labCheckInBusy}
            className="shrink-0 px-4 py-2 rounded-xl bg-[#0078d4] hover:bg-[#0a6ec2] text-white-force font-bold text-[12px] transition shadow-xs flex items-center gap-1.5 disabled:opacity-50 cursor-pointer"
          >
            <FlaskConical size={14} />
            <span>{labCheckInBusy ? "Checking In..." : "Check In for Lab Test"}</span>
          </button>
        </div>
      )}

      <LabReportsSection
        labReports={labReports}
        scansAndDiagnostics={scansAndDiagnostics}
        refetchP360={() => refetchP360()}
        hasFollowUpBooked={completedFollowUpOpportunities.length === 0}
        eligibleFollowUpEncounterIds={completedFollowUpOpportunities.map((o) => o.encounterId).filter(Boolean)}
        reviewedEncounterIds={reviewedDiagnosticEncounterIds}
        bookedFollowUps={scheduledDiagnosticFollowUps}
        onViewAppointments={() => setTab("Appointments")}
        onBookFollowUp={handleOpenFollowUpBooking}
      />
    </div>
  )
}

{/* 7. MY PRESCRIPTIONS TAB */ }
{
  tab === "My Prescriptions" && (
    <PrescriptionsSection
      prescriptions={p360?.prescriptions || []}
      patientId={portalPatientId}
      refetchP360={() => refetchP360()}
    />
  )
}

{/* 8. DOCTOR NOTES TAB (Grouped by individual appointment with clinical diagnosis & advice) */ }
{
  tab === "Doctor Notes" && (
    <DoctorNotesSection
      notesByAppointment={p360?.doctor_notes_by_appointment || []}
      onBookFollowUp={(docName, spec) => {
        handleOpenFollowUpBooking(docName, spec);
      }}
    />
  )
}

{/* 9. CARE TIMELINE (Grouped by individual appointments with exact doctor workspace fidelity) */ }
{
  tab === "Care Timeline" && (
    <CareTimelineSection
      p360={p360}
      onBookConsultation={() => {
        setTab("Book Consultation");
      }}
    />
  )
}

{/* 10. DOCUMENTS & RECOVERY SUMMARIES */ }
{
  tab === "Care & Recovery Plan" && (
    <div className="space-y-4">
      <div className={`${card} p-4`}>
        <h3 className="text-[14px] font-bold text-slate-800 mb-3">Care &amp; Recovery Plan</h3>
        {latestEpisode ? (
          <ConsultationSummary
            encounterId={latestEpisode.encounter_id}
            triage={latestEpisode.triage}
            notes={latestEpisode.notes || ""}
            note={latestEpisode.note}
          />
        ) : (
          <div className="py-6 text-center text-xs text-slate-400">
            No care or recovery instructions recorded yet.
          </div>
        )}
      </div>
    </div>
  )
}

{/* 9. BILLING & INVOICES TAB */ }
{
  tab === "Billing" && (
    <div className="space-y-5">
      <div>
        <h2 className="text-[20px] font-extrabold text-slate-800 tracking-tight">Billing</h2>
        <p className="text-[12.5px] text-slate-500 mt-0.5">View your bills and payment history</p>
      </div>

      <BillingSection
        bills={p360?.bills || []}
        onPaymentSuccess={() => refetchP360()}
      />
    </div>
  )
}

{/* 10. MY DOCUMENTS TAB (Dedicated Document Records & Upload Center) */ }
{
  tab === "My Documents" && (
    <div className="space-y-4">
      {/* Document Upload Card */}
      <div className={`${card} p-5`}>
        <div className="flex items-center justify-between border-b border-slate-100 pb-3 flex-wrap gap-2">
          <div>
            <h3 className="text-[15px] font-extrabold text-slate-800 flex items-center gap-2">
              <FolderOpen size={18} className="text-[#0078d4]" /> Patient Document Vault
            </h3>
            <p className="text-[12px] text-slate-500 mt-0.5">
              Upload and manage all medical documents, previous lab tests, scan images, prescription slips, and discharge records.
            </p>
          </div>
          <span className="text-[11.5px] font-bold text-slate-600 bg-slate-100 px-2.5 py-1 rounded-lg">
            {(p360?.documents || []).length} Document{(p360?.documents || []).length === 1 ? "" : "s"} On File
          </span>
        </div>

        {/* Upload Form */}
        <form onSubmit={handleUploadDocument} className="mt-4 p-4 rounded-xl bg-slate-50/80 border border-slate-200/80 space-y-3">
          <div className="text-[12.5px] font-bold text-slate-800 flex items-center gap-1.5">
            <FileUp size={15} className="text-[#0078d4]" /> Upload New Health Record / Document
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">Document Title / Note</label>
              <input
                type="text"
                value={docUploadTitle}
                onChange={(e) => setDocUploadTitle(e.target.value)}
                placeholder="e.g. Chest X-Ray / Previous CBC Report"
                className="w-full text-[12px] rounded-lg border border-slate-300 bg-white p-2 text-slate-800 focus:border-[#0078d4] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">Document Category *</label>
              <select
                value={docUploadType}
                onChange={(e) => setDocUploadType(e.target.value)}
                className="w-full text-[12px] rounded-lg border border-slate-300 bg-white p-2 text-slate-800 focus:border-[#0078d4] focus:outline-none font-semibold"
              >
                <option value="LAB_REPORT">🧪 Laboratory Report</option>
                <option value="SCAN">🩻 Radiology Scan / Imaging</option>
                <option value="PRESCRIPTION">💊 Doctor Prescription</option>
                <option value="DISCHARGE">🏥 Discharge Summary</option>
                <option value="INSURANCE">📄 Health Insurance / Claim</option>
                <option value="OTHER">📁 Other Medical Record</option>
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">Select File (PDF, Images, Scans) *</label>
              <input
                type="file"
                onChange={(e) => setDocUploadFile(e.target.files?.[0] || null)}
                className="w-full text-[11px] rounded-lg border border-slate-300 bg-white p-1.5 text-slate-600 file:mr-2 file:py-1 file:px-2.5 file:rounded-md file:border-0 file:text-[11px] file:font-bold file:bg-[#0078d4] file:text-white-force hover:file:bg-[#0a6ec2] cursor-pointer"
                accept=".pdf,.png,.jpg,.jpeg,.webp,.dcm,.txt"
              />
            </div>
          </div>

          {docUploadError && (
            <div className="text-[11.5px] text-red-600 font-semibold">{docUploadError}</div>
          )}
          {docUploadSuccess && (
            <div className="text-[11.5px] text-emerald-700 font-bold flex items-center gap-1 bg-emerald-50 border border-emerald-200 p-2 rounded-lg">
              <CheckCircle2 size={14} /> {docUploadSuccess}
            </div>
          )}

          <div className="flex justify-end pt-1">
            <button
              type="submit"
              disabled={uploadingDoc || !docUploadFile}
              className="px-4 py-2 rounded-xl bg-[#0078d4] hover:bg-[#0a6ec2] text-white-force font-bold text-[12px] flex items-center gap-2 shadow-sm disabled:opacity-50 disabled:cursor-not-allowed transition"
            >
              {uploadingDoc ? <LoaderCircle size={14} className="animate-spin" /> : <Upload size={14} />}
              {uploadingDoc ? "Uploading..." : "Upload & Save Document"}
            </button>
          </div>
        </form>

        {/* Filter Tabs */}
        <div className="flex items-center gap-2 pt-4 border-t border-slate-100 overflow-x-auto">
          <span className="text-[11px] font-bold text-slate-400 mr-1 uppercase">Filter:</span>
          {[
            { key: "ALL", label: "All Records" },
            { key: "LAB_REPORT", label: "Lab Reports" },
            { key: "SCAN", label: "Scans & Imaging" },
            { key: "PRESCRIPTION", label: "Prescriptions" },
            { key: "DISCHARGE", label: "Discharge Summaries" },
          ].map((f) => (
            <button
              key={f.key}
              type="button"
              onClick={() => setDocFilter(f.key)}
              className={`px-3 py-1 rounded-lg text-[11.5px] font-bold transition whitespace-nowrap ${docFilter === f.key
                ? "bg-[#0078d4] text-white-force shadow-xs"
                : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                }`}
            >
              {f.label}
            </button>
          ))}
        </div>

        {/* Documents Grid / List */}
        <div className="mt-4">
          {(() => {
            const allDocs = p360?.documents || [];
            const filteredDocs = docFilter === "ALL"
              ? allDocs
              : allDocs.filter((d: any) => d.doc_type === docFilter);

            if (filteredDocs.length === 0) {
              return (
                <div className="py-10 text-center text-slate-400 text-[12px] bg-slate-50 rounded-2xl border border-dashed border-slate-200">
                  <FolderOpen size={28} className="mx-auto mb-2 text-slate-300" />
                  No medical documents found {docFilter !== "ALL" ? `for ${docFilter}` : "in your vault"}. Upload your files above.
                </div>
              );
            }

            return (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {filteredDocs.map((doc: any, idx: number) => {
                  const isScan = doc.doc_type === "SCAN";
                  const isLab = doc.doc_type === "LAB_REPORT";
                  const isRx = doc.doc_type === "PRESCRIPTION";

                  return (
                    <div
                      key={doc.document_id || idx}
                      className="p-3.5 rounded-xl border border-slate-200 bg-white hover:border-[#0078d4]/50 shadow-xs flex flex-col justify-between gap-3 transition"
                    >
                      <div className="flex items-start gap-2.5">
                        <div className={`grid h-9 w-9 shrink-0 place-items-center rounded-xl font-bold ${isScan ? "bg-purple-100 text-purple-700" : isLab ? "bg-blue-100 text-[#0078d4]" : isRx ? "bg-emerald-100 text-emerald-700" : "bg-slate-100 text-slate-700"
                          }`}>
                          {isScan ? <ScanLine size={17} /> : isLab ? <FlaskConical size={17} /> : isRx ? <PillIcon size={17} /> : <FileText size={17} />}
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="truncate text-[12.5px] font-bold text-slate-800" title={doc.title}>
                            {doc.title || "Medical Document"}
                          </div>
                          <div className="flex items-center gap-1.5 mt-0.5 flex-wrap">
                            <span className="px-2 py-0.2 rounded text-[9.5px] font-bold bg-slate-100 text-slate-600">
                              {doc.doc_type?.replace(/_/g, " ") || "DOCUMENT"}
                            </span>
                            {doc.created_ts && (
                              <span className="text-[10px] text-slate-400">
                                {new Date(doc.created_ts).toLocaleDateString([], { day: "2-digit", month: "short", year: "numeric" })}
                              </span>
                            )}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center justify-between pt-2 border-t border-slate-100 text-[11.5px]">
                        {doc.uri ? (
                          <a
                            href={doc.uri}
                            target="_blank"
                            rel="noreferrer"
                            className="font-bold text-[#0078d4] hover:underline inline-flex items-center gap-1"
                          >
                            <ExternalLink size={12} /> View File
                          </a>
                        ) : (
                          <span className="text-slate-400 text-[10.5px]">Archived</span>
                        )}
                        <div className="flex items-center gap-1.5">
                          {doc.uri && (
                            <a
                              href={doc.uri}
                              download={doc.title || "document"}
                              className="p-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-[11px] font-bold transition"
                              title="Download"
                            >
                              <Download size={12} />
                            </a>
                          )}
                          <button
                            type="button"
                            onClick={() => handleDeleteDocument(doc.document_id)}
                            className="p-1.5 rounded-lg bg-red-50 hover:bg-red-100 text-red-600 text-[11px] font-bold transition"
                            title="Delete Document"
                          >
                            <Trash2 size={12} />
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            );
          })()}
        </div>
      </div>
    </div>
  )
}

{/* 11. MY PROFILE TAB */ }
{
  tab === "My Profile" && (
    <div className="space-y-4">
      <div className={`${card} p-5 space-y-6`}>
        <div className="flex items-center justify-between border-b border-slate-100 pb-3 flex-wrap gap-2">
          <div>
            <h3 className="text-[16px] font-extrabold text-slate-800 flex items-center gap-2">
              <User size={19} className="text-[#0078d4]" /> Patient Profile &amp; Medical Demographics
            </h3>
            <p className="text-[12px] text-slate-500 mt-0.5">
              Update your contact details, manage known allergies, chronic health history, and medical records.
            </p>
          </div>
          <button
            type="button"
            onClick={() => window.print()}
            className="flex items-center gap-1.5 text-[11.5px] font-bold text-[#0078d4] bg-blue-50 px-3 py-1.5 rounded-lg hover:bg-blue-100 transition"
          >
            <Download size={13} /> Export Health Card
          </button>
        </div>

        {/* PROFILE PHOTO & IDENTITY CARD */}
        <div className="p-4 sm:p-5 rounded-2xl bg-gradient-to-r from-blue-50/70 via-slate-50 to-white border border-blue-100/90 shadow-2xs flex flex-col sm:flex-row items-center sm:items-center justify-between gap-5">
          <div className="flex flex-col sm:flex-row items-center gap-4 text-center sm:text-left">
            {/* Avatar with hover upload overlay */}
            <div className="relative group shrink-0">
              <div className="relative h-24 w-24 rounded-2xl bg-white border-2 border-slate-200/90 shadow-sm overflow-hidden flex items-center justify-center">
                {profilePhoto ? (
                  <img
                    src={profilePhoto}
                    alt={patientName}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <div className="h-full w-full flex flex-col items-center justify-center bg-gradient-to-tr from-blue-50 to-slate-100 text-[#0078d4]">
                    <User size={42} className="stroke-[1.75]" />
                  </div>
                )}
                {/* Hover Camera Overlay */}
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={uploadingPhoto}
                  className="absolute inset-0 bg-slate-900/60 text-white-force flex flex-col items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity duration-200 cursor-pointer"
                  title="Click to upload or change photo"
                >
                  <Camera size={22} />
                  <span className="text-[10px] font-bold mt-1">Change</span>
                </button>
              </div>
              <span className="absolute -bottom-1 -right-1 h-5 w-5 rounded-full bg-emerald-500 border-2 border-white shadow-xs" />
            </div>

            <div className="space-y-1">
              <h4 className="text-[15.5px] font-extrabold text-slate-800 flex items-center justify-center sm:justify-start gap-2">
                {patientName || "Patient Profile"}
                <span className="text-[11px] font-bold text-slate-500 bg-slate-200/70 px-2 py-0.5 rounded-md">
                  {patientMRN}
                </span>
              </h4>
              <p className="text-[12px] text-slate-500 max-w-sm">
                Upload a clear portrait or identification photo for your digital health record and appointment check-in.
              </p>
              <div className="text-[11px] font-semibold text-slate-400">
                Supports JPG, PNG or WebP · Max 8MB (Auto-optimized)
              </div>
            </div>
          </div>

          {/* Action Buttons */}
          <div className="flex flex-col sm:flex-row items-center gap-2 w-full sm:w-auto shrink-0">
            <input
              type="file"
              ref={fileInputRef}
              accept="image/jpeg,image/png,image/webp,image/jpg"
              onChange={handlePhotoSelect}
              className="hidden"
            />
            <button
              type="button"
              disabled={uploadingPhoto}
              onClick={() => fileInputRef.current?.click()}
              className="w-full sm:w-auto px-4 py-2.5 rounded-xl bg-[#0078d4] hover:bg-[#0a6ec2] text-white-force font-bold text-[12px] flex items-center justify-center gap-1.5 shadow-sm transition disabled:opacity-50"
            >
              {uploadingPhoto ? (
                <LoaderCircle size={14} className="animate-spin" />
              ) : (
                <Camera size={14} />
              )}
              <span>{uploadingPhoto ? "Processing..." : profilePhoto ? "Change Photo" : "Upload Photo"}</span>
            </button>

            {profilePhoto && (
              <button
                type="button"
                disabled={uploadingPhoto}
                onClick={handleRemovePhoto}
                className="w-full sm:w-auto px-3.5 py-2.5 rounded-xl bg-white border border-red-200 text-red-600 hover:bg-red-50 font-bold text-[12px] flex items-center justify-center gap-1.5 transition disabled:opacity-50"
              >
                <Trash2 size={13} />
                <span>Remove</span>
              </button>
            )}
          </div>
        </div>

        {photoError && (
          <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-[12px] font-semibold flex items-center gap-2">
            <AlertCircle size={15} /> {photoError}
          </div>
        )}
        {photoSuccess && (
          <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-[12px] font-bold flex items-center gap-2">
            <CheckCircle2 size={15} className="text-emerald-600" /> {photoSuccess}
          </div>
        )}

        {/* SECTION 1: BASIC DEMOGRAPHICS */}
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <div>
              <h4 className="text-[13.5px] font-bold text-slate-800 flex items-center gap-1.5">
                <UserRound size={16} className="text-[#0078d4]" /> Patient Basic Demographics
              </h4>
              <p className="text-[11.5px] text-slate-500">
                Update your personal demographics and contact information below.
              </p>
            </div>
          </div>

          <form onSubmit={handleSaveDemographics} className="space-y-4 p-4 rounded-2xl bg-slate-50/70 border border-slate-200">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
              {/* First Name (Editable) */}
              <div className="p-3 rounded-xl bg-white border border-slate-200/90 shadow-2xs focus-within:border-[#0078d4] focus-within:ring-2 focus-within:ring-blue-500/15 transition">
                <label className="block text-[10.5px] font-bold uppercase tracking-wider text-slate-500">First Name</label>
                <input
                  type="text"
                  value={profileFirstName}
                  onChange={(e) => setProfileFirstName(e.target.value)}
                  placeholder="e.g. Rahul"
                  className="w-full text-[13.5px] font-bold text-slate-800 bg-transparent focus:outline-none placeholder:font-normal placeholder:text-slate-400 mt-1"
                  required
                />
              </div>

              {/* Last Name (Editable) */}
              <div className="p-3 rounded-xl bg-white border border-slate-200/90 shadow-2xs focus-within:border-[#0078d4] focus-within:ring-2 focus-within:ring-blue-500/15 transition">
                <label className="block text-[10.5px] font-bold uppercase tracking-wider text-slate-500">Last Name</label>
                <input
                  type="text"
                  value={profileLastName}
                  onChange={(e) => setProfileLastName(e.target.value)}
                  placeholder="e.g. Sharma"
                  className="w-full text-[13.5px] font-bold text-slate-800 bg-transparent focus:outline-none placeholder:font-normal placeholder:text-slate-400 mt-1"
                />
              </div>

              {/* Gender (Editable) */}
              <div className="p-3 rounded-xl bg-white border border-slate-200/90 shadow-2xs focus-within:border-[#0078d4] focus-within:ring-2 focus-within:ring-blue-500/15 transition">
                <label className="block text-[10.5px] font-bold uppercase tracking-wider text-slate-500">Gender</label>
                <select
                  value={profileGender}
                  onChange={(e) => setProfileGender(e.target.value)}
                  className="w-full text-[13.5px] font-bold text-slate-800 bg-transparent focus:outline-none mt-1 cursor-pointer"
                >
                  <option value="Male">Male</option>
                  <option value="Female">Female</option>
                  <option value="Other">Other</option>
                </select>
              </div>

              {/* Date of Birth (Editable) */}
              <div className="p-3 rounded-xl bg-white border border-slate-200/90 shadow-2xs focus-within:border-[#0078d4] focus-within:ring-2 focus-within:ring-blue-500/15 transition">
                <label className="block text-[10.5px] font-bold uppercase tracking-wider text-slate-500">Date of Birth</label>
                <input
                  type="date"
                  value={profileDob}
                  onChange={(e) => setProfileDob(e.target.value)}
                  max={new Date().toISOString().slice(0, 10)}
                  className="w-full text-[13px] font-bold text-slate-800 bg-transparent focus:outline-none mt-1"
                />
              </div>

              {/* Email Address (Editable) */}
              <div className="p-3 rounded-xl bg-white border border-slate-200/90 shadow-2xs focus-within:border-[#0078d4] focus-within:ring-2 focus-within:ring-blue-500/15 transition">
                <label className="block text-[10.5px] font-bold uppercase tracking-wider text-slate-500">Email Address</label>
                <input
                  type="email"
                  value={profileEmail}
                  onChange={(e) => setProfileEmail(e.target.value)}
                  placeholder="e.g. patient@gmail.com"
                  className="w-full text-[13px] font-bold text-slate-800 bg-transparent focus:outline-none placeholder:font-normal placeholder:text-slate-400 mt-1"
                />
              </div>

              {/* Locked: Mobile Phone */}
              <div className="p-3 rounded-xl bg-slate-100/80 border border-slate-200/80 shadow-2xs">
                <div className="flex items-center justify-between">
                  <span className="text-[10.5px] font-bold uppercase tracking-wider text-slate-400">Mobile Phone</span>
                  <span className="text-[10px] font-bold text-slate-400 flex items-center gap-0.5"><Lock size={10} /> Locked</span>
                </div>
                <div className="text-[13.5px] font-extrabold text-slate-700 mt-1">{patientPhone}</div>
              </div>

              {/* Locked: MRN */}
              <div className="p-3 rounded-xl bg-slate-100/80 border border-slate-200/80 shadow-2xs">
                <div className="flex items-center justify-between">
                  <span className="text-[10.5px] font-bold uppercase tracking-wider text-slate-400">Medical Record No (MRN)</span>
                  <span className="text-[10px] font-bold text-slate-400 flex items-center gap-0.5"><Lock size={10} /> Locked</span>
                </div>
                <div className="text-[13.5px] font-extrabold text-[#0078d4] mt-1">{patientMRN}</div>
              </div>

              {/* Locked: Blood Group */}
              <div className="p-3 rounded-xl bg-slate-100/80 border border-slate-200/80 shadow-2xs">
                <div className="flex items-center justify-between">
                  <span className="text-[10.5px] font-bold uppercase tracking-wider text-slate-400">Blood Group</span>
                  <span className="text-[10px] font-bold text-slate-400 flex items-center gap-0.5"><Lock size={10} /> Locked</span>
                </div>
                <div className="text-[13.5px] font-extrabold text-red-600 mt-1">
                  {p360?.patient?.blood_group ? `${p360.patient.blood_group}` : "Not Recorded"}
                </div>
              </div>

              {/* Residential Address (Editable) */}
              <div className="p-3 rounded-xl bg-white border border-slate-200/90 shadow-2xs focus-within:border-[#0078d4] focus-within:ring-2 focus-within:ring-blue-500/15 transition">
                <label className="block text-[10.5px] font-bold uppercase tracking-wider text-slate-500">Residential Address</label>
                <input
                  type="text"
                  value={profileAddress}
                  onChange={(e) => setProfileAddress(e.target.value)}
                  placeholder="e.g. Flat 402, Green Valley Apartments, Hyderabad"
                  className="w-full text-[13px] font-bold text-slate-800 bg-transparent focus:outline-none placeholder:font-normal placeholder:text-slate-400 mt-1"
                />
              </div>
            </div>

            {profileSaveError && (
              <div className="text-[12px] text-red-600 font-semibold">{profileSaveError}</div>
            )}
            {profileSaveSuccess && (
              <div className="text-[12px] text-emerald-700 font-bold flex items-center gap-1.5 bg-emerald-50 border border-emerald-200 p-2.5 rounded-xl">
                <CheckCircle2 size={16} /> {profileSaveSuccess}
              </div>
            )}

            <div className="flex justify-end">
              <button
                type="submit"
                disabled={savingProfile}
                className="px-5 py-2.5 rounded-xl bg-[#0078d4] hover:bg-[#0a6ec2] text-white-force font-bold text-[12.5px] flex items-center gap-2 shadow-sm transition disabled:opacity-50"
              >
                {savingProfile ? <LoaderCircle size={14} className="animate-spin" /> : <Save size={14} />}
                {savingProfile ? "Saving Changes..." : "Save Demographics"}
              </button>
            </div>
          </form>
        </div>

        {/* SECTION 2: MEDICAL DEMOGRAPHICS (Allergies + Chronic Medical History + Document Upload) */}
        <div className="space-y-4 pt-3 border-t border-slate-100">
          <div>
            <h4 className="text-[13.5px] font-bold text-slate-800 flex items-center gap-1.5">
              <HeartPulse size={16} className="text-[#0078d4]" /> Medical Demographics &amp; Health History
            </h4>
            <p className="text-[11.5px] text-slate-500">
              Manage your known drug/food allergies, chronic conditions, and attach previous health records.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* A. Allergies Card */}
            <div className="p-4 rounded-2xl border border-red-200 bg-red-50/40 space-y-3">
              <div className="flex items-center justify-between">
                <div className="text-[13px] font-extrabold text-red-800 flex items-center gap-1.5">
                  <AlertCircle size={16} /> Known Allergies
                </div>
                <button
                  type="button"
                  onClick={() => { setShowAddAllergyModal(true); setAllergyError(""); }}
                  className="px-2.5 py-1 rounded-lg bg-red-600 hover:bg-red-700 text-white-force text-[11px] font-bold flex items-center gap-1 transition shadow-xs"
                >
                  <Plus size={12} /> Add Allergy
                </button>
              </div>

              {/* Allergies List */}
              {p360?.allergies && p360.allergies.length > 0 ? (
                <div className="space-y-2">
                  {p360.allergies.map((a: any, idx: number) => {
                    const isSevere = (a.severity || "").toUpperCase() === "SEVERE";
                    return (
                      <div
                        key={a.allergy_id || a.substance || idx}
                        className="flex items-center justify-between p-2.5 rounded-xl bg-white border border-red-200/80 shadow-2xs"
                      >
                        <div>
                          <div className="text-[12.5px] font-bold text-slate-800">{a.substance}</div>
                          <div className="text-[10px] text-slate-500">
                            Reaction: {a.reaction || "Skin rash / sensitivity"}
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${isSevere ? "bg-red-100 text-red-800" : "bg-amber-100 text-amber-800"
                            }`}>
                            {a.severity || "MILD"}
                          </span>
                          <button
                            type="button"
                            onClick={() => handleRemoveAllergy(a.allergy_id || a.substance)}
                            className="p-1 rounded-md text-red-500 hover:bg-red-50 hover:text-red-700 transition"
                            title="Remove Allergy"
                          >
                            <Trash2 size={13} />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="p-3 text-center text-slate-500 text-[11.5px] bg-white/80 rounded-xl border border-dashed border-red-200">
                  No allergies recorded. Click &quot;+ Add Allergy&quot; to add.
                </div>
              )}
            </div>

            {/* B. Chronic Medical History Card */}
            <div className="p-4 rounded-2xl border border-blue-200 bg-blue-50/40 space-y-3">
              <div className="flex items-center justify-between">
                <div className="text-[13px] font-extrabold text-[#0a5aa8] flex items-center gap-1.5">
                  <HeartPulse size={16} /> Chronic Medical History
                </div>
                <button
                  type="button"
                  onClick={() => { setShowAddIssueModal(true); setIssueError(""); }}
                  className="px-2.5 py-1 rounded-lg bg-[#0078d4] hover:bg-[#0a6ec2] text-white-force text-[11px] font-bold flex items-center gap-1 transition shadow-xs"
                >
                  <Plus size={12} /> Add Condition
                </button>
              </div>

              {/* Chronic History List */}
              {p360?.issues && p360.issues.length > 0 ? (
                <div className="space-y-2">
                  {p360.issues.map((issue: any, idx: number) => (
                    <div
                      key={issue.issue_id || issue.issue_name || idx}
                      className="flex items-center justify-between p-2.5 rounded-xl bg-white border border-blue-200/80 shadow-2xs"
                    >
                      <div>
                        <div className="text-[12.5px] font-bold text-slate-800">{issue.issue_name}</div>
                        <div className="text-[10px] text-slate-500">
                          Onset / Notes: {issue.onset_info || "Active Condition"}
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-blue-100 text-[#0078d4]">
                          {issue.status || "ACTIVE"}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleRemoveIssue(issue.issue_id || issue.issue_name)}
                          className="p-1 rounded-md text-red-500 hover:bg-red-50 hover:text-red-700 transition"
                          title="Remove Condition"
                        >
                          <Trash2 size={13} />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="p-3 text-center text-slate-500 text-[11.5px] bg-white/80 rounded-xl border border-dashed border-blue-200">
                  No chronic medical conditions recorded. Click &quot;+ Add Condition&quot; to add.
                </div>
              )}
            </div>
          </div>

          {/* Upload Medical Documents Form inside Medical Demographics */}
          <form onSubmit={handleUploadDocument} className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-3">
            <div className="flex items-center justify-between">
              <div className="text-[12.5px] font-bold text-slate-800 flex items-center gap-1.5">
                <FileUp size={15} className="text-[#0078d4]" /> Upload Medical Documents (Reports, Scans, Slips)
              </div>
              <span className="text-[11px] text-slate-400">PDF, PNG, JPG, DICOM</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">Document Title / Note</label>
                <input
                  type="text"
                  value={docUploadTitle}
                  onChange={(e) => setDocUploadTitle(e.target.value)}
                  placeholder="e.g. Previous CBC / Echo Report"
                  className="w-full text-[12px] rounded-lg border border-slate-300 bg-white p-2 text-slate-800 focus:border-[#0078d4] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">Category</label>
                <select
                  value={docUploadType}
                  onChange={(e) => setDocUploadType(e.target.value)}
                  className="w-full text-[12px] rounded-lg border border-slate-300 bg-white p-2 text-slate-800 focus:border-[#0078d4] focus:outline-none font-semibold"
                >
                  <option value="LAB_REPORT">🧪 Laboratory Report</option>
                  <option value="SCAN">🩻 Radiology / Scan</option>
                  <option value="PRESCRIPTION">💊 Prescription Slip</option>
                  <option value="DISCHARGE">🏥 Discharge Summary</option>
                  <option value="OTHER">📁 Other Record</option>
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">File *</label>
                <input
                  type="file"
                  onChange={(e) => setDocUploadFile(e.target.files?.[0] || null)}
                  className="w-full text-[11px] rounded-lg border border-slate-300 bg-white p-1.5 text-slate-600 file:mr-2 file:py-1 file:px-2.5 file:rounded-md file:border-0 file:text-[11px] file:font-bold file:bg-[#0078d4] file:text-white-force cursor-pointer"
                  accept=".pdf,.png,.jpg,.jpeg,.webp,.dcm,.txt"
                />
              </div>
            </div>

            {docUploadError && (
              <div className="text-[11.5px] text-red-600 font-semibold">{docUploadError}</div>
            )}
            {docUploadSuccess && (
              <div className="text-[12px] text-emerald-700 font-bold flex items-center gap-1.5 bg-emerald-50 border border-emerald-200 p-2.5 rounded-xl">
                <CheckCircle2 size={16} /> Successfully uploaded!
              </div>
            )}

            <div className="flex justify-end pt-1">
              <button
                type="submit"
                disabled={uploadingDoc || !docUploadFile}
                className="px-4 py-2 rounded-xl bg-[#0078d4] hover:bg-[#0a6ec2] text-white-force font-bold text-[12px] flex items-center gap-2 shadow-sm disabled:opacity-50 disabled:cursor-not-allowed transition"
              >
                {uploadingDoc ? <LoaderCircle size={14} className="animate-spin" /> : <Upload size={14} />}
                {uploadingDoc ? "Uploading..." : "Upload Document"}
              </button>
            </div>
          </form>
        </div>

        {/* SECTION 3: DOCUMENTS QUICK VIEW ALL BUTTON */}
        <div className="pt-3 border-t border-slate-100 p-4 rounded-2xl bg-gradient-to-r from-blue-50/70 via-indigo-50/40 to-white border border-blue-200 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-[#0078d4] text-white-force shadow-sm">
              <FolderOpen size={22} />
            </div>
            <div>
              <h4 className="text-[14px] font-extrabold text-slate-900">Medical Document Records &amp; Vault</h4>
              <p className="text-[12px] text-slate-600 mt-0.5">
                You have <b>{(p360?.documents || []).length} medical document{(p360?.documents || []).length === 1 ? "" : "s"}</b> attached to your health profile.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setTab("My Documents")}
            className="shrink-0 px-4 py-2.5 rounded-xl bg-[#0078d4] hover:bg-[#0a6ec2] text-white-force font-bold text-[12.5px] flex items-center gap-1.5 transition shadow-xs"
          >
            <FolderOpen size={15} /> View all documents ›
          </button>
        </div>
      </div>

      {/* Add Allergy Modal */}
      {showAddAllergyModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs animate-in fade-in">
          <div className="w-full max-w-md rounded-2xl bg-white p-5 shadow-2xl space-y-4 border border-slate-100">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h4 className="text-[15px] font-extrabold text-slate-800 flex items-center gap-2">
                <AlertCircle size={18} className="text-red-600" /> Add Known Allergy
              </h4>
              <button
                type="button"
                onClick={() => setShowAddAllergyModal(false)}
                className="text-slate-400 hover:text-slate-700 transition"
              >
                <XCircle size={18} />
              </button>
            </div>

            <form onSubmit={handleAddAllergy} className="space-y-3.5">
              <div>
                <label className="block text-[11.5px] font-bold text-slate-700 mb-1.5">
                  Allergen / Drug Name <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  value={newAllergySubstance}
                  onChange={(e) => setNewAllergySubstance(e.target.value)}
                  placeholder="e.g. Penicillin, Peanuts, Sulfa drugs"
                  className="w-full text-[13px] rounded-xl border border-slate-300 bg-white text-slate-900 placeholder:text-slate-400 p-2.5 shadow-2xs focus:border-[#0078d4] focus:ring-2 focus:ring-blue-500/20 focus:outline-none transition"
                  required
                />
              </div>

              <div>
                <label className="block text-[11.5px] font-bold text-slate-700 mb-1.5">Severity</label>
                <select
                  value={newAllergySeverity}
                  onChange={(e) => setNewAllergySeverity(e.target.value)}
                  className="w-full text-[13px] rounded-xl border border-slate-300 bg-white text-slate-900 p-2.5 shadow-2xs focus:border-[#0078d4] focus:ring-2 focus:ring-blue-500/20 focus:outline-none font-semibold transition"
                >
                  <option value="MILD" className="bg-white text-slate-900">Mild (Itching, localized rash)</option>
                  <option value="MODERATE" className="bg-white text-slate-900">Moderate (Hives, swelling)</option>
                  <option value="SEVERE" className="bg-white text-slate-900">Severe (Anaphylaxis, breathing difficulty)</option>
                </select>
              </div>

              <div>
                <label className="block text-[11.5px] font-bold text-slate-700 mb-1.5">Reaction Details</label>
                <input
                  type="text"
                  value={newAllergyReaction}
                  onChange={(e) => setNewAllergyReaction(e.target.value)}
                  placeholder="e.g. Skin rash, facial hives, shortness of breath"
                  className="w-full text-[13px] rounded-xl border border-slate-300 bg-white text-slate-900 placeholder:text-slate-400 p-2.5 shadow-2xs focus:border-[#0078d4] focus:ring-2 focus:ring-blue-500/20 focus:outline-none transition"
                />
              </div>

              {allergyError && (
                <div className="text-[11.5px] text-red-600 font-semibold">{allergyError}</div>
              )}

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setShowAddAllergyModal(false)}
                  className="px-3.5 py-2 rounded-xl text-[12px] font-bold text-slate-600 hover:bg-slate-100 transition"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={addingAllergy}
                  className="px-4 py-2 rounded-xl bg-red-600 hover:bg-red-700 text-white-force text-[12px] font-bold flex items-center gap-1.5 shadow-sm transition disabled:opacity-50"
                >
                  {addingAllergy ? <LoaderCircle size={13} className="animate-spin" /> : <Plus size={13} />}
                  {addingAllergy ? "Adding..." : "Add Allergy"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Add Chronic Issue Modal */}
      {showAddIssueModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs animate-in fade-in">
          <div className="w-full max-w-md rounded-2xl bg-white p-5 shadow-2xl space-y-4 border border-slate-100">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h4 className="text-[15px] font-extrabold text-slate-800 flex items-center gap-2">
                <HeartPulse size={18} className="text-[#0078d4]" /> Add Chronic Health Condition
              </h4>
              <button
                type="button"
                onClick={() => setShowAddIssueModal(false)}
                className="text-slate-400 hover:text-slate-700 transition"
              >
                <XCircle size={18} />
              </button>
            </div>

            <form onSubmit={handleAddIssue} className="space-y-3.5">
              <div>
                <label className="block text-[11.5px] font-bold text-slate-700 mb-1.5">
                  Diagnosis / Condition Name <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  value={newIssueName}
                  onChange={(e) => setNewIssueName(e.target.value)}
                  placeholder="e.g. Hypertension, Type 2 Diabetes, Asthma"
                  className="w-full text-[13px] rounded-xl border border-slate-300 bg-white text-slate-900 placeholder:text-slate-400 p-2.5 shadow-2xs focus:border-[#0078d4] focus:ring-2 focus:ring-blue-500/20 focus:outline-none transition"
                  required
                />
              </div>

              <div>
                <label className="block text-[11.5px] font-bold text-slate-700 mb-1.5">Onset Information / Notes</label>
                <input
                  type="text"
                  value={newIssueOnset}
                  onChange={(e) => setNewIssueOnset(e.target.value)}
                  placeholder="e.g. Diagnosed in 2021, on daily medication"
                  className="w-full text-[13px] rounded-xl border border-slate-300 bg-white text-slate-900 placeholder:text-slate-400 p-2.5 shadow-2xs focus:border-[#0078d4] focus:ring-2 focus:ring-blue-500/20 focus:outline-none transition"
                />
              </div>

              {issueError && (
                <div className="text-[11.5px] text-red-600 font-semibold">{issueError}</div>
              )}

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setShowAddIssueModal(false)}
                  className="px-3.5 py-2 rounded-xl text-[12px] font-bold text-slate-600 hover:bg-slate-100 transition"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={addingIssue}
                  className="px-4 py-2 rounded-xl bg-[#0078d4] hover:bg-[#0a6ec2] text-white-force text-[12px] font-bold flex items-center gap-1.5 shadow-sm transition disabled:opacity-50"
                >
                  {addingIssue ? <LoaderCircle size={13} className="animate-spin" /> : <Plus size={13} />}
                  {addingIssue ? "Adding..." : "Add Condition"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
          </div>

          {/* RIGHT: AI HEALTH ASSISTANT (Patient Perspective) */}
          <aside className="w-full shrink-0 flex flex-col rounded-2xl border border-black/[0.07] bg-white shadow-sm overflow-hidden h-fit">
            {/* Header */}
            <div className="flex items-center justify-between border-b border-black/[0.07] px-4 py-3 bg-gradient-to-r from-blue-50/50 to-white">
              <span className="flex items-center gap-1.5 text-[13.5px] font-extrabold text-[#0a5aa8]">
                <Sparkles size={15} /> AI Health Assistant
              </span>
              <div className="flex items-center gap-1 text-slate-400">
                <button type="button" onClick={() => setCopilotTab("Ask Assistant")} title="Open Assistant Chat" className="grid h-6 w-6 place-items-center rounded-md hover:bg-slate-100">
                  <Maximize2 size={13} />
                </button>
              </div>
            </div>

            {/* Subtabs */}
            <div className="flex gap-4 border-b border-black/[0.07] px-4">
              {["Health Tips", "Care Summary", "Ask Assistant"].map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setCopilotTab(t)}
                  className="relative py-2.5 text-[12px] font-bold transition"
                  style={{ color: copilotTab === t ? "#0078d4" : "#64748b" }}
                >
                  {t}
                  {copilotTab === t && (
                    <span className="absolute inset-x-0 -bottom-px h-0.5 rounded bg-[#0078d4]" />
                  )}
                </button>
              ))}
            </div>

            {/* Content */}
            <div className="space-y-4 px-4 py-3.5">
              {copilotTab === "Health Tips" && (
                <>
                  <div>
                    <div className="mb-2 text-[10.5px] font-bold uppercase tracking-wider text-slate-400">
                      Your Personalized Guidance
                    </div>
                    <div className="space-y-2">
                      <div className="rounded-xl border border-slate-100 bg-slate-50/70 flex gap-2.5 p-2.5">
                        <span className="mt-0.5 grid h-7 w-7 shrink-0 place-items-center rounded-lg bg-sky-50 text-[#0078d4]">
                          <FlaskConical size={14} />
                        </span>
                        <div className="min-w-0 flex-1">
                          <div className="text-[12px] font-bold text-slate-700">Diagnostic Reports</div>
                          <p className="text-[11px] leading-snug text-slate-500 mt-0.5">
                            {p360?.recent_results?.length
                              ? `${p360.recent_results.length} diagnostic report${p360.recent_results.length === 1 ? "" : "s"} recorded in your chart.`
                              : "No diagnostic results recorded yet."}
                          </p>
                        </div>
                      </div>
                      <div className="rounded-xl border border-slate-100 bg-slate-50/70 flex gap-2.5 p-2.5">
                        <span className="mt-0.5 grid h-7 w-7 shrink-0 place-items-center rounded-lg bg-emerald-50 text-emerald-600">
                          <PillIcon size={14} />
                        </span>
                        <div className="min-w-0 flex-1">
                          <div className="text-[12px] font-bold text-slate-700">Medications</div>
                          <p className="text-[11px] leading-snug text-slate-500 mt-0.5">
                            {p360?.medications?.length
                              ? `${p360.medications.length} active prescribed medicine${p360.medications.length === 1 ? "" : "s"} on file.`
                              : pendingPrescriptionsToPay.length > 0
                                ? `${pendingPrescriptionsToPay.length} prescribed order awaiting pharmacy payment.`
                                : "No active prescriptions on file."}
                          </p>
                        </div>
                      </div>
                      {upcomingAndTodayAppointments.length > 0 && (
                        <div className="rounded-xl border border-slate-100 bg-slate-50/70 flex gap-2.5 p-2.5">
                          <span className="mt-0.5 grid h-7 w-7 shrink-0 place-items-center rounded-lg bg-violet-50 text-violet-600">
                            <Calendar size={14} />
                          </span>
                          <div className="min-w-0 flex-1">
                            <div className="text-[12px] font-bold text-slate-700">Upcoming Appointment</div>
                            <p className="text-[11px] leading-snug text-slate-500 mt-0.5">
                              {upcomingAndTodayAppointments[0].doctor?.name || upcomingAndTodayAppointments[0].doctor_name || "Assigned Doctor"}
                              {upcomingAndTodayAppointments[0].scheduled_start ? ` · ${new Date(upcomingAndTodayAppointments[0].scheduled_start).toLocaleDateString("en-GB", { day: "numeric", month: "short" })}` : ""}
                              {" · "}{upcomingAndTodayAppointments[0].status}
                            </p>
                          </div>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Quick Shortcuts */}
                  <div>
                    <div className="mb-2 text-[10.5px] font-bold uppercase tracking-wider text-slate-400">
                      Quick Actions
                    </div>
                    <div className="space-y-1.5">
                      {[
                        { label: "View My Lab Reports", cta: "Open", target: "My Lab Reports" },
                        { label: "View My Prescriptions", cta: "Open", target: "My Prescriptions" },
                        { label: "Book Consultation", cta: "Schedule", target: "Book Consultation" },
                      ].map((a) => (
                        <div key={a.label} className="flex items-center justify-between rounded-lg border border-slate-200 bg-slate-50/50 px-2.5 py-2">
                          <span className="flex items-center gap-1.5 text-[11.5px] font-semibold text-slate-700">
                            <CheckSquare size={13} className="text-[#0078d4]" /> {a.label}
                          </span>
                          <button
                            type="button"
                            onClick={() => setTab(a.target)}
                            className="rounded-md border border-[#0078d4]/30 bg-white px-2 py-0.5 text-[10.5px] font-bold text-[#0a5aa8] hover:bg-blue-50 cursor-pointer"
                          >
                            {a.cta}
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Quick Ask */}
                  <div>
                    <div className="mb-2 text-[10.5px] font-bold uppercase tracking-wider text-slate-400">
                      Common Questions
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {QUICK_ASK.map((q) => (
                        <button
                          key={q}
                          type="button"
                          onClick={() => sendCopilotChat(q)}
                          className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-medium text-slate-600 hover:border-[#0078d4] hover:text-[#0078d4] transition text-left cursor-pointer"
                        >
                          {q}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Ask Assistant Input */}
                  <div className="relative">
                    <input
                      type="text"
                      value={chatInput}
                      onChange={(e) => setChatInput(e.target.value)}
                      onKeyDown={(e) => e.key === "Enter" && sendCopilotChat()}
                      placeholder="Ask about your chart, medicines, labs..."
                      className="w-full rounded-xl border border-slate-200 bg-[#f8fafc] py-2.5 pl-3 pr-10 text-[12px] text-slate-700 outline-none focus:border-[#0078d4]"
                    />
                    <button
                      type="button"
                      onClick={() => sendCopilotChat()}
                      disabled={copilotBusy}
                      className="absolute right-1.5 top-1.5 grid h-7 w-7 place-items-center rounded-lg bg-[#0078d4] text-white-force hover:bg-[#0a6ec2] disabled:opacity-50 cursor-pointer"
                    >
                      <Send size={13} />
                    </button>
                  </div>
                </>
              )}

              {copilotTab === "Care Summary" && (
                <div className="space-y-2">
                  {(!p360?.medications?.length && !upcomingAndTodayAppointments.length && !pendingPrescriptionsToPay.length) ? (
                    <div className="p-4 text-center text-[11px] text-slate-400 border border-dashed border-slate-200 rounded-xl">
                      No upcoming appointments or active medications scheduled.
                    </div>
                  ) : (
                    <>
                      {upcomingAndTodayAppointments.slice(0, 3).map((a: any) => (
                        <div key={a.appointment_id} className="p-2.5 rounded-xl border border-slate-200 bg-white">
                          <div className="text-[12px] font-bold text-slate-700">Visit with {a.doctor?.name || a.doctor_name || "Assigned Doctor"}</div>
                          <div className="text-[10px] text-slate-400 mt-1">{a.status} · {a.scheduled_start ? new Date(a.scheduled_start).toLocaleString() : "Today"}</div>
                        </div>
                      ))}
                      {(p360?.medications || []).slice(0, 4).map((m: any, i: number) => (
                        <div key={i} className="p-2.5 rounded-xl border border-slate-200 bg-white">
                          <div className="text-[12px] font-bold text-slate-700">{m.drug_name || m.name} {m.dosage || m.dose || ""}</div>
                          <div className="text-[10px] text-slate-400 mt-1">Active Prescription</div>
                        </div>
                      ))}
                      {!p360?.medications?.length && (pendingPrescriptionsToPay[0]?.items || []).slice(0, 4).map((m: any, i: number) => (
                        <div key={i} className="p-2.5 rounded-xl border border-amber-200 bg-amber-50/50">
                          <div className="text-[12px] font-bold text-slate-800">{m.drug_name || m.name} {m.dose || ""}</div>
                          <div className="text-[10px] text-amber-800 mt-1 font-semibold">Pending Payment / Pharmacy Pickup</div>
                        </div>
                      ))}
                    </>
                  )}
                </div>
              )}

              {copilotTab === "Ask Assistant" && (
                <div className="space-y-3">
                  <div className="space-y-2 max-h-96 overflow-y-auto">
                    {chatMessages.map((msg, i) => (
                      <div
                        key={i}
                        className={`p-2.5 rounded-xl text-[11.5px] ${msg.role === "user"
                          ? "bg-[#0078d4] text-white-force ml-6"
                          : "bg-slate-100 text-slate-700 mr-6"
                          }`}
                      >
                        <p className="leading-relaxed whitespace-pre-wrap">{msg.text}</p>
                        <div className={`text-[9px] mt-1 ${msg.role === "user" ? "text-blue-100" : "text-slate-400"}`}>
                          {msg.time}
                        </div>
                      </div>
                    ))}
                    {copilotBusy && (
                      <div className="text-[11px] text-slate-400 italic px-2">Analyzing your health record…</div>
                    )}
                  </div>

                  <div className="relative">
                    <input
                      type="text"
                      value={chatInput}
                      onChange={(e) => setChatInput(e.target.value)}
                      onKeyDown={(e) => e.key === "Enter" && sendCopilotChat()}
                      placeholder="Ask any health question..."
                      className="w-full rounded-xl border border-slate-200 bg-[#f8fafc] py-2 pl-3 pr-10 text-[12px] text-slate-700 outline-none focus:border-[#0078d4]"
                    />
                    <button
                      type="button"
                      onClick={() => sendCopilotChat()}
                      disabled={copilotBusy}
                      className="absolute right-1.5 top-1.5 grid h-6 w-6 place-items-center rounded-lg bg-[#0078d4] text-white-force hover:bg-[#0a6ec2] disabled:opacity-50 cursor-pointer"
                    >
                      <Send size={12} />
                    </button>
                  </div>
                </div>
              )}
            </div>
          </aside>
        </div>
      </div>

  {/* ================= BOOKING MODAL (ClinIQ Multi-Step DB Sync) ================= */ }
{
  showBookingModal && (
    <div className="fixed inset-0 z-50 grid place-items-center bg-black/40 p-4 backdrop-blur-sm">
      <div className="w-full max-w-lg rounded-2xl border border-black/[0.08] bg-white p-5 shadow-2xl space-y-4">
        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
          <h3 className="text-[15px] font-extrabold text-slate-800 flex items-center gap-1.5">
            <CalendarPlus size={16} className="text-[#0078d4]" /> Book Doctor Consultation
          </h3>
          <button
            type="button"
            onClick={() => {
              setShowBookingModal(false);
              resetBookingFlow();
            }}
            className="text-slate-400 hover:text-slate-600"
          >
            <XCircle size={18} />
          </button>
        </div>

        {/* Stepper indicator */}
        <div className="flex items-center gap-2 pb-1">
          <span className={`px-2 py-0.5 rounded text-[10.5px] font-bold ${bookingStep === "form" ? "bg-[#0078d4] text-white-force" : "bg-slate-100 text-slate-600"}`}>
            1. Reason & Date
          </span>
          <span className="text-slate-300">›</span>
          <span className={`px-2 py-0.5 rounded text-[10.5px] font-bold ${bookingStep === "slots" ? "bg-[#0078d4] text-white-force" : "bg-slate-100 text-slate-600"}`}>
            2. Select Slot
          </span>
          <span className="text-slate-300">›</span>
          <span className={`px-2 py-0.5 rounded text-[10.5px] font-bold ${bookingStep === "confirm" ? "bg-[#0078d4] text-white-force" : "bg-slate-100 text-slate-600"}`}>
            3. Confirm & Pay
          </span>
        </div>

        {bookingError && (
          <div className="p-2.5 rounded-lg bg-red-50 text-red-700 text-[11.5px] font-semibold flex items-center gap-2">
            <AlertCircle size={15} /> {bookingError}
          </div>
        )}

        {/* MODAL STEP 1: Date & Reason */}
        {bookingStep === "form" && (
          <form onSubmit={handleFindSlots} className="space-y-3">
            <div>
              <label className="text-[10.5px] font-bold text-slate-500 uppercase">Consultation Date</label>
              <input
                type="date"
                value={bookingDate}
                min={new Date().toISOString().slice(0, 10)}
                onChange={(e) => setBookingDate(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-300 bg-white p-2.5 text-[12.5px] text-slate-800 outline-none focus:border-[#0078d4] focus:ring-1 focus:ring-[#0078d4] shadow-sm"
              />
            </div>

            <div>
              <label className="text-[10.5px] font-bold text-slate-500 uppercase">Reason for Visit / Health Concern</label>
              <textarea
                rows={3}
                value={bookingReason}
                onChange={(e) => setBookingReason(e.target.value)}
                placeholder="Describe how you are feeling or the purpose of your check-up..."
                className="mt-1 w-full rounded-xl border border-slate-300 bg-white p-2.5 text-[12.5px] text-slate-800 placeholder:text-slate-400 outline-none focus:border-[#0078d4] focus:ring-1 focus:ring-[#0078d4] shadow-sm resize-none"
              />
            </div>

            <div className="flex gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowBookingModal(false)}
                className="flex-1 py-2 rounded-lg bg-slate-100 text-[12px] font-bold text-slate-600 hover:bg-slate-200"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={findingSlots}
                className="flex-1 py-2 rounded-lg bg-[#0078d4] hover:bg-[#0a6ec2] text-white-force text-[12px] font-bold shadow-sm flex items-center justify-center gap-1.5"
              >
                {findingSlots ? <RefreshCw className="animate-spin" size={14} /> : <CalendarPlus size={14} />}
                {findingSlots ? "Finding Slots..." : "Find Available Slots"}
              </button>
            </div>
          </form>
        )}

        {/* MODAL STEP 2: Doctor Slots */}
        {bookingStep === "slots" && (
          <div className="space-y-3">
            <div className="flex items-center justify-between text-[11.5px]">
              <span className="font-bold text-slate-700">Available Slots on {bookingDate}</span>
              <button type="button" onClick={() => setBookingStep("form")} className="font-bold text-[#0078d4] hover:underline">
                ‹ Change Date
              </button>
            </div>

            {availableSlots.length === 0 ? (
              <div className="py-6 text-center text-slate-400 text-[12px] bg-slate-50 rounded-xl border border-dashed border-slate-200">
                No open doctor slots found on {bookingDate}.
              </div>
            ) : (
              <div className="space-y-2.5 max-h-64 overflow-y-auto pr-1">
                {doctorSlotGroups.map(({ doctor, slots }) => (
                  <div key={doctor.doctor_id} className="p-3 rounded-xl border border-slate-200 bg-white space-y-2 shadow-sm">
                    <div className="flex items-center justify-between">
                      <div>
                        <div className="font-bold text-[12px] text-slate-800">{doctor.doctor_name}</div>
                        <div className="text-[10px] text-slate-400">{doctor.specialty} · Room: {doctor.room || "OPD-04"} · Fee: ₹{doctor.opd_fee || 500}</div>
                      </div>
                      <Pill tone="#16a34a">Available</Pill>
                    </div>
                    {/* Horizontal left-to-right scrolling slot container */}
                    <div className="flex gap-1.5 overflow-x-auto pb-2 pt-1 border-t border-slate-100 scrollbar-thin">
                      {slots.map((s: any) => {
                        const isSelected = selectedSlot?.scheduled_start === s.scheduled_start && selectedSlot?.doctor_id === s.doctor_id;
                        const timeStr = new Date(s.scheduled_start).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
                        return (
                          <button
                            key={s.scheduled_start}
                            type="button"
                            onClick={() => setSelectedSlot(s)}
                            className={`shrink-0 py-1 px-2.5 rounded-lg text-[11px] font-bold border transition whitespace-nowrap ${isSelected ? "bg-[#0078d4] border-[#0078d4] text-white-force shadow-sm" : "border-slate-200 text-slate-700 bg-slate-50 hover:bg-white"
                              }`}
                          >
                            {timeStr}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            )}

            <div className="flex gap-2 pt-2">
              <button
                type="button"
                onClick={() => setBookingStep("form")}
                className="flex-1 py-2 rounded-lg bg-slate-100 text-[12px] font-bold text-slate-600"
              >
                ‹ Back
              </button>
              <button
                type="button"
                disabled={!selectedSlot}
                onClick={() => setBookingStep("confirm")}
                className="flex-1 py-2 rounded-lg bg-[#0078d4] hover:bg-[#0a6ec2] text-white-force text-[12px] font-bold disabled:opacity-50"
              >
                Review & Confirm ›
              </button>
            </div>
          </div>
        )}

        {/* MODAL STEP 3: Confirm & Pay */}
        {bookingStep === "confirm" && selectedSlot && (
          <div className="space-y-3 text-[12px]">
            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
              <div className="flex justify-between"><span className="text-slate-400">Doctor:</span> <b className="text-slate-800">{selectedSlot.doctor_name}</b></div>
              <div className="flex justify-between"><span className="text-slate-400">Specialty:</span> <b className="text-[#0078d4]">{selectedSlot.specialty}</b></div>
              <div className="flex justify-between"><span className="text-slate-400">Date & Time:</span> <b className="text-slate-800">{bookingDate} at {new Date(selectedSlot.scheduled_start).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</b></div>
              <div className="flex justify-between"><span className="text-slate-400">Consultation Fee:</span> <b className="text-emerald-600 font-extrabold">₹{selectedSlot.opd_fee || 500}</b></div>
            </div>

            <div className="flex gap-2 pt-2">
              <button
                type="button"
                onClick={() => setBookingStep("slots")}
                className="flex-1 py-2 rounded-lg bg-slate-100 text-[12px] font-bold text-slate-600"
              >
                ‹ Change Slot
              </button>
              <button
                type="button"
                disabled={bookingLoading}
                onClick={handleConfirmAndPay}
                className="flex-1 py-2 rounded-lg bg-[#0078d4] hover:bg-[#0a6ec2] text-white-force text-[12px] font-bold shadow-sm flex items-center justify-center gap-1.5"
              >
                {bookingLoading ? <RefreshCw className="animate-spin" size={14} /> : <CreditCard size={14} />}
                {bookingLoading ? "Booking..." : `Pay ₹${selectedSlot.opd_fee || 500} & Confirm`}
              </button>
            </div>
          </div>
        )}

        {/* MODAL STEP 4: Success */}
        {bookingStep === "success" && (
          <div className="p-4 rounded-xl bg-emerald-50 text-center space-y-2.5">
            <div className="grid h-10 w-10 place-items-center rounded-full bg-emerald-600 text-white-force mx-auto">
              <CheckCircle2 size={20} />
            </div>
            <h4 className="font-extrabold text-[14px] text-emerald-900">Consultation Booked!</h4>
            <p className="text-[12px] text-emerald-800">
              Confirmed for {bookingDate} with {selectedSlot?.doctor_name}.
            </p>
            <button
              type="button"
              onClick={() => {
                setShowBookingModal(false);
                resetBookingFlow();
                setTab("Appointments");
              }}
              className="w-full py-2 rounded-lg bg-[#0078d4] text-white-force font-bold text-[12px]"
            >
              View in Appointments ›
            </button>
          </div>
        )}
      </div>
    </div>
  )
}

{/* REPORT VIEWER MODAL */ }
{
  viewingReportModal && (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs">
      <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl space-y-4 max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
          <div className="flex items-center gap-2">
            <div className="grid h-8 w-8 place-items-center rounded-lg bg-blue-50 text-[#0078d4]">
              <FileText size={18} />
            </div>
            <div>
              <h3 className="text-[14.5px] font-extrabold text-slate-800">
                {viewingReportModal.test || viewingReportModal.name}
              </h3>
              <p className="text-[11px] text-slate-500">
                {viewingReportModal.panel || viewingReportModal.modality || "Diagnostic Report"} · {viewingReportModal.date || "Verified"}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setViewingReportModal(null)}
            className="text-slate-400 hover:text-slate-600 font-bold"
          >
            ✕
          </button>
        </div>

        <div className="space-y-3 text-[12.5px]">
          <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
            <div className="flex justify-between">
              <span className="text-slate-500 font-semibold">Test Name:</span>
              <span className="font-bold text-slate-800">{viewingReportModal.test || viewingReportModal.name}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500 font-semibold">Category / Panel:</span>
              <span className="font-semibold text-slate-700">{viewingReportModal.panel || viewingReportModal.modality || "Laboratory"}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500 font-semibold">Status:</span>
              <Pill tone="#16a34a">{viewingReportModal.status || "Completed"}</Pill>
            </div>
            {viewingReportModal.flag && viewingReportModal.flag !== "N" && (
              <div className="flex justify-between">
                <span className="text-slate-500 font-semibold">Abnormal Flag:</span>
                <span className="font-bold text-red-600">Flag {viewingReportModal.flag} (Out of normal range)</span>
              </div>
            )}
          </div>

          <div>
            <h5 className="font-bold text-[12px] text-slate-700 uppercase mb-1">Clinical Findings &amp; Values</h5>
            <div className="p-3 rounded-xl bg-blue-50/50 border border-blue-100 text-slate-800 font-medium">
              {viewingReportModal.value || viewingReportModal.finding || "Test completed and verified by laboratory technician."}
            </div>
          </div>

          {viewingReportModal.attachment_name && (
            <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <FileText size={16} />
                <span className="font-bold text-[12px]">{viewingReportModal.attachment_name}</span>
              </div>
              {viewingReportModal.attachment_uri && (
                <a
                  href={viewingReportModal.attachment_uri}
                  target="_blank"
                  rel="noreferrer"
                  className="px-3 py-1 rounded-lg bg-emerald-700 text-white-force font-bold text-[11px] hover:bg-emerald-800"
                >
                  Open File
                </a>
              )}
            </div>
          )}
        </div>

        <div className="flex gap-2 pt-2 border-t border-slate-100">
          <button
            type="button"
            onClick={() => setViewingReportModal(null)}
            className="flex-1 py-2 rounded-xl bg-slate-100 text-[12px] font-bold text-slate-600 hover:bg-slate-200"
          >
            Close
          </button>
          {viewingReportModal.attachment_uri && (
            <a
              href={viewingReportModal.attachment_uri}
              target="_blank"
              rel="noreferrer"
              className="flex-1 py-2 rounded-xl bg-[#0078d4] hover:bg-[#0a6ec2] text-white-force text-[12px] font-bold shadow-sm flex items-center justify-center gap-1.5"
            >
              <Download size={13} /> Download Report
            </a>
          )}
        </div>
      </div>
    </div>
  )
}
    </div >
  );
}
