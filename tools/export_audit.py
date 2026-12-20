"""Compare approved public output only. Never print rows, statement text or raw responses."""
import hashlib
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
FIELDS = {
    "jobsfeed": ("Sort Order", "Job ID", "Title", "Employer", "Pay", "Work Type",
                 "Good Fit", "Preferred Skills", "Required Skills", "Qualification", "Summary", "Details"),
    "classifiedsfeed": ("Sort Order", "Title", "Price", "Category", "Description", "Status"),
}

def fingerprint(action, rows):
    # Compare all visible fields independently of shuffle order and Sheets numeric types.
    fields = FIELDS[action]
    values = sorted([[str(row.get(k) if row.get(k) is not None else "").strip()
                      for k in fields] for row in rows])
    return hashlib.sha256(json.dumps(values, ensure_ascii=False).encode()).hexdigest()

def audit(action, payload):
    if action in FIELDS:
        rows = payload["jobs" if action == "jobsfeed" else "classifieds"]
        print(f"{action} public rows={len(rows)} sha256={fingerprint(action, rows)}", flush=True)
    if action == "statements":
        from statement_sync import compare
        compare(payload)
