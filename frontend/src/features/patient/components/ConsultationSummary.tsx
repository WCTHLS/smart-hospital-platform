import { FileText } from "lucide-react";
import { Card } from "../../../components/ui";

interface ConsultationSummaryProps {
  encounterId: string;
  triage?: any;
  appointment?: any;
  notes?: string | null;      // General advice / consult notes
  note?: any;                 // Clinical SOAP note
}

export default function ConsultationSummary({ 
  encounterId, 
  triage, 
  appointment,
  notes,
  note 
}: ConsultationSummaryProps) {
  return (
    <Card className="space-y-3 animate-in fade-in duration-300">
      <h4 className="font-bold text-sm flex items-center gap-2" style={{ color: "#123a7a" }}>
        <FileText size={16} className="text-[var(--cyan)]" /> Doctor Consultation Summary
      </h4>
      {triage && (
        <div className="p-2.5 rounded-xl bg-sky-50 border border-sky-200 text-xs text-slate-800 space-y-1">
          <div><b>Reason for Visit:</b> {triage.chief_complaint || appointment?.reason || "Not recorded"}</div>
          {(triage.nurse_notes || triage.symptom_summary) && (
            <div><b>Nurse Triage Notes:</b> {triage.nurse_notes || triage.symptom_summary}</div>
          )}
        </div>
      )}
      
      {/* General Consultation Notes & Advice */}
      {notes && (
        <div className="space-y-2 text-sm">
          <div className="p-3 rounded-xl border border-slate-200 bg-slate-50">
            <div className="font-semibold text-slate-900 mb-1">Doctor's Advice &amp; Instructions:</div>
            <p className="text-slate-700 whitespace-pre-line">
              {notes}
            </p>
          </div>
        </div>
      )}

      {/* SOAP Clinical Note / Diagnosis */}
      {note?.status === "APPROVED" && note.final_text && (
        <div className="space-y-2 text-sm">
          <div className="p-3 rounded-xl border border-slate-200 bg-slate-50">
            <div className="font-semibold text-slate-900 mb-1">Diagnosis &amp; Assessment:</div>
            <p className="text-slate-700 whitespace-pre-line">
              {note.final_text}
            </p>
          </div>
        </div>
      )}

      {!notes && (!note || note.status !== "APPROVED") && (
        <div className="text-xs italic text-[var(--dim)]">Consultation note is being finalized by your doctor.</div>
      )}
    </Card>
  );
}
