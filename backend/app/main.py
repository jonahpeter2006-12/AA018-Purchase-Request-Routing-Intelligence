import os
from pathlib import Path

from dotenv import load_dotenv
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware

from backend.app.models.purchase_request import PurchaseRequest
from backend.app.services.purchase_workflow_service import PurchaseWorkflowService


app = FastAPI(
    title="AA018 - Purchase Request Routing Intelligence",
    description=(
        "Deterministic LangGraph procurement routing with bounded LLM "
        "justification summarization."
    ),
    version="0.1.0",
)


allowed_origins = [
    origin.strip()
    for origin in os.getenv(
        "CORS_ORIGINS",
        "http://localhost:5173,http://127.0.0.1:5173",
    ).split(",")
    if origin.strip()
]

app.add_middleware(
    CORSMiddleware,
    allow_origins=allowed_origins,
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)
# Load local backend configuration before initializing the LLM service.
# Render-provided environment variables take precedence over the local .env file.
BACKEND_ENV_FILE = Path(__file__).resolve().parents[1] / ".env"
load_dotenv(BACKEND_ENV_FILE, override=False)

workflow_service = PurchaseWorkflowService()


@app.get("/")
def root():
    return {
        "application": "Purchase Request Routing Intelligence",
        "case_id": "AA018",
        "status": "running",
        "phase": "Phase 2.3 - Controlled LLM Summarization",
    }


@app.get("/health")
def health():
    return {
        "status": "healthy",
        "case_id": "AA018",
        "version": "0.1.0",
    }


@app.post("/api/purchase-requests/route")
def route_purchase_request(request: PurchaseRequest):
    workflow = workflow_service.run(request)
    return workflow.model_dump(mode="json")


@app.get("/api/audits/{audit_reference}")
def get_audit_record(audit_reference: str):
    record = workflow_service.get_audit_record(audit_reference)

    if record is None:
        raise HTTPException(
            status_code=404,
            detail="Audit record not found",
        )

    return record
