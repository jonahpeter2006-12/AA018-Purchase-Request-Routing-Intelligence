\# AA018 — Phase 3.1 Submission



\## Productized Procurement Business Workspace



\### 1. Project Overview



Phase 3.1 transforms the AA018 Purchase Request Routing Intelligence application into a productized procurement workspace while preserving the existing Phase 2.3 workflow engine.



The application provides business users with clear procurement routing recommendations, supporting policy explanations, case history, audit lookup, and a separate technical explainability view.



\### 2. Workspace Features



\#### New Request / Overview

\- Structured purchase request intake.

\- Sample procurement scenarios for demonstrating routing outcomes.

\- Clear display of the ₹50,000 budget threshold.

\- Advisory-only workflow positioning.



\#### Routing Decision

\- Business-facing procurement recommendation.

\- Policy reasoning and supporting checks.

\- Triggered routing rules and audit reference.

\- Recommended next action.

\- Copyable routing brief and audit reference.

\- Optional informational justification summary.



\#### Cases \& Audit Lookup

\- Browser-local purchase request history.

\- Ability to reopen previously saved cases.

\- Local review-status tracking.

\- Separate backend audit lookup.

\- Clear distinction between browser-local history and backend in-memory audit records.



\#### Advanced Explainability

\- Detailed outputs from all five agents.

\- Actual LangGraph node execution trace.

\- Conditional routing information.

\- Shared workflow context and audit details.

\- Optional LLM diagnostics and justification-summary validation status.



\### 3. Architecture and Decision Governance



The procurement recommendation remains deterministic and authoritative.



The five agents are:

1\. Purchase Intake Agent

2\. Budget Agent

3\. Supplier Path Agent

4\. Exception Agent

5\. Purchase Routing Decision Agent



Supported recommendation outcomes:

\- `REQUEST\_INFO`

\- `BUDGET\_REVIEW`

\- `PREFERRED\_SUPPLIER`

\- `EXCEPTION\_REVIEW`

\- `STANDARD\_PROCUREMENT`



Optional Gemini summarization is limited to informational justification summaries. It does not determine or modify procurement routes, recommendations, approvals, or purchase execution.



The application does not authorize, approve, place, or execute purchases.



\### 4. Validation Results



| Validation | Result |

|---|---|

| Backend automated tests | 37 passed |

| Frontend lint | 0 warnings and 0 errors |

| TypeScript compilation | Passed |

| Vite production build | Passed |

| Production modules transformed | 17 |

| Manual routing scenarios | Five recommendation outcomes exercised |

| Backend audit retrieval | Exercised |

| Desktop and mobile UI evidence | Captured |



\### 5. Evidence Screenshots



The following screenshots are included in the `evidence` folder:



1\. `phase3-1-01-desktop-dashboard.png`

2\. `phase3-1-02-routing-decision.png`

3\. `phase3-1-03-cases-and-audit.png`

4\. `phase3-1-04-advanced-explainability.png`

5\. `phase3-1-05-mobile-dashboard.png`



\### 6. Scope and Limitations



\- The application provides recommendations only; it does not authorize or execute purchases.

\- No external ERP integration is included.

\- Browser-local case history is stored in localStorage and capped at 12 cases.

\- Backend audit records are in-memory and reset when the backend restarts.

\- Local review statuses do not represent backend approvals or procurement authorization.

\- Gemini is optional and restricted to informational justification summarization.

\- The existing Phase 2.3 workflow engine is preserved.



\### 7. Submission Status



Phase 3.1 frontend changes and evidence are prepared for review.



\*\*Validation summary:\*\* 37 backend tests passed, frontend lint passed with zero warnings or errors, and the TypeScript/Vite production build completed successfully.



\*\*Base commit:\*\* `9d925ae`



\*\*Git status:\*\* Phase 3.1 changes and evidence remain uncommitted. No commit, push, deployment, or Repomix regeneration is included in this submission preparation.
