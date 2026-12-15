# AA018 — Reviewer Demo Guide

**Target duration:** 2–3 minutes
**Live application:** https://aa018-purchase-routing-frontend.onrender.com

## Demo objective

Show how a procurement request is evaluated by five specialized agents, routed using deterministic rules, explained through a visible workflow trace, and recorded in an audit record. Demonstrate that the optional Gemini integration summarizes justification without deciding the procurement route.

## Suggested walkthrough

### 1. Introduce the business problem (15–20 seconds)

"Procurement requests can be incomplete, exceed available budgets, use preferred suppliers, or require exception review. AA018 provides a consistent and explainable routing recommendation."

Open the public application and show the four workspaces.

### 2. Submit a preferred-supplier request (40–50 seconds)

Use the preferred-supplier sample or enter:

| Field | Value |
|---|---|
| Request ID | `PR-POST32-001` |
| Requester | Post 3.2 Demo |
| Category | `IT_EQUIPMENT` |
| Amount | ₹32,000 |
| Cost center | `CC-210` |
| Budget available | Yes |
| Preferred supplier | Yes |
| Urgency | Normal |
| Exception reason | None |

Justification: "Purchase of workstation monitors from the approved hardware supplier for new employees."

Expected result:

- Recommendation: `PREFERRED_SUPPLIER`
- Selected route: `CLEAN`
- Triggered rule: `PREFERRED_SUPPLIER_ROUTE`

This exact request was successfully submitted to the live backend on 15 December 2026. Its workflow ID was `WF-6537FE20` and audit reference was `AUDIT-WF-6537FE20`.

### 3. Explain the decision and orchestration (30–40 seconds)

Open **Routing Decision** and point out:

- The final recommendation.
- Policy reasoning and triggered rule.
- Recommended next action.
- Audit reference.

Then open **Advanced Explainability** and show:

- The five agent outputs.
- The selected LangGraph route.
- The ordered node trace.
- The justification summary and LLM diagnostics.
- The audit record.

Explain that the decision agent selects the recommendation using deterministic policy rules. Gemini is only used for justification summarization.

### 4. Demonstrate budget priority (30–40 seconds)

Submit or load a request with:

| Field | Value |
|---|---|
| Request ID | `PR-POST32-002` |
| Category | `SOFTWARE` |
| Amount | ₹75,000 |
| Cost center | `CC-305` |
| Budget available | Yes |
| Preferred supplier | Yes |
| Urgency | High |
| Exception reason | None |

Expected result:

- Recommendation: `BUDGET_REVIEW`
- Selected route: `BUDGET_FLAG`

This demonstrates that exceeding the ₹50,000 threshold takes priority over preferred-supplier status.

This exact request was also verified against the live backend. Workflow ID: `WF-88C4C41E`. Audit reference: `AUDIT-WF-88C4C41E`.

### 5. Close with business value (15–20 seconds)

"AA018 turns procurement routing into a traceable workflow. Reviewers can see what each agent evaluated, which deterministic policy applied, why a route was selected, and what the optional LLM contributed. The system improves process visibility without delegating purchasing authority to an LLM."

## Additional scenarios

The application includes sample scenarios for:

- Standard procurement.
- Exception review.
- Missing required information.

All five deterministic outcomes are covered by the backend automated test suite. Do not describe these additional scenarios as fresh live cloud tests unless you execute them during the demonstration.

## Verified Post 3.2 evidence

Local validation on 15 December 2026:

- Backend: 37 tests passed.
- Frontend lint: zero warnings and zero errors.
- TypeScript check: passed.
- Production build: passed.

Cloud validation on 15 December 2026:

- Frontend: HTTP 200.
- Backend health: healthy.
- Preferred-supplier workflow: successful; audit retrieved.
- Budget-review workflow: successful; audit retrieved.
- Both cloud workflows: Gemini success, validation passed, no fallback, no errors.

## Demo preparation

- Open the public frontend before presenting.
- Allow time for Render free services to wake if they have been inactive.
- Keep the Advanced Explainability workspace ready.
- Use the built-in samples or the exact request values above.
- Do not expose API keys or other environment credentials.
- Explain that audit storage is in memory and that recommendations do not authorize purchases.
