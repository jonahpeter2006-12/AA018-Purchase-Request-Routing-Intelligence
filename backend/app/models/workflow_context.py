from typing import Any
from pydantic import BaseModel, Field

from backend.app.models.purchase_request import PurchaseRequest


class WorkflowContext(BaseModel):

    workflow_id: str
    purchase_request: PurchaseRequest

    validated_request: dict[str, Any] | None = None
    budget_status: dict[str, Any] | None = None
    supplier_route: dict[str, Any] | None = None
    exception_flags: dict[str, Any] | None = None

    agent_outputs: list[dict[str, Any]] = Field(default_factory=list)

    final_recommendation: dict[str, Any] | None = None
    selected_route: str | None = None
    route_condition: str | None = None

    llm_summary: str | None = None
    llm_status: str = "not_started"
    llm_provider: str | None = None
    llm_model: str | None = None
    llm_fallback_used: bool = False
    llm_validation_status: str | None = None

    explanation: str | None = None
    audit_reference: str | None = None
    audit_record: dict[str, Any] | None = None

    errors: list[str] = Field(default_factory=list)
    node_trace: list[dict[str, Any]] = Field(default_factory=list)
