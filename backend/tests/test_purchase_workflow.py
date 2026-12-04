from backend.app.models.purchase_request import PurchaseRequest
from backend.app.services.purchase_workflow_service import PurchaseWorkflowService


def make_request(**overrides):
    data = {
        "request_id": "PR-TEST-001",
        "requester_name": "Automated Tester",
        "category": "OFFICE_SUPPLIES",
        "amount": "1500.00",
        "cost_center": "CC-101",
        "budget_available": True,
        "preferred_supplier": False,
        "urgency": "NORMAL",
        "exception_reason": None,
    }
    data.update(overrides)
    return PurchaseRequest(**data)


def run_workflow(**overrides):
    service = PurchaseWorkflowService()
    workflow = service.run(make_request(**overrides))
    return workflow


def test_standard_procurement():
    workflow = run_workflow()

    assert workflow.final_recommendation["recommendation"] == "STANDARD_PROCUREMENT"
    assert len(workflow.agent_outputs) == 5


def test_preferred_supplier():
    workflow = run_workflow(preferred_supplier=True)

    assert workflow.final_recommendation["recommendation"] == "PREFERRED_SUPPLIER"
    assert workflow.supplier_route["status"] == "PREFERRED_SUPPLIER"


def test_budget_unavailable():
    workflow = run_workflow(budget_available=False)

    assert workflow.budget_status["status"] == "BUDGET_REVIEW"
    assert workflow.final_recommendation["recommendation"] == "BUDGET_REVIEW"


def test_exception_review():
    workflow = run_workflow(
        exception_reason="Requires exception review"
    )

    assert workflow.exception_flags["has_exception"] is True
    assert workflow.final_recommendation["recommendation"] == "EXCEPTION_REVIEW"


def test_missing_required_information():
    workflow = run_workflow(
        category=None,
        amount=None,
        cost_center=None,
    )

    assert workflow.final_recommendation["recommendation"] == "REQUEST_INFO"
    assert workflow.budget_status["status"] == "NOT_EVALUATED"


def test_amount_above_configured_threshold():
    workflow = run_workflow(amount="60000.00")

    assert workflow.budget_status["status"] == "BUDGET_REVIEW"
    assert workflow.final_recommendation["recommendation"] == "BUDGET_REVIEW"


def test_audit_record_contains_five_agents():
    workflow = run_workflow()

    assert workflow.audit_record is not None
    assert len(workflow.audit_record["agent_execution_sequence"]) == 5
    assert workflow.audit_record["request_reference"] == "PR-TEST-001"
    assert workflow.audit_record["final_recommendation"]["recommendation"] == "STANDARD_PROCUREMENT"
