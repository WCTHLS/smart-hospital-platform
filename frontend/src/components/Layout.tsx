import { NavLink, useLocation, useNavigate } from "react-router-dom";
import { ReactNode, useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  HeartPulse, MonitorDot, ShieldAlert, BellRing, Menu, PanelLeftClose,
  ChevronDown, LogOut, User, Users, UserPlus, FlaskConical, Scan, Pill, Syringe, Stethoscope,
  UserCog, Calendar, LayoutGrid, ClipboardList, Activity, AlertTriangle,
  BookOpen, HardDrive, FileText, MapPin, Building2, Bell, CheckSquare, MessageSquare,
  Settings, X
} from "lucide-react";

import { useJourney } from "../lib/store";
import { useRealtime, useRealtimeConnection, LiveEvent } from "../lib/realtime";
import { getOsSession, clearOsSession, osInitials } from "../features/os/osSession";
import { getPortalPatient, savePortalPatient, clearPortalPatient } from "../lib/patientAuth";
import { api } from "../lib/api";

const ADMIN_NAV = [
  { to: "/admin", label: "Admin Workspace", icon: ShieldAlert },
  { to: "/command", label: "Command Center", icon: MonitorDot },
];

const CARE_TEAM_NAV = [
  { to: "/care-team?tab=overview", label: "Care Team Overview", icon: UserCog, end: true },
  { to: "/care-team?tab=directory", label: "Staff Directory", icon: Users },
  { to: "/care-team?tab=timings", label: "Operating Timings", icon: Calendar },
];

const DOCTOR_WORKSPACE_NAV = [
  { to: "/command", label: "Command Center", icon: LayoutGrid },
  { to: "/triage", label: "Triage", icon: HeartPulse },
  { to: "/copilot", label: "Patients", icon: Users, end: true },
  { to: "/reception", label: "Reception", icon: ClipboardList },
  { to: "/care-team", label: "Care Team", icon: UserCog },
  { to: "/lab", label: "Labs", icon: FlaskConical },
  { to: "/radiology", label: "Radiology", icon: Scan },
  { to: "/pharmacy", label: "Pharmacy", icon: Pill },
  { to: "/inventory", label: "Inventory", icon: HardDrive },
  { to: "/oncology", label: "Oncology", icon: Activity },
];

function criticalText(e: LiveEvent): string {
  if (e.topic === "result.abnormal") return `Abnormal result · ${e.payload?.test ?? "lab"}`;
  if (e.topic === "triage.completed") return `Red-flag triage · ${e.payload?.specialty ?? ""}`;
  if (e.topic === "compliance.flagged") return "Compliance gap flagged";
  return e.topic;
}

function CriticalToast() {
  const lastCritical = useRealtime((s) => s.lastCritical);
  const [shown, setShown] = useState<LiveEvent | null>(null);
  useEffect(() => {
    if (!lastCritical) return;
    setShown(lastCritical);
    const t = setTimeout(() => setShown(null), 6000);
    return () => clearTimeout(t);
  }, [lastCritical?.ts]);
  return (
    <AnimatePresence>
      {shown && (
        <motion.div initial={{ opacity: 0, y: 20, x: 20 }} animate={{ opacity: 1, y: 0, x: 0 }}
          exit={{ opacity: 0, y: 20 }} className="alertbox fixed bottom-4 left-4 right-4 sm:bottom-6 sm:left-auto sm:right-6 z-50 flex items-center gap-2 sm:min-w-[260px]">
          <BellRing size={16} className="shrink-0" /> <span className="truncate"><b>Live alert:</b> {criticalText(shown)}</span>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

export default function Layout({ children }: { children: ReactNode }) {
  useRealtimeConnection();
  const journey = useJourney();
  const loc = useLocation();
  const nav = useNavigate();
  const nurseReadOnlyRef = useRef<HTMLDivElement | null>(null);
  const userDropdownRef = useRef<HTMLDivElement | null>(null);
  const [nurseGuardMsg, setNurseGuardMsg] = useState<string | null>(null);
  const connected = useRealtime((s) => s.connected);
  const [sidebarOpen, setSidebarOpen] = useState(() => window.matchMedia("(min-width: 1024px)").matches);
  const navigationButtonRef = useRef<HTMLButtonElement>(null);
  const [userDropdownOpen, setUserDropdownOpen] = useState(false);
  const [familyMembers, setFamilyMembers] = useState<any[]>([]);

  useEffect(() => {
    if (!userDropdownOpen) return;
    const onPointerDown = (e: MouseEvent) => {
      if (userDropdownRef.current && !userDropdownRef.current.contains(e.target as Node)) {
        setUserDropdownOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setUserDropdownOpen(false);
    };
    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [userDropdownOpen]);

  useEffect(() => {
    if (!sidebarOpen) return;
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key !== "Escape" || event.defaultPrevented || window.matchMedia("(min-width: 1024px)").matches) return;
      setSidebarOpen(false);
      navigationButtonRef.current?.focus();
    };
    document.addEventListener("keydown", closeOnEscape);
    return () => document.removeEventListener("keydown", closeOnEscape);
  }, [sidebarOpen]);

  const activeRole = journey.activeRole;
  const osSession = getOsSession();
  const portalPatient = getPortalPatient();

  useEffect(() => {
    if (portalPatient?.patient_id || portalPatient?.mobile) {
      api.familyProfiles(portalPatient?.patient_id, portalPatient?.mobile).then((res) => {
        if (res?.profiles) setFamilyMembers(res.profiles);
      }).catch(() => {});
    }
  }, [portalPatient?.patient_id, portalPatient?.mobile]);

  const isPatientRoute = loc.pathname.startsWith("/patient") || loc.pathname === "/portal";
  const isPatient = Boolean(portalPatient || isPatientRoute);
  const sessionRole = osSession?.role;
  const isDoctor = Boolean(!isPatientRoute && sessionRole === "DOCTOR");
  const isNurse = Boolean(!isPatientRoute && sessionRole === "NURSE");
  const isStrictNurse = Boolean(!isPatientRoute && sessionRole === "NURSE");
  const isNurseExternalReadOnly = Boolean(
    isStrictNurse && [
      "/copilot", "/reception", "/lab", "/radiology", "/pharmacy",
      "/inventory", "/oncology", "/care-team", "/admin", "/command",
    ].includes(loc.pathname)
  );
  const isLab = Boolean(!isPatientRoute && sessionRole === "LAB");
  const isPharmacy = Boolean(!isPatientRoute && sessionRole === "PHARMACIST");
  const isReception = Boolean(!isPatientRoute && sessionRole === "RECEPTIONIST");
  const isCareTeam = Boolean(!isPatientRoute && sessionRole === "CARE_TEAM");
  const isInventory = Boolean(!isPatientRoute && sessionRole === "INVENTORY");
  const isAdmin = Boolean(!isPatientRoute && (sessionRole === "ADMIN" || sessionRole === "OPS"));

  useEffect(() => {
    setNurseGuardMsg(null);
    if (!isNurseExternalReadOnly || !nurseReadOnlyRef.current) return;
    const applyReadOnly = () => {
      const root = nurseReadOnlyRef.current;
      if (!root) return;
      root.querySelectorAll("input, textarea, select").forEach((el) => {
        if (el.tagName === "SELECT") {
          const sel = el as HTMLSelectElement;
          const label = `${sel.getAttribute("aria-label") || ""} ${sel.closest("div")?.textContent || ""}`.toLowerCase();
          if (!label.includes("filter") && !label.includes("sort") && !sel.disabled) {
            sel.disabled = true;
            sel.classList.add("bg-slate-100", "cursor-not-allowed");
          }
          return;
        }
        const input = el as HTMLInputElement | HTMLTextAreaElement;
        const placeholder = (input.getAttribute("placeholder") || "").toLowerCase();
        const isSearch = input.type === "search" || placeholder.includes("search") || placeholder.includes("filter");
        if (!isSearch && !input.readOnly) {
          input.readOnly = true;
          input.classList.add("bg-slate-100", "cursor-not-allowed");
        }
      });
    };
    applyReadOnly();
    const timer = window.setInterval(applyReadOnly, 800);
    return () => window.clearInterval(timer);
  }, [isNurseExternalReadOnly, loc.pathname]);

  const hasSidebar = !loc.pathname.startsWith("/patient") &&
    !loc.pathname.startsWith("/login") &&
    Boolean(osSession) &&
    (
      (isAdmin && (loc.pathname === "/admin" || loc.pathname === "/command")) ||
      (isCareTeam && loc.pathname === "/care-team") ||
      ((isDoctor || isNurse) && [
        "/copilot", "/oncology", "/triage", "/lab", "/radiology", 
        "/pharmacy", "/reception", "/care-team", "/command", "/admin", "/inventory"
      ].includes(loc.pathname))
    );

  const currentUser = isPatientRoute
    ? (portalPatient ? {
        name: portalPatient.name,
        role: "Patient",
        initials: osInitials(portalPatient.name),
      } : null)
    : (osSession ? {
        name: osSession.name,
        role: osSession.roleLabel || osSession.role,
        initials: osInitials(osSession.name),
      } : portalPatient ? {
        name: portalPatient.name,
        role: "Patient",
        initials: osInitials(portalPatient.name),
      } : null);

  // Sync store activeRole with browser URL path
  useEffect(() => {
    const path = loc.pathname;
    if ((path === "/copilot" || path === "/oncology") && activeRole !== "doctor") {
      journey.setRole("doctor");
    } else if ((path === "/lab" || path === "/radiology") && activeRole !== "lab") {
      journey.setRole("lab");
    } else if (path === "/triage" && activeRole !== "nurse") {
      journey.setRole("nurse");
    } else if (path === "/reception" && activeRole !== "receptionist") {
      journey.setRole("receptionist");
    } else if (path === "/pharmacy" && activeRole !== "pharmacist") {
      journey.setRole("pharmacist");
    } else if ((path === "/command" || path === "/admin") && activeRole !== "admin") {
      journey.setRole("admin");
    } else if (path === "/care-team" && activeRole !== "care_team") {
      journey.setRole("care_team" as any);
    } else if (path === "/inventory" && activeRole !== ("inventory" as any)) {
      journey.setRole("inventory" as any);
    } else if (path.startsWith("/patient") && activeRole !== "patient") {
      journey.setRole("patient");
    }
  }, [loc.pathname, activeRole, journey]);

  const closeSidebarOnMobile = () => {
    if (window.innerWidth < 1024) setSidebarOpen(false);
  };

  const handleLogout = () => {
    if (isPatientRoute) {
      clearPortalPatient();
      journey.reset();
      setUserDropdownOpen(false);
      nav("/login?role=patient", { replace: true });
    } else {
      clearOsSession();
      clearPortalPatient();
      localStorage.removeItem("selected_doctor_id");
      localStorage.removeItem("selected_triage_staff_id");
      journey.reset();
      setUserDropdownOpen(false);
      nav("/login", { replace: true });
    }
  };

  const handleLogoClick = () => {
    if (isPatient) {
      nav("/patient");
    } else if (isDoctor) {
      nav("/copilot");
    } else if (isNurse) {
      nav("/triage");
    } else if (isLab) {
      nav("/lab");
    } else if (isPharmacy) {
      nav("/pharmacy");
    } else if (isReception) {
      nav("/reception");
    } else if (isCareTeam) {
      nav("/care-team");
    } else if (isInventory) {
      nav("/inventory");
    } else if (isAdmin) {
      nav("/admin");
    } else {
      nav("/login");
    }
  };


  const getHeaderTitle = () => {
    if (loc.pathname === "/care-team") return "Care Team Workspace";
    if (loc.pathname === "/copilot") return isStrictNurse ? "Patient Directory (Read-Only)" : "Doctor Workspace";
    if (loc.pathname === "/oncology") return "Oncology & Cancer Care";
    if (loc.pathname === "/triage") return "Triage Desk";
    if (loc.pathname === "/lab") return "Lab Workspace";
    if (loc.pathname === "/radiology") return "Radiology Command Center";
    if (loc.pathname === "/pharmacy") return "Pharmacy Desk";
    if (loc.pathname === "/reception") return "Admissions & Reception Desk";
    if (loc.pathname === "/inventory") return "Inventory Command Center";
    if (loc.pathname === "/admin") return "Admin Workspace";
    if (loc.pathname === "/command") return "Command Center";
    if (isPatient) return "Patient Dashboard";
    return "Smart Hospital Platform";
  };

  return (
    <div className="min-h-screen overflow-x-hidden bg-[#f8fafc]">
      <header className="fixed inset-x-0 top-0 z-30 flex h-16 items-center justify-between gap-2 border-b px-3 sm:gap-3 sm:px-5 lg:px-6"
        style={{
          borderColor: "var(--line)",
          backgroundImage: "var(--glass-highlight), var(--glass-sheen), linear-gradient(rgba(255,255,255,.85), rgba(255,255,255,.85))",
          backdropFilter: "blur(28px) saturate(180%)",
          boxShadow: "inset 0 -1px 0 rgba(20,33,61,.06)",
        }}>
        <div className="flex min-w-0 items-center gap-2 sm:gap-3">
          {hasSidebar && (
            <button
              type="button"
              onClick={() => setSidebarOpen((open) => !open)}
              className="grid h-9 w-9 shrink-0 place-items-center rounded-xl border text-[var(--muted)] transition hover:border-[var(--line2)] hover:bg-black/5 hover:text-[var(--ink)]"
              style={{ borderColor: "var(--glass-border)" }}
              aria-label={sidebarOpen ? "Close navigation" : "Open navigation"}
              ref={navigationButtonRef}
              aria-controls="staff-navigation"
              aria-expanded={sidebarOpen}
            >
              {sidebarOpen ? <PanelLeftClose size={18} /> : <Menu size={19} />}
            </button>
          )}

          <button type="button" className="flex min-w-0 items-center gap-2.5 text-left" onClick={handleLogoClick} aria-label="Hospital logo">
            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl"
              style={{ background: "linear-gradient(150deg,#3a96e0,#0078d4)", boxShadow: "0 6px 14px rgba(0,120,212,.24)" }}>
              <HeartPulse size={18} color="#ffffff" />
            </span>
            <span className="hidden min-[470px]:block">
              <span className="grad-text block text-base font-extrabold leading-tight">ClinIQ</span>
              <span className="block text-xs text-[var(--dim)]">Smart Hospital OS</span>
            </span>
          </button>

          <div className="ml-1 hidden min-w-0 truncate border-l border-[var(--line)] pl-3 text-xs uppercase tracking-[0.16em] text-[var(--dim)] xl:block">
            {getHeaderTitle()}
          </div>
        </div>

        <div className="flex min-w-0 items-center gap-2 sm:gap-3">
          <span className="flex shrink-0 items-center gap-1.5 text-xs font-bold sm:text-xs"
            style={{ color: connected ? "#15803d" : "#92400e" }}>
            <span className="inline-block h-2 w-2 rounded-full"
              style={{ background: connected ? "var(--mint)" : "var(--amber)", boxShadow: `0 0 8px ${connected ? "var(--mint)" : "var(--amber)"}` }} />
            <span className="hidden sm:inline">{connected ? "CONNECTED" : "CONNECTING"}</span>
          </span>

          {currentUser ? (
            <div className="relative" ref={userDropdownRef}>
              <button
                type="button"
                onClick={() => setUserDropdownOpen((o) => !o)}
                className="flex items-center gap-2 rounded-xl border border-black/[0.08] bg-white/90 px-2.5 py-1.5 text-left transition hover:bg-white shadow-sm"
              >
                <span className="grid h-7 w-7 place-items-center rounded-lg bg-[#0078d4] text-xs font-bold text-white shadow-sm">
                  {currentUser.initials}
                </span>
                <span className="hidden md:block">
                  <span className="block text-xs font-bold text-slate-800 leading-tight">{currentUser.name}</span>
                  <span className="block text-xs text-slate-400 leading-none">{currentUser.role}</span>
                </span>
                <ChevronDown size={14} className="text-slate-400" />
              </button>

              {userDropdownOpen && (
                <div className="absolute right-0 mt-2 w-64 rounded-2xl border border-black/[0.08] bg-white p-2 shadow-xl z-50 animate-in fade-in duration-150">
                  <div className="px-3 py-2 border-b border-slate-100">
                    <p className="text-sm font-bold text-slate-800 leading-tight">{currentUser.name}</p>
                    <p className="text-xs text-slate-500">{currentUser.role}</p>
                  </div>

                  {/* Family Profiles List for Patient */}
                  {isPatient && portalPatient && (
                    <div className="py-1.5 border-b border-slate-100">
                      <div className="px-3 py-1 text-xs font-extrabold uppercase tracking-wider text-slate-400 flex items-center justify-between">
                        <span className="flex items-center gap-1">
                          <Users size={12} className="text-[#0078d4]" />
                          <span>Profiles ({familyMembers.length || 1})</span>
                        </span>
                        {portalPatient.mobile && (
                          <span className="font-mono text-xs/none text-slate-400 font-semibold">
                            +91 {portalPatient.mobile}
                          </span>
                        )}
                      </div>
                      <div className="max-h-44 overflow-y-auto space-y-1 px-1 py-0.5">
                        {familyMembers.length > 0 ? (
                          familyMembers.map((fm) => {
                            const isCurrent = fm.patientId === portalPatient.patient_id;
                            return (
                              <button
                                key={fm.patientId}
                                type="button"
                                onClick={() => {
                                  if (isCurrent) return;
                                  savePortalPatient({
                                    patient_id: fm.patientId,
                                    name: fm.name,
                                    first_name: fm.first_name,
                                    last_name: fm.last_name,
                                    dob: fm.dob,
                                    gender: fm.gender,
                                    blood_group: fm.blood_group,
                                    address: fm.address,
                                    mobile: fm.mobile || portalPatient.mobile,
                                  });
                                  journey.set({ patientId: fm.patientId, patientName: fm.name });
                                  setUserDropdownOpen(false);
                                  window.location.reload();
                                }}
                                className={`flex w-full items-center justify-between rounded-xl px-2.5 py-1.5 text-left text-xs transition ${
                                  isCurrent
                                    ? "bg-sky-50 text-[#0078d4] font-bold border border-sky-200/80 shadow-2xs cursor-default"
                                    : "text-slate-700 hover:bg-slate-50 font-medium border border-transparent cursor-pointer"
                                }`}
                              >
                                <div className="flex items-center gap-2 min-w-0">
                                  <div className={`w-5 h-5 rounded-md text-xs/none font-bold grid place-items-center shrink-0 ${
                                    isCurrent ? "bg-[#0078d4] text-white" : "bg-slate-100 text-slate-600"
                                  }`}>
                                    {(fm.name || "PT").slice(0, 2).toUpperCase()}
                                  </div>
                                  <span className="truncate">{fm.name}</span>
                                </div>
                                {isCurrent ? (
                                  <span className="text-xs/none text-sky-700 bg-sky-100/90 px-1.5 py-0.5 rounded font-bold uppercase shrink-0">
                                    Active
                                  </span>
                                ) : (
                                  <span className="text-xs/none text-slate-400 font-mono shrink-0">
                                    {fm.mrn?.slice(-5) || "Switch"}
                                  </span>
                                )}
                              </button>
                            );
                          })
                        ) : (
                          <div className="px-3 py-1 text-xs text-slate-500 font-medium">
                            {portalPatient.name} (Active)
                          </div>
                        )}
                      </div>
                    </div>
                  )}

                  {isPatient && (
                    <button
                      type="button"
                      onClick={() => {
                        setUserDropdownOpen(false);
                        nav("/patient/login?action=add_family");
                      }}
                      className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-xs font-semibold text-emerald-700 hover:bg-emerald-50 transition"
                    >
                      <UserPlus size={14} /> + Add Family Member
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => {
                      setUserDropdownOpen(false);
                      nav(isPatient ? "/login?role=patient" : "/login");
                    }}
                    className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition"
                  >
                    <User size={14} /> Switch Role / Login
                  </button>
                  <button
                    type="button"
                    onClick={handleLogout}
                    className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-xs font-semibold text-rose-600 hover:bg-rose-50 transition"
                  >
                    <LogOut size={14} /> Sign Out
                  </button>
                </div>
              )}
            </div>
          ) : (
            <button
              type="button"
              onClick={() => nav(isPatient ? "/login?role=patient" : "/login")}
              className="flex items-center gap-1.5 rounded-xl bg-[#0078d4] px-3 py-1.5 text-sm font-semibold text-white shadow-sm transition hover:bg-[#106ebe]"
            >
              <User size={14} /> Sign In
            </button>
          )}
        </div>
      </header>

      {hasSidebar && sidebarOpen && (
        <button
          type="button"
          className="fixed inset-x-0 bottom-0 top-16 z-10 bg-black/55 lg:hidden"
          onClick={() => { setSidebarOpen(false); navigationButtonRef.current?.focus(); }}
          tabIndex={-1}
          aria-label="Close navigation"
        />
      )}

      {/* Sidebar (Clinical & Admin) */}
      {hasSidebar && (
        <aside id="staff-navigation" className={`fixed bottom-0 left-0 top-16 z-20 flex w-[236px] flex-col gap-1 p-4 transition-transform duration-200 ${sidebarOpen ? "visible translate-x-0" : "invisible -translate-x-full"}`}
          style={{
            borderRight: "1px solid var(--line)",
            backgroundImage: "var(--glass-highlight), var(--glass-sheen), linear-gradient(rgba(255,255,255,.55), rgba(255,255,255,.55))",
            backdropFilter: "blur(28px) saturate(180%)",
          }}>
          {(isDoctor || isNurse || loc.pathname === "/triage") ? (
            <div className="flex-1 overflow-y-auto pr-1 space-y-4 select-none scrollbar-thin text-left">
              <div>
                <div className="mb-2 px-3 text-xs font-bold uppercase tracking-wider text-slate-400">Workspace</div>
                <div className="space-y-0.5">
                  {DOCTOR_WORKSPACE_NAV.map((n) => {
                    const isActive = n.end 
                      ? loc.pathname === "/copilot" && !loc.search
                      : loc.pathname + loc.search === n.to || (n.to.includes("?view=") && loc.search === "?" + n.to.split("?")[1]);
                    return (
                      <NavLink
                        to={n.to}
                        key={n.to}
                        onClick={() => {
                          if (n.to === "/copilot") {
                            journey.reset();
                          }
                          closeSidebarOnMobile();
                        }}
                        className="flex items-center gap-2.5 rounded-xl px-3 py-1.5 text-sm font-bold transition"
                        style={{
                          color: isActive ? "#0078d4" : "var(--muted)",
                          background: isActive ? "rgba(0,120,212,.08)" : "transparent",
                          border: isActive ? "1px solid rgba(0,120,212,.15)" : "1px solid transparent",
                        }}
                      >
                        <n.icon size={15} className={isActive ? "text-[#0078d4]" : "text-slate-450"} />
                        <span className="truncate">{n.label}</span>
                      </NavLink>
                    );
                  })}
                </div>
              </div>
            </div>
          ) : isCareTeam ? (
            <div className="space-y-1">
              <div className="mb-2 px-3 text-xs font-bold uppercase tracking-wider text-slate-400">Care Team Portal</div>
              {CARE_TEAM_NAV.map((n) => {
                const isActive = n.end 
                  ? loc.pathname === n.to && !loc.search
                  : loc.pathname + loc.search === n.to || (n.to.includes("?tab=") && loc.search === "?" + n.to.split("?")[1]);
                return (
                  <NavLink
                    to={n.to}
                    key={n.to}
                    onClick={closeSidebarOnMobile}
                    className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-semibold transition"
                    style={{
                      color: isActive ? "#0078d4" : "var(--muted)",
                      background: isActive ? "rgba(0,120,212,.08)" : "transparent",
                      border: isActive ? "1px solid rgba(0,120,212,.15)" : "1px solid transparent",
                      boxShadow: isActive ? "0 0 14px rgba(0,120,212,.05)" : "none",
                    }}
                  >
                    <n.icon size={17} className={isActive ? "text-[#0078d4]" : "text-slate-400"} />
                    {n.label}
                  </NavLink>
                );
              })}
            </div>
          ) : (
            ADMIN_NAV.map((n) => (
              <NavLink to={n.to} key={n.to} onClick={closeSidebarOnMobile}
                className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-semibold transition"
                style={({ isActive }: any) => ({
                  color: isActive ? "#123a7a" : "var(--muted)",
                  background: isActive ? "linear-gradient(90deg, rgba(37,100,207,.14), rgba(26,79,180,.14))" : "transparent",
                  border: isActive ? "1px solid var(--line2)" : "1px solid transparent",
                  boxShadow: isActive ? "0 0 14px rgba(37,100,207,.12)" : "none",
                })}>
                <n.icon size={17} />
                {n.label}
              </NavLink>
            ))
          )}

          {currentUser && (
            <div className="mt-auto space-y-2">
              <button
                type="button"
                onClick={handleLogout}
                className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-sm font-semibold text-slate-500 hover:bg-slate-100 hover:text-slate-700 transition"
              >
                <LogOut size={15} />
                <span>Sign Out</span>
              </button>
            </div>
          )}
        </aside>
      )}

      {/* Main */}
      <div className={`min-w-0 pt-16 transition-[margin] duration-200 ${hasSidebar && sidebarOpen ? "lg:ml-[236px]" : "ml-0"}`}>
        <motion.main key={loc.pathname} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.25 }} className="mx-auto w-full min-w-0 max-w-[2560px] px-3 py-4 pb-6 sm:px-5 sm:py-5 lg:px-6 lg:py-6 2xl:px-8">
          {isNurseExternalReadOnly && (
            <div className="mb-4 rounded-xl border border-amber-200 bg-amber-50/90 px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs text-amber-900 shadow-2xs">
              <span className="flex items-center gap-2 font-bold">
                <ShieldAlert size={15} className="text-amber-600 shrink-0" />
                Nurse Read-Only View — Viewing live hospital data. Editing and form submissions are restricted to the Triage Desk.
              </span>
              <button
                type="button"
                onClick={() => nav("/triage")}
                className="rounded-lg bg-white border border-amber-300 px-3 py-1 font-extrabold text-amber-800 hover:bg-amber-100 transition"
              >
                Go to Triage Desk
              </button>
            </div>
          )}
          {nurseGuardMsg && (
            <div className="mb-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-2 text-xs font-bold text-rose-700">
              {nurseGuardMsg}
            </div>
          )}
          <div
            ref={nurseReadOnlyRef}
            onSubmitCapture={(e) => {
              if (!isNurseExternalReadOnly) return;
              e.preventDefault();
              e.stopPropagation();
              setNurseGuardMsg("Read-only access: Nurses can only edit and submit data in the Triage Desk.");
              window.setTimeout(() => setNurseGuardMsg(null), 3500);
            }}
            onClickCapture={(e) => {
              if (!isNurseExternalReadOnly) return;
              const target = e.target as HTMLElement | null;
              const btn = target?.closest?.("button") as HTMLButtonElement | null;
              if (!btn) return;
              const label = (btn.textContent || btn.getAttribute("aria-label") || "").trim();
              if (
                /^(save|submit|dispense|mark|release|reorder|check[\s-]?in|confirm|publish|upload|create|\+?\s*add|edit|delete|remove|cancel|pay|discharge|register|authorize|approve|update|adjust|book|start|complete|send|collect|clear|assign|order|generate|reset)\b/i.test(
                  label
                )
              ) {
                e.preventDefault();
                e.stopPropagation();
                setNurseGuardMsg("Read-only access: Nurses can only edit and submit data in the Triage Desk.");
                window.setTimeout(() => setNurseGuardMsg(null), 3500);
              }
            }}
          >
            {children}
          </div>
        </motion.main>
      </div>

      <CriticalToast />
    </div>
  );
}
