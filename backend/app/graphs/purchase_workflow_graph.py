from typing import Any, TypedDict
import logging

from langgraph.graph import END, START, StateGraph

from backend.app.models.purchase_request import PurchaseRequest
from backend.app.models.workflow_context import WorkflowContext
from backend.app.services.llm_service import LLMService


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
    selected_route: str | None
    route_condition: str | None
    llm_summary: str | None
    llm_status: str
    llm_provider: str | None
    llm_model: str | None
    llm_fallback_used: bool
    llm_validation_status: str | None
    explanation: str | None
    audit_reference: str | None
    audit_record: dict[str, Any] | None
    errors: list[str]
    node_trace: list[dict[str, Any]]


ROUTE_CONDITIONS = {
    "MISSING_DATA": "Final recommendation is REQUEST_INFO",
    "BUDGET_FLAG": "Final recommendation is BUDGET_REVIEW",
    "EXCEPTION": "Final recommendation is EXCEPTION_REVIEW",
    "CLEAN": (
        "Final recommendation is STANDARD_PROCUREMENT "
        "or PREFERRED_SUPPLIER"
    ),
}


def select_route(recommendation: str) -> str:
    route_mapping = {
        "REQUEST_INFO": "MISSING_DATA",
        "BUDGET_REVIEW": "BUDGET_FLAG",
        "EXCEPTION_REVIEW": "EXCEPTION",
        "STANDARD_PROCUREMENT": "CLEAN",
        "PREFERRED_SUPPLIER": "CLEAN",
    }

    if recommendation not in route_mapping:
        raise ValueError(
            f"Unsupported procurement recommendation for conditional routing: "
            f"{recommendation}"
        )

    return route_mapping[recommendation]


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
        selected_route=state.get("selected_route"),
        route_condition=state.get("route_condition"),
        llm_summary=state.get("llm_summary"),
        llm_status=state.get("llm_status", "not_started"),
        llm_provider=state.get("llm_provider"),
        llm_model=state.get("llm_model"),
        llm_fallback_used=state.get("llm_fallback_used", False),
        llm_validation_status=state.get("llm_validation_status"),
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
    add_trace: bool = True,
) -> PurchaseWorkflowGraphState:
    trace = list(context.node_trace)

    if add_trace:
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
        "selected_route": context.selected_route,
        "route_condition": context.route_condition,
        "llm_summary": context.llm_summary,
        "llm_status": context.llm_status,
        "llm_provider": context.llm_provider,
        "llm_model": context.llm_model,
        "llm_fallback_used": context.llm_fallback_used,
        "llm_validation_status": context.llm_validation_status,
        "explanation": context.explanation,
        "audit_reference": context.audit_reference,
        "audit_record": context.audit_record,
        "errors": context.errors,
        "node_trace": trace,
    }


def build_purchase_workflow_graph(agents, audit_service, llm_service=None):
    if llm_service is None:
        llm_service = LLMService()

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

        recommendation = context.final_recommendation["recommendation"]
        context.selected_route = select_route(recommendation)
        context.route_condition = ROUTE_CONDITIONS[context.selected_route]

        return _state_from_context(
            context,
            "routing_decision",
            (
                f"{recommendation} selected route "
                f"{context.selected_route}"
            ),
        )

    def create_route_node(route_name: str, node_name: str):
        def route_node(state: PurchaseWorkflowGraphState):
            context = _context_from_state(state)

            if context.selected_route != route_name:
                raise ValueError(
                    f"Route node {node_name} received "
                    f"selected route {context.selected_route}"
                )

            return _state_from_context(
                context,
                node_name,
                context.route_condition or route_name,
            )

        return route_node

    def summarize_justification(state: PurchaseWorkflowGraphState):
        context = _context_from_state(state)

        result = llm_service.summarize(
            context.purchase_request.justification
        )

        context.llm_summary = result["summary"]
        context.llm_status = result["status"]
        context.llm_provider = result["provider"]
        context.llm_model = result["model"]
        context.llm_fallback_used = result["fallback_used"]
        context.llm_validation_status = result["validation_status"]

        return _state_from_context(
            context,
            "summarize_justification",
            (
                f"LLM status={context.llm_status}; "
                f"fallback_used={context.llm_fallback_used}; "
                f"validation={context.llm_validation_status}"
            ),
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

        # Add this node to the trace BEFORE creating the audit record.
        # This ensures the stored audit contains the complete trace.
        context.node_trace.append({
            "node": "explanation_audit",
            "status": "completed",
            "workflow_id": context.workflow_id,
            "output": "Explanation created and audit record stored",
        })

        logger.info(
            "LangGraph node completed: explanation_audit | workflow_id=%s",
            context.workflow_id,
        )

        context.audit_record = audit_service.create_record(context)

        # Do not append the explanation_audit event a second time.
        return _state_from_context(
            context,
            "explanation_audit",
            "Explanation created and audit record stored",
            add_trace=False,
        )

    graph = StateGraph(PurchaseWorkflowGraphState)

    graph.add_node("initialize_context", initialize_context)
    graph.add_node("purchase_intake", run_intake)
    graph.add_node("budget", run_budget)
    graph.add_node("supplier_path", run_supplier)
    graph.add_node("exception", run_exception)
    graph.add_node("routing_decision", run_decision)

    graph.add_node(
        "request_info_route",
        create_route_node("MISSING_DATA", "request_info_route"),
    )
    graph.add_node(
        "budget_review_route",
        create_route_node("BUDGET_FLAG", "budget_review_route"),
    )
    graph.add_node(
        "exception_review_route",
        create_route_node("EXCEPTION", "exception_review_route"),
    )
    graph.add_node(
        "clean_procurement_route",
        create_route_node("CLEAN", "clean_procurement_route"),
    )

    graph.add_node("summarize_justification", summarize_justification)
    graph.add_node("explanation_audit", create_explanation_and_audit)

    graph.add_edge(START, "initialize_context")
    graph.add_edge("initialize_context", "purchase_intake")
    graph.add_edge("purchase_intake", "budget")
    graph.add_edge("budget", "supplier_path")
    graph.add_edge("supplier_path", "exception")
    graph.add_edge("exception", "routing_decision")

    graph.add_conditional_edges(
        "routing_decision",
        lambda state: state["selected_route"],
        {
            "MISSING_DATA": "request_info_route",
            "BUDGET_FLAG": "budget_review_route",
            "EXCEPTION": "exception_review_route",
            "CLEAN": "clean_procurement_route",
        },
    )

    graph.add_edge("request_info_route", "summarize_justification")
    graph.add_edge("budget_review_route", "summarize_justification")
    graph.add_edge("exception_review_route", "summarize_justification")
    graph.add_edge("clean_procurement_route", "summarize_justification")

    graph.add_edge("summarize_justification", "explanation_audit")

    graph.add_edge("explanation_audit", END)

    return graph.compile()
