from backend.app.models.purchase_request import PurchaseRequest
from backend.app.services.purchase_workflow_service import PurchaseWorkflowService


def create_validation_request():
    return PurchaseRequest(
        request_id="PR-2026-001",
        requester_name="Phase 2.1 graph test",
        category="OFFICE_SUPPLIES",
        amount="15000.00",
        cost_center="CC-100",
        budget_available=True,
        preferred_supplier=True,
        urgency="NORMAL",
        exception_reason=None,
    )


def test_langgraph_executes_nodes_in_linear_order():
    service = PurchaseWorkflowService()
    result = service.run(create_validation_request())

    expected_nodes = [
        "initialize_context",
        "purchase_intake",
        "budget",
        "supplier_path",
        "exception",
        "routing_decision",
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
