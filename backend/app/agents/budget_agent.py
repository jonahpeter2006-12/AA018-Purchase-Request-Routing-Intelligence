from decimal import Decimal

from backend.app.models.workflow_context import WorkflowContext


class BudgetAgent:

    name = "Budget Agent"

    def __init__(self, amount_threshold: Decimal = Decimal("50000.00")):
        self.amount_threshold = amount_threshold

    def run(self, context: WorkflowContext) -> WorkflowContext:
        request = context.purchase_request

        if not context.validated_request:
            context.budget_status = {
                "agent": self.name,
                "status": "NOT_EVALUATED",
                "reasons": [
                    "Budget check skipped because required request information is missing."
                ],
            }
        else:
            reasons = []

            if not request.budget_available:
                reasons.append("Insufficient budget availability")

            if request.amount > self.amount_threshold:
                reasons.append(
                    f"Purchase amount exceeds the configured threshold "
                    f"of {self.amount_threshold}"
                )

            status = "BUDGET_REVIEW" if reasons else "BUDGET_AVAILABLE"

            context.budget_status = {
                "agent": self.name,
                "status": status,
                "amount": str(request.amount),
                "configured_threshold": str(self.amount_threshold),
                "budget_available": request.budget_available,
                "reasons": reasons,
            }

        context.agent_outputs.append(context.budget_status)

        return context
