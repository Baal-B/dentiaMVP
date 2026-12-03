r"""
Adds real panoramic X-rays to the demo practice (run AFTER db/seed_demo.sql).

For 8 demo patients it:
  1. downloads a freely licensed panoramic X-ray from Wikimedia Commons (credits: db/demo_xrays_ATTRIBUTION.md),
  2. uploads it to the private "radiographs" bucket,
  3. runs it through the REAL vision service (VISION_URL, port 8002),
  4. stores the analysis (6 validated by the doctor, 2 left "à valider"),
  5. writes a signed radiology report from the real findings for the validated ones.

Run from the dentiaMVP folder, with the vision service running:
    backend\.venv\Scripts\python.exe backend\seed_radiographs.py
Remove what it added:
    backend\.venv\Scripts\python.exe backend\seed_radiographs.py --undo
"""
import hashlib
import os
import sys
import uuid
from datetime import date, datetime, timedelta, timezone

import httpx
from dotenv import load_dotenv
from supabase import create_client

HERE = os.path.dirname(os.path.abspath(__file__))
load_dotenv(os.path.join(HERE, ".env"))

sb = create_client(os.environ["SUPABASE_URL"], os.environ["SUPABASE_SERVICE_KEY"])
VISION_URL = os.environ.get("VISION_URL", "http://127.0.0.1:8002")
DOCTOR_NAME = "Abdellah Rzig"
REVIEW_BELOW = 0.40          # same rule as main.py
UA = {"User-Agent": "DentIA-demo-seed/1.0 (student project; contact via GitHub)"}

WIKI = "https://upload.wikimedia.org/wikipedia/commons/"
# (seed patient number, image url, motif, days ago, validated?)
PLAN = [
    (4,  WIKI + "thumb/5/5c/Orthopantomogram_of_an_abscessed_tooth.jpg/1920px-Orthopantomogram_of_an_abscessed_tooth.jpg",
         "Douleur molaire inférieure droite depuis 5 jours", 6, True),
    (7,  WIKI + "thumb/3/31/Orthopantomogram_showing_mesio_angular_impaction_of_third_molars.jpg/1920px-Orthopantomogram_showing_mesio_angular_impaction_of_third_molars.jpg",
         "Bilan des dents de sagesse", 12, True),
    (10, WIKI + "thumb/8/82/X-ray_of_all_32_human_teeth.jpg/1920px-X-ray_of_all_32_human_teeth.jpg",
         "Sensibilité au chaud et au froid", 18, True),
    (13, WIKI + "thumb/2/2e/Panoramicxray.JPG/1920px-Panoramicxray.JPG",
         "Contrôle annuel avec radiographie panoramique", 24, True),
    (16, WIKI + "thumb/5/5c/Basic_panoramic_radiograph.jpg/1920px-Basic_panoramic_radiograph.jpg",
         "Gonflement gingival en regard d'une molaire inférieure", 30, True),
    (19, WIKI + "thumb/6/68/Xray_of_four_impacted_teeth.jpg/1920px-Xray_of_four_impacted_teeth.jpg",
         "Dents de sagesse douloureuses", 36, True),
    (22, WIKI + "thumb/c/c0/Panoramic_radiograph_-_Orthopantomogram.jpg/1920px-Panoramic_radiograph_-_Orthopantomogram.jpg",
         "Bilan pré-implantaire", 1, False),
    (1,  WIKI + "thumb/d/d0/Impacted_wisdom_teeth.jpg/1920px-Impacted_wisdom_teeth.jpg",
         "Douleur en arrière de la mâchoire", 0, False),
]

LABEL_FR = {"Caries": "carie", "Deep Caries": "carie profonde",
            "Periapical Lesion": "lésion péri-apicale", "Impacted": "dent incluse"}
PLAN_FR = {
    "Caries": "Restaurations composites à planifier après examen clinique.",
    "Deep Caries": "Tests de vitalité pulpaire avant décision thérapeutique (restauration ou traitement endodontique).",
    "Periapical Lesion": "Examen clinique et tests pulpaires ; traitement endodontique à discuter.",
    "Impacted": "Surveillance clinique ; avis chirurgical et CBCT si symptômes.",
}


def seed_id(n: int) -> str:
    return str(uuid.UUID(hashlib.md5(f"dentia-seed-{n}".encode()).hexdigest()))


def doctor_id() -> str:
    r = sb.table("profiles").select("id").eq("full_name", DOCTOR_NAME).limit(1).execute()
    if not r.data:
        sys.exit(f"Doctor '{DOCTOR_NAME}' not found.")
    return r.data[0]["id"]


def describe(f: dict) -> str:
    where = f"sur la {f['tooth_fdi']}" if f.get("tooth_fdi") else "(dent non identifiée)"
    deep = " (possiblement profonde)" if f.get("depth") == "possibly deep" else ""
    return f"{LABEL_FR.get(f['label'], f['label']).capitalize()}{deep} {where}, confiance {round(f['confidence'] * 100)} %."


def undo(doc: str):
    rows = (sb.table("radiographs").select("id, storage_path").eq("doctor_id", doc)
            .like("storage_path", "%/demo-xray-%").execute().data)
    if not rows:
        print("Nothing to remove."); return
    ids = [r["id"] for r in rows]
    an = sb.table("analyses").select("id").in_("radiograph_id", ids).execute().data
    an_ids = [a["id"] for a in an]
    if an_ids:
        reps = sb.table("reports").select("id, status").in_("analysis_id", an_ids).execute().data
        if any(r["status"] == "signed" for r in reps):
            print("Signed reports are locked by the database: run db/seed_demo_undo.sql to remove them.")
        for r in reps:
            if r["status"] == "draft":
                sb.table("reports").delete().eq("id", r["id"]).execute()
    sb.storage.from_("radiographs").remove([r["storage_path"] for r in rows])
    sb.table("radiographs").delete().in_("id", ids).execute()
    print(f"Removed {len(rows)} demo radiographs (and their analyses).")


def main():
    doc = doctor_id()
    if "--undo" in sys.argv:
        return undo(doc)

    try:
        httpx.get(f"{VISION_URL}/health", timeout=5).raise_for_status()
    except Exception:
        sys.exit(f"Vision service not reachable at {VISION_URL}. Start it first (.\\start.ps1).")

    today = date.today()
    for n, url, motif, days, validated in PLAN:
        pid = seed_id(n)
        name = f"demo-xray-{n}.jpg"
        path = f"{doc}/{pid}/{name}"
        exists = sb.table("radiographs").select("id").eq("storage_path", path).limit(1).execute().data
        if exists:
            print(f"  patient {n}: already done"); continue

        img = httpx.get(url, headers=UA, timeout=60, follow_redirects=True)
        img.raise_for_status()
        sb.storage.from_("radiographs").upload(path, img.content, {"content-type": "image/jpeg"})

        taken = (today - timedelta(days=days)).isoformat()
        rg = sb.table("radiographs").insert({
            "doctor_id": doc, "patient_id": pid, "storage_path": path, "kind": "panoramic",
            "taken_at": taken, "symptoms": motif,
        }).execute().data[0]

        r = httpx.post(f"{VISION_URL}/analyze", files={"file": (name, img.content, "image/jpeg")},
                       params={"sensitivity": 1.0, "group_caries": True, "include_tooth_numbers": True}, timeout=300)
        r.raise_for_status()
        raw = r.json()
        findings = raw["findings"]
        for f in findings:
            f["needs_review"] = f["confidence"] < REVIEW_BELOW
        sb.table("radiographs").update({"width": raw["image"]["width"], "height": raw["image"]["height"]}).eq("id", rg["id"]).execute()

        model_info = {"vision": "dentex-yolo", "mock": False, "inference_ms": raw.get("inference_ms"),
                      "settings": raw.get("settings"), "tooth_numbers_are_estimates": True,
                      "disclaimer": raw.get("disclaimer")}
        row = {"doctor_id": doc, "radiograph_id": rg["id"], "status": "completed",
               "findings": findings, "model_info": model_info,
               "created_at": (datetime.now(timezone.utc) - timedelta(days=days)).isoformat()}
        decided = []
        if validated:
            decided = [{**f, "decision": "accepted" if not f["needs_review"] else "rejected"} for f in findings]
            row.update({"validation_status": "validated", "validated_findings": decided,
                        "validated_at": (datetime.now(timezone.utc) - timedelta(days=days)).isoformat()})
        an = sb.table("analyses").insert(row).execute().data[0]

        if validated:
            accepted = [{k: f.get(k) for k in ("id", "label", "confidence", "depth", "tooth_fdi")}
                        for f in decided if f["decision"] == "accepted"]
            labels = sorted({f["label"] for f in accepted})
            p = sb.table("patients").select("first_name, last_name").eq("id", pid).single().execute().data
            signed_at = (datetime.now(timezone.utc) - timedelta(days=days) + timedelta(hours=2)).isoformat()
            sb.table("reports").insert({
                "doctor_id": doc, "patient_id": pid, "analysis_id": an["id"],
                "title": f"Rapport radiologique — {p['last_name']} {p['first_name']}",
                "content": {
                    "meta": {"generated_at": signed_at, "mock_vision": False, "mock_sources": False,
                             "vision_model": "dentex-yolo", "signed_by": DOCTOR_NAME},
                    "motif": motif,
                    "radiograph": {"id": rg["id"], "kind": "panoramic", "taken_at": taken},
                    "findings": accepted,
                    "rejected_count": len(decided) - len(accepted),
                    "observations": " ".join(describe(f) for f in accepted)
                                    or "Pas d'anomalie radiologique retenue après relecture.",
                    "differential": "À confirmer par l'examen clinique." if accepted else "—",
                    "plan": " ".join(PLAN_FR[l] for l in labels if l in PLAN_FR) or "Contrôle dans 12 mois.",
                },
                "citations": [], "status": "signed", "signed_at": signed_at,
                "created_at": signed_at, "updated_at": signed_at,
            }).execute()
        print(f"  patient {n}: {len(findings)} finding(s){' + signed report' if validated else ' (à valider)'}")
    print("Done.")


if __name__ == "__main__":
    main()
