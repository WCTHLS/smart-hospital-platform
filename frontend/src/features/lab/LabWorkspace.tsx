import WorkspaceAssistant, { AssistantButton } from "../../components/WorkspaceAssistant";
import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { 
  FlaskConical, CheckCircle2, User, Play, Search, Send, BarChart2,
  FileText, Activity, AlertTriangle, CheckCircle, RefreshCw, XCircle
} from "lucide-react";
import { api } from "../../lib/api";
import { Card, Tag } from "../../components/ui";
import LabResultForm from "./components/LabResultForm";

export default function LabWorkspace() {
  const qc = useQueryClient();
  const [assistantOpen, setAssistantOpen] = useState(false);
  const [selectedOrder, setSelectedOrder] = useState<any | null>(null);
  const [activeSubTab, setActiveSubTab] = useState<string>("overview");
  const [copilotTab, setCopilotTab] = useState<"insights" | "tasks" | "ask">("insights");
  const [chatQuery, setChatQuery] = useState("");
  const [chatBusy, setChatBusy] = useState(false);
  const [chatHistory, setChatHistory] = useState<any[]>([]);

  const { data: orders, refetch } = useQuery({
    queryKey: ["lab-orders"],
    queryFn: api.labOrders,
    refetchInterval: 5000,
  });

  const [categoryFilter, setCategoryFilter] = useState<string>("ALL");

  // All diagnostic orders from the DB
  const allOrders = orders || [];
  const labOrders = allOrders.filter((o: any) => {
    if (categoryFilter === "ALL") return true;
    if (categoryFilter === "PATHOLOGY") return o.category !== "RADIOLOGY";
    if (categoryFilter === "RADIOLOGY") return o.category === "RADIOLOGY";
    return true;
  });

  const pending = labOrders.filter((o: any) => o.status === "CONFIRMED" || o.status === "CHECKED_IN");
  const collected = labOrders.filter((o: any) => o.status === "SAMPLE_COLLECTED");
  const completed = labOrders.filter((o: any) => o.status === "RESULTED");
  const abnormalCompleted = completed.filter((o: any) =>
    o.results?.some((r: any) => r.flag && r.flag !== "N")
  );
  const displayedOrders =
    activeSubTab === "pending"
      ? pending
      : activeSubTab === "collected"
      ? collected
      : activeSubTab === "completed"
      ? completed
      : labOrders;

  // Keep selected order in sync
  const liveSelectedOrder = selectedOrder
    ? orders?.find((o: any) => o.lab_order_id === selectedOrder.lab_order_id) || selectedOrder
    : null;

  // Handle chat submission via live AI backend
  const handleSendChat = async (e: React.FormEvent) => {
    e.preventDefault();
    const q = chatQuery.trim();
    if (!q || chatBusy) return;
    setChatHistory((prev) => [...prev, { sender: "user", text: q }]);
    setChatQuery("");
    setChatBusy(true);
    try {
      const res = await api.aiCopilot({
        message: q,
        role: "lab",
        encounter_id: liveSelectedOrder?.encounter_id || null,
        context_note: `Lab orders summary: Total=${labOrders.length}, Pending Collection=${pending.length}, Processing/Sample Collected=${collected.length}, Results Ready=${completed.length}, Abnormal Results=${abnormalCompleted.length}.`,
      });
      setChatHistory((prev) => [...prev, { sender: "copilot", text: res.reply }]);
    } catch (err: any) {
      setChatHistory((prev) => [...prev, { sender: "copilot", text: err?.message || "Lab assistant error." }]);
    } finally {
      setChatBusy(false);
    }
  };

  return (
    <div className="space-y-4 animate-in fade-in duration-200" >
      
      {/* Top Header Card */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-2 text-left">
        <div>
          <h2 className="text-base font-extrabold text-[#0c3b63]">Laboratory Dashboard</h2>
          <p className="text-xs text-slate-500 font-semibold">Real-time overview of laboratory diagnostics and clinical processing.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <AssistantButton title="Lab Copilot" onClick={() => setAssistantOpen(true)} />
          <span className="text-xs font-extrabold text-emerald-600 bg-emerald-500/10 px-2 py-0.5 rounded border border-emerald-500/20 flex items-center gap-1">
            <span className="inline-block h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
            Lab Status: Operational
          </span>
          <button onClick={() => refetch()} className="p-1 rounded hover:bg-slate-100 transition text-slate-400" title="Refresh data">
            <RefreshCw size={14} />
          </button>
        </div>
      </div>

      {/* KPI Cards computed strictly from DB orders */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 text-left">
        {[
          { label: "Total Orders", value: String(labOrders.length), change: "All active & completed", color: "#0078d4" },
          { label: "Pending Collection", value: String(pending.length), change: "Confirmed / Checked In", color: "#CA5010" },
          { label: "In Process", value: String(collected.length), change: "Sample collected", color: "#8764B8" },
          { label: "Results Ready", value: String(completed.length), change: `${abnormalCompleted.length} abnormal`, color: "#16a34a" },
        ].map((k) => (
          <div key={k.label} className="rounded-2xl border border-black/[0.07] bg-white relative overflow-hidden p-3.5 shadow-[0_2px_8px_rgba(0,0,0,0.01)]">
            <span className="absolute inset-y-0 left-0 w-1" style={{ backgroundColor: k.color }} />
            <div className="text-lg font-extrabold leading-none text-slate-800">{k.value}</div>
            <div className="mt-1 text-xs font-extrabold text-slate-500 uppercase tracking-wider">{k.label}</div>
            <div className="mt-2">
              <span className="text-xs/none text-slate-400 font-semibold">{k.change}</span>
            </div>
          </div>
        ))}
      </div>

      {/* Tabs Row (Real Queue Views) */}
      <div className="flex flex-wrap gap-1 border-b border-black/[0.06] pb-px">
        {[
          { id: "overview", label: `All Orders (${labOrders.length})` },
          { id: "pending", label: `Pending Collection (${pending.length})` },
          { id: "collected", label: `In Process (${collected.length})` },
          { id: "completed", label: `Results Ready (${completed.length})` },
        ].map((tab) => (
          <button
            key={tab.id}
            onClick={() => setActiveSubTab(tab.id)}
            className={`px-4 py-2 text-sm font-extrabold transition border-b-2 -mb-px ${
              activeSubTab === tab.id
                ? "border-[#0078d4] text-[#0078d4]"
                : "border-transparent text-slate-500 hover:text-slate-800"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Main Grid Layout */}
      <div className="grid min-w-0 grid-cols-1 gap-4 2xl:grid-cols-[minmax(0,1fr)_320px]">
        
        {/* Left Side: Workspace */}
        <div className="space-y-4 min-w-0">
          {activeSubTab === "overview" && (
            <div className="grid gap-4 md:grid-cols-2 text-left">
              <Card className="p-4 flex flex-col justify-between min-h-[160px]">
                <h4 className="text-sm font-extrabold text-[#0c3b63] mb-2">Order Breakdown</h4>
                <div className="grid grid-cols-3 gap-2 text-center">
                  <div className="rounded-xl bg-amber-50 border border-amber-200 p-2.5">
                    <div className="text-lg font-extrabold text-amber-700">{pending.length}</div>
                    <div className="text-xs font-bold text-amber-600">Pending Collection</div>
                  </div>
                  <div className="rounded-xl bg-violet-50 border border-violet-200 p-2.5">
                    <div className="text-lg font-extrabold text-violet-700">{collected.length}</div>
                    <div className="text-xs font-bold text-violet-600">Collected</div>
                  </div>
                  <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-2.5">
                    <div className="text-lg font-extrabold text-emerald-700">{completed.length}</div>
                    <div className="text-xs font-bold text-emerald-600">Resulted</div>
                  </div>
                </div>
              </Card>

              <Card className="p-4 flex flex-col justify-between min-h-[160px]">
                <h4 className="text-sm font-extrabold text-[#0c3b63] mb-2">Department Mix</h4>
                <div className="space-y-2 text-xs font-bold text-slate-600">
                  <div className="flex justify-between items-center">
                    <span>Pathology / Blood &amp; Urine</span>
                    <span className="text-slate-900">{allOrders.filter((o: any) => o.category !== "RADIOLOGY").length}</span>
                  </div>
                  <div className="flex justify-between items-center">
                    <span>Radiology / ECG / Imaging</span>
                    <span className="text-slate-900">{allOrders.filter((o: any) => o.category === "RADIOLOGY").length}</span>
                  </div>
                  <div className="flex justify-between items-center pt-1 border-t border-slate-100">
                    <span className="text-rose-600">Abnormal Finalized Results</span>
                    <span className="text-rose-600">{abnormalCompleted.length}</span>
                  </div>
                </div>
              </Card>
            </div>
          )}

              {/* Recent Samples Table */}
              <Card className="p-4 text-left shadow-[0_2px_10px_rgba(0,0,0,0.01)]">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2 mb-3 border-b border-black/[0.04]">
                  <div>
                    <h3 className="text-sm font-extrabold text-[#0c3b63]">Live Diagnostic Orders & Samples Queue</h3>
                    <p className="text-xs text-slate-400 font-semibold">Active investigations for hospital patients holding tokens & check-ins</p>
                  </div>
                  <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-xl text-xs font-extrabold">
                    {[
                      { id: "ALL", label: `All Orders (${allOrders.length})` },
                      { id: "PATHOLOGY", label: `Pathology & Blood (${allOrders.filter((o: any) => o.category !== "RADIOLOGY").length})` },
                      { id: "RADIOLOGY", label: `Radiology & Scans (${allOrders.filter((o: any) => o.category === "RADIOLOGY").length})` },
                    ].map((btn) => (
                      <button
                        key={btn.id}
                        type="button"
                        onClick={() => setCategoryFilter(btn.id)}
                        className={`px-2.5 py-1 rounded-lg transition ${
                          categoryFilter === btn.id
                            ? "bg-white text-[#0078d4] shadow-xs"
                            : "text-slate-500 hover:text-slate-800"
                        }`}
                      >
                        {btn.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="overflow-x-auto">
                  <table role="table" className="worklist-table w-full min-[1100px]:min-w-[650px] text-left text-xs">
                    <thead role="rowgroup">
                      <tr role="row" className="border-b border-black/[0.08] pb-2 text-xs font-extrabold uppercase tracking-wider text-slate-400">
                        <th role="columnheader" scope="col" className="pb-2 pr-3">Token & Sample ID</th>
                        <th role="columnheader" scope="col" className="pb-2 pr-3">Patient Name</th>
                        <th role="columnheader" scope="col" className="pb-2 pr-3">Test / Modality</th>
                        <th role="columnheader" scope="col" className="pb-2 pr-3">Department</th>
                        <th role="columnheader" scope="col" className="pb-2 pr-3">Slot / Ordered</th>
                        <th role="columnheader" scope="col" className="pb-2 pr-3">Status</th>
                        <th role="columnheader" scope="col" className="pb-2">Action</th>
                      </tr>
                    </thead>
                    <tbody role="rowgroup" className="divide-y divide-black/[0.04] font-semibold text-slate-700">
                      {displayedOrders.length === 0 ? (
                        <tr role="row">
                          <td role="cell" colSpan={7} className="py-8 text-center text-slate-400 italic">No diagnostic samples or orders in this view.</td>
                        </tr>
                      ) : (
                        displayedOrders.map((o: any) => {
                          const priority = o.test_name === "CRP" ? "Urgent" : (o.test_name === "CBC" || o.category === "CARDIOLOGY") ? "STAT" : "Routine";
                          const isSelected = selectedOrder?.lab_order_id === o.lab_order_id;
                          return (
                            <tr role="row"
                              key={o.lab_order_id} 
                              className={`hover:bg-slate-50/70 transition cursor-pointer ${isSelected ? "bg-[#0078d4]/5 text-[#0078d4]" : ""}`}
                              onClick={() => setSelectedOrder(o)}
                            >
                              <td role="cell" data-label="Sample" className="py-2.5 pr-3">
                                {o.token_number && (
                                  <span className="inline-flex items-center gap-1 rounded bg-[#0078d4]/10 text-[#0078d4] px-1.5 py-0.5 text-xs font-mono font-black border border-[#0078d4]/20 mr-1.5">
                                    Token {o.token_number}
                                  </span>
                                )}
                                <span className="font-mono text-xs text-slate-500">
                                  SMP-{o.lab_order_id.slice(-6).toUpperCase()}
                                </span>
                              </td>
                              <td role="cell" data-label="Patient" className="py-2.5 pr-3 font-extrabold text-slate-800">
                                <div className="text-sm">{o.patient_name || "Patient"}</div>
                                {o.ordered_by && <div className="text-xs text-slate-400 font-normal">By {o.ordered_by}</div>}
                              </td>
                              <td role="cell" data-label="Test" className="py-2.5 pr-3">
                                <div className="font-extrabold text-slate-850">{o.test_name || o.test || "Investigation"}</div>
                              </td>
                              <td role="cell" data-label="Department" className="py-2.5 pr-3">
                                <span className={`px-2 py-0.5 rounded text-xs/none font-extrabold uppercase tracking-wider border ${
                                  o.category === "RADIOLOGY" ? "bg-purple-50 text-purple-700 border-purple-200" :
                                  o.category === "CARDIOLOGY" ? "bg-red-50 text-red-700 border-red-200" :
                                  "bg-sky-50 text-sky-700 border-sky-200"
                                }`}>
                                  {o.category || "PATHOLOGY"}
                                </span>
                              </td>
                              <td role="cell" data-label="Scheduled" className="py-2.5 pr-3 text-slate-500 font-semibold text-xs">
                                {o.booking_slot ? (
                                  <span className="font-bold text-[#0078d4]">{o.booking_date || "Today"} · {o.booking_slot}</span>
                                ) : (
                                  o.ordered_ts ? new Date(o.ordered_ts).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : "Walk-in"
                                )}
                              </td>
                              <td role="cell" data-label="Status" className="py-2.5 pr-3">
                                {o.status === "CHECKED_IN" && (
                                  <span className="text-emerald-700 bg-emerald-50 border border-emerald-300 px-2 py-0.5 rounded text-xs font-black inline-flex items-center gap-1">
                                    <span className="inline-block h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
                                    CHECKED IN
                                  </span>
                                )}
                                {o.status === "CONFIRMED" && <span className="text-amber-700 bg-amber-50 border border-amber-200 px-2 py-0.5 rounded text-xs font-bold">PENDING SAMPLE</span>}
                                {o.status === "SAMPLE_COLLECTED" && <span className="text-[#0078d4] bg-blue-50 border border-blue-200 px-2 py-0.5 rounded text-xs font-bold">IN PROCESS</span>}
                                {o.status === "RESULTED" && <span className="text-teal-700 bg-teal-50 border border-teal-200 px-2 py-0.5 rounded text-xs font-bold">RESULTS READY</span>}
                              </td>
                              <td role="cell" className="py-2.5">
                                <button 
                                  onClick={(e) => { e.stopPropagation(); setSelectedOrder(o); }}
                                  className="px-2.5 py-1 bg-[#0078d4] hover:bg-[#106ebe] text-white-force rounded-lg font-bold text-xs inline-flex items-center gap-1 transition shadow-2xs"
                                >
                                  {o.status === "RESULTED" ? "Edit Report" : (o.category === "RADIOLOGY" ? "Upload Scan" : "Enter Results")}
                                </button>
                              </td>
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                </div>
              </Card>

              {/* Live Critical/Abnormal Results Summary Row */}
              {activeSubTab === "overview" && (
                <div className="grid gap-4 md:grid-cols-2 text-left">
                  <Card className="p-4 flex flex-col justify-between">
                    <h4 className="text-sm font-extrabold text-[#0c3b63] mb-2">Abnormal Results ({abnormalCompleted.length})</h4>
                    <div className="space-y-1.5 flex-1 overflow-y-auto max-h-[140px] pr-1 scrollbar-thin">
                      {abnormalCompleted.length === 0 ? (
                        <div className="text-xs text-slate-400 py-4 text-center italic">No abnormal results recorded in queue.</div>
                      ) : (
                        abnormalCompleted.slice(0, 6).map((c: any) => {
                          const firstAbn = c.results?.find((r: any) => r.flag && r.flag !== "N") || c.results?.[0];
                          return (
                            <div
                              key={c.lab_order_id}
                              onClick={() => setSelectedOrder(c)}
                              className="p-2 rounded-lg bg-rose-50 border border-rose-100 text-xs font-semibold text-slate-700 flex justify-between items-center gap-2 cursor-pointer hover:bg-rose-100/70 transition"
                            >
                              <div>
                                <b className="text-rose-700 block">{c.patient_name || "Patient"}</b>
                                <span className="text-slate-600">
                                  {c.test_name}: {firstAbn ? `${firstAbn.value || ""} ${firstAbn.unit || ""} [${firstAbn.flag}]` : "Abnormal"}
                                </span>
                              </div>
                              <span className="text-xs/none text-[#0078d4] font-bold shrink-0">View</span>
                            </div>
                          );
                        })
                      )}
                    </div>
                  </Card>

                  <Card className="p-4 flex flex-col justify-between">
                    <h4 className="text-sm font-extrabold text-[#0c3b63] mb-2">Sample Processing Progress</h4>
                    <div className="space-y-2 text-xs font-semibold text-slate-600">
                      <div className="flex justify-between"><span>Completion Rate</span><span className="font-bold text-emerald-700">{labOrders.length ? Math.round((completed.length / labOrders.length) * 100) : 0}%</span></div>
                      <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
                        <div className="h-full bg-emerald-500 transition-all" style={{ width: `${labOrders.length ? Math.round((completed.length / labOrders.length) * 100) : 0}%` }} />
                      </div>
                      <div className="text-xs text-slate-500 pt-1">
                        {pending.length} awaiting sample collection · {collected.length} awaiting technician result entry.
                      </div>
                    </div>
                  </Card>
                </div>
              )}

        </div>

        {/* Right Side: Live Lab Copilot */}
        <WorkspaceAssistant title="Lab Copilot" open={assistantOpen} onClose={() => setAssistantOpen(false)}>
          <Card className="p-3.5 text-left border border-black/[0.08] shadow-[0_2px_14px_rgba(0,0,0,0.02)] flex flex-col justify-between 2xl:min-h-[580px]">
            <div>
              {/* Copilot Header */}
              <div className="flex items-center gap-2 pb-2.5 border-b border-black/[0.04] mb-3">
                <span className="grid h-6 w-6 place-items-center rounded-lg bg-[#0078d4]/10 text-[#0078d4] shrink-0">
                  <Activity size={14} />
                </span>
                <div>
                  <h4 className="text-sm font-extrabold text-slate-800 leading-none flex items-center gap-1.5">
                    Lab Copilot <span className="rounded bg-emerald-100 px-1 py-0.2 text-xs/none font-extrabold text-emerald-700 uppercase">Live</span>
                  </h4>
                  <span className="text-xs/none text-slate-400 font-semibold block mt-0.5">LIS Intelligence Assistant</span>
                </div>
              </div>

              {/* Copilot Tabs */}
              <div className="grid grid-cols-3 gap-1 p-0.5 bg-slate-50 border border-black/[0.05] rounded-lg mb-3">
                {[
                  { id: "insights", label: "Insights" },
                  { id: "tasks", label: `Pending (${pending.length + collected.length})` },
                  { id: "ask", label: "Ask Copilot" }
                ].map((ct) => (
                  <button
                    key={ct.id}
                    onClick={() => setCopilotTab(ct.id as any)}
                    className={`py-1 text-xs font-extrabold rounded transition ${
                      copilotTab === ct.id
                        ? "bg-white text-slate-800 shadow-[0_1px_2px_rgba(0,0,0,0.05)] border border-black/[0.03]"
                        : "text-slate-500 hover:text-slate-800"
                    }`}
                  >
                    {ct.label}
                  </button>
                ))}
              </div>

              {/* Tab Contents */}
              {copilotTab === "insights" && (
                <div className="space-y-2.5">
                  <div className="p-2.5 rounded-xl border border-rose-500/15 bg-rose-500/5 text-xs font-semibold text-slate-700 relative pl-7 shadow-sm text-left">
                    <AlertTriangle size={14} className="text-rose-500 absolute left-2 top-2.5" />
                    <b className="text-rose-600 block text-xs mb-0.5">{abnormalCompleted.length} Abnormal Results</b>
                    <span className="text-xs text-slate-500">Out-of-range finalized results flagged for physician attention.</span>
                  </div>

                  <div className="p-2.5 rounded-xl border border-blue-500/15 bg-blue-500/5 text-xs font-semibold text-slate-700 relative pl-7 shadow-sm text-left">
                    <Activity size={14} className="text-blue-500 absolute left-2 top-2.5" />
                    <b className="text-[#0078d4] block text-xs mb-0.5">Active Queue Status</b>
                    <span className="text-xs text-slate-500">{pending.length} pending sample collection · {collected.length} collected awaiting result entry.</span>
                  </div>

                  {/* Recommended Actions */}
                  <div className="pt-2 border-t border-black/[0.04]">
                    <span className="text-xs font-extrabold text-slate-400 uppercase tracking-wider block mb-2">Quick Filters</span>
                    <div className="space-y-1.5 text-xs font-bold">
                      <button type="button" onClick={() => setActiveSubTab("pending")} className="w-full flex justify-between items-center p-2 rounded-lg border border-black/[0.04] bg-white hover:bg-slate-50 transition">
                        <span className="text-slate-700 flex items-center gap-1"><span className="h-1.5 w-1.5 rounded-full bg-amber-500" /> View Pending Samples</span>
                        <span className="text-xs/none text-[#0078d4]">{pending.length}</span>
                      </button>
                      <button type="button" onClick={() => setActiveSubTab("collected")} className="w-full flex justify-between items-center p-2 rounded-lg border border-black/[0.04] bg-white hover:bg-slate-50 transition">
                        <span className="text-slate-700 flex items-center gap-1"><span className="h-1.5 w-1.5 rounded-full bg-violet-500" /> Enter Collected Results</span>
                        <span className="text-xs/none text-[#0078d4]">{collected.length}</span>
                      </button>
                      <button type="button" onClick={() => setActiveSubTab("completed")} className="w-full flex justify-between items-center p-2 rounded-lg border border-black/[0.04] bg-white hover:bg-slate-50 transition">
                        <span className="text-slate-700 flex items-center gap-1"><span className="h-1.5 w-1.5 rounded-full bg-emerald-500" /> Completed Reports</span>
                        <span className="text-xs/none text-[#0078d4]">{completed.length}</span>
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {copilotTab === "tasks" && (
                <div className="space-y-2 text-xs font-bold text-slate-600">
                  {[...pending, ...collected].length === 0 ? (
                    <div className="text-center py-6 text-slate-400 font-normal italic">No pending lab tasks.</div>
                  ) : (
                    [...pending, ...collected].slice(0, 8).map((o: any) => (
                      <button
                        key={o.lab_order_id}
                        type="button"
                        onClick={() => setSelectedOrder(o)}
                        className="w-full text-left flex items-center justify-between gap-2 p-2 rounded-lg bg-slate-50 hover:bg-sky-50 border border-black/[0.04] transition"
                      >
                        <div className="min-w-0">
                          <div className="text-slate-800 truncate">{o.test_name}</div>
                          <div className="text-xs text-slate-400 font-normal truncate">{o.patient_name || "Patient"}</div>
                        </div>
                        <span className="text-xs/none text-[#0078d4] shrink-0">{o.status === "SAMPLE_COLLECTED" ? "Result" : "Collect"}</span>
                      </button>
                    ))
                  )}
                </div>
              )}

              {copilotTab === "ask" && (
                <div className="space-y-2">
                  <div className="h-[260px] overflow-y-auto border border-black/[0.05] rounded-xl bg-slate-50 p-2.5 space-y-2 text-xs font-semibold text-slate-700 scrollbar-thin">
                    {chatHistory.length === 0 ? (
                      <div className="text-center py-8 text-slate-400 font-normal">Ask Lab Copilot about pending orders, reference ranges, or abnormal results.</div>
                    ) : (
                      chatHistory.map((msg, i) => (
                        <div key={i} className={`p-2 rounded-xl text-left max-w-[85%] ${
                          msg.sender === "copilot"
                            ? "bg-white border border-black/[0.04] mr-auto"
                            : "bg-[#0078d4] text-white-force ml-auto"
                        }`}>
                          {msg.text}
                        </div>
                      ))
                    )}
                    {chatBusy && <div className="text-xs text-slate-400 italic">Thinking…</div>}
                  </div>
                  <form onSubmit={handleSendChat} className="flex gap-1.5 pt-1">
                    <input 
                      type="text" 
                      placeholder="Ask anything about the lab..." 
                      className="input text-xs flex-1"
                      value={chatQuery}
                      onChange={(e) => setChatQuery(e.target.value)}
                    />
                    <button type="submit" disabled={chatBusy} className="bg-[#0078d4] hover:bg-[#0078d4]/90 p-2 rounded-xl text-white-force shadow disabled:opacity-50">
                      <Send size={14} />
                    </button>
                  </form>
                </div>
              )}

            </div>

            {/* Quick Ask Suggestion block */}
            <div className="pt-3 border-t border-black/[0.04] text-xs space-y-1.5">
              <span className="font-extrabold text-slate-400 uppercase tracking-wider block">Quick Ask</span>
              <button
                type="button"
                onClick={() => { setCopilotTab("ask"); setChatQuery("Summarize abnormal and pending lab results today"); }}
                className="w-full text-left p-1.5 rounded-lg border border-black/[0.04] hover:bg-slate-50 transition text-slate-500 font-semibold truncate"
              >
                Summarize abnormal &amp; pending labs
              </button>
              <button
                type="button"
                onClick={() => { setCopilotTab("ask"); setChatQuery("Which orders need immediate sample collection?"); }}
                className="w-full text-left p-1.5 rounded-lg border border-black/[0.04] hover:bg-slate-50 transition text-slate-500 font-semibold truncate"
              >
                Show orders needing sample collection
              </button>
            </div>
          </Card>
        </WorkspaceAssistant>

      </div>

      {/* Result Entry Modal Dialog Overlay */}
      {liveSelectedOrder && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 animate-in fade-in duration-200" onClick={() => setSelectedOrder(null)}>
          <div 
            className="w-full max-w-lg bg-white rounded-2xl shadow-2xl overflow-hidden border border-black/15 flex flex-col text-slate-800 animate-in zoom-in-95 duration-200"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex-1 overflow-y-auto p-4 max-h-[85vh]">
              <LabResultForm
                selectedOrder={liveSelectedOrder}
                onClearSelection={() => setSelectedOrder(null)}
                onSubmitSuccess={() => {
                  setSelectedOrder(null);
                  refetch();
                  qc.invalidateQueries({ queryKey: ["lab"] });
                  qc.invalidateQueries({ queryKey: ["portal-p360"] });
                }}
              />
            </div>
            <div className="border-t border-black/10 px-5 py-3 bg-slate-50 text-right">
              <button 
                onClick={() => setSelectedOrder(null)}
                className="bg-white hover:bg-slate-100 border border-black/[0.08] text-slate-700 font-bold text-xs py-1.5 px-4 rounded-lg transition"
              >
                Close Editor
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}
