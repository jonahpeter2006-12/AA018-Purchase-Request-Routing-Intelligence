from datetime import datetime, timezone


class AuditService:

    def __init__(self):
        self.records = {}

    def create_record(self, context):

        audit_reference = f"AUDIT-{context.workflow_id}"
        triggered_rules = []

        recommendation = (
            context.final_recommendation.get("recommendation")
            if context.final_recommendation
            else None
        )

        rule_mapping = {
            "REQUEST_INFO": "REQUIRED_INFORMATION_MISSING",
            "BUDGET_REVIEW": "BUDGET_REVIEW_REQUIRED",
            "PREFERRED_SUPPLIER": "PREFERRED_SUPPLIER_ROUTE",
            "EXCEPTION_REVIEW": "PURCHASE_EXCEPTION_REVIEW",
            "STANDARD_PROCUREMENT": "STANDARD_PROCUREMENT_ROUTE",
        }

        if recommendation in rule_mapping:
            triggered_rules.append(rule_mapping[recommendation])

        if context.exception_flags:
            if context.exception_flags.get("is_urgent"):
                triggered_rules.append("URGENT_REQUEST_FLAGGED")

        record = {
            "audit_reference": audit_reference,
            "workflow_id": context.workflow_id,
            "timestamp": datetime.now(timezone.utc).isoformat(),
            "request_reference": context.purchase_request.request_id,
            "agent_execution_sequence": [
                output.get("agent")
                for output in context.agent_outputs
            ],
            "major_agent_outputs": context.agent_outputs,
            "triggered_rules": triggered_rules,
            "final_recommendation": context.final_recommendation,
            "selected_route": context.selected_route,
            "route_condition": context.route_condition,
            "llm_summary": context.llm_summary,
            "llm_status": context.llm_status,
            "llm_provider": context.llm_provider,
            "llm_model": context.llm_model,
            "llm_fallback_used": context.llm_fallback_used,
            "llm_validation_status": context.llm_validation_status,
            "node_trace": context.node_trace,
            "errors": context.errors,
            "fallback_information": (
                "Required information was missing; budget evaluation was skipped."
                if not context.validated_request
                else None
            ),
        }

        self.records[audit_reference] = record
        return record

    def get_record(self, audit_reference: str):
        return self.records.get(audit_reference)
