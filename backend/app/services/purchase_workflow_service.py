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
from backend.app.services.llm_service import LLMService
from backend.app.graphs.purchase_workflow_graph import (
    build_purchase_workflow_graph,
)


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
        self.llm_service = LLMService()

        self.graph = build_purchase_workflow_graph(
            self.agents,
            self.audit_service,
            self.llm_service,
        )

    def run(self, purchase_request: PurchaseRequest) -> WorkflowContext:

        initial_state = {
            "workflow_id": f"WF-{uuid4().hex[:8].upper()}",
            "purchase_request": purchase_request,
            "node_trace": [],
        }

        result = self.graph.invoke(initial_state)

        return WorkflowContext.model_validate(result)

    def get_audit_record(self, audit_reference: str):
        return self.audit_service.get_record(audit_reference)
