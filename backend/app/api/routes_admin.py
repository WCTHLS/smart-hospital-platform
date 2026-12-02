"""Admin API module — Doctor profile management and scheduling."""
from __future__ import annotations

from datetime import date
import hashlib
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy import select
from sqlalchemy.orm import Session

from app import models, schemas
from app.core.database import get_db

router = APIRouter(prefix="/api/v1", tags=["admin"])


@router.post("/admin/doctors")
def register_doctor(body: schemas.DoctorRegisterRequest, db: Session = Depends(get_db)) -> dict:
    # Generate unique HPR ID
    hpr_id = f"HPR-{1000 + db.query(models.Staff).count()}"
    new_doc = models.Staff(
        name=body.name,
        role=body.role or "DOCTOR",
        department=body.department or body.specialty or "General Medicine",
        specialty=body.specialty or "General Medicine",
        hpr_id=hpr_id,
        available=True,
        experience_years=body.experience_years,
        room=body.room,
        floor=body.floor,
        access_pin=body.access_pin or "1234",
        opd_fee=body.opd_fee,
    )
    db.add(new_doc)
    db.commit()
    db.refresh(new_doc)
    
    return {
        "doctor_id": new_doc.staff_id,
        "name": new_doc.name,
        "role": new_doc.role,
        "specialty": new_doc.specialty,
        "room": new_doc.room,
        "floor": new_doc.floor,
        "access_pin": new_doc.access_pin,
        "opd_fee": new_doc.opd_fee,
    }


@router.get("/admin/doctors")
def list_doctors(db: Session = Depends(get_db)) -> list[dict]:
    doctors = db.scalars(
        select(models.Staff)
        .where(models.Staff.available.is_(True))
        .order_by(models.Staff.role.asc(), models.Staff.name.asc())
    ).all()
    
    out = []
    for d in doctors:
        schedules = db.scalars(
            select(models.DoctorSchedule)
            .where(models.DoctorSchedule.doctor_id == d.staff_id)
            .where(models.DoctorSchedule.active.is_(True))
        ).all()
        sched_list = [
            {
                "day_of_week": s.day_of_week,
                "start_time": s.start_time,
                "end_time": s.end_time,
                "active": s.active
            }
            for s in schedules
        ]
        
        out.append({
            "doctor_id": d.staff_id,
            "name": d.name,
            "role": d.role,
            "specialty": d.specialty,
            "department": d.department,
            "experience_years": d.experience_years or 0,
            "room": d.room or "Room 1",
            "floor": d.floor or "Floor 1",
            "access_pin": d.access_pin or "1234",
            "opd_fee": d.opd_fee or 0.0,
            "available": d.available,
            "schedules": sched_list,
        })
    return out


@router.get("/admin/encounters/active")
def list_active_encounters(db: Session = Depends(get_db)) -> list[dict]:
    encs = db.scalars(
        select(models.Encounter)
        .where(models.Encounter.status.notin_(["DISCHARGED", "MISSED", "CANCELLED", "EXPIRED"]))
        .order_by(models.Encounter.arrival_ts.desc())
    ).all()
    patient_ids = list({e.patient_id for e in encs if e.patient_id})
    patients_map = {
        p.patient_id: p
        for p in db.scalars(
            select(models.Patient).where(models.Patient.patient_id.in_(patient_ids or [""]))
        ).all()
    }
    appts_map = {
        a.appointment_id: a
        for a in db.scalars(
            select(models.Appointment).where(
                models.Appointment.appointment_id.in_([e.appointment_id for e in encs if e.appointment_id] or [""])
            )
        ).all()
    }
    return [
        {
            "encounter_id": e.encounter_id,
            "patient_id": e.patient_id,
            "patient_name": (
                f"{patients_map[e.patient_id].first_name} {patients_map[e.patient_id].last_name}".strip()
                if patients_map[e.patient_id].last_name
                else patients_map[e.patient_id].first_name
            )
            if e.patient_id in patients_map
            else None,
            "patient_mrn": patients_map[e.patient_id].mrn if e.patient_id in patients_map else None,
            "patient_age": (
                date.today().year
                - patients_map[e.patient_id].dob.year
                - (
                    (date.today().month, date.today().day)
                    < (patients_map[e.patient_id].dob.month, patients_map[e.patient_id].dob.day)
                )
            )
            if e.patient_id in patients_map and patients_map[e.patient_id].dob
            else None,
            "patient_gender": patients_map[e.patient_id].gender if e.patient_id in patients_map else None,
            "patient_mobile": patients_map[e.patient_id].mobile if e.patient_id in patients_map else None,
            "doctor_id": e.doctor_id,
            "status": e.status,
            "department": e.department,
            "visit_type": e.visit_type,
            "arrival": e.arrival_ts.isoformat() if e.arrival_ts else None,
            "reason": appts_map[e.appointment_id].reason if e.appointment_id in appts_map else None,
        }
        for e in encs
    ]


@router.post("/doctors/verify-pin")
def verify_doctor_pin(body: schemas.DoctorVerifyPinRequest, db: Session = Depends(get_db)) -> dict:
    doc = db.get(models.Staff, body.doctor_id)
    if not doc or doc.role != "DOCTOR":
        raise HTTPException(404, "Doctor not found")
        
    expected_pin = doc.access_pin or "1234"
    if body.access_pin != expected_pin:
        raise HTTPException(401, "Invalid access PIN code")
        
    return {"verified": True, "doctor_id": doc.staff_id, "name": doc.name}


@router.get("/triage/staff")
def list_triage_staff(db: Session = Depends(get_db)) -> list[dict]:
    staff = db.scalars(
        select(models.Staff)
        .where(models.Staff.role == "NURSE")
        .where(models.Staff.department == "Triage")
        .where(models.Staff.available.is_(True))
        .order_by(models.Staff.name.asc())
    ).all()
    return [{
        "staff_id": member.staff_id,
        "role": member.role,
        "available": member.available,
        "hpr_id": member.hpr_id,
        "name": member.name,
        "department": member.department,
        "specialty": member.specialty,
        "experience_years": member.experience_years or 0,
        "room": member.room,
        "floor": member.floor,
    } for member in staff]


@router.post("/triage/verify-pin")
def verify_triage_pin(body: schemas.TriageStaffVerifyPinRequest, db: Session = Depends(get_db)) -> dict:
    member = db.get(models.Staff, body.staff_id)
    if not member or member.role != "NURSE" or member.department != "Triage":
        raise HTTPException(404, "Triage clinical profile not found")
    if not member.available:
        raise HTTPException(403, "Triage clinical profile is unavailable")
    if body.access_pin != member.access_pin:
        raise HTTPException(401, "Invalid access PIN code")
    return {"verified": True, "staff_id": member.staff_id, "name": member.name}


@router.put("/admin/doctors/{doctor_id}")
def update_doctor(doctor_id: str, body: schemas.DoctorUpdateRequest, db: Session = Depends(get_db)) -> dict:
    doc = db.get(models.Staff, doctor_id)
    if not doc:
        raise HTTPException(404, "Staff member not found")
        
    if body.name is not None:
        doc.name = body.name
    if body.role is not None:
        doc.role = body.role
    if body.department is not None:
        doc.department = body.department
    if body.specialty is not None:
        doc.specialty = body.specialty
    if body.experience_years is not None:
        doc.experience_years = body.experience_years
    if body.room is not None:
        doc.room = body.room
    if body.floor is not None:
        doc.floor = body.floor
    if body.access_pin is not None:
        doc.access_pin = body.access_pin
    if body.opd_fee is not None:
        doc.opd_fee = body.opd_fee
        
    db.commit()
    db.refresh(doc)
    
    return {
        "doctor_id": doc.staff_id,
        "name": doc.name,
        "role": doc.role,
        "specialty": doc.specialty,
        "room": doc.room,
        "floor": doc.floor,
        "access_pin": doc.access_pin,
        "opd_fee": doc.opd_fee,
    }


@router.delete("/admin/doctors/{doctor_id}")
def remove_doctor(doctor_id: str, db: Session = Depends(get_db)) -> dict:
    practitioner = db.get(models.Staff, doctor_id)
    if not practitioner or not practitioner.available:
        raise HTTPException(404, "Staff member not found")

    # Preserve historical appointments, billing, and clinical records while
    # removing the practitioner from active directories and login workflows.
    practitioner.available = False
    db.commit()
    return {"status": "success", "message": f"{practitioner.name} removed from the clinical directory"}


@router.get("/admin/doctors/{doctor_id}/schedule")
def list_doctor_schedule(doctor_id: str, db: Session = Depends(get_db)) -> list[dict]:
    schedules = db.scalars(
        select(models.DoctorSchedule)
        .where(models.DoctorSchedule.doctor_id == doctor_id)
        .order_by(models.DoctorSchedule.day_of_week.asc())
    ).all()
    
    return [{
        "schedule_id": s.schedule_id,
        "day_of_week": s.day_of_week,
        "start_time": s.start_time,
        "end_time": s.end_time,
        "slot_duration_minutes": s.slot_duration_minutes,
        "active": s.active,
    } for s in schedules]


@router.post("/admin/doctors/{doctor_id}/schedule")
def update_doctor_schedule(
    doctor_id: str,
    body: list[schemas.DoctorScheduleRequest],
    db: Session = Depends(get_db)
) -> dict:
    doc = db.get(models.Staff, doctor_id)
    if not doc or doc.role != "DOCTOR":
        raise HTTPException(404, "Doctor not found")
        
    # Delete existing schedule items for clean overwrite
    db.query(models.DoctorSchedule).filter(models.DoctorSchedule.doctor_id == doctor_id).delete()
    
    for item in body:
        new_sched = models.DoctorSchedule(
            doctor_id=doctor_id,
            day_of_week=item.day_of_week,
            start_time=item.start_time,
            end_time=item.end_time,
            slot_duration_minutes=item.slot_duration_minutes,
            department=doc.department,
            room=doc.room,
            active=True
        )
        db.add(new_sched)
        
    db.commit()
    return {"status": "success", "message": "Doctor schedule updated successfully"}


@router.get("/admin/lab-schedules")
def list_lab_schedule(category: str = "ALL", db: Session = Depends(get_db)) -> list[dict]:
    query = select(models.LabSchedule)
    if category != "ALL":
        query = query.where(models.LabSchedule.category.in_([category, "ALL"]))
    
    schedules = db.scalars(query.order_by(models.LabSchedule.day_of_week.asc())).all()
    
    # If no custom lab schedule exists yet, return default Mon-Sun 8 AM - 6 PM
    if not schedules:
        out = []
        for d in range(7):
            out.append({
                "schedule_id": f"default-{d}",
                "category": category,
                "day_of_week": d,
                "start_time": "08:00",
                "end_time": "18:00",
                "slot_duration_minutes": 20,
                "max_capacity_per_slot": 5,
                "active": d < 6, # Mon-Sat active
            })
        return out
        
    return [{
        "schedule_id": s.schedule_id,
        "category": s.category,
        "day_of_week": s.day_of_week,
        "start_time": s.start_time,
        "end_time": s.end_time,
        "slot_duration_minutes": s.slot_duration_minutes,
        "max_capacity_per_slot": s.max_capacity_per_slot,
        "active": s.active,
    } for s in schedules]


@router.post("/admin/lab-schedules")
def update_lab_schedule(
    body: list[schemas.LabScheduleRequest],
    db: Session = Depends(get_db)
) -> dict:
    if not body:
        raise HTTPException(400, "Schedule payload cannot be empty")
        
    target_category = body[0].category or "ALL"
    
    # Overwrite existing schedules for this category
    db.query(models.LabSchedule).filter(models.LabSchedule.category == target_category).delete()
    
    for item in body:
        new_sched = models.LabSchedule(
            category=item.category or "ALL",
            day_of_week=item.day_of_week,
            start_time=item.start_time,
            end_time=item.end_time,
            slot_duration_minutes=item.slot_duration_minutes,
            max_capacity_per_slot=item.max_capacity_per_slot,
            active=True
        )
        db.add(new_sched)
        
    db.commit()
    return {"status": "success", "message": f"Lab schedule for {target_category} updated successfully"}


class AdminPatientCredentialsRequest(BaseModel):
    password: str
    mobile: str | None = None
    email: str | None = None


@router.get("/admin/patients")
def list_admin_patients(q: str = "", db: Session = Depends(get_db)) -> list[dict]:
    patients = db.scalars(
        select(models.Patient).order_by(models.Patient.created_at.desc()).limit(250)
    ).all()
    query = q.strip().lower()
    out = []
    for p in patients:
        full = f"{p.first_name or ''} {p.last_name or ''}".strip()
        if query and not any(
            query in str(val or "").lower()
            for val in (full, p.mrn, p.mobile, p.email, p.patient_id)
        ):
            continue
        out.append({
            "patient_id": p.patient_id,
            "mrn": p.mrn,
            "first_name": p.first_name,
            "last_name": p.last_name,
            "full_name": full,
            "mobile": p.mobile,
            "email": p.email,
            "dob": p.dob.isoformat() if p.dob else None,
            "gender": p.gender,
            "blood_group": p.blood_group,
            "has_password": bool(p.password_hash),
        })
    return out


@router.put("/admin/patients/{patient_id}/credentials")
def update_patient_credentials(
    patient_id: str,
    body: AdminPatientCredentialsRequest,
    db: Session = Depends(get_db),
) -> dict:
    p = db.get(models.Patient, patient_id)
    if not p:
        raise HTTPException(404, "Patient not found")
    pw = (body.password or "").strip()
    if len(pw) < 4:
        raise HTTPException(400, "Password must be at least 4 characters")
    p.password_hash = hashlib.sha256(pw.encode()).hexdigest()
    if body.mobile is not None and body.mobile.strip():
        p.mobile = body.mobile.strip()
    if body.email is not None:
        p.email = body.email.strip() or None
    db.commit()
    return {
        "status": "success",
        "patient_id": p.patient_id,
        "full_name": p.full_name,
        "mrn": p.mrn,
        "mobile": p.mobile,
        "has_password": True,
    }
