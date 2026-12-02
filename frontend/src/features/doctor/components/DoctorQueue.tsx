import { useEffect, useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import { Stethoscope, User, ShieldAlert, Users, MapPin, ArrowRight, Search, FileClock, Eye } from "lucide-react";
import { api, ApiError } from "../../../lib/api";
import { Card, Tag, Empty } from "../../../components/ui";
import { getOsSession, osInitials } from "../../os/osSession";

type QueueTab = "first" | "reconsult" | "completed";

const doctorQueueTabs: { id: QueueTab; label: string }[] = [
  { id: "first", label: "First consult" },
  { id: "reconsult", label: "Report review" },
  { id: "completed", label: "Completed" },
];

function visitQueueTab(visit: { status?: string; is_reconsult?: boolean }): QueueTab {
  const status = visit.status?.toUpperCase();
  if (status === "COMPLETED" || status === "DISCHARGED") return "completed";
  return visit.is_reconsult ? "reconsult" : "first";
}

interface DoctorQueueProps {
  onSelectPatient: (enc: any) => void;
}

export default function DoctorQueue({ onSelectPatient }: DoctorQueueProps) {
  const qc = useQueryClient();
  const navigate = useNavigate();
  const osSession = getOsSession();
  const isDoctorRole = osSession?.role === "DOCTOR";
  const isReadOnlyRole = Boolean(osSession?.role && !isDoctorRole);

  const [selectedDoctorId, setSelectedDoctorId] = useState<string>(() => {
    return isDoctorRole ? (localStorage.getItem("selected_doctor_id") || "") : "";
  });
  const [queueTab, setQueueTab] = useState<QueueTab>("first");
  const [searchQuery, setSearchQuery] = useState("");
  const [doctorSearchQuery, setDoctorSearchQuery] = useState("");
  const [docAvailable, setDocAvailable] = useState<boolean>(true);

  const { data: doctors } = useQuery({
    queryKey: ["doctors"],
    queryFn: api.doctors,
  });

  const { data: queue, error: queueError, isLoading: loadingQueue, refetch: refetchQueue } = useQuery({
    queryKey: ["doctor-queue", selectedDoctorId],
    queryFn: () => api.doctorEncounters(selectedDoctorId),
    enabled: !!selectedDoctorId && isDoctorRole,
    refetchInterval: 5000,
    retry: false,
  });

  // Read-only hospital directory feeds for Nurse / non-Doctor staff
  const { data: pendingTriage } = useQuery({
    queryKey: ["triage-pending-dir"],
    queryFn: api.pendingTriageEncounters,
    enabled: isReadOnlyRole,
    refetchInterval: 5000,
  });
  const { data: recentTriage } = useQuery({
    queryKey: ["triage-recent-dir"],
    queryFn: api.recentTriageEncounters,
    enabled: isReadOnlyRole,
    refetchInterval: 5000,
  });
  const { data: activeEncounters } = useQuery({
    queryKey: ["active-encounters-dir"],
    queryFn: api.activeEncounters,
    enabled: isReadOnlyRole,
    refetchInterval: 5000,
  });

  const directoryPatients = useMemo(() => {
    if (!isReadOnlyRole) return [];
    const byId = new Map<string, any>();

    const addOrMerge = (enc: any, pendingFlag?: boolean) => {
      if (!enc?.encounter_id) return;
      const docMatch = doctors?.find((d: any) => d.doctor_id === enc.doctor_id);
      const existing = byId.get(enc.encounter_id);
      const normalized = {
        ...enc,
        isPending: pendingFlag ?? existing?.isPending ?? (enc.status === "CHECKED_IN"),
        patient: enc.patient || {
          patient_id: enc.patient_id,
          name: enc.patient_name || "Patient",
          mrn: enc.patient_mrn || "",
          age: enc.patient_age,
          gender: enc.patient_gender || "—",
          mobile: enc.patient_mobile || "—",
        },
        _doctorName: enc._doctorName || docMatch?.name || null,
      };
      byId.set(enc.encounter_id, existing ? { ...normalized, ...existing, patient: existing.patient?.name ? existing.patient : normalized.patient } : normalized);
    };

    pendingTriage?.forEach((e: any) => addOrMerge(e, true));
    recentTriage?.forEach((e: any) => addOrMerge(e, false));
    activeEncounters?.forEach((e: any) => addOrMerge(e, e.status === "CHECKED_IN"));

    return Array.from(byId.values());
  }, [isReadOnlyRole, pendingTriage, recentTriage, activeEncounters, doctors]);

  const visitsByTab = useMemo(() => {
    const groups: Record<QueueTab, NonNullable<typeof queue>> = { first: [], reconsult: [], completed: [] };
    for (const visit of queue ?? []) groups[visitQueueTab(visit)].push(visit);
    return groups;
  }, [queue]);
  const reportReviewCount = visitsByTab.reconsult.length;
  const isMissingDoctor = queueError instanceof ApiError && queueError.status === 404;

  useEffect(() => {
    if (isDoctorRole && !selectedDoctorId) {
      navigate("/login", { replace: true });
    }
  }, [isDoctorRole, selectedDoctorId, navigate]);

  const activeDoc = isDoctorRole ? doctors?.find((d: any) => d.doctor_id === selectedDoctorId) : null;
  const isUnlocked = isReadOnlyRole || Boolean(selectedDoctorId);

  // Initialize doctor availability local state
  useQuery({
    queryKey: ["active-doc-status", selectedDoctorId],
    queryFn: async () => {
      if (!selectedDoctorId) return null;
      const doc = doctors?.find((d: any) => d.doctor_id === selectedDoctorId);
      if (doc) {
        setDocAvailable(doc.available);
      }
      return doc;
    },
    enabled: !!doctors && !!selectedDoctorId,
  });

  const handleToggleAvailability = async () => {
    if (!selectedDoctorId) return;
    const nextVal = !docAvailable;
    setDocAvailable(nextVal);
    try {
      await api.updateDoctorAvailability(selectedDoctorId, nextVal);
      qc.invalidateQueries({ queryKey: ["doctors"] });
    } catch (err) {
      console.error(err);
      setDocAvailable(!nextVal); // Revert on failure
    }
  };

  const handleSelectDoctor = (id: string) => {
    setSelectedDoctorId(id);
    localStorage.setItem("selected_doctor_id", id);
  };

  const handleLogoutDoctor = () => {
    setSelectedDoctorId("");
    localStorage.removeItem("selected_doctor_id");
  };

  const renderQueueRow = (title: string, encounters: any[], emptyMessage: string) => (
    <section className="glass space-y-3 p-4">
      <div className="flex items-center justify-between gap-3">
        <h4 className="text-sm font-extrabold text-slate-900">{title}</h4>
        <Tag tone={encounters.length ? "blue" : "gray"}>{encounters.length}</Tag>
      </div>

      {encounters.length === 0 ? (
        <Empty>{emptyMessage}</Empty>
      ) : (
        <div className="flex snap-x snap-mandatory gap-3 overflow-x-auto pb-3 sm:grid sm:snap-none sm:grid-cols-2 sm:overflow-visible sm:pb-0 xl:grid-cols-3 2xl:grid-cols-4">
          {encounters.map((enc: any) => {
            const isRedFlag = enc.triage?.red_flag;

            return (
              <Card
                key={enc.encounter_id}
                className={`hover-border relative flex w-[82vw] max-w-[320px] shrink-0 snap-start flex-col justify-between overflow-hidden transition sm:w-auto sm:max-w-none sm:min-w-0 sm:snap-none ${
                  isRedFlag ? "border-red-500/30" : ""
                }`}
                style={{ border: isRedFlag ? "1px solid rgba(239, 68, 68, 0.4)" : "" }}
              >
                {isRedFlag && <div className="absolute top-0 right-0 w-24 h-24 bg-red-500/10 rounded-full blur-2xl" />}

                <div className="space-y-2">
                  <div className="flex justify-between items-start">
                    <span className="text-xs font-bold uppercase tracking-wider text-[var(--dim)]">
                      Token: <b className="text-slate-900 font-extrabold text-base">{enc.token?.number || "—"}</b>
                    </span>
                    <div className="flex items-center gap-1.5">
                      {enc.triage?.acuity ? (
                        <Tag tone={["1", "2"].includes(String(enc.triage.acuity)) ? "red" : ["3"].includes(String(enc.triage.acuity)) ? "amber" : "green"}>
                          ESI-{enc.triage.acuity}
                        </Tag>
                      ) : (
                        <Tag tone="amber">Awaiting Triage</Tag>
                      )}
                      {isRedFlag && <Tag tone="red">RED FLAG</Tag>}
                    </div>
                  </div>

                  <div>
                    <h3 className="break-words text-base font-semibold text-slate-900">{enc.patient?.name || "Patient"}</h3>
                    <p className="text-xs" style={{ color: "var(--muted)" }}>
                      {enc.patient?.age} yrs · {enc.patient?.gender} · {enc.patient?.mobile}
                    </p>
                  </div>

                  <div className="holo p-2 text-xs whitespace-pre-line text-slate-600">
                    <b>Chief Complaint:</b><br />
                    {enc.triage?.chief_complaint || enc.reason || enc.patient_original_reason || "Reason not recorded."}
                  </div>

                  {enc.token?.room && (
                    <div className="flex flex-wrap items-center gap-1.5 text-xs text-slate-600">
                      <MapPin size={12} className="text-[var(--cyan)]" />
                      <span>{enc.token.room} ({enc.token.floor})</span>
                      {enc.token.eta_minutes != null && <span className="ml-auto">Est: ~{enc.token.eta_minutes}m</span>}
                    </div>
                  )}
                </div>

                <button
                  onClick={() => onSelectPatient({ ...enc, _doctorName: activeDoc?.name || null })}
                  className={`btn mt-4 min-h-11 w-full flex items-center justify-center gap-1.5 ${isRedFlag ? "r" : ""}`}
                >
                  Consult Patient <ArrowRight size={14} />
                </button>
              </Card>
            );
          })}
        </div>
      )}
    </section>
  );

  const renderSessionToolbar = () => {
    if (isReadOnlyRole) {
      return (
        <Card className="flex flex-col md:flex-row md:items-center justify-between gap-3 !py-2.5 !px-4 relative overflow-hidden animate-in fade-in duration-200 border border-sky-200/80 bg-sky-50/40">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-full bg-[#0078d4]/10 border border-[#0078d4]/25 flex items-center justify-center text-[#0078d4] font-extrabold text-xs">
              {osInitials(osSession?.name || "Staff")}
            </div>
            <div>
              <span className="text-sm font-extrabold text-slate-900">{osSession?.name || "Clinical Staff"}</span>
              <span className="text-xs text-slate-500 ml-2 font-semibold">
                {osSession?.roleLabel || osSession?.role || "Nurse"} · Hospital Patient Directory (Read-Only)
              </span>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white border border-sky-200 px-3 py-1 text-xs font-extrabold text-[#0078d4] shadow-2xs">
              <Eye size={12} /> Read-Only Access · Editing restricted to Triage
            </span>
          </div>
        </Card>
      );
    }

    if (!activeDoc || !isUnlocked) return null;
    const floor = String(activeDoc.floor ?? "").trim();
    return (
      <Card className="flex flex-wrap items-center justify-between gap-3 !border-slate-200 !bg-white !bg-none !p-3 !shadow-sm">
        <div className="flex min-w-0 items-center gap-2.5">
          <div aria-hidden="true" className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-blue-50 text-sm font-semibold text-[#005daa]">
            {activeDoc.name.split(" ").slice(-1)[0][0]}
          </div>
          <div>
            <p className="break-words text-sm font-semibold text-slate-900">{activeDoc.name}</p>
            <p className="break-words text-sm text-slate-600">{[activeDoc.specialty, activeDoc.room, /^\d+$/.test(floor) ? `Floor ${floor}` : floor].filter(Boolean).join(" · ")}</p>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={handleToggleAvailability}
            aria-pressed={docAvailable}
            aria-label="Available for consultations"
            className={`inline-flex min-h-11 items-center gap-2 rounded-lg border px-3 text-sm font-semibold ${
              docAvailable
                ? "border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100"
                : "border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100"
            }`}
          >
            <span className={`w-1.5 h-1.5 rounded-full ${docAvailable ? "bg-emerald-400 animate-pulse" : "bg-red-400"}`} />
            {docAvailable ? "Available" : "Off duty"}
          </button>
        </div>
      </Card>
    );
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      {isDoctorRole && isMissingDoctor ? (
        <Card className="text-center py-10 space-y-4 max-w-md mx-auto">
          <ShieldAlert size={48} className="mx-auto text-amber-500 mb-3" />
          <h3 className="font-bold text-base text-amber-400">Doctor Profile Not Found</h3>
          <p className="text-xs max-w-sm mx-auto mt-1 text-[var(--muted)]">
            Your session has expired or the database was recently re-seeded/reset.
          </p>
          <button
            onClick={() => {
              localStorage.removeItem("selected_doctor_id");
              setSelectedDoctorId("");
            }}
            className="btn mx-auto font-bold"
            style={{ background: "linear-gradient(135deg, var(--cyan), #14213d)", color: "white", border: "none" }}
          >
            Reset Session &amp; Login
          </button>
        </Card>
      ) : isDoctorRole && !isUnlocked ? (
        <div className="text-center py-12 flex flex-col items-center justify-center space-y-3">
          <span className="h-6 w-6 animate-spin rounded-full border-2 border-slate-350 border-t-[#0078d4]" />
          <p className="text-xs text-slate-400 font-bold">Redirecting to login portal...</p>
        </div>
      ) : (
        renderSessionToolbar()
      )}

      {/* Read-Only Hospital Patient Directory for Nurse / Non-Doctor Staff */}
      {isReadOnlyRole && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="grad-text-page text-lg font-extrabold flex items-center gap-2">
              <Users size={18} /> Hospital Patient Directory
            </h3>
            <span className="live">LIVE REFRESH</span>
          </div>

          <div className="flex flex-col gap-3">
            <div className="relative flex-1 w-full">
              <Search size={16} className="absolute left-3 top-2.5 text-[var(--muted)]" />
              <input
                type="text"
                placeholder="Search by patient name, MRN, token, or chief complaint…"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="input !pl-9 w-full"
                style={{ background: "var(--panel)", borderColor: "var(--glass-border)" }}
              />
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setQueueTab("first")}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition whitespace-nowrap ${
                  queueTab === "first" ? "bg-[#0078d4] text-white-force shadow-sm" : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                }`}
              >
                All Active ({directoryPatients.length})
              </button>
              <button
                type="button"
                onClick={() => setQueueTab("reconsult")}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition whitespace-nowrap ${
                  queueTab === "reconsult" ? "bg-amber-500 text-white-force shadow-sm" : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                }`}
              >
                Awaiting Triage ({directoryPatients.filter((e: any) => e.isPending).length})
              </button>
              <button
                type="button"
                onClick={() => setQueueTab("completed")}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition whitespace-nowrap ${
                  queueTab === "completed" ? "bg-emerald-600 text-white-force shadow-sm" : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                }`}
              >
                Triaged / In Care ({directoryPatients.filter((e: any) => !e.isPending).length})
              </button>
            </div>
          </div>

          {(() => {
            const tabFiltered = directoryPatients.filter((enc: any) => {
              if (queueTab === "reconsult") return enc.isPending;
              if (queueTab === "completed") return !enc.isPending;
              return true;
            });
            const q = searchQuery.toLowerCase();
            const filtered = tabFiltered.filter((enc: any) => {
              if (!q) return true;
              return (
                enc.patient?.name?.toLowerCase().includes(q) ||
                enc.patient?.mrn?.toLowerCase().includes(q) ||
                enc.token?.number?.toLowerCase().includes(q) ||
                enc.triage?.chief_complaint?.toLowerCase().includes(q) ||
                enc.reason?.toLowerCase().includes(q)
              );
            });

            if (filtered.length === 0) {
              return (
                <Empty>
                  {searchQuery ? `No patients match "${searchQuery}"` : "No active patients found in the directory."}
                </Empty>
              );
            }

            return (
              <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
                {filtered.map((enc: any) => {
                  const explicitLevel = enc.triage?.acuity_level || enc.triage?.acuity;
                  return (
                    <Card key={enc.encounter_id} className="hover-border relative overflow-hidden flex flex-col justify-between h-full transition">
                      <div className="space-y-2">
                        <div className="flex justify-between items-start gap-2">
                          <span className="text-xs font-bold uppercase tracking-wider text-[var(--dim)]">
                            {enc.token?.number ? (
                              <>Token: <b className="text-slate-900 font-extrabold text-base">{enc.token.number}</b></>
                            ) : (
                              <span className="text-slate-500">{enc.department || "OPD"}</span>
                            )}
                          </span>
                          <div className="flex flex-wrap gap-1 justify-end">
                            {explicitLevel ? (
                              <Tag tone={["1", "2"].includes(String(explicitLevel)) ? "red" : ["3"].includes(String(explicitLevel)) ? "amber" : "green"}>
                                ESI-{explicitLevel}
                              </Tag>
                            ) : (
                              <Tag tone="amber">{enc.isPending ? "Awaiting Triage" : (enc.status || "Active")}</Tag>
                            )}
                          </div>
                        </div>

                        <div>
                          <h4 className="text-base font-extrabold text-slate-900">{enc.patient?.name || "Patient"}</h4>
                          <p className="text-xs" style={{ color: "var(--muted)" }}>
                            {enc.patient?.age != null ? `${enc.patient.age} yrs` : "—"} · {enc.patient?.gender || "—"} {enc.patient?.mrn ? `· ${enc.patient.mrn}` : ""}
                          </p>
                        </div>

                        <div className="holo p-2 text-xs whitespace-pre-line text-slate-600">
                          <b>Chief Complaint:</b><br />
                          {enc.triage?.chief_complaint || enc.reason || enc.patient_original_reason || enc.notes || "Routine visit."}
                        </div>

                        {enc._doctorName && (
                          <div className="flex items-center gap-1.5 text-xs text-slate-500 font-semibold">
                            <Stethoscope size={12} className="text-[#0078d4]" />
                            <span>Assigned: {enc._doctorName}</span>
                          </div>
                        )}
                      </div>

                      <button
                        type="button"
                        onClick={() => onSelectPatient({ ...enc, _readOnly: true })}
                        className="btn mt-4 w-full flex items-center justify-center gap-1.5"
                      >
                        <Eye size={14} /> View Patient Chart <ArrowRight size={14} />
                      </button>
                    </Card>
                  );
                })}
              </div>
            );
          })()}
        </div>
      )}

      {/* Doctor patient queue */}
      {isDoctorRole && selectedDoctorId && !isMissingDoctor && (
        <section className="min-w-0 space-y-4" aria-labelledby="doctor-queue-heading">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 id="doctor-queue-heading" className="flex items-center gap-2 text-xl font-semibold text-slate-900">
              <Users size={19} className="text-[#005daa]" aria-hidden="true" /> Patient queue
            </h2>
            {!queueError && <span className="live mint">Live updates</span>}
          </div>

          <div className="min-w-0 space-y-3 rounded-xl border border-slate-200 bg-white p-3 sm:p-4">
            <div className="relative max-w-lg">
              <Search size={17} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" aria-hidden="true" />
              <input
                type="search"
                aria-label="Search patient queue"
                placeholder="Search by name, token, or complaint"
                value={searchQuery}
                onChange={(event) => setSearchQuery(event.target.value)}
                className="input min-h-11 !pl-10 text-base sm:text-sm"
              />
            </div>
            <div className="grid grid-cols-3 gap-1.5 sm:flex sm:flex-wrap sm:gap-2" role="group" aria-label="Queue views">
              {doctorQueueTabs.map(({ id, label }) => (
                <button
                  key={id}
                  type="button"
                  aria-pressed={queueTab === id}
                  onClick={() => setQueueTab(id)}
                  className={`min-h-11 min-w-0 rounded-lg border px-1 text-xs font-semibold sm:px-3 sm:text-sm ${queueTab === id
                    ? "border-[#005daa] bg-[#005daa] text-white"
                    : "border-slate-200 bg-slate-50 text-slate-700 hover:bg-blue-50"}`}
                >
                  {label} ({visitsByTab[id].length})
                </button>
              ))}
            </div>
            {reportReviewCount > 0 && !queueError && (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-blue-200 bg-blue-50 px-3 py-2">
                <p className="flex items-start gap-2 text-sm text-[#0a4476]" role="status">
                  <FileClock size={17} className="mt-0.5 shrink-0" aria-hidden="true" />
                  {reportReviewCount} {reportReviewCount === 1 ? "patient awaiting report review" : "patients awaiting report review"}
                </p>
                {queueTab !== "reconsult" && (
                  <button type="button" className="btn ghost min-h-11 !border-blue-300 text-sm" onClick={() => { setSearchQuery(""); setQueueTab("reconsult"); }}>
                    View report review <ArrowRight size={15} aria-hidden="true" />
                  </button>
                )}
              </div>
            )}
          </div>

          {loadingQueue ? (
            <Empty>Loading patient queue...</Empty>
          ) : queueError ? (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800" role="alert">
              <span>The patient queue could not be loaded.</span>
              <button type="button" className="btn ghost min-h-11" onClick={() => void refetchQueue()}>Try again</button>
            </div>
          ) : (() => {
              const tabFiltered = visitsByTab[queueTab];
              const searchLower = searchQuery.trim().toLowerCase();
              const filteredQueue = searchLower ? tabFiltered.filter((enc: any) => [
                enc.patient?.name, enc.token?.number, enc.triage?.chief_complaint, enc.reason, enc.patient_original_reason, enc.patient?.mobile,
              ].some((value) => String(value ?? "").toLowerCase().includes(searchLower))) : tabFiltered;

              if (filteredQueue.length === 0) {
                return (
                  <Empty>
                    {searchLower
                      ? `No patients match "${searchQuery}"`
                      : queueTab === "reconsult"
                      ? "No patients waiting for report review."
                      : queueTab === "completed"
                      ? "No completed consultations found."
                      : "No patients waiting in your queue."}
                  </Empty>
                );
              }

              return (
                <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
                  {filteredQueue.map((enc: any) => {
                    const visitTab = visitQueueTab(enc);
                    const isRedFlag = enc.triage?.red_flag;

                    return (
                      <Card
                        key={enc.encounter_id}
                        className={`relative flex h-full min-w-0 flex-col justify-between !border-slate-200 !bg-white !bg-none !shadow-sm transition ${
                          isRedFlag ? "border-red-500/30" : ""
                        }`}
                        style={{ border: isRedFlag ? "1px solid rgba(239, 68, 68, 0.4)" : "" }}
                      >
                        {isRedFlag && <div className="absolute top-0 right-0 w-24 h-24 bg-red-500/10 rounded-full blur-2xl" />}

                        <div className="space-y-2">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="text-xs font-bold uppercase tracking-wider text-[var(--dim)]">
                              Token: <b className="text-slate-900 font-extrabold text-base">{enc.token?.number || "—"}</b>
                            </span>
                            <div className="flex flex-wrap gap-1">
                              {enc.triage?.acuity && (
                                <Tag tone={["1", "2"].includes(String(enc.triage.acuity)) ? "red" : ["3"].includes(String(enc.triage.acuity)) ? "amber" : "green"}>
                                  ESI-{enc.triage.acuity}
                                </Tag>
                              )}
                              {visitTab === "reconsult" && <Tag tone="blue">Awaiting review</Tag>}
                              {visitTab === "completed" && <Tag tone="green">Completed</Tag>}
                              {(enc.channel === "VIDEO" || enc.appointment_type === "E_CONSULT") && (
                                <Tag tone="purple">VIDEO E-CONSULT</Tag>
                              )}
                              {isRedFlag && (
                                <Tag tone="red">RED FLAG</Tag>
                              )}
                            </div>
                          </div>

                          <div>
                            <h4 className="text-base font-extrabold text-slate-900">{enc.patient?.name}</h4>
                            <p className="mt-0.5 break-words text-sm text-slate-600">
                              {[enc.patient?.age != null ? `${enc.patient.age} yrs` : null, enc.patient?.gender, enc.patient?.mobile].filter(Boolean).join(" | ")}
                            </p>
                          </div>

                          <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-sm text-slate-700">
                            <h4 className="mb-1 font-semibold text-slate-900">Reason for visit</h4>
                            {enc.triage?.chief_complaint || enc.reason || enc.patient_original_reason || enc.notes || "Routine consultation."}
                          </div>

                          {enc.token?.room && (
                            <div className="flex items-center gap-1.5 text-xs text-[var(--dim)]">
                              <MapPin size={12} className="text-[var(--cyan)]" />
                              <span>{enc.token.room} ({enc.token.floor})</span>
                              {enc.token.eta_minutes != null && <span className="ml-auto">Est: ~{enc.token.eta_minutes}m</span>}
                            </div>
                          )}
                        </div>

                        <button
                          onClick={() => onSelectPatient({ ...enc, _doctorName: activeDoc?.name || null })}
                          className={`btn mt-4 min-h-11 w-full flex items-center justify-center gap-1.5 ${isRedFlag ? "r" : ""}`}
                        >
                          {visitTab === "completed" ? "Open completed visit" : visitTab === "reconsult" ? "Review reports" : "Consult patient"}
                          <ArrowRight size={15} aria-hidden="true" />
                        </button>
                      </Card>
                    );
                  })}
                </div>
              );
            })()}
        </section>
      )}
    </div>
  );
}
