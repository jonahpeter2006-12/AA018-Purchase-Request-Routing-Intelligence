from backend.app.models.workflow_context import WorkflowContext


class ExceptionAgent:

    name = "Exception Agent"

    def run(self, context: WorkflowContext) -> WorkflowContext:
        request = context.purchase_request

        has_exception = bool(
            request.exception_reason
            and request.exception_reason.strip()
        )

        is_urgent = request.urgency in ("HIGH", "CRITICAL")

        reasons = []

        if has_exception:
            reasons.append(
                f"Exception reason provided: {request.exception_reason}"
            )

        if is_urgent:
            reasons.append(
                f"Urgency level requires attention: {request.urgency}"
            )

        context.exception_flags = {
            "agent": self.name,
            "has_exception": has_exception,
            "is_urgent": is_urgent,
            "status": "EXCEPTION_REVIEW" if has_exception else "NO_EXCEPTION",
            "reasons": reasons,
        }

        context.agent_outputs.append(context.exception_flags)

        return context
