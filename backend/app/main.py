from fastapi import FastAPI, HTTPException

from backend.app.models.purchase_request import PurchaseRequest
from backend.app.services.purchase_workflow_service import PurchaseWorkflowService


app = FastAPI(
    title="AA018 - Purchase Request Routing Intelligence",
    description="Deterministic agentic AI MVP for procurement request routing.",
    version="0.1.0",
)

workflow_service = PurchaseWorkflowService()


@app.get("/")
def root():
    return {
        "application": "Purchase Request Routing Intelligence",
        "case_id": "AA018",
        "status": "running",
        "phase": "Phase 1 - Deterministic Agentic AI MVP",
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
