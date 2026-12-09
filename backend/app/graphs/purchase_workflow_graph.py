from typing import Any, TypedDict
import logging

from langgraph.graph import END, START, StateGraph

from backend.app.models.purchase_request import PurchaseRequest
from backend.app.models.workflow_context import WorkflowContext


logger = logging.getLogger(__name__)


class PurchaseWorkflowGraphState(TypedDict, total=False):
    workflow_id: str
    purchase_request: PurchaseRequest
    validated_request: dict[str, Any] | None
    budget_status: dict[str, Any] | None
    supplier_route: dict[str, Any] | None
    exception_flags: dict[str, Any] | None
    agent_outputs: list[dict[str, Any]]
    final_recommendation: dict[str, Any] | None
    explanation: str | None
    audit_reference: str | None
    audit_record: dict[str, Any] | None
    errors: list[str]
    node_trace: list[dict[str, Any]]


def _context_from_state(state: PurchaseWorkflowGraphState) -> WorkflowContext:
    return WorkflowContext(
        workflow_id=state["workflow_id"],
        purchase_request=state["purchase_request"],
        validated_request=state.get("validated_request"),
        budget_status=state.get("budget_status"),
        supplier_route=state.get("supplier_route"),
        exception_flags=state.get("exception_flags"),
        agent_outputs=state.get("agent_outputs", []),
        final_recommendation=state.get("final_recommendation"),
        explanation=state.get("explanation"),
        audit_reference=state.get("audit_reference"),
        audit_record=state.get("audit_record"),
        errors=state.get("errors", []),
        node_trace=state.get("node_trace", []),
    )


def _state_from_context(
    context: WorkflowContext,
    node_name: str,
    output: str,
) -> PurchaseWorkflowGraphState:
    trace = list(context.node_trace)
    event = {
        "node": node_name,
        "status": "completed",
        "workflow_id": context.workflow_id,
        "output": output,
    }
    trace.append(event)

    logger.info(
        "LangGraph node completed: %s | workflow_id=%s",
        node_name,
        context.workflow_id,
    )

    return {
        "workflow_id": context.workflow_id,
        "purchase_request": context.purchase_request,
        "validated_request": context.validated_request,
        "budget_status": context.budget_status,
        "supplier_route": context.supplier_route,
        "exception_flags": context.exception_flags,
        "agent_outputs": context.agent_outputs,
        "final_recommendation": context.final_recommendation,
        "explanation": context.explanation,
        "audit_reference": context.audit_reference,
        "audit_record": context.audit_record,
        "errors": context.errors,
        "node_trace": trace,
    }


def build_purchase_workflow_graph(agents, audit_service):
    (
        intake_agent,
        budget_agent,
        supplier_agent,
        exception_agent,
        decision_agent,
    ) = agents

    def initialize_context(state: PurchaseWorkflowGraphState):
        context = WorkflowContext(
            workflow_id=state["workflow_id"],
            purchase_request=state["purchase_request"],
        )
        return _state_from_context(
            context,
            "initialize_context",
            "Workflow context initialized",
        )

    def run_intake(state: PurchaseWorkflowGraphState):
        context = _context_from_state(state)
        context = intake_agent.run(context)
        return _state_from_context(
            context,
            "purchase_intake",
            context.agent_outputs[-1]["status"],
        )

    def run_budget(state: PurchaseWorkflowGraphState):
        context = _context_from_state(state)
        context = budget_agent.run(context)
        return _state_from_context(
            context,
            "budget",
            context.budget_status["status"],
        )

    def run_supplier(state: PurchaseWorkflowGraphState):
        context = _context_from_state(state)
        context = supplier_agent.run(context)
        return _state_from_context(
            context,
            "supplier_path",
            context.supplier_route["status"],
        )

    def run_exception(state: PurchaseWorkflowGraphState):
        context = _context_from_state(state)
        context = exception_agent.run(context)
        return _state_from_context(
            context,
            "exception",
            context.exception_flags["status"],
        )

    def run_decision(state: PurchaseWorkflowGraphState):
        context = _context_from_state(state)
        context = decision_agent.run(context)
        return _state_from_context(
            context,
            "routing_decision",
            context.final_recommendation["recommendation"],
        )

    def create_explanation_and_audit(state: PurchaseWorkflowGraphState):
        context = _context_from_state(state)
        request = context.purchase_request

        context.explanation = (
            f"Purchase request {request.request_id} received "
            f"recommendation: "
            f"{context.final_recommendation['recommendation']}. "
            f"Reason: {context.final_recommendation['reason']}"
        )

        context.audit_reference = f"AUDIT-{context.workflow_id}"
        context.audit_record = audit_service.create_record(context)

        return _state_from_context(
            context,
            "explanation_audit",
            "Explanation created and audit record stored",
        )

    graph = StateGraph(PurchaseWorkflowGraphState)

    graph.add_node("initialize_context", initialize_context)
    graph.add_node("purchase_intake", run_intake)
    graph.add_node("budget", run_budget)
    graph.add_node("supplier_path", run_supplier)
    graph.add_node("exception", run_exception)
    graph.add_node("routing_decision", run_decision)
    graph.add_node("explanation_audit", create_explanation_and_audit)

    graph.add_edge(START, "initialize_context")
    graph.add_edge("initialize_context", "purchase_intake")
    graph.add_edge("purchase_intake", "budget")
    graph.add_edge("budget", "supplier_path")
    graph.add_edge("supplier_path", "exception")
    graph.add_edge("exception", "routing_decision")
    graph.add_edge("routing_decision", "explanation_audit")
    graph.add_edge("explanation_audit", END)

    return graph.compile()
