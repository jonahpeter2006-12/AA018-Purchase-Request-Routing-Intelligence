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

type WorkspaceView = "request" | "decision" | "cases" | "explainability";
type LocalReviewNote = "unreviewed" | "follow_up" | "ready_for_handoff";

type FormState = {
  request_id: string;
  requester_name: string;
  category: string;
  amount: string;
  cost_center: string;
  budget_available: boolean;
  preferred_supplier: boolean;
  urgency: string;
  exception_reason: string;
  justification: string;
};

type SavedCase = {
  workflowId: string;
  auditReference: string;
  requestId: string;
  requesterName: string;
  category: string;
  amount: string;
  recommendation: string;
  savedAt: string;
  localStatus: LocalReviewNote;
  result: WorkflowResult;
};

const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL ?? "").replace(/\/+$/, "");
const LOCAL_CASES_KEY = "aa018_browser_recent_cases_v1";
const MAX_SAVED_CASES = 12;

const initialForm: FormState = {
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

const sampleScenarios: Array<{ label: string; values: Partial<FormState> }> = [
  {
    label: "Standard Purchase",
    values: {
      request_id: "PR-2026-101",
      requester_name: "Asha Nair",
      category: "OFFICE_SUPPLIES",
      amount: "15000.00",
      cost_center: "CC-100",
      budget_available: true,
      preferred_supplier: false,
      urgency: "NORMAL",
      exception_reason: "",
      justification: "Quarterly replenishment of stationery and printer consumables for regional office.",
    },
  },
  {
    label: "Preferred Supplier",
    values: {
      request_id: "PR-2026-102",
      requester_name: "Rohan Verma",
      category: "IT_EQUIPMENT",
      amount: "32000.00",
      cost_center: "CC-210",
      budget_available: true,
      preferred_supplier: true,
      urgency: "NORMAL",
      exception_reason: "",
      justification: "Workstation monitors ordered from the approved hardware vendor for new hires.",
    },
  },
  {
    label: "Budget Review (>₹50k)",
    values: {
      request_id: "PR-2026-103",
      requester_name: "Meera Kapoor",
      category: "SOFTWARE",
      amount: "75000.00",
      cost_center: "CC-305",
      budget_available: true,
      preferred_supplier: true,
      urgency: "HIGH",
      exception_reason: "",
      justification: "Annual analytics license renewal required before current contract expires.",
    },
  },
  {
    label: "Exception Review",
    values: {
      request_id: "PR-2026-104",
      requester_name: "Vikram Iyer",
      category: "SERVICES",
      amount: "24000.00",
      cost_center: "CC-410",
      budget_available: true,
      preferred_supplier: false,
      urgency: "HIGH",
      exception_reason: "Single-source specialist required for legacy equipment calibration.",
      justification: "Only certified calibration vendor available within the maintenance window.",
    },
  },
  {
    label: "Missing Information",
    values: {
      request_id: "PR-2026-105",
      requester_name: "Priya Menon",
      category: "",
      amount: "",
      cost_center: "",
      budget_available: true,
      preferred_supplier: false,
      urgency: "NORMAL",
      exception_reason: "",
      justification: "Initial request submitted before finalizing cost center and vendor quote.",
    },
  },
];

const recommendationMetadata: Record<
  string,
  {
    title: string;
    badge: string;
    tone: "success" | "warning" | "info";
    nextActionTitle: string;
    nextActionText: string;
  }
> = {
  REQUEST_INFO: {
    title: "Additional Information Needed",
    badge: "Missing Details",
    tone: "warning",
    nextActionTitle: "Complete missing request details and resubmit",
    nextActionText:
      "Add the missing purchase category, amount, or cost center, then run the routing check again.",
  },
  BUDGET_REVIEW: {
    title: "Budget Review Required",
    badge: "Review Required",
    tone: "warning",
    nextActionTitle: "Coordinate finance / budget review before requisition",
    nextActionText:
      "Budget is marked unavailable or the purchase exceeds the ₹50,000 policy threshold. Copy the routing brief and audit reference for your budget review handoff.",
  },
  EXCEPTION_REVIEW: {
    title: "Exception Review Required",
    badge: "Exception Review",
    tone: "warning",
    nextActionTitle: "Provide exception details for procurement review",
    nextActionText:
      "A procurement exception reason was entered. Share the routing brief, exception details, and audit reference through your standard exception review process.",
  },
  PREFERRED_SUPPLIER: {
    title: "Preferred Supplier Route",
    badge: "Preferred Route",
    tone: "success",
    nextActionTitle: "Proceed via preferred supplier requisition channel",
    nextActionText:
      "No budget block or exception was found and a preferred supplier is available. Follow your standard purchasing process with the preferred supplier and retain the audit reference.",
  },
  STANDARD_PROCUREMENT: {
    title: "Standard Procurement Route",
    badge: "Standard Route",
    tone: "success",
    nextActionTitle: "Proceed via standard procurement process",
    nextActionText:
      "Request satisfies standard policy routing rules. Continue with your regular procurement intake process and retain the audit reference for traceability.",
  },
};

const agentDescriptions: Record<string, string> = {
  "Purchase Intake Agent": "Request validation and required information",
  "Budget Agent": "Budget availability and ₹50,000 threshold check",
  "Supplier Path Agent": "Preferred or standard supplier route",
  "Exception Agent": "Exception and urgency assessment",
  "Purchase Routing Decision Agent": "Final deterministic procurement recommendation",
};

const localStatusLabels: Record<LocalReviewNote, string> = {
  unreviewed: "Unreviewed (local)",
  follow_up: "Follow-up noted (local)",
  ready_for_handoff: "Ready for handoff (local)",
};

function pretty(value: unknown) {
  return JSON.stringify(value, null, 2);
}

function formatLabel(value: unknown, fallback = "Not reported") {
  if (typeof value !== "string" || !value.trim()) return fallback;
  return value.replaceAll("_", " ");
}

function formatAmount(value: unknown) {
  if (value === null || value === undefined || value === "") return "Not provided";
  const num = Number(value);
  if (Number.isNaN(num)) return String(value);
  return `₹${num.toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function loadBrowserCases(): SavedCase[] {
  try {
    const raw = window.localStorage.getItem(LOCAL_CASES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as SavedCase[]) : [];
  } catch {
    return [];
  }
}

function saveBrowserCases(cases: SavedCase[]) {
  try {
    window.localStorage.setItem(LOCAL_CASES_KEY, JSON.stringify(cases));
  } catch {
    // Ignore browser storage quota or privacy-mode restrictions
  }
}

function formFromRequest(req: Record<string, unknown>): FormState {
  return {
    request_id: String(req.request_id ?? ""),
    requester_name: String(req.requester_name ?? ""),
    category: req.category ? String(req.category) : "",
    amount: req.amount !== null && req.amount !== undefined ? String(req.amount) : "",
    cost_center: req.cost_center ? String(req.cost_center) : "",
    budget_available: Boolean(req.budget_available),
    preferred_supplier: Boolean(req.preferred_supplier),
    urgency: String(req.urgency ?? "NORMAL"),
    exception_reason: req.exception_reason ? String(req.exception_reason) : "",
    justification: req.justification ? String(req.justification) : "",
  };
}

function extractBusinessChecks(result: WorkflowResult) {
  const outputs = Array.isArray(result.agent_outputs) ? result.agent_outputs : [];
  const byAgent = new Map<string, Record<string, unknown>>();
  for (const item of outputs) {
    if (typeof item?.agent === "string") {
      byAgent.set(item.agent, item);
    }
  }

  const intake = byAgent.get("Purchase Intake Agent");
  const budget = byAgent.get("Budget Agent");
  const supplier = byAgent.get("Supplier Path Agent");
  const exception = byAgent.get("Exception Agent");

  const checks: Array<{ label: string; detail: string; status: string }> = [];

  if (intake) {
    const missing = Array.isArray(intake.missing_fields)
      ? intake.missing_fields.map((f) => formatLabel(f)).join(", ")
      : "";
    checks.push({
      label: "Required Information",
      status: formatLabel(intake.status),
      detail: missing
        ? `Missing required fields: ${missing}.`
        : "Category, amount, and cost center were provided.",
    });
  }

  if (budget) {
    const reasons = Array.isArray(budget.reasons)
      ? budget.reasons.map(String).join("; ")
      : "";
    checks.push({
      label: "Budget & ₹50,000 Threshold",
      status: formatLabel(budget.status),
      detail:
        reasons ||
        "Budget is marked available and amount is within the ₹50,000 policy threshold.",
    });
  }

  if (supplier) {
    checks.push({
      label: "Supplier Path",
      status: formatLabel(supplier.status),
      detail: String(supplier.reason ?? "Supplier preference evaluated."),
    });
  }

  if (exception) {
    const reasons = Array.isArray(exception.reasons)
      ? exception.reasons.map(String).join("; ")
      : "";
    checks.push({
      label: "Exceptions & Urgency",
      status: formatLabel(exception.status),
      detail: reasons || "No procurement exception or elevated urgency flagged.",
    });
  }

  return checks;
}

function LlmSummaryPanel({
  summary,
  status,
  provider,
  model,
  fallbackUsed,
  validationStatus,
  showDiagnostics = true,
}: {
  summary?: unknown;
  status?: unknown;
  provider?: unknown;
  model?: unknown;
  fallbackUsed?: unknown;
  validationStatus?: unknown;
  showDiagnostics?: boolean;
}) {
  const summaryText =
    typeof summary === "string" && summary.trim() ? summary : null;
  const statusText =
    typeof status === "string" && status.trim() ? status : null;
  const providerText =
    typeof provider === "string" && provider.trim() ? provider : null;
  const modelText = typeof model === "string" && model.trim() ? model : null;
  const validationText =
    typeof validationStatus === "string" && validationStatus.trim()
      ? validationStatus
      : null;

  const fallbackLabel =
    fallbackUsed === true
      ? "Yes (deterministic fallback)"
      : fallbackUsed === false
        ? "No"
        : "Not reported";

  const businessStatusLabel =
    statusText === "skipped"
      ? "Skipped (no justification entered)"
      : fallbackUsed === true
        ? "Text normalized fallback used"
        : statusText === "success"
          ? "Summary generated"
          : formatLabel(statusText, "Not returned");

  return (
    <aside
      className="llm-summary-card"
      aria-label="Informational requester justification summary"
    >
      <div className="llm-summary-header">
        <div>
          <div className="eyebrow">INFORMATIONAL JUSTIFICATION SUMMARY</div>
          <h3>Requester justification summary</h3>
        </div>
        <span className="informational-tag">
          INFORMATIONAL ONLY — NOT USED FOR ROUTING
        </span>
      </div>
      <p className="llm-summary-disclaimer">
        Summarizes the requester&apos;s optional justification text only. It is
        not procurement evidence and does not influence deterministic routing,
        recommendations, or approvals.
      </p>
      {summaryText ? (
        <p className="llm-summary-text">{summaryText}</p>
      ) : (
        <p className="llm-summary-empty">
          {statusText === "skipped"
            ? "No procurement justification was provided; summarization was skipped."
            : "No justification summary was generated."}
        </p>
      )}
      {showDiagnostics ? (
        <div className="llm-meta-grid">
          <div>
            <span>LLM STATUS</span>
            <strong>{formatLabel(statusText, "Not returned")}</strong>
          </div>
          <div>
            <span>PROVIDER</span>
            <strong>{providerText || "Not reported"}</strong>
          </div>
          <div>
            <span>MODEL</span>
            <strong>{modelText || "Not reported"}</strong>
          </div>
          <div>
            <span>VALIDATION</span>
            <strong>{formatLabel(validationText, "Not reported")}</strong>
          </div>
          <div>
            <span>FALLBACK USED</span>
            <strong>{fallbackLabel}</strong>
          </div>
        </div>
      ) : (
        <p className="llm-business-status">
          Summary status: <strong>{businessStatusLabel}</strong>
        </p>
      )}
    </aside>
  );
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
  const [activeView, setActiveView] = useState<WorkspaceView>("request");
  const [form, setForm] = useState<FormState>(initialForm);
  const [result, setResult] = useState<WorkflowResult | null>(null);
  const [recentCases, setRecentCases] = useState<SavedCase[]>(() => loadBrowserCases());
  const [loading, setLoading] = useState(false);
  const [health, setHealth] = useState("Checking");
  const [error, setError] = useState("");
  const [copyFeedback, setCopyFeedback] = useState("");
  const [auditInput, setAuditInput] = useState("");
  const [auditResult, setAuditResult] = useState<Record<string, unknown> | null>(null);
  const [auditError, setAuditError] = useState("");
  const [auditLoading, setAuditLoading] = useState(false);

  useEffect(() => {
    fetch(`${API_BASE_URL}/health`)
      .then((response) => {
        if (!response.ok) throw new Error("Backend unavailable");
        return response.json();
      })
      .then((data) => setHealth(data.status === "healthy" ? "Connected" : "Unknown"))
      .catch(() => setHealth("Offline"));
  }, []);

  function updateField(name: keyof FormState, value: string | boolean) {
    setForm((current) => ({ ...current, [name]: value }));
  }

  function applyScenario(values: Partial<FormState>) {
    setForm({ ...initialForm, ...values });
    setError("");
  }

  function copyText(text: string, label: string) {
    if (!navigator.clipboard?.writeText) {
      setCopyFeedback("Clipboard unavailable in this browser.");
      return;
    }
    navigator.clipboard
      .writeText(text)
      .then(() => {
        setCopyFeedback(`${label} copied.`);
        window.setTimeout(() => setCopyFeedback(""), 2500);
      })
      .catch(() => setCopyFeedback("Unable to copy to clipboard."));
  }

  function updateLocalReviewStatus(auditReference: string, status: LocalReviewNote) {
    setRecentCases((current) => {
      const updated = current.map((item) =>
        item.auditReference === auditReference ? { ...item, localStatus: status } : item
      );
      saveBrowserCases(updated);
      return updated;
    });
  }

  async function submitRequest(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true);
    setError("");
    setCopyFeedback("");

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

      const workflowResult = data as WorkflowResult;
      setResult(workflowResult);
      setAuditInput(workflowResult.audit_reference || "");
      setAuditResult(null);
      setAuditError("");

      const newCase: SavedCase = {
        workflowId: workflowResult.workflow_id,
        auditReference: workflowResult.audit_reference,
        requestId: String(
          workflowResult.purchase_request?.request_id ?? form.request_id
        ),
        requesterName: String(
          workflowResult.purchase_request?.requester_name ?? form.requester_name
        ),
        category: workflowResult.purchase_request?.category
          ? String(workflowResult.purchase_request.category)
          : "Not provided",
        amount: formatAmount(workflowResult.purchase_request?.amount),
        recommendation:
          workflowResult.final_recommendation?.recommendation ?? "UNKNOWN",
        savedAt: new Date().toLocaleString(),
        localStatus: "unreviewed",
        result: workflowResult,
      };

      setRecentCases((current) => {
        const filtered = current.filter(
          (item) => item.auditReference !== newCase.auditReference
        );
        const updated = [newCase, ...filtered].slice(0, MAX_SAVED_CASES);
        saveBrowserCases(updated);
        return updated;
      });

      setActiveView("decision");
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

    setAuditLoading(true);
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
    } finally {
      setAuditLoading(false);
    }
  }

  function openSavedCase(item: SavedCase, targetView: WorkspaceView = "decision") {
    setResult(item.result);
    setAuditInput(item.auditReference);
    setCopyFeedback("");
    setActiveView(targetView);
  }

  function clearBrowserHistory() {
    setRecentCases([]);
    saveBrowserCases([]);
  }

  const recommendationCode = result?.final_recommendation?.recommendation ?? "";
  const recMeta = recommendationMetadata[recommendationCode] ?? {
    title: formatLabel(recommendationCode, "Routing decision"),
    badge: "Evaluated",
    tone: "info" as const,
    nextActionTitle: "Review routing details",
    nextActionText:
      "Review the decision evidence and audit reference before proceeding.",
  };

  const triggeredRules = Array.isArray(result?.audit_record?.triggered_rules)
    ? result.audit_record.triggered_rules
    : [];
  const businessChecks = result ? extractBusinessChecks(result) : [];
  const activeSavedCase = result
    ? recentCases.find((item) => item.auditReference === result.audit_reference)
    : undefined;
  const urgencyLevel = String(result?.purchase_request?.urgency ?? "NORMAL");
  const isUrgentFlagged =
    urgencyLevel === "HIGH" ||
    urgencyLevel === "CRITICAL" ||
    triggeredRules.includes("URGENT_REQUEST_FLAGGED");

  const auditedRecommendation =
    auditResult &&
    typeof auditResult.final_recommendation === "object" &&
    auditResult.final_recommendation !== null
      ? (auditResult.final_recommendation as Record<string, unknown>)
      : null;
  const auditedRules = Array.isArray(auditResult?.triggered_rules)
    ? auditResult.triggered_rules
    : [];
  const auditedMeta = recommendationMetadata[
    String(auditedRecommendation?.recommendation ?? "")
  ];

  const viewTitles: Record<WorkspaceView, string> = {
    request: "New Purchase Request",
    decision: "Routing Decision",
    cases: "Cases & Audit Lookup",
    explainability: "Advanced Explainability",
  };

  function buildRoutingBrief(workflow: WorkflowResult) {
    const code = workflow.final_recommendation?.recommendation ?? "UNKNOWN";
    const meta = recommendationMetadata[code];
    return [
      `AA018 Purchase Request Routing Brief`,
      `Request ID: ${String(workflow.purchase_request?.request_id ?? "")}`,
      `Requester: ${String(workflow.purchase_request?.requester_name ?? "")}`,
      `Category: ${formatLabel(workflow.purchase_request?.category, "Not provided")}`,
      `Amount: ${formatAmount(workflow.purchase_request?.amount)}`,
      `Cost Center: ${String(workflow.purchase_request?.cost_center ?? "Not provided")}`,
      `Urgency: ${String(workflow.purchase_request?.urgency ?? "NORMAL")}`,
      `Recommendation: ${meta?.title ?? formatLabel(code)} (${code})`,
      `Reason: ${workflow.final_recommendation?.reason ?? ""}`,
      `Next Action: ${meta?.nextActionTitle ?? ""}`,
      `Audit Reference: ${workflow.audit_reference}`,
      `Note: Advisory policy routing only; does not authorize or execute purchases.`,
    ].join("\n");
  }

  return (
    <div className="app-shell">
      <aside className="sidebar" aria-label="Workspace navigation">
        <div className="brand">
          <div className="brand-mark">A</div>
          <div>
            <strong>AA018</strong>
            <span>PROCUREMENT ROUTING</span>
          </div>
        </div>

        <div className="nav-label">WORKSPACE</div>
        <button
          type="button"
          className={`nav-item ${activeView === "request" ? "active" : ""}`}
          onClick={() => setActiveView("request")}
        >
          ＋ <span>New Request</span>
        </button>
        <button
          type="button"
          className={`nav-item ${activeView === "decision" ? "active" : ""}`}
          onClick={() => setActiveView("decision")}
        >
          ✓ <span>Routing Decision</span>
        </button>
        <button
          type="button"
          className={`nav-item ${activeView === "cases" ? "active" : ""}`}
          onClick={() => setActiveView("cases")}
        >
          ▤ <span>Cases &amp; Audit</span>
        </button>

        <div className="nav-label nav-label-spaced">TRANSPARENCY</div>
        <button
          type="button"
          className={`nav-item ${activeView === "explainability" ? "active" : ""}`}
          onClick={() => setActiveView("explainability")}
        >
          ◈ <span>Advanced Explainability</span>
        </button>

        <div className="sidebar-bottom">
          <div className="system-card">
            <span className="status-dot" />
            <div>
              <strong>Routing Service</strong>
              <span>{health === "Connected" ? "API operational" : health}</span>
            </div>
          </div>
          <span className="sidebar-version">AA018 · Phase 2.3</span>
        </div>
      </aside>

      <main className="main-content">
        <header className="topbar">
          <div className="breadcrumb">
            Procurement Workspace <span>/</span> {viewTitles[activeView]}
          </div>
          <div className="topbar-right">
            <span className={`connection ${health === "Connected" ? "online" : "offline"}`}>
              <span className="status-dot" /> API {health}
            </span>
            <div className="avatar" title="Procurement Workspace">PR</div>
          </div>
        </header>

        <nav className="mobile-nav" aria-label="Mobile workspace navigation">
          <button
            type="button"
            className={activeView === "request" ? "active" : ""}
            onClick={() => setActiveView("request")}
          >
            New Request
          </button>
          <button
            type="button"
            className={activeView === "decision" ? "active" : ""}
            onClick={() => setActiveView("decision")}
          >
            Decision
          </button>
          <button
            type="button"
            className={activeView === "cases" ? "active" : ""}
            onClick={() => setActiveView("cases")}
          >
            Cases &amp; Audit
          </button>
          <button
            type="button"
            className={activeView === "explainability" ? "active" : ""}
            onClick={() => setActiveView("explainability")}
          >
            Explainability
          </button>
        </nav>

        {activeView === "request" && (
          <>
            <section className="page-heading">
              <div>
                <div className="eyebrow">PROCUREMENT OPERATIONS</div>
                <h1>Purchase Request Routing</h1>
                <p>
                  Submit a purchase request to determine the required procurement route, policy
                  checks, and audit reference. Routing guidance only — does not authorize or execute
                  purchases.
                </p>
              </div>
              {result && (
                <button
                  type="button"
                  className="secondary-button"
                  onClick={() => setActiveView("decision")}
                >
                  View latest decision →
                </button>
              )}
            </section>

            <section className="stats-grid" aria-label="Workspace policy overview">
              <div className="stat-card">
                <span className="stat-label">BUDGET THRESHOLD</span>
                <strong>₹50,000</strong>
                <span className="stat-foot">Configured policy review threshold</span>
              </div>
              <div className="stat-card">
                <span className="stat-label">ROUTING AUTHORITY</span>
                <strong>Policy Rules</strong>
                <span className="stat-foot">Deterministic routing recommendations</span>
              </div>
              <div className="stat-card">
                <span className="stat-label">JUSTIFICATION SUMMARY</span>
                <strong>Informational</strong>
                <span className="stat-foot">Optional summary; never routes</span>
              </div>
              <div className="stat-card">
                <span className="stat-label">BROWSER CASE HISTORY</span>
                <strong>{recentCases.length}</strong>
                <span className="stat-foot">Saved locally in this browser</span>
              </div>
            </section>

            <section id="new-request" className="content-card">
              <div className="section-heading">
                <div>
                  <div className="eyebrow">BUSINESS INPUT</div>
                  <h2>Submit purchase request</h2>
                  <p>
                    Enter request details below. Missing category, amount, or cost center routes to
                    information collection.
                  </p>
                </div>
                <span className="step-tag">ADVISORY ROUTING</span>
              </div>

              <div className="scenario-bar" aria-label="Sample purchase request presets">
                <span>Try a sample scenario:</span>
                {sampleScenarios.map((preset) => (
                  <button
                    key={preset.label}
                    type="button"
                    className="scenario-chip"
                    onClick={() => applyScenario(preset.values)}
                  >
                    {preset.label}
                  </button>
                ))}
              </div>

              <form onSubmit={submitRequest}>
                <div className="form-grid">
                  <label>
                    Request ID <span className="required">*</span>
                    <input
                      required
                      maxLength={50}
                      value={form.request_id}
                      onChange={(e) => updateField("request_id", e.target.value)}
                    />
                  </label>
                  <label>
                    Requester name <span className="required">*</span>
                    <input
                      required
                      maxLength={100}
                      placeholder="Enter requester full name"
                      value={form.requester_name}
                      onChange={(e) => updateField("requester_name", e.target.value)}
                    />
                  </label>
                  <label>
                    Purchase category <span className="policy-hint">REQUIRED FOR ROUTING</span>
                    <select
                      value={form.category}
                      onChange={(e) => updateField("category", e.target.value)}
                    >
                      <option value="">-- Not specified (triggers info request) --</option>
                      <option value="OFFICE_SUPPLIES">Office supplies</option>
                      <option value="IT_EQUIPMENT">IT equipment</option>
                      <option value="SOFTWARE">Software</option>
                      <option value="SERVICES">Services</option>
                      <option value="OTHER">Other</option>
                    </select>
                  </label>
                  <label>
                    Purchase amount (INR) <span className="policy-hint">THRESHOLD ₹50,000</span>
                    <input
                      type="number"
                      min="0.01"
                      max="9999999999.99"
                      step="0.01"
                      placeholder="Leave blank if quote is pending"
                      value={form.amount}
                      onChange={(e) => updateField("amount", e.target.value)}
                    />
                  </label>
                  <label>
                    Cost center <span className="policy-hint">REQUIRED FOR ROUTING</span>
                    <input
                      maxLength={50}
                      placeholder="e.g. CC-100"
                      value={form.cost_center}
                      onChange={(e) => updateField("cost_center", e.target.value)}
                    />
                  </label>
                  <label>
                    Urgency level
                    <select
                      value={form.urgency}
                      onChange={(e) => updateField("urgency", e.target.value)}
                    >
                      <option value="LOW">Low</option>
                      <option value="NORMAL">Normal</option>
                      <option value="HIGH">High (flagged for attention)</option>
                      <option value="CRITICAL">Critical (flagged for attention)</option>
                    </select>
                  </label>
                </div>

                <div className="toggle-grid">
                  <label className="toggle-option">
                    <input
                      type="checkbox"
                      checked={form.budget_available}
                      onChange={(e) => updateField("budget_available", e.target.checked)}
                    />
                    <span>
                      <strong>Budget available</strong>
                      <small>Confirmed funds are available for this cost center</small>
                    </span>
                  </label>
                  <label className="toggle-option">
                    <input
                      type="checkbox"
                      checked={form.preferred_supplier}
                      onChange={(e) => updateField("preferred_supplier", e.target.checked)}
                    />
                    <span>
                      <strong>Preferred supplier identified</strong>
                      <small>Request uses an approved or preferred supplier</small>
                    </span>
                  </label>
                </div>

                <label className="full-field">
                  Exception reason <span className="optional">OPTIONAL</span>
                  <textarea
                    maxLength={500}
                    rows={2}
                    placeholder="Describe any special procurement exception (e.g., sole-source or policy waiver)..."
                    value={form.exception_reason}
                    onChange={(e) => updateField("exception_reason", e.target.value)}
                  />
                </label>

                <label className="full-field">
                  Procurement justification <span className="optional">OPTIONAL · INFORMATIONAL</span>
                  <textarea
                    maxLength={1000}
                    rows={3}
                    placeholder="Explain the business need. If supplied, an optional concise summary is generated for readability only — it never affects routing."
                    value={form.justification}
                    onChange={(e) => updateField("justification", e.target.value)}
                  />
                  <small>{form.justification.length}/1000 characters</small>
                </label>

                <div className="form-footer">
                  <span>
                    Request ID and requester name are required. Budget review threshold: ₹50,000.
                  </span>
                  <div className="button-group">
                    <button
                      type="button"
                      className="secondary-button"
                      onClick={() => applyScenario(initialForm)}
                    >
                      Reset form
                    </button>
                    <button className="primary-button" type="submit" disabled={loading}>
                      {loading ? "Evaluating policy rules..." : "Get routing recommendation →"}
                    </button>
                  </div>
                </div>
              </form>

              {error && <div className="alert error-alert">{error}</div>}
            </section>
          </>
        )}

        {activeView === "decision" && (
          <>
            <section className="page-heading">
              <div>
                <div className="eyebrow">BUSINESS DECISION VIEW</div>
                <h1>Routing Recommendation &amp; Next Action</h1>
                <p>
                  Clear procurement recommendation, policy reasoning, supporting evidence, and
                  recommended next step.
                </p>
              </div>
              <div className="button-group">
                <button
                  type="button"
                  className="secondary-button"
                  onClick={() => setActiveView("request")}
                >
                  ＋ New request
                </button>
                {result && (
                  <button
                    type="button"
                    className="secondary-button"
                    onClick={() => setActiveView("explainability")}
                  >
                    Advanced Explainability →
                  </button>
                )}
              </div>
            </section>

            {!result ? (
              <section className="content-card empty-state-card">
                <div className="eyebrow">NO ACTIVE REQUEST</div>
                <h2>No purchase request evaluated yet</h2>
                <p>
                  Submit a new purchase request or open a saved request from Cases &amp; Audit to
                  review its routing recommendation.
                </p>
                <div className="button-group">
                  <button
                    type="button"
                    className="primary-button"
                    onClick={() => setActiveView("request")}
                  >
                    ＋ Create purchase request
                  </button>
                  <button
                    type="button"
                    className="secondary-button"
                    onClick={() => setActiveView("cases")}
                  >
                    Open Cases &amp; Audit
                  </button>
                </div>
              </section>
            ) : (
              <>
                <section className={`content-card recommendation-card tone-${recMeta.tone}`}>
                  <div className="recommendation-top">
                    <div>
                      <div className="eyebrow">AUTHORITATIVE POLICY RECOMMENDATION</div>
                      <div className="recommendation-title">
                        <h2>{recMeta.title}</h2>
                        <span className={`status-pill tone-${recMeta.tone}`}>{recMeta.badge}</span>
                      </div>
                    </div>
                    <span className="decision-tag">{recommendationCode}</span>
                  </div>

                  <p className="reason-text">{result.final_recommendation?.reason}</p>

                  {isUrgentFlagged && (
                    <div className="urgency-banner">
                      <strong>Urgency attention flag ({urgencyLevel}):</strong> Recorded in the audit
                      trail for reviewer awareness. Urgency alone does not override budget or
                      exception policy rules.
                    </div>
                  )}

                  <div className="request-snapshot">
                    <div>
                      <span>REQUEST ID</span>
                      <strong>{String(result.purchase_request?.request_id ?? "-")}</strong>
                    </div>
                    <div>
                      <span>REQUESTER</span>
                      <strong>{String(result.purchase_request?.requester_name ?? "-")}</strong>
                    </div>
                    <div>
                      <span>CATEGORY</span>
                      <strong>
                        {formatLabel(result.purchase_request?.category, "Not provided")}
                      </strong>
                    </div>
                    <div>
                      <span>AMOUNT</span>
                      <strong>{formatAmount(result.purchase_request?.amount)}</strong>
                    </div>
                    <div>
                      <span>COST CENTER</span>
                      <strong>{String(result.purchase_request?.cost_center ?? "Not provided")}</strong>
                    </div>
                    <div>
                      <span>URGENCY</span>
                      <strong>{urgencyLevel}</strong>
                    </div>
                  </div>
                </section>

                <div className="decision-two-col">
                  <section className="content-card">
                    <div className="eyebrow">WHY THIS RECOMMENDATION WAS MADE</div>
                    <h2>Policy checks &amp; reasoning</h2>
                    <p className="section-subcopy">{result.explanation}</p>

                    <div className="checks-list">
                      {businessChecks.map((check) => (
                        <div className="check-item" key={check.label}>
                          <div className="check-item-header">
                            <strong>{check.label}</strong>
                            <span className="check-badge">{check.status}</span>
                          </div>
                          <p>{check.detail}</p>
                        </div>
                      ))}
                    </div>

                    <div className="decision-evidence">
                      <div className="eyebrow">AUTHORITATIVE POLICY EVIDENCE</div>
                      <h3>Triggered policy rules</h3>
                      {triggeredRules.length > 0 ? (
                        <ul className="rules-list">
                          {triggeredRules.map((rule, index) => (
                            <li key={`${String(rule)}-${index}`}>
                              {formatLabel(rule)} <code>{String(rule)}</code>
                            </li>
                          ))}
                        </ul>
                      ) : (
                        <p>No triggered rules were returned.</p>
                      )}
                    </div>

                    <div className="audit-reference">
                      <div>
                        <span>AUDIT REFERENCE</span>
                        <strong>{result.audit_reference}</strong>
                      </div>
                      <button
                        type="button"
                        className="secondary-button"
                        onClick={() => copyText(result.audit_reference, "Audit reference")}
                      >
                        Copy reference
                      </button>
                    </div>
                  </section>

                  <div className="decision-side-col">
                    <section className="content-card next-action-card">
                      <div className="eyebrow">RECOMMENDED NEXT ACTION</div>
                      <h2>{recMeta.nextActionTitle}</h2>
                      <p className="next-action-body">{recMeta.nextActionText}</p>
                      <p className="advisory-disclaimer">
                        Advisory routing only — this application does not approve, authorize, place,
                        or execute purchases.
                      </p>

                      <div className="action-stack">
                        <button
                          type="button"
                          className="primary-button"
                          onClick={() => {
                            setForm(formFromRequest(result.purchase_request));
                            setError("");
                            setActiveView("request");
                          }}
                        >
                          Edit &amp; Resubmit Request
                        </button>
                        <button
                          type="button"
                          className="secondary-button"
                          onClick={() =>
                            copyText(buildRoutingBrief(result), "Routing brief")
                          }
                        >
                          Copy Routing Brief for Offline Handoff
                        </button>
                        <button
                          type="button"
                          className="secondary-button"
                          onClick={() => setActiveView("explainability")}
                        >
                          Inspect Technical Explainability &amp; Audit
                        </button>
                      </div>

                      {copyFeedback && <div className="copy-feedback">{copyFeedback}</div>}

                      <div className="local-note-box">
                        <label>
                          <span>BROWSER-LOCAL TRACKING NOTE</span>
                          <select
                            value={activeSavedCase?.localStatus ?? "unreviewed"}
                            onChange={(e) =>
                              updateLocalReviewStatus(
                                result.audit_reference,
                                e.target.value as LocalReviewNote
                              )
                            }
                          >
                            <option value="unreviewed">Unreviewed (local)</option>
                            <option value="follow_up">Follow-up noted (local)</option>
                            <option value="ready_for_handoff">Ready for handoff (local)</option>
                          </select>
                        </label>
                        <small>
                          Recorded in this browser&apos;s localStorage only — not saved to backend or
                          sent to other systems.
                        </small>
                      </div>
                    </section>

                    <section className="content-card llm-summary-section">
                      <LlmSummaryPanel
                        summary={result.llm_summary}
                        status={result.llm_status}
                        provider={result.llm_provider}
                        model={result.llm_model}
                        fallbackUsed={result.llm_fallback_used}
                        validationStatus={result.llm_validation_status}
                        showDiagnostics={false}
                      />
                    </section>
                  </div>
                </div>

                {result.errors?.length > 0 && (
                  <section className="content-card">
                    <div className="alert error-alert">
                      {result.errors.map((item, index) => (
                        <p key={index}>{item}</p>
                      ))}
                    </div>
                  </section>
                )}
              </>
            )}
          </>
        )}

        {activeView === "cases" && (
          <>
            <section className="page-heading">
              <div>
                <div className="eyebrow">HISTORY &amp; TRACEABILITY</div>
                <h1>Cases &amp; Audit Lookup</h1>
                <p>
                  Reopen recent evaluations stored in this browser or retrieve an official audit
                  record from the running backend.
                </p>
              </div>
              <button
                type="button"
                className="primary-button"
                onClick={() => setActiveView("request")}
              >
                ＋ New request
              </button>
            </section>

            <section className="content-card">
              <div className="section-heading">
                <div>
                  <div className="eyebrow">RECENT REQUESTS (BROWSER-LOCAL)</div>
                  <h2>Recent evaluations in this browser</h2>
                  <p>
                    Saved in browser <code>localStorage</code> for convenience only — not shared
                    backend persistence. Backend audit records are stored in memory and reset when
                    the backend restarts.
                  </p>
                </div>
                {recentCases.length > 0 && (
                  <button
                    type="button"
                    className="secondary-button"
                    onClick={clearBrowserHistory}
                  >
                    Clear browser history
                  </button>
                )}
              </div>

              {recentCases.length === 0 ? (
                <div className="empty-inline">
                  No requests have been evaluated in this browser yet. Submit a purchase request to
                  populate your local case list.
                </div>
              ) : (
                <div className="cases-list">
                  {recentCases.map((item) => {
                    const meta = recommendationMetadata[item.recommendation];
                    return (
                      <div className="case-row" key={item.auditReference}>
                        <div className="case-main">
                          <div className="case-title-line">
                            <strong>{item.requestId}</strong>
                            <span>· {item.requesterName}</span>
                            <span className={`status-pill tone-${meta?.tone ?? "info"}`}>
                              {meta?.title ?? formatLabel(item.recommendation)}
                            </span>
                          </div>
                          <div className="case-meta-line">
                            <span>{formatLabel(item.category)}</span>
                            <span>{item.amount}</span>
                            <span>{item.auditReference}</span>
                            <span>{localStatusLabels[item.localStatus]}</span>
                            <span>{item.savedAt}</span>
                          </div>
                        </div>
                        <div className="button-group">
                          <button
                            type="button"
                            className="secondary-button"
                            onClick={() => openSavedCase(item, "decision")}
                          >
                            Open decision
                          </button>
                          <button
                            type="button"
                            className="secondary-button"
                            onClick={() => openSavedCase(item, "explainability")}
                          >
                            Explainability
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>

            <section id="audit" className="content-card">
              <div className="section-heading">
                <div>
                  <div className="eyebrow">BACKEND AUDIT RETRIEVAL</div>
                  <h2>Retrieve audit record</h2>
                  <p>
                    Look up an in-memory backend audit record by its reference (e.g.{" "}
                    <code>AUDIT-WF-12345678</code>).
                  </p>
                </div>
                <span className="step-tag">GET /api/audits</span>
              </div>

              <form className="audit-form" onSubmit={retrieveAudit}>
                <input
                  placeholder="e.g. AUDIT-WF-12345678"
                  value={auditInput}
                  onChange={(e) => setAuditInput(e.target.value)}
                />
                <button className="primary-button" type="submit" disabled={auditLoading}>
                  {auditLoading ? "Retrieving..." : "Retrieve audit →"}
                </button>
              </form>

              {auditError && <div className="alert error-alert">{auditError}</div>}

              {auditResult && (
                <div className="audit-trace-result">
                  <div className="llm-summary-header">
                    <div>
                      <div className="eyebrow">AUTHORITATIVE AUDIT EVIDENCE</div>
                      <h3>
                        {auditedMeta?.title ??
                          formatLabel(auditedRecommendation?.recommendation, "Audited decision")}
                      </h3>
                    </div>
                    <span className="decision-tag">DETERMINISTIC · AUTHORITATIVE</span>
                  </div>

                  {typeof auditedRecommendation?.reason === "string" && (
                    <p className="reason-text">{auditedRecommendation.reason}</p>
                  )}

                  <div className="route-summary">
                    <div>
                      <span>AUTHORITATIVE RECOMMENDATION</span>
                      <strong>
                        {formatLabel(auditedRecommendation?.recommendation, "Not returned")}
                      </strong>
                    </div>
                    <div>
                      <span>TRIGGERED RULES</span>
                      <strong>
                        {auditedRules.length > 0
                          ? auditedRules.map((rule) => formatLabel(rule)).join(", ")
                          : "None recorded"}
                      </strong>
                    </div>
                  </div>

                  <LlmSummaryPanel
                    summary={auditResult.llm_summary}
                    status={auditResult.llm_status}
                    provider={auditResult.llm_provider}
                    model={auditResult.llm_model}
                    fallbackUsed={auditResult.llm_fallback_used}
                    validationStatus={auditResult.llm_validation_status}
                    showDiagnostics
                  />

                  <details>
                    <summary>Technical trace, LangGraph route &amp; complete audit JSON</summary>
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
                    <pre className="json-output">{pretty(auditResult)}</pre>
                  </details>
                </div>
              )}
            </section>
          </>
        )}

        {activeView === "explainability" && (
          <>
            <section className="page-heading">
              <div>
                <div className="eyebrow">ADVANCED EXPLAINABILITY &amp; AUDIT</div>
                <h1>Technical Orchestration &amp; Trace</h1>
                <p>
                  Detailed five-agent outputs, LangGraph conditional routing, node execution trace,
                  LLM diagnostics, and raw audit payload.
                </p>
              </div>
              <div className="button-group">
                {result && (
                  <button
                    type="button"
                    className="secondary-button"
                    onClick={() => setActiveView("decision")}
                  >
                    ← Back to business decision
                  </button>
                )}
                <button
                  type="button"
                  className="primary-button"
                  onClick={() => setActiveView("request")}
                >
                  ＋ New request
                </button>
              </div>
            </section>

            {result ? (
              <section id="workflow" className="content-card result-section">
                <div className="section-heading">
                  <div>
                    <div className="eyebrow">ACTIVE WORKFLOW EXECUTION</div>
                    <h2>Agent &amp; LangGraph execution details</h2>
                    <p>
                      Workflow <code>{result.workflow_id}</code> · Audit{" "}
                      <code>{result.audit_reference}</code>
                    </p>
                  </div>
                  <span className="decision-tag">
                    {result.final_recommendation?.recommendation}
                  </span>
                </div>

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
                          <summary>Raw payload</summary>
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

                <LlmSummaryPanel
                  summary={result.llm_summary}
                  status={result.llm_status}
                  provider={result.llm_provider}
                  model={result.llm_model}
                  fallbackUsed={result.llm_fallback_used}
                  validationStatus={result.llm_validation_status}
                  showDiagnostics
                />

                <div className="context-live-view">
                  <div className="eyebrow">LIVE WORKFLOW CONTEXT &amp; AUDIT RECORD</div>
                  <h3>Structured backend payloads</h3>
                  <details>
                    <summary>Business input — purchase request</summary>
                    <pre>{pretty(result.purchase_request)}</pre>
                  </details>
                  <details>
                    <summary>Shared context — agent outputs</summary>
                    <pre>{pretty(result.agent_outputs)}</pre>
                  </details>
                  <details>
                    <summary>Complete audit record ({result.audit_reference})</summary>
                    <pre>{pretty(result.audit_record)}</pre>
                  </details>
                </div>
              </section>
            ) : (
              <section className="content-card empty-state-card">
                <div className="eyebrow">NO ACTIVE TRACE</div>
                <h2>Submit a request to inspect live execution traces</h2>
                <p>
                  Run a purchase request from New Request or reopen a saved case to inspect its
                  agent outputs, LangGraph node trace, LLM diagnostics, and audit JSON here.
                </p>
                <button
                  type="button"
                  className="primary-button"
                  onClick={() => setActiveView("request")}
                >
                  ＋ Create purchase request
                </button>
              </section>
            )}

            <section id="workflow-explainer" className="content-card workflow-explainer">
              <div className="section-heading">
                <div>
                  <div className="eyebrow">ARCHITECTURE REFERENCE</div>
                  <h2>Five-agent LangGraph procurement pipeline</h2>
                  <p>
                    Five specialized agents process the request. LangGraph selects one conditional
                    route based on the deterministic recommendation, runs bounded justification
                    summarization after routing, and converges on explanation and audit.
                  </p>
                </div>
                <span className="step-tag">DETERMINISTIC</span>
              </div>

              <div className="workflow-agent-grid">
                <article className="workflow-agent">
                  <span className="workflow-agent-number">01</span>
                  <div>
                    <h3>Purchase Intake Agent</h3>
                    <p>
                      <strong>Responsibility:</strong> Validate the request and identify missing
                      required information.
                    </p>
                  </div>
                </article>
                <article className="workflow-agent">
                  <span className="workflow-agent-number">02</span>
                  <div>
                    <h3>Budget Agent</h3>
                    <p>
                      <strong>Responsibility:</strong> Evaluate budget availability and the ₹50,000
                      amount threshold.
                    </p>
                  </div>
                </article>
                <article className="workflow-agent">
                  <span className="workflow-agent-number">03</span>
                  <div>
                    <h3>Supplier Path Agent</h3>
                    <p>
                      <strong>Responsibility:</strong> Identify the preferred or standard supplier
                      route.
                    </p>
                  </div>
                </article>
                <article className="workflow-agent">
                  <span className="workflow-agent-number">04</span>
                  <div>
                    <h3>Exception Agent</h3>
                    <p>
                      <strong>Responsibility:</strong> Identify exception reasons and urgency
                      flags.
                    </p>
                  </div>
                </article>
                <article className="workflow-agent workflow-agent-final">
                  <span className="workflow-agent-number">05</span>
                  <div>
                    <h3>Purchase Routing Decision Agent</h3>
                    <p>
                      <strong>Responsibility:</strong> Combine agent outputs and apply deterministic
                      decision priority.
                    </p>
                  </div>
                </article>
              </div>

              <div className="conditional-routing">
                <div className="eyebrow">LANGGRAPH CONDITIONAL ROUTING</div>
                <h3>Four conditional routes after routing_decision</h3>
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
                <p className="workflow-note">
                  Every route runs <code>summarize_justification</code> (informational only) and
                  converges on <code>explanation_audit</code>.
                </p>
              </div>

              <div className="context-explainer">
                <div className="eyebrow">SHARED WORKFLOW CONTEXT</div>
                <h3>Run-scoped state fields</h3>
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
                  <span>llm_summary</span>
                  <span>llm_status</span>
                  <span>llm_provider</span>
                  <span>llm_model</span>
                  <span>llm_fallback_used</span>
                  <span>llm_validation_status</span>
                  <span>node_trace</span>
                  <span>errors</span>
                </div>
              </div>

              <div className="decision-priority">
                <div className="eyebrow">DETERMINISTIC DECISION PRIORITY</div>
                <ol>
                  <li>
                    <strong>REQUEST_INFO</strong> — required information is missing.
                  </li>
                  <li>
                    <strong>BUDGET_REVIEW</strong> — budget is unavailable or amount exceeds ₹50,000.
                  </li>
                  <li>
                    <strong>PREFERRED_SUPPLIER</strong> — preferred supplier is available and there
                    is no exception.
                  </li>
                  <li>
                    <strong>EXCEPTION_REVIEW</strong> — a configured exception reason is present.
                  </li>
                  <li>
                    <strong>STANDARD_PROCUREMENT</strong> — none of the preceding conditions applies.
                  </li>
                </ol>
              </div>
            </section>
          </>
        )}

        <footer className="footer">
          AA018 Purchase Request Routing Intelligence <span>·</span> Advisory Policy Routing
          Workspace <span>·</span> Phase 2.3 Engine Preserved
        </footer>
      </main>
    </div>
  );
}

export default App;
