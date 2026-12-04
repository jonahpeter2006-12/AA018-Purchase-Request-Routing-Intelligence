from uuid import uuid4

from backend.app.models.purchase_request import PurchaseRequest
from backend.app.models.workflow_context import WorkflowContext

from backend.app.agents.purchase_intake_agent import PurchaseIntakeAgent
from backend.app.agents.budget_agent import BudgetAgent
from backend.app.agents.supplier_path_agent import SupplierPathAgent
from backend.app.agents.exception_agent import ExceptionAgent
from backend.app.agents.purchase_routing_decision_agent import (
    PurchaseRoutingDecisionAgent,
)

from backend.app.services.audit_service import AuditService


class PurchaseWorkflowService:

    def __init__(self):
        self.agents = [
            PurchaseIntakeAgent(),
            BudgetAgent(),
            SupplierPathAgent(),
            ExceptionAgent(),
            PurchaseRoutingDecisionAgent(),
        ]

        self.audit_service = AuditService()

    def run(self, purchase_request: PurchaseRequest) -> WorkflowContext:

        context = WorkflowContext(
            workflow_id=f"WF-{uuid4().hex[:8].upper()}",
            purchase_request=purchase_request,
        )

        for agent in self.agents:
            context = agent.run(context)

        context.explanation = (
            f"Purchase request {purchase_request.request_id} received "
            f"recommendation: "
            f"{context.final_recommendation['recommendation']}. "
            f"Reason: {context.final_recommendation['reason']}"
        )

        context.audit_reference = f"AUDIT-{context.workflow_id}"

        context.audit_record = self.audit_service.create_record(context)

        return context

    def get_audit_record(self, audit_reference: str):
        return self.audit_service.get_record(audit_reference)
