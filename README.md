# Test Console

A small React dashboard backed by FastAPI. It can start the repository's fixed pytest suite, show the live run state, and display the final output.

## Local development

Prerequisites: Python 3.10+ and Node.js 20+.

1. Install backend dependencies from the repository root:

   ```powershell
   py -m venv .venv
   .\.venv\Scripts\Activate.ps1
   pip install -r backend/requirements.txt
   ```

2. Start the API in a terminal:

   ```powershell
   uvicorn backend.app.main:app --reload --port 8000
   ```

3. In another terminal, install and start the frontend:

   ```powershell
   cd frontend
   npm install
   npm run dev
   ```

4. Open the Vite address shown in the terminal (normally `http://localhost:5173`). The Vite development server proxies `/api` requests to port 8000.

Run the backend checks directly with `pytest -q backend/tests` from the repository root. Build the production frontend with `cd frontend; npm run build`.

## Hosting

Host the frontend as a static Vite build and the backend as a Python ASGI service. Set `VITE_API_BASE_URL` to the public API origin when building the frontend, and set `FRONTEND_ORIGIN` on the API service to the exact frontend origin (for example, `https://console.example.com`). The backend must be deployed with the full repository, including `backend/tests`, because it invokes `pytest -q backend/tests` from the project root.

This starter intentionally exposes no arbitrary command or test-path parameter. The run endpoint still consumes server CPU and is unauthenticated: do not expose it to the public internet as-is. Put it behind authentication and rate limiting, and restrict access to trusted operators. Use one backend process/replica because run state and the overlap guard are held in memory; use a shared job queue and persistent state before scaling to multiple instances. The 120-second timeout limits each invocation but is not a substitute for access control.
