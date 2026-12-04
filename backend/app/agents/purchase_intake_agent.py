from backend.app.models.workflow_context import WorkflowContext


class PurchaseIntakeAgent:

    name = "Purchase Intake Agent"

    def run(self, context: WorkflowContext) -> WorkflowContext:
        request = context.purchase_request

        required_fields = {
            "category": request.category,
            "amount": request.amount,
            "cost_center": request.cost_center,
        }

        missing_fields = [
            field
            for field, value in required_fields.items()
            if value is None or (isinstance(value, str) and not value.strip())
        ]

        if missing_fields:
            context.validated_request = None
            context.errors.append(
                f"Missing required fields: {', '.join(missing_fields)}"
            )
            result = {
                "agent": self.name,
                "status": "NEEDS_INFORMATION",
                "missing_fields": missing_fields,
            }
        else:
            context.validated_request = request.model_dump(mode="json")

            result = {
                "agent": self.name,
                "status": "VALIDATED",
                "request_id": request.request_id,
                "category": request.category,
                "amount": str(request.amount),
                "cost_center": request.cost_center,
            }

        context.agent_outputs.append(result)

        return context
