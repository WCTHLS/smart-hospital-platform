import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { CheckCircle2, AlertCircle, CreditCard } from "lucide-react";
import { api } from "../../../lib/api";
import { Card, Tag, Empty } from "../../../components/ui";

interface BillingDischargeProps {
  encounterId: string;
  onDischarged?: () => void;
  onBack?: () => void;
}

export default function BillingDischarge({ 
  encounterId, 
  onDischarged, 
  onBack 
}: BillingDischargeProps) {
  const qc = useQueryClient();
  const { data: inv, refetch: refetchInvoice } = useQuery({ 
    queryKey: ["invoice", encounterId], 
    queryFn: () => api.invoice(encounterId) 
  });
  const [busy, setBusy] = useState(false);
  const [payBusy, setPayBusy] = useState(false);
  const [payMethod, setPayMethod] = useState<"CASH" | "UPI" | "CARD">("UPI");
  const [payError, setPayError] = useState<string | null>(null);
  const [discharge, setDischarge] = useState<any>(null);

  async function doPayBalance() {
    if (!inv?.invoice_id) return;
    setPayBusy(true);
    setPayError(null);
    try {
      await api.pay(inv.invoice_id, payMethod);
      await refetchInvoice();
      qc.invalidateQueries({ queryKey: ["invoice", encounterId] });
    } catch (err: any) {
      setPayError(err?.message || "Payment recording failed.");
    } finally {
      setPayBusy(false);
    }
  }

  async function doDischarge() {
    setBusy(true);
    try { 
      const res = await api.discharge(encounterId);
      setDischarge(res); 
      if (onDischarged) onDischarged();
    }
    catch (err: any) {
      alert(err?.message || "Failed to discharge patient.");
    }
    finally { 
      setBusy(false); 
    }
  }

  return (
    <div className="grid gap-3 lg:grid-cols-2 animate-in fade-in duration-300">
      <Card>
        <h4 className="mb-2 font-bold text-slate-100" style={{ color: "#123a7a" }}>Invoice</h4>
        {!inv ? <Empty>Loading…</Empty> : (
          <>
            {inv.lines.map((l: any, i: number) => (
              <div key={i} className="kv"><span>{l.description}</span><b>₹{l.amount.toFixed(0)}</b></div>
            ))}
            {inv.insurance_adj > 0 && <div className="kv"><span>Insurance adjustment</span><b style={{ color: "var(--mint)" }}>−₹{inv.insurance_adj.toFixed(0)}</b></div>}
            <div className="kv text-base"><span>Balance</span><b className="grad-text">₹{inv.balance.toFixed(0)}</b></div>
            <div className="mt-1"><Tag tone={inv.status === "PAID" || inv.balance <= 0 ? "green" : "amber"}>{inv.status}</Tag></div>
            {inv.status === "PAID" || inv.balance <= 0 ? (
              <div className="mt-3.5 p-3 rounded-xl border border-emerald-500/25 bg-emerald-50 text-emerald-800 text-xs font-semibold flex flex-col gap-1">
                <div className="flex items-center gap-1.5 font-bold text-emerald-700">
                  <CheckCircle2 size={14} className="text-emerald-600" /> PAID IN FULL
                </div>
                <div className="text-[11px] text-slate-600 mt-0.5">All consultation & diagnostic charges are settled.</div>
              </div>
            ) : (
              <div className="mt-3.5 p-3 rounded-xl border border-amber-300 bg-amber-50/70 text-xs space-y-2.5">
                <div className="flex items-center gap-1.5 font-bold text-amber-800">
                  <AlertCircle size={14} className="text-amber-600" /> Balance Due: ₹{inv.balance.toFixed(0)}
                </div>
                {payError && (
                  <div className="text-[11px] font-semibold text-rose-700">{payError}</div>
                )}
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex gap-1 bg-white p-0.5 rounded-lg border border-amber-200">
                    {(["CASH", "UPI", "CARD"] as const).map((m) => (
                      <button
                        key={m}
                        type="button"
                        onClick={() => setPayMethod(m)}
                        className={`px-2 py-1 rounded text-[11px] font-bold transition ${
                          payMethod === m
                            ? "bg-slate-900 text-white"
                            : "text-slate-600 hover:text-slate-900"
                        }`}
                      >
                        {m}
                      </button>
                    ))}
                  </div>
                  <button
                    type="button"
                    disabled={payBusy || !inv.invoice_id}
                    onClick={doPayBalance}
                    className="btn text-xs py-1.5 px-3 flex items-center gap-1.5"
                  >
                    <CreditCard size={13} />
                    {payBusy ? "Recording..." : `Record ${payMethod} Payment`}
                  </button>
                </div>
              </div>
            )}
          </>
        )}
      </Card>

      <Card>
        <h4 className="mb-2 font-bold text-slate-100" style={{ color: "#123a7a" }}>Discharge</h4>
        {!discharge ? (
          <>
            <p className="text-[13px]" style={{ color: "var(--muted)" }}>Documentation completeness is checked before closure, then the discharge bundle is pushed to the ABDM PHR.</p>
            <button className="btn mt-3 w-full" disabled={busy} onClick={doDischarge}>Complete &amp; Discharge</button>
          </>
        ) : (
          <div className="space-y-2">
            {discharge.compliance.result.complete ? (
              <div className="flex items-center gap-2 text-emerald-400" style={{ color: "var(--mint)" }}><CheckCircle2 size={16} /> Compliance complete — no gaps.</div>
            ) : (
              <div className="alertbox">Open gaps: {discharge.compliance.result.gaps.map((g: any) => g.area).join(", ")}</div>
            )}
            <div className="holo text-[12.5px] text-slate-800">
              <div className="mb-1"><b>Diagnosis:</b> {discharge.discharge_summary.diagnosis?.map((d: any) => d.label || d.code || d).join(", ") || "—"}</div>
              <div className="mb-1"><b>Medications:</b> {discharge.discharge_summary.medications?.join("; ") || "—"}</div>
              <div className="mb-1"><b>Tests Ordered:</b> {discharge.discharge_summary.tests?.join(", ") || "—"}</div>
              <div><b>Follow-up:</b> {discharge.discharge_summary.follow_up}</div>
            </div>
            <div className="text-[11.5px]" style={{ color: "var(--dim)" }}>PHR: {discharge.discharge_summary.phr_uri}</div>
            <Tag tone="green">DISCHARGED</Tag>
            
            <button 
              onClick={onBack}
              className="btn w-full mt-4"
              style={{ background: "linear-gradient(135deg, var(--cyan), #14213d)", color: "white", border: "none" }}
            >
              Close Visit &amp; Return to Queue
            </button>
          </div>
        )}
      </Card>
    </div>
  );
}
