from backend.app.models.workflow_context import WorkflowContext


class SupplierPathAgent:

    name = "Supplier Path Agent"

    def run(self, context: WorkflowContext) -> WorkflowContext:
        request = context.purchase_request

        if request.preferred_supplier:
            status = "PREFERRED_SUPPLIER"
            reason = "Request indicates a preferred supplier"
        else:
            status = "STANDARD_SUPPLIER"
            reason = "No preferred supplier indicated"

        context.supplier_route = {
            "agent": self.name,
            "status": status,
            "preferred_supplier": request.preferred_supplier,
            "reason": reason,
        }

        context.agent_outputs.append(context.supplier_route)

        return context
