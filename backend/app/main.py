from __future__ import annotations

import subprocess
import sys
import threading
import time
import uuid
import os
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

from fastapi import BackgroundTasks, FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware

PROJECT_ROOT = Path(__file__).resolve().parents[2]
TEST_TIMEOUT_SECONDS = 120

app = FastAPI(title="Test Console API", version="1.0.0")
app.add_middleware(
    CORSMiddleware,
    allow_origins=[os.getenv("FRONTEND_ORIGIN", "http://localhost:5173")],
    allow_methods=["GET", "POST"],
    allow_headers=["Content-Type"],
)

_lock = threading.Lock()
_runs: dict[str, dict[str, Any]] = {}
_active_run_id: str | None = None


def _execute_tests(run_id: str) -> None:
    global _active_run_id

    started = time.monotonic()
    try:
        result = subprocess.run(
            [sys.executable, "-m", "pytest", "-q", "backend/tests"],
            cwd=PROJECT_ROOT,
            capture_output=True,
            text=True,
            timeout=TEST_TIMEOUT_SECONDS,
            check=False,
        )
        output = "\n".join(part for part in (result.stdout, result.stderr) if part).strip()
        status = "passed" if result.returncode == 0 else "failed"
        return_code = result.returncode
    except subprocess.TimeoutExpired as exc:
        output = "Test run exceeded the 120 second limit."
        captured = [exc.stdout, exc.stderr]
        if any(captured):
            decoded = [
                item.decode(errors="replace") if isinstance(item, bytes) else item
                for item in captured
                if item
            ]
            output = "\n".join(decoded + [output]).strip()
        status = "failed"
        return_code = -1
    except OSError as exc:
        output = f"Could not start pytest: {exc}"
        status = "failed"
        return_code = -1

    with _lock:
        _runs[run_id].update(
            status=status,
            output=output or "No test output.",
            returnCode=return_code,
            durationSeconds=round(time.monotonic() - started, 2),
            finishedAt=datetime.now(timezone.utc).isoformat(),
        )
        _active_run_id = None


@app.get("/api/health")
def health() -> dict[str, str]:
    return {"status": "ok"}


@app.post("/api/runs", status_code=202)
def start_run(background_tasks: BackgroundTasks) -> dict[str, Any]:
    global _active_run_id

    with _lock:
        if _active_run_id is not None:
            raise HTTPException(status_code=409, detail="A test run is already in progress.")

        run_id = str(uuid.uuid4())
        _active_run_id = run_id
        _runs[run_id] = {
            "id": run_id,
            "status": "running",
            "output": "Starting pytest...",
            "returnCode": None,
            "durationSeconds": None,
            "startedAt": datetime.now(timezone.utc).isoformat(),
            "finishedAt": None,
        }

    background_tasks.add_task(_execute_tests, run_id)
    return _runs[run_id]


@app.get("/api/runs/{run_id}")
def get_run(run_id: str) -> dict[str, Any]:
    with _lock:
        run = _runs.get(run_id)
        if run is None:
            raise HTTPException(status_code=404, detail="Test run not found.")
        return dict(run)
