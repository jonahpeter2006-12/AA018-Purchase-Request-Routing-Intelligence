import { useEffect, useState } from "react";
import "./App.css";

type WorkflowResult = {
  workflow_id: string;
  purchase_request: Record<string, unknown>;
  agent_outputs: Array<Record<string, unknown>>;
  final_recommendation: {
    recommendation: string;
    reason: string;
    workflow_id: string;
    request_id: string;
  };
  explanation: string;
  audit_reference: string;
  audit_record: Record<string, unknown>;
  selected_route?: string | null;
  route_condition?: string | null;
  node_trace?: Array<Record<string, unknown>>;
  llm_summary?: string | null;
  llm_status?: string;
  llm_provider?: string | null;
  llm_model?: string | null;
  llm_fallback_used?: boolean;
  llm_validation_status?: string | null;
  errors: string[];
};

const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL ?? "").replace(/\/+$/, "");

const initialForm = {
  request_id: "PR-2026-001",
  requester_name: "",
  category: "OFFICE_SUPPLIES",
  amount: "15000.00",
  cost_center: "CC-100",
  budget_available: true,
  preferred_supplier: false,
  urgency: "NORMAL",
  exception_reason: "",
  justification: "",
};

const agentDescriptions: Record<string, string> = {
  "Purchase Intake Agent": "Request validation and required information",
  "Budget Agent": "Budget availability and amount threshold",
  "Supplier Path Agent": "Preferred or standard supplier route",
  "Exception Agent": "Exception and urgency assessment",
  "Purchase Routing Decision Agent": "Final procurement recommendation",
};

function pretty(value: unknown) {
  return JSON.stringify(value, null, 2);
}

function NodeTrace({ trace }: { trace: unknown }) {
  const entries = Array.isArray(trace) ? trace : [];

  if (entries.length === 0) {
    return <p className="trace-empty">No execution trace was returned.</p>;
  }

  return (
    <ol className="node-trace-list">
      {entries.map((item, index) => {
        const event = item as Record<string, unknown>;
        const node = String(event.node ?? `Node ${index + 1}`);
        const status = String(event.status ?? "unknown");
        const output = String(event.output ?? "");

        return (
          <li className="node-trace-item" key={`${node}-${index}`}>
            <div className="node-trace-heading">
              <span className="trace-number">{String(index + 1).padStart(2, "0")}</span>
              <strong>{node.replaceAll("_", " ")}</strong>
              <span className={`trace-status ${status.toLowerCase()}`}>
                {status.replaceAll("_", " ")}
              </span>
            </div>
            {output && <p>{output}</p>}
          </li>
        );
      })}
    </ol>
  );
}

function App() {
  const [form, setForm] = useState(initialForm);
  const [result, setResult] = useState<WorkflowResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [health, setHealth] = useState("Checking");
  const [error, setError] = useState("");
  const [auditInput, setAuditInput] = useState("");
  const [auditResult, setAuditResult] = useState<Record<string, unknown> | null>(null);
  const [auditError, setAuditError] = useState("");

  useEffect(() => {
    fetch(`${API_BASE_URL}/health`)
      .then((response) => {
        if (!response.ok) throw new Error("Backend unavailable");
        return response.json();
      })
      .then((data) => setHealth(data.status === "healthy" ? "Connected" : "Unknown"))
      .catch(() => setHealth("Offline"));
  }, []);

  function updateField(name: string, value: string | boolean) {
    setForm((current) => ({ ...current, [name]: value }));
  }

  async function submitRequest(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true);
    setError("");
    setResult(null);
    setAuditResult(null);
    setAuditError("");

    try {
      const response = await fetch(`${API_BASE_URL}/api/purchase-requests/route`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...form,
          amount: form.amount.trim() ? form.amount : null,
          category: form.category || null,
          cost_center: form.cost_center.trim() || null,
          exception_reason: form.exception_reason.trim() || null,
          justification: form.justification.trim() || null,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          typeof data.detail === "string"
            ? data.detail
            : pretty(data.detail || data)
        );
      }

      setResult(data as WorkflowResult);
      setAuditInput(data.audit_reference || "");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to process request.");
    } finally {
      setLoading(false);
    }
  }

  async function retrieveAudit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setAuditError("");
    setAuditResult(null);

    if (!auditInput.trim()) {
      setAuditError("Enter an audit reference.");
      return;
    }

    try {
      const response = await fetch(
        `${API_BASE_URL}/api/audits/${encodeURIComponent(auditInput.trim())}`
      );
      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.detail || "Audit record not found.");
      }

      setAuditResult(data);
    } catch (err) {
      setAuditError(err instanceof Error ? err.message : "Audit lookup failed.");
    }
  }

  const recommendation = result?.final_recommendation?.recommendation;

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-mark">A</div>
          <div>
            <strong>AA018</strong>
            <span>PROCUREMENT INTELLIGENCE</span>
          </div>
        </div>

        <div className="nav-label">WORKSPACE</div>
        <a className="nav-item active" href="#overview">▦ <span>Overview</span></a>
        <a className="nav-item" href="#new-request">＋ <span>New request</span></a>
        <a className="nav-item" href="#workflow">◈ <span>Agent workflow</span></a>
        <a className="nav-item" href="#audit">▤ <span>Audit records</span></a>

        <div className="sidebar-bottom">
          <div className="system-card">
            <span className="status-dot" />
            <div>
              <strong>System status</strong>
              <span>{health === "Connected" ? "API operational" : health}</span>
            </div>
          </div>
          <span className="sidebar-version">AA018 · MVP v0.1.0</span>
        </div>
      </aside>

      <main className="main-content">
        <header className="topbar">
          <div className="breadcrumb">Workspace <span>/</span> Procurement</div>
          <div className="topbar-right">
            <span className={`connection ${health === "Connected" ? "online" : "offline"}`}>
              <span className="status-dot" /> API {health}
            </span>
            <div className="avatar">P</div>
          </div>
        </header>

        <section id="overview" className="page-heading">
          <div>
            <div className="eyebrow">PURCHASE OPERATIONS</div>
            <h1>Purchase Request Routing</h1>
            <p>Intelligent, explainable procurement decisions powered by specialized agents.</p>
          </div>
          <a href="#new-request" className="primary-button">＋ New request</a>
        </section>

        <section className="stats-grid">
          <div className="stat-card">
            <span className="stat-label">WORKFLOW ENGINE</span>
            <strong>5 Agents</strong>
            <span className="stat-foot">Specialized processing agents</span>
          </div>
          <div className="stat-card">
            <span className="stat-label">BUDGET THRESHOLD</span>
            <strong>₹50,000</strong>
            <span className="stat-foot">Configured review threshold</span>
          </div>
          <div className="stat-card">
            <span className="stat-label">DECISION ENGINE</span>
            <strong>Rule-based</strong>
            <span className="stat-foot">Deterministic routing logic</span>
          </div>
          <div className="stat-card">
            <span className="stat-label">BACKEND API</span>
            <strong className={health === "Connected" ? "healthy-text" : "offline-text"}>
              {health}
            </strong>
            <span className="stat-foot">FastAPI service · Port 8011</span>
          </div>
        </section>

        <section id="new-request" className="content-card">
          <div className="section-heading">
            <div>
              <div className="eyebrow">REQUEST INTAKE</div>
              <h2>Create purchase request</h2>
              <p>Enter procurement details to start the five-agent routing workflow.</p>
            </div>
            <span className="step-tag">STEP 01 / SUBMIT</span>
          </div>

          <form onSubmit={submitRequest}>
            <div className="form-grid">
              <label>
                Request ID <span className="required">*</span>
                <input required maxLength={50} value={form.request_id}
                  onChange={(e) => updateField("request_id", e.target.value)} />
              </label>
              <label>
                Requester name <span className="required">*</span>
                <input required maxLength={100} placeholder="Enter requester name"
                  value={form.requester_name}
                  onChange={(e) => updateField("requester_name", e.target.value)} />
              </label>
              <label>
                Purchase category <span className="required">*</span>
                <select required value={form.category}
                  onChange={(e) => updateField("category", e.target.value)}>
                  <option value="OFFICE_SUPPLIES">Office supplies</option>
                  <option value="IT_EQUIPMENT">IT equipment</option>
                  <option value="SOFTWARE">Software</option>
                  <option value="SERVICES">Services</option>
                  <option value="OTHER">Other</option>
                </select>
              </label>
              <label>
                Purchase amount (INR) <span className="required">*</span>
                <input required type="number" min="0.01" max="9999999999.99"
                  step="0.01" value={form.amount}
                  onChange={(e) => updateField("amount", e.target.value)} />
              </label>
              <label>
                Cost center <span className="required">*</span>
                <input required maxLength={50} placeholder="e.g. CC-100"
                  value={form.cost_center}
                  onChange={(e) => updateField("cost_center", e.target.value)} />
              </label>
              <label>
                Urgency level
                <select value={form.urgency}
                  onChange={(e) => updateField("urgency", e.target.value)}>
                  <option value="LOW">Low</option>
                  <option value="NORMAL">Normal</option>
                  <option value="HIGH">High</option>
                  <option value="CRITICAL">Critical</option>
                </select>
              </label>
            </div>

            <div className="toggle-grid">
              <label className="toggle-option">
                <input type="checkbox" checked={form.budget_available}
                  onChange={(e) => updateField("budget_available", e.target.checked)} />
                <span><strong>Budget available</strong><small>Funds are available for this request</small></span>
              </label>
              <label className="toggle-option">
                <input type="checkbox" checked={form.preferred_supplier}
                  onChange={(e) => updateField("preferred_supplier", e.target.checked)} />
                <span><strong>Preferred supplier</strong><small>A preferred supplier has been identified</small></span>
              </label>
            </div>

            <label className="full-field">
              Exception reason <span className="optional">OPTIONAL</span>
              <textarea maxLength={500} rows={3}
                placeholder="Describe any special procurement exception..."
                value={form.exception_reason}
                onChange={(e) => updateField("exception_reason", e.target.value)} />
            </label>

            <label className="full-field">
              Procurement justification <span className="optional">OPTIONAL</span>
              <textarea maxLength={1000} rows={4}
                placeholder="Explain why this purchase is needed. The AI will summarize this text only; it will not make the routing decision."
                value={form.justification}
                onChange={(e) => updateField("justification", e.target.value)} />
              <small>{form.justification.length}/1000 characters</small>
            </label>

            <div className="form-footer">
              <span>Fields marked * are required. Amount threshold: ₹50,000.</span>
              <button className="primary-button" type="submit" disabled={loading}>
                {loading ? "Processing workflow..." : "Run routing workflow →"}
              </button>
            </div>
          </form>

          {error && <div className="alert error-alert">{error}</div>}
        </section>

        <section id="workflow-explainer" className="content-card workflow-explainer">
          <div className="section-heading">
            <div>
              <div className="eyebrow">HOW THE SYSTEM WORKS</div>
              <h2>Five-agent procurement workflow</h2>
              <p>Five specialized agents process the request. LangGraph then selects one conditional route based on the final recommendation. All routes converge on explanation and audit.</p>
            </div>
            <span className="step-tag">DETERMINISTIC</span>
          </div>

          <div className="workflow-input">
            <span className="workflow-node-label">BUSINESS INPUT</span>
            <strong>Purchase request</strong>
            <p>Request ID, requester, category, amount, cost center, budget availability, supplier preference, urgency and exception reason.</p>
          </div>

          <div className="workflow-connector">↓</div>

          <div className="workflow-agent-grid">
            <article className="workflow-agent">
              <span className="workflow-agent-number">01</span>
              <div>
                <h3>Purchase Intake Agent</h3>
                <p><strong>Responsibility:</strong> Validate the request and identify missing required information.</p>
                <p><strong>Uses:</strong> Purchase request fields.</p>
                <p><strong>Output:</strong> Validated request or missing-information status.</p>
              </div>
            </article>

            <article className="workflow-agent">
              <span className="workflow-agent-number">02</span>
              <div>
                <h3>Budget Agent</h3>
                <p><strong>Responsibility:</strong> Evaluate budget availability and the configured amount threshold.</p>
                <p><strong>Uses:</strong> Validated request, amount, budget availability and ₹50,000 threshold.</p>
                <p><strong>Output:</strong> Budget status, threshold and evaluation reasons.</p>
              </div>
            </article>

            <article className="workflow-agent">
              <span className="workflow-agent-number">03</span>
              <div>
                <h3>Supplier Path Agent</h3>
                <p><strong>Responsibility:</strong> Identify the preferred or standard supplier route.</p>
                <p><strong>Uses:</strong> Validated request and preferred-supplier information.</p>
                <p><strong>Output:</strong> Supplier route and reason.</p>
              </div>
            </article>

            <article className="workflow-agent">
              <span className="workflow-agent-number">04</span>
              <div>
                <h3>Exception Agent</h3>
                <p><strong>Responsibility:</strong> Identify exception reasons and urgency flags.</p>
                <p><strong>Uses:</strong> Exception reason and urgency level.</p>
                <p><strong>Output:</strong> Exception flags, urgency flag and reasons.</p>
              </div>
            </article>

            <article className="workflow-agent workflow-agent-final">
              <span className="workflow-agent-number">05</span>
              <div>
                <h3>Purchase Routing Decision Agent</h3>
                <p><strong>Responsibility:</strong> Combine the preceding agent results and apply deterministic decision priority.</p>
                <p><strong>Uses:</strong> Validation, budget, supplier and exception results.</p>
                <p><strong>Output:</strong> Final procurement routing recommendation and reason.</p>
              </div>
            </article>
          </div>

          <div className="workflow-connector">↓</div>

          <div className="workflow-output">
            <span className="workflow-node-label">EXPLANATION AND AUDIT</span>
            <strong>Converged explanation and audit node</strong>
            <p>Every conditional route converges on explanation_audit. The audit record includes the selected route, route condition, ordered LangGraph node trace, agent outputs, triggered rules, recommendation, errors and fallback information.</p>
          </div>

          <div className="conditional-routing">
            <div className="eyebrow">LANGGRAPH CONDITIONAL ROUTING</div>
            <h3>Four possible routes after the routing decision</h3>
            <div className="route-grid">
              <div className="route-card">
                <strong>MISSING_DATA</strong>
                <span>REQUEST_INFO</span>
                <small>request_info_route</small>
              </div>
              <div className="route-card">
                <strong>BUDGET_FLAG</strong>
                <span>BUDGET_REVIEW</span>
                <small>budget_review_route</small>
              </div>
              <div className="route-card">
                <strong>EXCEPTION</strong>
                <span>EXCEPTION_REVIEW</span>
                <small>exception_review_route</small>
              </div>
              <div className="route-card">
                <strong>CLEAN</strong>
                <span>STANDARD_PROCUREMENT or PREFERRED_SUPPLIER</span>
                <small>clean_procurement_route</small>
              </div>
            </div>
            <p className="workflow-note">The routing decision agent remains the business-policy authority. Conditional route nodes record the selected path; they do not authorize or execute purchases.</p>
          </div>

          <div className="workflow-connector">?</div>

          <div className="context-explainer">
            <div className="eyebrow">SHARED WORKFLOW CONTEXT</div>
            <h3>Run-scoped shared data</h3>
            <p>The workflow service initializes one WorkflowContext for each purchase request. Each agent reads relevant information and adds its structured output to that context. Later agents use the earlier results. This context belongs to that workflow run; it is not permanent memory.</p>
            <div className="context-fields">
              <span>purchase_request</span>
              <span>validated_request</span>
              <span>budget_status</span>
              <span>supplier_route</span>
              <span>exception_flags</span>
              <span>agent_outputs</span>
              <span>final_recommendation</span>
              <span>explanation</span>
              <span>audit_reference</span>
              <span>selected_route</span>
              <span>route_condition</span>
              <span>node_trace</span>
              <span>errors</span>
            </div>
          </div>

          <div className="decision-priority">
            <div className="eyebrow">DETERMINISTIC DECISION PRIORITY</div>
            <ol>
              <li><strong>REQUEST_INFO</strong> — required information is missing.</li>
              <li><strong>BUDGET_REVIEW</strong> — budget is unavailable or amount exceeds ₹50,000.</li>
              <li><strong>PREFERRED_SUPPLIER</strong> — preferred supplier is available and there is no exception.</li>
              <li><strong>EXCEPTION_REVIEW</strong> — a configured exception reason is present.</li>
              <li><strong>STANDARD_PROCUREMENT</strong> — none of the preceding conditions applies.</li>
            </ol>
            <p className="workflow-note">High or critical urgency is recorded as an urgency flag in the audit. Urgency alone does not automatically select EXCEPTION_REVIEW.</p>
          </div>
        </section>
        {result && (
          <>
            <section id="workflow" className="content-card result-section">
              <div className="section-heading">
                <div>
                  <div className="eyebrow">WORKFLOW COMPLETED</div>
                  <h2>Agent execution results</h2>
                  <p>Actual outputs returned by the FastAPI workflow.</p>
                </div>
                <span className="step-tag">{result.workflow_id}</span>
              </div>

              <div className="agent-list">
                {result.agent_outputs?.map((agent, index) => {
                  const name = String(agent.agent || `Agent ${index + 1}`);
                  const status = String(agent.status || "COMPLETED");
                  return (
                    <div className="agent-row" key={`${name}-${index}`}>
                      <div className="agent-number">{String(index + 1).padStart(2, "0")}</div>
                      <div className="agent-info">
                        <strong>{name}</strong>
                        <span>{agentDescriptions[name] || "Workflow execution"}</span>
                      </div>
                      <span className={`agent-status ${status.toLowerCase()}`}>
                        {status.replaceAll("_", " ")}
                      </span>
                      <details className="agent-details">
                        <summary>Details</summary>
                        <pre>{pretty(agent)}</pre>
                      </details>
                    </div>
                  );
                })}
              </div>

              <div className="execution-trace-card">
                <div className="eyebrow">LANGGRAPH EXECUTION TRACE</div>
                <h3>Actual node execution order</h3>
                <p>Ordered node events returned by the backend for this workflow run.</p>
                <NodeTrace trace={result.node_trace} />
              </div>

              <div className="context-live-view">
                <div className="eyebrow">LIVE WORKFLOW CONTEXT</div>
                <h3>Actual data from this execution</h3>
                <p>These are the request and structured agent outputs returned by the completed workflow.</p>

                <details open>
                  <summary>Business input — purchase request</summary>
                  <pre>{pretty(result.purchase_request)}</pre>
                </details>

                <details>
                  <summary>Shared context — agent outputs</summary>
                  <pre>{pretty(result.agent_outputs)}</pre>
                </details>
              </div>
            </section>

            <section className="content-card recommendation-card">
              <div className="eyebrow">FINAL ROUTING DECISION</div>
              <div className="recommendation-title">
                <h2>{recommendation?.replaceAll("_", " ") || "Decision pending"}</h2>
                <span className="decision-tag">DETERMINISTIC</span>
              </div>
              <p className="reason-text">{result.final_recommendation?.reason}</p>
              <div className="route-summary">
                <div>
                  <span>SELECTED LANGGRAPH ROUTE</span>
                  <strong>{result.selected_route || "Not returned"}</strong>
                </div>
                <div>
                  <span>ROUTE CONDITION</span>
                  <strong>{result.route_condition || "Not returned"}</strong>
                </div>
              </div>
              <div className="explanation-box">
                <strong>Decision explanation</strong>
                <p>{result.explanation}</p>
              </div>

              <div className="explanation-box">
                <strong>AI justification summary</strong>
                <p>{result.llm_summary || "No justification summary was generated."}</p>
                <p>
                  LLM status: <strong>{(result.llm_status || "not returned").replaceAll("_", " ")}</strong>
                  {result.llm_fallback_used && " ? deterministic fallback used"}
                </p>
                {result.llm_validation_status && (
                  <p>Output validation: {result.llm_validation_status.replaceAll("_", " ")}</p>
                )}
              </div>

              {result.errors?.length > 0 && (
                <div className="alert error-alert">
                  {result.errors.map((item, index) => <p key={index}>{item}</p>)}
                </div>
              )}
              <div className="decision-evidence">
                <div className="eyebrow">DECISION EVIDENCE</div>
                <h3>Triggered audit rules</h3>
                <p>Rules recorded by the backend audit service for this workflow.</p>
                {Array.isArray(result.audit_record?.triggered_rules) &&
                 result.audit_record.triggered_rules.length > 0 ? (
                  <ul>
                    {result.audit_record.triggered_rules.map((rule, index) => (
                      <li key={`${String(rule)}-${index}`}>{String(rule).replaceAll("_", " ")}</li>
                    ))}
                  </ul>
                ) : (
                  <p>No triggered-rule list was returned in this audit record.</p>
                )}
                <details>
                  <summary>Inspect complete audit evidence</summary>
                  <pre>{pretty(result.audit_record)}</pre>
                </details>
              </div>
              <div className="audit-reference">
                <div><span>AUDIT REFERENCE</span><strong>{result.audit_reference}</strong></div>
                <button type="button" className="secondary-button"
                  onClick={() => {
                    navigator.clipboard?.writeText(result.audit_reference);
                  }}>Copy reference</button>
              </div>
            </section>
          </>
        )}

        <section id="audit" className="content-card">
          <div className="section-heading">
            <div>
              <div className="eyebrow">TRACEABILITY</div>
              <h2>Audit record lookup</h2>
              <p>Retrieve a workflow audit record using its reference.</p>
            </div>
            <span className="step-tag">AUDIT</span>
          </div>
          <form className="audit-form" onSubmit={retrieveAudit}>
            <input placeholder="e.g. AUDIT-WF-12345678"
              value={auditInput}
              onChange={(e) => setAuditInput(e.target.value)} />
            <button className="primary-button" type="submit">Retrieve audit →</button>
          </form>
          {auditError && <div className="alert error-alert">{auditError}</div>}
          {auditResult && (
            <div className="audit-trace-result">
              <div className="route-summary">
                <div>
                  <span>SELECTED LANGGRAPH ROUTE</span>
                  <strong>{String(auditResult.selected_route ?? "Not returned")}</strong>
                </div>
                <div>
                  <span>ROUTE CONDITION</span>
                  <strong>{String(auditResult.route_condition ?? "Not returned")}</strong>
                </div>
              </div>
              <div className="execution-trace-card">
                <div className="eyebrow">STORED LANGGRAPH EXECUTION TRACE</div>
                <h3>Audited node execution order</h3>
                <NodeTrace trace={auditResult.node_trace} />
              </div>
              <details>
                <summary>Inspect complete retrieved audit record</summary>
                <pre className="json-output">{pretty(auditResult)}</pre>
              </details>
            </div>
          )}
          {result?.audit_record && (
            <details className="audit-inline">
              <summary>View audit record from latest workflow</summary>
              <pre className="json-output">{pretty(result.audit_record)}</pre>
            </details>
          )}
        </section>

        <footer className="footer">
          AA018 Purchase Request Routing Intelligence <span>·</span> Phase 2.3 - Controlled LLM Summarization
        </footer>
      </main>
    </div>
  );
}

export default App;

