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
  errors: string[];
};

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
    fetch("/health")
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
      const response = await fetch("/api/purchase-requests/route", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...form,
          amount: form.amount.trim() ? form.amount : null,
          category: form.category || null,
          cost_center: form.cost_center.trim() || null,
          exception_reason: form.exception_reason.trim() || null,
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
        `/api/audits/${encodeURIComponent(auditInput.trim())}`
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
            <span className="stat-foot">FastAPI service · Port 8000</span>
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

            <div className="form-footer">
              <span>Fields marked * are required. Amount threshold: ₹50,000.</span>
              <button className="primary-button" type="submit" disabled={loading}>
                {loading ? "Processing workflow..." : "Run routing workflow →"}
              </button>
            </div>
          </form>

          {error && <div className="alert error-alert">{error}</div>}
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
            </section>

            <section className="content-card recommendation-card">
              <div className="eyebrow">FINAL ROUTING DECISION</div>
              <div className="recommendation-title">
                <h2>{recommendation?.replaceAll("_", " ") || "Decision pending"}</h2>
                <span className="decision-tag">DETERMINISTIC</span>
              </div>
              <p className="reason-text">{result.final_recommendation?.reason}</p>
              <div className="explanation-box">
                <strong>Decision explanation</strong>
                <p>{result.explanation}</p>
              </div>
              {result.errors?.length > 0 && (
                <div className="alert error-alert">
                  {result.errors.map((item, index) => <p key={index}>{item}</p>)}
                </div>
              )}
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
          {auditResult && <pre className="json-output">{pretty(auditResult)}</pre>}
          {result?.audit_record && (
            <details className="audit-inline">
              <summary>View audit record from latest workflow</summary>
              <pre className="json-output">{pretty(result.audit_record)}</pre>
            </details>
          )}
        </section>

        <footer className="footer">
          AA018 Purchase Request Routing Intelligence <span>·</span> Deterministic Agentic AI MVP
        </footer>
      </main>
    </div>
  );
}

export default App;
