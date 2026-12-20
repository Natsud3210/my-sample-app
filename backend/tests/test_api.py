from fastapi.testclient import TestClient

from backend.app.main import app

client = TestClient(app)


def test_health_reports_ok() -> None:
    response = client.get("/api/health")

    assert response.status_code == 200
    assert response.json() == {"status": "ok"}


def test_unknown_run_returns_404() -> None:
    response = client.get("/api/runs/not-a-real-run")

    assert response.status_code == 404
