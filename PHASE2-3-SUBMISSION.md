# RealRails Batch 2 — Phase 2.3 Submission



## AA018 — Purchase Request Routing Intelligence



**Phase:** 2.3 — Controlled LLM Justification Summarization

**Domain:** Procurement Operations

**Status:** Implementation, local validation, Render deployment, and live Gemini verification completed.



### 1. Phase objective



Add optional LLM-assisted summarization of a purchase request's business justification while preserving deterministic procurement routing and decision authority.



The LLM is used only to summarize justification text. It cannot approve purchases, authorize transactions, select procurement routes, or change deterministic recommendations.



### 2. Implementation



- Added an optional `justification` field to purchase requests, with a maximum length of 1,000 characters.

- Added `LLMService` for controlled summarization.

- Added the LangGraph `summarize\_justification` node after conditional procurement routing and before explanation and audit.

- Added output validation for JSON structure, required key, string type, non-empty summary, and a maximum of 500 characters.

- Added deterministic fallback behavior when the provider is unavailable, times out, or returns invalid output.

- Skips summarization when no justification is provided.

- Added LLM status, provider, model, fallback, and validation metadata to workflow context and audit records.

- Updated the frontend to accept justification text and display the resulting summary and status.



### 3. Workflow



The Phase 2.2 deterministic procurement decision and conditional route remain authoritative.



The Phase 2.3 summarization node is executed after the selected route:



`Conditional Procurement Route → summarize\_justification → explanation\_audit`



The existing five procurement agents and deterministic decision rules are retained.



### 4. Safety and scope boundaries



- The LLM does not determine procurement recommendations.

- The LLM does not select conditional graph routes.

- The LLM does not authorize or execute purchases.

- Invalid or unavailable provider responses use a deterministic fallback.

- Provider failures do not stop procurement routing.

- No RAG, vector database, ERP integration, or external purchase execution was introduced.



### 5. Local validation evidence



| Validation | Result |

|---|---|

| Backend pytest suite | 20 passed |

| Python compilation | Passed |

| Frontend TypeScript/Vite production build | Passed |

| Vite modules transformed | 17 |

| API route test | HTTP 200 |

| Deterministic recommendation | Preserved |

| LLM fallback behavior | Passed |

| Audit metadata persistence | Passed |

| Summarization node trace | Passed |

| External provider call during offline tests | None |

| Git whitespace check | No whitespace errors reported |



The offline LLM tests use fake provider responses. They validate success-response handling, invalid-output fallback, empty-input skipping, provider timeout fallback, and unsupported-provider fallback.



### 6. Deployment and live provider verification

The Phase 2.3 backend is deployed and live Gemini summarization has been verified against the public Render API.

**Deployment evidence**

- Backend: https://aa018-purchase-routing-api.onrender.com
- Deployment commit: `82aeec6` — Add Gemini provider support.
- Provider: `gemini`.
- Model: `gemini-3.5-flash-lite`.

**Live API test**

| Field | Verified result |
|---|---|
| Request ID | `PR-GEMINI-20261211-004` |
| Workflow ID | `WF-77CB23D7` |
| Audit reference | `AUDIT-WF-77CB23D7` |
| Procurement recommendation | `PREFERRED_SUPPLIER` |
| Selected route | `CLEAN` |
| LLM status | `success` |
| LLM provider | `gemini` |
| LLM model | `gemini-3.5-flash-lite` |
| Fallback used | `false` |
| Validation status | `passed` |
| Workflow errors | None |

**Audit verification**

The live audit endpoint returned the stored audit record successfully. It confirmed:

- All five procurement agents executed.
- All nine LangGraph nodes completed.
- `summarize_justification` completed with `LLM status=success`.
- `explanation_audit` stored the completed workflow record.
- LLM provider, model, summary, fallback, and validation metadata were persisted.
- No workflow errors or fallback information were recorded.

The live summary was:

> Office supplies are required for employee onboarding and daily procurement operations.

The live test confirms that Gemini summarizes the justification without changing the deterministic procurement recommendation or conditional route.

The earlier offline tests remain separately documented: they use mocked provider responses to verify success-response handling, invalid-output fallback, empty-input skipping, timeout fallback, and unsupported-provider fallback.

### 7. Main implementation files
### 7. Main implementation files



- `backend/app/services/llm\_service.py`

- `backend/app/graphs/purchase\_workflow\_graph.py`

- `backend/app/services/purchase\_workflow\_service.py`

- `backend/app/services/audit\_service.py`

- `backend/app/models/purchase\_request.py`

- `backend/app/models/workflow\_context.py`

- `backend/tests/test\_llm\_service.py`

- `backend/tests/test\_purchase\_workflow\_graph.py`

- `frontend/src/App.tsx`

- `README.md`

- `repomix-output.xml`



### 8. Submission artifacts



- Updated project source code

- Updated project README

- Regenerated Repomix repository snapshot

- Backend test suite and LLM service tests

- Frontend production build validation



**Submission note:** This report includes local automated validation, the deployed Phase 2.3 backend, and successful live Gemini summarization verified through the public API and retrieved audit record. The LLM remains limited to justification summarization; deterministic procurement routing retains decision authority.
