"""AI utility routes — model status, standalone intake preview, compliance check."""
from __future__ import annotations

import os
import re
from datetime import datetime, timezone

from fastapi import APIRouter, Depends, File, HTTPException, UploadFile
from pydantic import BaseModel
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app import models
from app.ai import agents
from app.ai.gateway import gateway
from app.core.config import settings
from app.core.database import get_db
from app.schemas import IntakeRequest

router = APIRouter(prefix="/api/v1/ai", tags=["ai"])


@router.get("/status")
def ai_status() -> dict:
    available = gateway.available()
    model_name = gateway.active_model_name()
    
    # Determine the display message based on active keys
    if settings.openai_api_key:
        msg = "Azure OpenAI API connected."
    elif settings.gemini_api_key:
        msg = "Gemini API connected."
    elif settings.grok_api_key or settings.grok_api:
        msg = "xAI Grok API connected."
    else:
        msg = "Self-hosted LLM connected."

    return {
        "ai_enabled": settings.ai_enabled,
        "llm_available": available,
        "model": model_name if available else None,
        "mode": "llm" if available else "deterministic-fallback",
        "message": msg if available else "Running on the deterministic clinical engine (no GPU required).",
    }


@router.post("/intake")
def intake_preview(body: IntakeRequest) -> dict:
    """Standalone intake preview used by the patient chat before an encounter exists."""
    return agents.intake_agent(body.symptom_text, duration=body.duration)


def _extract_registration_fields(transcript: str) -> dict:
    """Pull structured new-patient-registration fields out of a free-form spoken transcript.
    Uses the LLM gateway when available (much more reliable for names/addresses/free text);
    falls back to a minimal, best-effort regex pass (mobile number + gender only) so the
    voice feature still does *something* useful when no LLM is configured."""
    today = datetime.now(timezone.utc).date().isoformat()
    if gateway.available():
        prompt = (
            f"Today's date is {today}. A hospital receptionist spoke the details below while "
            f"registering a new walk-in patient. Extract the details into ONLY a JSON object "
            f"with exactly these keys: first_name, last_name, mobile, dob, gender, blood_group, "
            f"address, allergies, reason.\n"
            f"Rules:\n"
            f"- dob must be \"YYYY-MM-DD\" or null. If only an age is stated (e.g. \"34 years old\"), "
            f"compute an approximate dob using today's date (month/day 01-01 if not given).\n"
            f"- mobile must be a 10-digit string or null.\n"
            f"- gender must be exactly \"MALE\", \"FEMALE\", \"OTHER\", or null.\n"
            f"- blood_group like \"O+\" or null if not mentioned.\n"
            f"- allergies is a short comma-separated string, or empty string if none mentioned.\n"
            f"- reason is the chief complaint / reason for the visit, or empty string if not mentioned.\n"
            f"- Use null for any field genuinely not present in the transcript — never invent details.\n\n"
            f"Transcript: \"{transcript}\""
        )
        parsed = gateway.generate_json(
            prompt, system="You are a precise medical-intake data extractor. Reply with JSON only, no prose, no markdown fences."
        )
        if isinstance(parsed, dict):
            return parsed

    fields: dict = {"reason": transcript}
    digits = re.sub(r"[^0-9]", "", transcript)
    for i in range(len(digits) - 9):
        candidate = digits[i : i + 10]
        if candidate[0] != "0":
            fields["mobile"] = candidate
            break
    lower = transcript.lower()
    if "female" in lower:
        fields["gender"] = "FEMALE"
    elif "male" in lower:
        fields["gender"] = "MALE"
    return fields


@router.post("/registration/voice-intake")
async def registration_voice_intake(audio: UploadFile = File(...)) -> dict:
    """Transcribe a short voice clip of a receptionist reading out a new patient's details
    (locally, via faster-whisper — no audio leaves this server) and, when an LLM is available,
    extract structured registration fields (name, mobile, dob, gender, blood group, address,
    allergies, reason for visit) so the New Patient Registration form can be auto-filled. Runs
    with no patient/encounter context since it's used BEFORE any patient record exists."""
    from app.ai import asr

    data = await audio.read()
    suffix = os.path.splitext(audio.filename or "")[1] or ".webm"
    try:
        result = asr.transcribe_audio(data, suffix=suffix)
    except RuntimeError as err:
        raise HTTPException(503, str(err))
    transcript = result.get("text", "")
    fields = _extract_registration_fields(transcript) if transcript.strip() else {}
    return {"transcript": transcript, "fields": fields}


@router.get("/encounters/{encounter_id}/compliance")
def encounter_compliance(encounter_id: str, db: Session = Depends(get_db)) -> dict:
    encounter = db.get(models.Encounter, encounter_id)
    if not encounter:
        raise HTTPException(404, "Encounter not found")
    notes = db.scalars(select(models.ClinicalNote).where(models.ClinicalNote.encounter_id == encounter_id)).all()
    approved = next((n for n in notes if n.status == "APPROVED"), None)
    vitals = db.scalar(select(models.Vitals).where(models.Vitals.encounter_id == encounter_id))
    consent = db.scalar(select(models.ConsentArtifact).where(models.ConsentArtifact.patient_id == encounter.patient_id)
                        .where(models.ConsentArtifact.status == "GRANTED"))
    rx = db.scalar(select(models.Prescription).where(models.Prescription.encounter_id == encounter_id))
    bundle = {
        "has_consent": consent is not None, "has_vitals": vitals is not None,
        "note_approved": approved is not None,
        "has_diagnosis": bool(approved and approved.icd10_codes),
        "has_prescription": rx is not None, "rx_approved": bool(rx and rx.status == "APPROVED"),
    }
    return agents.compliance_agent(bundle)


class TranslateRequest(BaseModel):
    text: str = ""
    target_language: str = "Hindi"


@router.post("/translate")
def translate_text(req: TranslateRequest) -> dict:
    return agents.translate_agent(req.text, req.target_language)


class CopilotRequest(BaseModel):
    message: str
    role: str = "doctor"
    patient_id: str | None = None
    encounter_id: str | None = None
    context_note: str | None = None


@router.post("/copilot")
def copilot_chat(req: CopilotRequest, db: Session = Depends(get_db)) -> dict:
    """Live patient-context or department-context clinical copilot."""
    msg = (req.message or "").strip()
    if not msg:
        raise HTTPException(400, "Message is required")

    role = (req.role or "doctor").lower()
    context_parts: list[str] = []

    enc = db.get(models.Encounter, req.encounter_id) if req.encounter_id else None
    pid = req.patient_id or (enc.patient_id if enc else None)
    patient = db.get(models.Patient, pid) if pid else None

    if patient:
        context_parts.append(
            f"Patient: {patient.full_name}, Age/Sex: {patient.age or 'N/A'}/{patient.gender or 'N/A'}, "
            f"Blood Group: {patient.blood_group or 'Not Recorded'}, MRN: {patient.mrn or 'N/A'}."
        )
        if not enc:
            enc = db.scalar(
                select(models.Encounter)
                .where(models.Encounter.patient_id == pid)
                .order_by(models.Encounter.arrival_ts.desc())
            )
        allergies = db.scalars(select(models.Allergy).where(models.Allergy.patient_id == pid)).all()
        if allergies:
            context_parts.append(
                "Allergies: " + ", ".join(f"{a.substance} ({a.severity or 'recorded'})" for a in allergies)
            )
        issues = db.scalars(select(models.PatientIssue).where(models.PatientIssue.patient_id == pid)).all()
        if issues:
            context_parts.append("Problems/Conditions: " + ", ".join(i.issue_name for i in issues))
        meds = db.scalars(select(models.PatientMedication).where(models.PatientMedication.patient_id == pid)).all()
        if meds:
            context_parts.append(
                "Recorded Medications: " + ", ".join(f"{m.drug_name} {m.dosage or ''}".strip() for m in meds)
            )
        rx_rows = db.scalars(
            select(models.Prescription)
            .where(models.Prescription.patient_id == pid)
            .order_by(models.Prescription.created_ts.desc())
            .limit(5)
        ).all()
        if rx_rows:
            rx_summaries = []
            for rx in rx_rows:
                items = [
                    f"{it.drug_name} {it.dose or ''} ({it.frequency or 'as directed'})".strip()
                    for it in (rx.items or [])
                ]
                if items:
                    st_label = "Pending Payment / Pickup" if (rx.status or "").upper() in ("DRAFT", "PENDING_PAYMENT", "ISSUED") else (rx.status or "RECORDED")
                    rx_summaries.append(f"[{st_label}] " + ", ".join(items))
            if rx_summaries:
                context_parts.append("Prescriptions: " + " | ".join(rx_summaries))
        lab_rows = db.execute(
            select(models.LabOrder, models.LabResult)
            .outerjoin(models.LabResult, models.LabResult.lab_order_id == models.LabOrder.lab_order_id)
            .where(models.LabOrder.patient_id == pid)
            .order_by(models.LabOrder.ordered_ts.desc())
            .limit(12)
        ).all()
        if lab_rows:
            lab_summary = []
            for order, res in lab_rows:
                val = f"{res.value} {res.unit or ''} [{res.abnormal_flag or 'N'}]" if res and res.value else order.status
                lab_summary.append(f"{order.test_name}: {val}")
            context_parts.append("Recent Labs/Imaging: " + "; ".join(lab_summary))

        vit = None
        if req.encounter_id:
            vit = db.scalar(
                select(models.Vitals).where(models.Vitals.encounter_id == req.encounter_id)
                .order_by(models.Vitals.captured_ts.desc())
            )
        if not vit:
            vit = db.scalar(
                select(models.Vitals)
                .join(models.Encounter, models.Encounter.encounter_id == models.Vitals.encounter_id)
                .where(models.Encounter.patient_id == pid)
                .order_by(models.Vitals.captured_ts.desc())
            )
        if vit:
            context_parts.append(
                f"Latest Vitals: BP {vit.bp_systolic or '-'}/{vit.bp_diastolic or '-'}, HR {vit.heart_rate or '-'}, "
                f"SpO2 {vit.spo2 or '-'}%, Temp {vit.temperature or '-'}F, RR {vit.respiratory_rate or '-'}."
            )

        note = None
        if req.encounter_id:
            note = db.scalar(
                select(models.ClinicalNote).where(models.ClinicalNote.encounter_id == req.encounter_id)
                .order_by(models.ClinicalNote.created_ts.desc())
            )
        if not note:
            note = db.scalar(
                select(models.ClinicalNote)
                .join(models.Encounter, models.Encounter.encounter_id == models.ClinicalNote.encounter_id)
                .where(models.Encounter.patient_id == pid)
                .order_by(models.ClinicalNote.created_ts.desc())
            )
        if note and (note.final_text or note.ai_draft):
            note_body = (note.final_text or note.ai_draft or "")[:600]
            context_parts.append(f"Clinical Note ({note.status}): {note_body}")

    if enc:
        triage_row = db.scalar(
            select(models.Triage).where(models.Triage.encounter_id == enc.encounter_id)
        )
        complaint = (triage_row.chief_complaint if triage_row else None) or enc.notes or "N/A"
        context_parts.append(
            f"Encounter ({enc.status}): Department={enc.department or 'OPD'}, Chief Complaint={complaint}."
        )

    if not patient:
        active_encs = db.scalar(
            select(func.count()).select_from(models.Encounter)
            .where(models.Encounter.status.in_(("CHECKED_IN", "TRIAGED", "IN_CONSULT", "ADMITTED")))
        ) or 0
        pending_labs = db.scalar(
            select(func.count()).select_from(models.LabOrder)
            .where(models.LabOrder.status.in_(("ORDERED", "SAMPLE_COLLECTED", "PROCESSING")))
        ) or 0
        pending_rx = db.scalar(
            select(func.count()).select_from(models.Prescription)
            .where(models.Prescription.status == "APPROVED")
        ) or 0
        context_parts.append(
            f"Live Hospital Snapshot: Active encounters={active_encs}, Pending lab/imaging orders={pending_labs}, Approved prescriptions ready={pending_rx}."
        )

    if req.context_note:
        context_parts.append(f"Workspace Context: {req.context_note}")

    context_str = "\n".join(context_parts) if context_parts else "No specific patient record loaded."

    if role == "patient":
        system = (
            "You are ClinIQ Patient Health Assistant. Explain the patient's OWN recorded chart data, lab results, "
            "vitals, and prescribed medications in warm, clear, plain English based strictly on the provided context. "
            "Never invent test results, diagnoses, or medications not present in the context. Encourage contacting "
            "their care team for urgent symptoms."
        )
    else:
        system = (
            f"You are ClinIQ AI Clinical Copilot assisting a hospital {role} user. "
            "Answer concisely and clinically based strictly on the provided live patient/department context. "
            "Never fabricate patient values or unrecorded results. Highlight abnormal vitals/labs or missing information clearly."
        )

    prompt = f"LIVE CONTEXT:\n{context_str}\n\nUSER QUESTION:\n{msg}"
    reply = gateway.generate(prompt, system=system, temperature=0.2)
    source = f"llm:{gateway.active_model_name()}" if reply else "deterministic"

    if not reply:
        reply = (
            f"Based on the current record:\n{context_str}\n\n"
            "(Live LLM response was unavailable; showing verified chart data above.)"
        )

    return {"reply": reply.strip(), "source": source}
