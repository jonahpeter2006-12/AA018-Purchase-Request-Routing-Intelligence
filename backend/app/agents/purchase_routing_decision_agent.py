from backend.app.models.workflow_context import WorkflowContext


class PurchaseRoutingDecisionAgent:

    name = "Purchase Routing Decision Agent"

    def run(self, context: WorkflowContext) -> WorkflowContext:

        # Rule 1: Missing required information
        if not context.validated_request:
            recommendation = "REQUEST_INFO"
            reason = "Required purchase request information is missing."

        # Rule 2: Budget review takes precedence
        elif (
            not context.budget_status
            or context.budget_status["status"] == "BUDGET_REVIEW"
        ):
            recommendation = "BUDGET_REVIEW"
            reason = (
                "Budget is unavailable or the configured amount threshold "
                "has been exceeded."
            )

        # Rule 3: Preferred supplier without an exception
        elif (
            context.supplier_route
            and context.supplier_route["status"] == "PREFERRED_SUPPLIER"
            and context.exception_flags
            and not context.exception_flags["has_exception"]
        ):
            recommendation = "PREFERRED_SUPPLIER"
            reason = "Preferred supplier is available and no exception was identified."

        # Rule 4: Configured exception
        elif (
            context.exception_flags
            and context.exception_flags["has_exception"]
        ):
            recommendation = "EXCEPTION_REVIEW"
            reason = "A configured purchase exception requires review."

        # Rule 5: Standard procurement
        else:
            recommendation = "STANDARD_PROCUREMENT"
            reason = "Purchase request satisfies the configured standard routing rules."

        context.final_recommendation = {
            "agent": self.name,
            "recommendation": recommendation,
            "reason": reason,
            "workflow_id": context.workflow_id,
            "request_id": context.purchase_request.request_id,
        }

        context.agent_outputs.append(context.final_recommendation)

        return context
