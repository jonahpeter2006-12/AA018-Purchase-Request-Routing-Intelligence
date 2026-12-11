from backend.app.models.purchase_request import PurchaseRequest
from backend.app.services.purchase_workflow_service import PurchaseWorkflowService


def create_validation_request():
    return PurchaseRequest(
        request_id="PR-2026-001",
        requester_name="Phase 2.2 graph test",
        category="OFFICE_SUPPLIES",
        amount="15000.00",
        cost_center="CC-100",
        budget_available=True,
        preferred_supplier=True,
        urgency="NORMAL",
        exception_reason=None,
    )


def test_langgraph_executes_nodes_through_conditional_clean_route():
    service = PurchaseWorkflowService()
    result = service.run(create_validation_request())

    expected_nodes = [
        "initialize_context",
        "purchase_intake",
        "budget",
        "supplier_path",
        "exception",
        "routing_decision",
        "clean_procurement_route",
        "summarize_justification",
        "explanation_audit",
    ]

    actual_nodes = [event["node"] for event in result.node_trace]

    assert actual_nodes == expected_nodes
    assert all(event["status"] == "completed" for event in result.node_trace)


def test_langgraph_preserves_preferred_supplier_recommendation():
    service = PurchaseWorkflowService()
    result = service.run(create_validation_request())

    assert result.final_recommendation["recommendation"] == "PREFERRED_SUPPLIER"
    assert result.final_recommendation["reason"] == (
        "Preferred supplier is available and no exception was identified."
    )
    assert result.selected_route == "CLEAN"
    assert result.route_condition == (
        "Final recommendation is STANDARD_PROCUREMENT or PREFERRED_SUPPLIER"
    )
    assert result.errors == []


def test_langgraph_preserves_audit_retrieval_and_agent_sequence():
    service = PurchaseWorkflowService()
    result = service.run(create_validation_request())

    retrieved_record = service.get_audit_record(result.audit_reference)

    assert retrieved_record is not None
    assert retrieved_record["audit_reference"] == result.audit_reference
    assert retrieved_record["agent_execution_sequence"] == [
        "Purchase Intake Agent",
        "Budget Agent",
        "Supplier Path Agent",
        "Exception Agent",
        "Purchase Routing Decision Agent",
    ]

    assert retrieved_record["selected_route"] == "CLEAN"
    assert retrieved_record["route_condition"] == result.route_condition
    assert retrieved_record["node_trace"] == result.node_trace
    assert retrieved_record["llm_status"] == "skipped"
    assert retrieved_record["llm_summary"] is None
    assert retrieved_record["llm_fallback_used"] is False
    assert retrieved_record["node_trace"][-1]["node"] == "explanation_audit"

import pytest


@pytest.mark.parametrize(
    "overrides, expected_recommendation, expected_route, expected_node",
    [
        (
            {
                "category": None,
                "amount": None,
                "cost_center": None,
            },
            "REQUEST_INFO",
            "MISSING_DATA",
            "request_info_route",
        ),
        (
            {"budget_available": False},
            "BUDGET_REVIEW",
            "BUDGET_FLAG",
            "budget_review_route",
        ),
        (
            {"exception_reason": "Requires exception review"},
            "EXCEPTION_REVIEW",
            "EXCEPTION",
            "exception_review_route",
        ),
        (
            {},
            "STANDARD_PROCUREMENT",
            "CLEAN",
            "clean_procurement_route",
        ),
        (
            {"preferred_supplier": True},
            "PREFERRED_SUPPLIER",
            "CLEAN",
            "clean_procurement_route",
        ),
    ],
)
def test_conditional_routes_and_audit(
    overrides,
    expected_recommendation,
    expected_route,
    expected_node,
):
    data = {
        "request_id": "PR-ROUTE-TEST",
        "requester_name": "Phase 2.2 Route Tester",
        "category": "OFFICE_SUPPLIES",
        "amount": "1500.00",
        "cost_center": "CC-101",
        "budget_available": True,
        "preferred_supplier": False,
        "urgency": "NORMAL",
        "exception_reason": None,
    }
    data.update(overrides)

    service = PurchaseWorkflowService()
    result = service.run(PurchaseRequest(**data))

    assert result.final_recommendation["recommendation"] == (
        expected_recommendation
    )
    assert result.selected_route == expected_route

    actual_nodes = [event["node"] for event in result.node_trace]

    assert expected_node in actual_nodes
    assert actual_nodes[-3] == expected_node
    assert actual_nodes[-2] == "summarize_justification"
    assert actual_nodes[-1] == "explanation_audit"

    assert result.llm_status == "skipped"
    assert result.llm_summary is None


    retrieved_record = service.get_audit_record(result.audit_reference)

    assert retrieved_record is not None
    assert retrieved_record["selected_route"] == expected_route
    assert retrieved_record["route_condition"] == result.route_condition
    assert retrieved_record["node_trace"] == result.node_trace
