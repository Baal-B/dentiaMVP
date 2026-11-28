"""
Manual faithfulness check of the RAG assistant (does each claim say what its source says?).

Step 1 - generate the sheet (needs the RAG service and the LLM running, like the app):
    python eval_faithfulness.py run --questions "C:\\path\\to\\rag\\eval\\questions.jsonl"
  Questions file: .jsonl ({"question", "answerable"}) or .csv (column "question", optional "expected_title"
  with the value NONE for off-topic questions). Writes faithfulness_sheet.csv (open it in Excel).

Step 2 - rate every row in the column "rating" (a dentist or you, reading the source text):
    2 = the source clearly says it     1 = partly / with a condition missing     0 = not supported or wrong
  Keep the numbers 0, 1 or 2 only.

Step 3 - count:
    python eval_faithfulness.py score
"""
import argparse
import csv
import json
import math
import os
import re
import sys
import time

import httpx
from dotenv import load_dotenv

load_dotenv()
import llm  # noqa: E402  (same generation code as the app)

RAG_URL = os.environ.get("RAG_URL", "http://127.0.0.1:8001")
SHEET = "faithfulness_sheet.csv"
FIELDS = ["qid", "question", "answerable", "status", "seconds", "claim_no", "claim", "cited", "source_text", "rating", "note"]


def read_questions(path: str) -> list[dict]:
    rows = []
    if path.lower().endswith(".jsonl"):
        for line in open(path, encoding="utf-8-sig"):
            if line.strip():
                d = json.loads(line)
                rows.append({"question": d["question"], "answerable": bool(d.get("answerable", True))})
    else:
        for d in csv.DictReader(open(path, encoding="utf-8-sig")):
            rows.append({"question": d["question"], "answerable": d.get("expected_title", "").strip().upper() != "NONE"})
    return rows


def ask(question: str, top_k: int = 5):
    started = time.time()
    r = httpx.post(f"{RAG_URL}/search", json={"query": question, "top_k": top_k}, timeout=120)
    r.raise_for_status()
    retrieved = [{"n": i + 1, "title": x["title"], "authors": x["authors"], "journal": x["journal"],
                  "year": x["year"], "doi": x["doi"], "url": x["url"], "passage": x["passage"]}
                 for i, x in enumerate(r.json()["results"])]
    if not retrieved:
        return "refused", retrieved, "", [], time.time() - started
    out = llm.generate(question, retrieved)
    if not out["sufficient"]:
        return "refused", retrieved, "", [], time.time() - started
    answer, order = llm.finalize(out["answer"], len(retrieved))
    return "answered", retrieved, answer, order, time.time() - started


def run(args):
    questions = read_questions(args.questions)
    rows = []
    for i, q in enumerate(questions, 1):
        qid = f"q{i:02d}"
        try:
            status, retrieved, answer, order, secs = ask(q["question"])
        except Exception as e:                      # the app would fall back to raw passages
            print(f"  [{qid}] ERROR {e}")
            rows.append({"qid": qid, "question": q["question"], "answerable": q["answerable"], "status": "error",
                         "seconds": "", "claim_no": "", "claim": "", "cited": "", "source_text": "", "rating": "", "note": str(e)[:200]})
            continue
        print(f"  [{qid}] {status:8s} {secs:5.1f}s  {q['question'][:60]}")
        base = {"qid": qid, "question": q["question"], "answerable": q["answerable"], "status": status,
                "seconds": round(secs, 1)}
        if status == "refused":
            rows.append({**base, "claim_no": "", "claim": "", "cited": "", "source_text": "", "rating": "", "note": ""})
            continue
        # the answer is "claim [1][2]. claim [3]." (numbers already renumbered 1..k in order of appearance)
        by_new = {new: retrieved[old - 1] for new, old in enumerate(order, 1)}
        for k, claim in enumerate(re.split(r"(?<=\])\.\s+", answer), 1):
            cited = sorted({int(n) for n in re.findall(r"\[(\d+)\]", claim)})
            src = "\n\n".join(f"[{n}] {by_new[n]['title']}: {by_new[n]['passage'][:900]}" for n in cited if n in by_new)
            rows.append({**base, "claim_no": k, "claim": claim.strip(), "cited": ",".join(map(str, cited)),
                         "source_text": src, "rating": "", "note": ""})
    with open(SHEET, "w", newline="", encoding="utf-8-sig") as f:
        w = csv.DictWriter(f, fieldnames=FIELDS)
        w.writeheader()
        w.writerows(rows)
    print(f"\nWrote {SHEET}: {len(rows)} rows. Fill the 'rating' column (0, 1 or 2), then run: python eval_faithfulness.py score")


def wilson(k: int, n: int, z: float = 1.96):
    if n == 0:
        return (0.0, 0.0)
    p = k / n
    d = 1 + z * z / n
    c = (p + z * z / (2 * n)) / d
    h = z * math.sqrt(p * (1 - p) / n + z * z / (4 * n * n)) / d
    return (c - h, c + h)


def score(_):
    rows = list(csv.DictReader(open(SHEET, encoding="utf-8-sig")))
    by_q: dict[str, list[dict]] = {}
    for r in rows:
        by_q.setdefault(r["qid"], []).append(r)
    ans_q = [q for q, rs in by_q.items() if rs[0]["status"] == "answered"]
    off = [q for q, rs in by_q.items() if rs[0]["answerable"].lower() in ("false", "0")]
    off_ref = [q for q in off if by_q[q][0]["status"] == "refused"]
    inq = [q for q, rs in by_q.items() if q not in off]
    inq_ref = [q for q in inq if by_q[q][0]["status"] == "refused"]
    claims = [r for q in ans_q for r in by_q[q] if r["claim"]]
    rated = [r for r in claims if r["rating"].strip() in ("0", "1", "2")]
    unrated = len(claims) - len(rated)
    print(f"Questions: {len(by_q)} (in scope {len(inq)}, off-topic {len(off)})")
    print(f"Off-topic refused: {len(off_ref)}/{len(off)}   In-scope refused (nothing found / insufficient): {len(inq_ref)}/{len(inq)}")
    secs = [float(by_q[q][0]["seconds"]) for q in ans_q if by_q[q][0]["seconds"]]
    if secs:
        print(f"Answer time: mean {sum(secs)/len(secs):.1f}s, max {max(secs):.1f}s")
    print(f"Claims in answered questions: {len(claims)}  rated: {len(rated)}  NOT rated yet: {unrated}")
    if not rated:
        return
    n = len(rated)
    for label, val in (("supported (2)", "2"), ("partly (1)", "1"), ("unsupported (0)", "0")):
        k = sum(r["rating"].strip() == val for r in rated)
        lo, hi = wilson(k, n)
        print(f"  {label:16s} {k:3d}/{n}  = {k/n:.2f}   95% CI {lo:.2f}-{hi:.2f}")
    full = [q for q in ans_q if all(r["rating"].strip() == "2" for r in by_q[q] if r["claim"])]
    rated_q = [q for q in ans_q if all(r["rating"].strip() in ("0", "1", "2") for r in by_q[q] if r["claim"])]
    if rated_q:
        k = sum(q in full for q in rated_q)
        lo, hi = wilson(k, len(rated_q))
        print(f"  Answers where EVERY claim is supported: {k}/{len(rated_q)} = {k/len(rated_q):.2f}  (CI {lo:.2f}-{hi:.2f})")


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    sub = ap.add_subparsers(dest="cmd", required=True)
    r = sub.add_parser("run")
    r.add_argument("--questions", required=True)
    r.set_defaults(fn=run)
    s = sub.add_parser("score")
    s.set_defaults(fn=score)
    a = ap.parse_args()
    a.fn(a)