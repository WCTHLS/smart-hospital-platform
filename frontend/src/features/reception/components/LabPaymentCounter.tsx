import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { RefreshCw, CheckCircle2 } from "lucide-react";
import { api } from "../../../lib/api";
import { Card, Empty } from "../../../components/ui";

export default function LabPaymentCounter() {
  const qc = useQueryClient();
  const [busyId, setBusyId] = useState<string | null>(null);
  const [paymentMethods, setPaymentMethods] = useState<Record<string, "CASH" | "UPI" | "CARD">>({});

  // Query pending lab orders
  const { data: orders, refetch, isFetching } = useQuery({
    queryKey: ["reception-lab-orders"],
    queryFn: api.labOrders,
    refetchInterval: 5000,
  });

  // Filter for created orders (pending payment)
  const pendingOrders = orders?.filter((o: any) => o.status === "CREATED") || [];

  const getPaymentMethod = (orderId: string) => {
    return paymentMethods[orderId] || "CASH";
  };

  const setPaymentMethod = (orderId: string, method: "CASH" | "UPI" | "CARD") => {
    setPaymentMethods((prev) => ({ ...prev, [orderId]: method }));
  };

  const handleConfirmPayment = async (orderId: string) => {
    const method = getPaymentMethod(orderId);
    try {
      setBusyId(orderId);
      await api.confirmLabOrder(orderId, method);
      refetch();
      // Invalidate queries so that lab portal and billing update as well
      qc.invalidateQueries({ queryKey: ["lab-orders"] });
      qc.invalidateQueries({ queryKey: ["reception-lab-orders"] });
    } catch (err: any) {
      alert(err.message || "Failed to confirm lab order payment");
    } finally {
      setBusyId(null);
    }
  };

  return (
    <Card className="h-full flex flex-col space-y-4">
      <div className="flex items-center justify-between border-b border-slate-200 pb-3">
        <div>
          <h3 className="text-sm font-extrabold text-slate-900">Lab Payments Counter</h3>
          <p className="text-[11px] text-slate-500">Collect Cash, UPI, or Card payment for pending doctor-ordered tests.</p>
        </div>
        <button
          onClick={() => refetch()}
          disabled={isFetching}
          className="p-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 transition text-slate-600 hover:text-slate-900 disabled:opacity-50"
          title="Refresh pending lab list"
        >
          <RefreshCw size={14} className={isFetching ? "animate-spin" : ""} />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto max-h-[500px] space-y-3 pr-1">
        {pendingOrders.length === 0 ? (
          <Empty>No pending lab order payments today.</Empty>
        ) : (
          pendingOrders.map((o: any) => {
            const isProcessing = busyId === o.lab_order_id;
            const currentMethod = getPaymentMethod(o.lab_order_id);
            const patientLabel = o.patient_name || "OPD Patient";
            const mrnOrId = o.patient_mrn
              ? `MRN: ${o.patient_mrn}`
              : typeof o.patient_id === "string" && o.patient_id
                ? `ID: ${o.patient_id.substring(0, 8)}`
                : "OPD Walk-In";

            return (
              <div
                key={o.lab_order_id}
                className="p-3 bg-slate-50/90 border border-slate-200 rounded-xl space-y-3 hover:border-cyan-300 transition animate-in fade-in duration-150"
              >
                {/* Patient / Test Name */}
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <span className="text-[10px] uppercase font-bold tracking-wider text-cyan-700 block truncate">
                      {patientLabel} · {mrnOrId}
                    </span>
                    <h4 className="text-xs font-bold text-slate-900 mt-0.5 break-words">
                      {o.test_name || "Diagnostic Panel"}
                    </h4>
                    {o.priority && (
                      <span className={`inline-block mt-1 px-1.5 py-0.5 text-[9px] font-bold rounded ${
                        o.priority === "STAT"
                          ? "bg-rose-100 text-rose-700 border border-rose-200"
                          : "bg-slate-200/80 text-slate-700"
                      }`}>
                        {o.priority} Priority
                      </span>
                    )}
                  </div>
                  <div className="text-right shrink-0">
                    <span className="text-xs font-extrabold text-slate-900">
                      {o.price != null ? `₹${Number(o.price).toFixed(0)}` : "₹—"}
                    </span>
                  </div>
                </div>

                {/* Payment Selector */}
                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 pt-2">
                  <div className="flex gap-1 bg-slate-200/70 p-0.5 rounded-lg border border-slate-200">
                    {(["CASH", "UPI", "CARD"] as const).map((m) => (
                      <button
                        key={m}
                        type="button"
                        onClick={() => setPaymentMethod(o.lab_order_id, m)}
                        className={`px-2 py-0.5 rounded text-[10px] font-extrabold transition ${
                          currentMethod === m
                            ? "bg-white text-slate-900 shadow-sm"
                            : "text-slate-600 hover:text-slate-900"
                        }`}
                      >
                        {m === "CASH" ? "Cash" : m === "UPI" ? "UPI" : "Card"}
                      </button>
                    ))}
                  </div>

                  <button
                    disabled={isProcessing}
                    onClick={() => handleConfirmPayment(o.lab_order_id)}
                    className="btn text-[10.5px] py-1 px-2.5 flex items-center gap-1 shrink-0 font-bold text-white"
                    style={{ background: "linear-gradient(135deg, var(--cyan), #14213d)", border: "none" }}
                  >
                    {isProcessing ? (
                      "Confirming..."
                    ) : (
                      <>
                        Collect {currentMethod} <CheckCircle2 size={12} />
                      </>
                    )}
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>
    </Card>
  );
}
