#!/usr/bin/env bash
# Sample Apple Health-shaped payload against a running Bitácora server.
set -euo pipefail
BASE="${1:-http://127.0.0.1:4371}"
TOKEN="${INGEST_TOKEN:-dev-ingest-token}"

curl -sS -X POST "$BASE/api/ingest" \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "date": "2026-11-30",
    "weight_lb": 290,
    "steps": 6420,
    "active_calories": 310,
    "resting_hr": 66,
    "hrv_ms": 41,
    "sleep_hours": 6.5,
    "bedtime": "22:45",
    "blood_pressure": { "systolic": 138, "diastolic": 86, "pulse": 70 },
    "workouts": [
      {
        "id": "sample-gym-2026-11-30",
        "sport": "gym",
        "type": "Traditional Strength Training",
        "duration_min": 47,
        "avg_hr": 121,
        "rpe": 7,
        "start": "2026-11-30T05:40:00-04:00"
      }
    ]
  }'
echo
curl -sS "$BASE/api/summary?days=7" -H "Authorization: Bearer $TOKEN"
echo
