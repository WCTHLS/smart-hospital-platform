"""Seed the database cleanly with hospital master data ONLY (no patients or visits).

Automatically invoked on container startup / Docker run and safely idempotent:
- 15 Doctors across General Medicine, Cardiology, Pulmonology, Paediatrics, Orthopaedics, Dermatology, Oncology
- Mon-Sun 10:00-20:00 OPD schedules for every seeded doctor
- 2 Triage Nurses, 2 Lab Technicians, 2 Pharmacists, 1 Receptionist, 1 Inventory Manager, 1 Care Team Coordinator, 1 Administrator
- Pharmacy Stock catalog & Central Inventory (suppliers, items, purchase orders)
- Zero sample patients, appointments, or encounters

Run manually if needed:  python -m app.seed [--force]
"""
from __future__ import annotations

import sys
from datetime import date
from sqlalchemy import select

from app import models
from app.core.database import SessionLocal, init_db, engine, Base


def seed() -> None:
    if "--force" in sys.argv:
        import app.models  # noqa: F401 - Ensure all models are registered
        Base.metadata.drop_all(bind=engine)
        print("Dropped all tables for clean reseed.")

    init_db()
    db = SessionLocal()

    try:
        existing_staff = db.scalars(select(models.Staff)).all()
        existing_hprs = {s.hpr_id for s in existing_staff if s.hpr_id}
        existing_names = {s.name.lower() for s in existing_staff}

        def add_staff_if_missing(
            *,
            hpr_id: str,
            name: str,
            role: str,
            department: str,
            specialty: str,
            experience_years: int,
            room: str,
            floor: str,
            access_pin: str = "1234",
            opd_fee: float = 0.0,
        ) -> bool:
            if hpr_id in existing_hprs or name.lower() in existing_names:
                return False
            db.add(models.Staff(
                hpr_id=hpr_id,
                name=name,
                role=role,
                department=department,
                specialty=specialty,
                available=True,
                experience_years=experience_years,
                room=room,
                floor=floor,
                access_pin=access_pin,
                opd_fee=opd_fee,
            ))
            existing_hprs.add(hpr_id)
            existing_names.add(name.lower())
            return True

        # ---------------------------------------------------------------- 1. Doctors (15)
        doctors_data = [
            ("Dr. Ananya Mehta", "General Medicine"),
            ("Dr. Rohan Verma", "General Medicine"),
            ("Dr. Vikram Rao", "Cardiology"),
            ("Dr. Kavita Joshi", "Cardiology"),
            ("Dr. Priya Iyer", "Pulmonology"),
            ("Dr. Sanjay Gupta", "Pulmonology"),
            ("Dr. Sameer Kapoor", "Paediatrics"),
            ("Dr. Ritu Malhotra", "Paediatrics"),
            ("Dr. Neha Nair", "Orthopaedics"),
            ("Dr. Arvind Menon", "Orthopaedics"),
            ("Dr. Arjun Shah", "Dermatology"),
            ("Dr. Divya Reddy", "Dermatology"),
            ("Dr. Nisha Rao", "Oncology"),
            ("Dr. Arvind Khanna", "Oncology"),
            ("Dr. Kavita Iyer", "Oncology"),
        ]
        docs_added = 0
        for i, (name, spec) in enumerate(doctors_data):
            if add_staff_if_missing(
                hpr_id=f"HPR-{1000 + i}",
                name=name,
                role="DOCTOR",
                department=spec,
                specialty=spec,
                experience_years=6 + (i % 6) * 3,
                room=f"Room {101 + i}",
                floor=f"Floor {1 + (i // 4)}",
                access_pin="1234",
                opd_fee=400.0 + (i % 6) * 100.0,
            ):
                docs_added += 1

        # ---------------------------------------------------------------- 2. Hospital Operational Staff
        operational_staff = [
            ("HPR-2001", "Priya Sharma", "NURSE", "Triage", "Triage Nursing", 6, "Triage Room 1", "Ground Floor", "1234"),
            ("HPR-2002", "Amit Patel", "NURSE", "Triage", "Triage Nursing", 4, "Triage Room 2", "Ground Floor", "1234"),
            ("HPR-3001", "Lab Technician", "LAB", "Laboratory & Diagnostics", "Pathology & Diagnostics", 6, "Lab Room 1", "Ground Floor", "1234"),
            ("HPR-3002", "Sunita Rao", "LAB", "Laboratory & Diagnostics", "Biochemistry & Hematology", 7, "Lab Room 2", "Ground Floor", "1234"),
            ("HPR-4001", "Inventory Manager", "INVENTORY", "Central Store", "Central Store & Logistics", 8, "Warehouse Store 1", "Basement 1", "1234"),
            ("HPR-5001", "Pharmacy Desk", "PHARMACIST", "Pharmacy", "Dispensing & Pharmacology", 5, "Pharmacy Counter 1", "Ground Floor", "1234"),
            ("HPR-5002", "Ramesh Patel", "PHARMACIST", "Pharmacy", "Clinical Pharmacy", 9, "Pharmacy Counter 2", "Ground Floor", "1234"),
            ("HPR-6001", "Reception Desk", "RECEPTIONIST", "Admissions", "Patient Intake & Front Desk", 4, "Reception Counter 1", "Ground Floor", "1234"),
            ("HPR-7001", "Care Team Coordinator", "CARE_TEAM", "Care Coordination", "Multidisciplinary Care", 5, "Care Desk 1", "Floor 1", "1234"),
            ("HPR-9001", "Administrator", "ADMIN", "Operations", "Hospital Operations", 12, "Admin Office 101", "Floor 2", "1234"),
        ]
        staff_added = 0
        for hpr_id, name, role, dept, spec, exp, room, floor, pin in operational_staff:
            if add_staff_if_missing(
                hpr_id=hpr_id,
                name=name,
                role=role,
                department=dept,
                specialty=spec,
                experience_years=exp,
                room=room,
                floor=floor,
                access_pin=pin,
                opd_fee=0.0,
            ):
                staff_added += 1

        # ---------------------------------------------------------------- 3. Pharmacy Stock Catalog
        existing_drugs = {
            row.drug_name.lower()
            for row in db.scalars(select(models.PharmacyStock)).all()
            if row.drug_name
        }
        stock = [
            ("Azithromycin 500mg", "Azithromycin", "macrolide", 120, 18.0, True),
            ("Amoxicillin 500mg", "Amoxicillin", "penicillin", 80, 12.0, True),
            ("Cefixime 200mg", "Cefixime", "cephalosporin", 90, 15.0, True),
            ("Paracetamol 650mg", "Paracetamol", "analgesic", 500, 2.0, True),
            ("Ibuprofen 400mg", "Ibuprofen", "nsaid", 300, 3.0, True),
            ("Amlodipine 5mg", "Amlodipine", "ccb", 200, 3.0, True),
            ("Metformin 500mg", "Metformin", "biguanide", 300, 2.0, True),
            ("Pantoprazole 40mg", "Pantoprazole", "ppi", 150, 4.0, True),
            ("Cetirizine 10mg", "Cetirizine", "antihistamine", 150, 5.0, True),
            ("Dextromethorphan Syrup X", "Dextromethorphan", "antitussive", 0, 60.0, True),
            ("Dextromethorphan Syrup Y", "Dextromethorphan", "antitussive", 60, 55.0, True),
            ("Insulin Glargine", "Insulin Glargine", "insulin", 8, 320.0, True),
        ]
        stock_added = 0
        for name, salt, cls, qty, price, form in stock:
            if name.lower() not in existing_drugs:
                db.add(models.PharmacyStock(
                    drug_name=name, salt=salt, drug_class=cls, quantity_available=qty,
                    unit_price=price, formulary=form, batch="B-2026-01",
                    expiry_date=date(2027, 12, 31), location="Pharmacy 1",
                ))
                existing_drugs.add(name.lower())
                stock_added += 1

        db.flush()

        # ---------------------------------------------------------------- 4. Doctor Schedules (Mon-Sun 10 AM - 8 PM)
        seeded_doctors = db.scalars(select(models.Staff).where(models.Staff.role == "DOCTOR")).all()
        docs_with_schedules = {
            s.doctor_id for s in db.scalars(select(models.DoctorSchedule)).all()
        }
        scheds_added = 0
        for index, doctor in enumerate(seeded_doctors):
            if doctor.staff_id in docs_with_schedules:
                continue
            for day in range(0, 7):
                db.add(models.DoctorSchedule(
                    doctor_id=doctor.staff_id,
                    day_of_week=day,
                    start_time="10:00",
                    end_time="20:00",
                    slot_duration_minutes=15,
                    department=doctor.department,
                    location="OPD Block",
                    room=doctor.room or f"Room {index + 1}",
                    active=True,
                ))
            scheds_added += 1

        db.commit()

        # ---------------------------------------------------------------- 5. Central Inventory & Suppliers
        try:
            from app.seed_inventory import seed_inventory
            seed_inventory(db)
        except Exception as e:
            print("seed_inventory error:", e)

        if docs_added or staff_added or stock_added or scheds_added:
            print(
                f"Seeded master data (no patients): +{docs_added} doctors, "
                f"+{staff_added} staff, +{scheds_added} doctor schedules, +{stock_added} stock items."
            )
    finally:
        db.close()


if __name__ == "__main__":
    seed()
