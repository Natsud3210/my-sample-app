import { useEffect, useState } from "react";
import {
  Activity,
  AlertCircle,
  Check,
  Clock3,
  LoaderCircle,
  Play,
  RotateCw,
  TerminalSquare,
} from "lucide-react";

type RunStatus = "running" | "passed" | "failed";
type RunRecord = {
  id: string;
  status: RunStatus;
  output: string;
  returnCode: number | null;
  durationSeconds: number | null;
  startedAt: string;
  finishedAt: string | null;
};

const API_BASE = (import.meta.env.VITE_API_BASE_URL ?? "").replace(/\/$/, "");

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`${API_BASE}${path}`, init);
  if (!response.ok) {
    const body = await response.json().catch(() => null);
    throw new Error(body?.detail ?? `Request failed (${response.status})`);
  }
  return response.json() as Promise<T>;
}

function formatTime(value: string | null) {
  if (!value) return "In progress";
  return new Intl.DateTimeFormat(undefined, {
    hour: "numeric",
    minute: "2-digit",
    second: "2-digit",
  }).format(new Date(value));
}

export default function App() {
  const [healthy, setHealthy] = useState<boolean | null>(null);
  const [run, setRun] = useState<RunRecord | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  async function checkHealth() {
    try {
      await request<{ status: string }>("/api/health");
      setHealthy(true);
    } catch {
      setHealthy(false);
    }
  }

  useEffect(() => {
    void checkHealth();
  }, []);

  useEffect(() => {
    if (!run || run.status !== "running") return;

    const timer = window.setInterval(async () => {
      try {
        const latest = await request<RunRecord>(`/api/runs/${run.id}`);
        setRun(latest);
        setMessage("");
      } catch (error) {
        setMessage(error instanceof Error ? error.message : "Could not refresh this run.");
      }
    }, 1200);

    return () => window.clearInterval(timer);
  }, [run]);

  async function startRun() {
    setBusy(true);
    setMessage("");
    try {
      const created = await request<RunRecord>("/api/runs", { method: "POST" });
      setRun(created);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Could not start the test run.");
    } finally {
      setBusy(false);
    }
  }

  const isRunning = busy || run?.status === "running";
  const state = run?.status ?? "idle";
  const stateLabel = state === "idle" ? "Ready to run" : state;

  return (
    <main className="shell">
      <header className="topbar">
        <a className="brand" href="#top" aria-label="Test Console home">
          <span className="brand-mark"><TerminalSquare size={19} strokeWidth={2.2} /></span>
          <span>test<span className="brand-light">console</span></span>
        </a>
        <div className={`connection ${healthy ? "is-online" : healthy === false ? "is-offline" : "is-checking"}`}>
          <span className="connection-dot" />
          <span>{healthy ? "API connected" : healthy === false ? "API unavailable" : "Connecting"}</span>
          <button className="icon-button" type="button" title="Refresh API status" onClick={() => void checkHealth()}>
            <RotateCw size={15} />
          </button>
        </div>
      </header>

      <section className="workspace" id="top">
        <div className="intro">
          <p className="eyebrow"><Activity size={14} /> LOCAL PROJECT</p>
          <h1>Test Console</h1>
          <p className="lede">Run the project suite and inspect the latest result.</p>
        </div>

        <section className="run-panel" aria-labelledby="run-heading">
          <div className="run-panel-top">
            <div>
              <p className="eyebrow">TEST SUITE</p>
              <h2 id="run-heading">Backend checks</h2>
              <p className="command"><span className="prompt">$</span> pytest -q backend/tests</p>
            </div>
            <div className={`status-badge status-${state}`} aria-live="polite">
              {state === "running" ? <LoaderCircle className="spin" size={15} /> :
                state === "passed" ? <Check size={15} /> :
                  state === "failed" ? <AlertCircle size={15} /> : <span className="idle-dot" />}
              {stateLabel}
            </div>
          </div>
          <div className="run-actions">
            <button className="run-button" type="button" onClick={() => void startRun()} disabled={isRunning || healthy === false}>
              {isRunning ? <LoaderCircle className="spin" size={17} /> : <Play size={16} fill="currentColor" />}
              {isRunning ? "Running tests" : run ? "Run again" : "Run test suite"}
            </button>
            <span className="run-note">Runs the repository's predefined pytest suite</span>
          </div>
        </section>

        <section className="results" aria-labelledby="results-heading">
          <div className="section-heading">
            <div>
              <p className="eyebrow">LATEST EXECUTION</p>
              <h2 id="results-heading">Run output</h2>
            </div>
            {run && <div className="run-meta"><Clock3 size={14} /> Started {formatTime(run.startedAt)}</div>}
          </div>

          {message && <div className="notice" role="alert"><AlertCircle size={16} />{message}</div>}
          <div className={`output-window ${run?.status === "passed" ? "output-passed" : run?.status === "failed" ? "output-failed" : ""}`}>
            <div className="output-bar">
              <span className="window-lights"><i /><i /><i /></span>
              <span>pytest output</span>
              {run?.durationSeconds !== null && run?.durationSeconds !== undefined && (
                <span className="duration">{run.durationSeconds.toFixed(2)}s</span>
              )}
            </div>
            <pre aria-live="polite">{run?.output ?? "Your test output will appear here."}</pre>
          </div>
          {run && run.status !== "running" && (
            <div className={`result-line ${run.status}`}>
              {run.status === "passed" ? <Check size={15} /> : <AlertCircle size={15} />}
              <span>{run.status === "passed" ? "All checks passed" : `Tests failed (exit code ${run.returnCode})`}</span>
              <span className="result-time">Finished {formatTime(run.finishedAt)}</span>
            </div>
          )}
        </section>

        <footer className="footer">
          <span>TEST CONSOLE <span className="footer-separator">/</span> DEVELOPMENT</span>
          <span>Fixed test command · 120 second limit</span>
        </footer>
      </section>
    </main>
  );
}
