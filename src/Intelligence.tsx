import { useEffect, useMemo, useState, type FormEvent } from "react";
import { api } from "./api";
import type {
  Advertiser,
  AiStatus,
  CampaignInsight,
  CopilotHistoryItem,
  FraudAlert,
  ReconciliationRun,
} from "./api";

export type IntelView = "insights" | "copilot" | "reconciliation" | "fraud";

const views: { id: IntelView; label: string; copy: string }[] = [
  { id: "insights", label: "Insights", copy: "Understand why campaigns moved" },
  { id: "copilot", label: "Copilot", copy: "Ask the network in plain language" },
  { id: "reconciliation", label: "Reconciliation", copy: "Recover disputed advertiser revenue" },
  { id: "fraud", label: "Traffic review", copy: "Protect the network with scored alerts" },
];

function money(value: number | undefined) {
  const n = Number(value || 0);
  return Number.isInteger(n) ? `₹${n.toLocaleString("en-IN")}` : `₹${n.toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;
}

function metric(facts: Record<string, number> | undefined, key: string) {
  return facts?.[key] ?? 0;
}

export function Intelligence({
  view,
  advertisers,
  onView,
  onError,
}: {
  view: IntelView;
  advertisers: Advertiser[];
  onView: (view: IntelView) => void;
  onError: (message: string) => void;
}) {
  const [status, setStatus] = useState<AiStatus | null>(null);
  const [insights, setInsights] = useState<CampaignInsight[]>([]);
  const [alerts, setAlerts] = useState<FraudAlert[]>([]);
  const [runs, setRuns] = useState<ReconciliationRun[]>([]);
  const [selectedRun, setSelectedRun] = useState<ReconciliationRun | null>(null);
  const [history, setHistory] = useState<CopilotHistoryItem[]>([]);
  const [question, setQuestion] = useState("");
  const [asking, setAsking] = useState(false);
  const [scanning, setScanning] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [advertiserId, setAdvertiserId] = useState("");
  const [file, setFile] = useState<File | null>(null);

  async function load(quiet = false) {
    try {
      const [st, insightRows, fraudRows, reconRows, chat] = await Promise.all([
        api.aiStatus(),
        api.aiInsights(),
        api.aiFraud(),
        api.aiReconcile(),
        api.aiCopilotHistory(),
      ]);
      setStatus(st);
      setInsights(insightRows);
      setAlerts(fraudRows);
      setRuns(reconRows);
      setSelectedRun((current) => reconRows.find((row) => row.id === current?.id) || reconRows[0] || null);
      setHistory(chat);
    } catch (err) {
      if (!quiet) onError(err instanceof Error ? err.message : "Could not load intelligence");
    }
  }

  useEffect(() => {
    void load();
  }, [view]);

  async function scan() {
    setScanning(true);
    onError("");
    try {
      await api.aiScan();
      await load(true);
    } catch (err) {
      onError(err instanceof Error ? err.message : "Scan failed");
    } finally {
      setScanning(false);
    }
  }

  async function ask(event: FormEvent) {
    event.preventDefault();
    const text = question.trim();
    if (!text) return;
    setAsking(true);
    onError("");
    try {
      await api.aiCopilot(text);
      setQuestion("");
      const chat = await api.aiCopilotHistory();
      setHistory(chat);
    } catch (err) {
      onError(err instanceof Error ? err.message : "Copilot could not answer");
    } finally {
      setAsking(false);
    }
  }

  async function upload(event: FormEvent) {
    event.preventDefault();
    if (!advertiserId || !file) {
      onError("Choose an advertiser and a CSV report");
      return;
    }
    setUploading(true);
    onError("");
    try {
      const run = await api.aiReconcileUpload(Number(advertiserId), file);
      setSelectedRun(run);
      const reconRows = await api.aiReconcile();
      setRuns(reconRows);
    } catch (err) {
      onError(err instanceof Error ? err.message : "Reconciliation failed");
    } finally {
      setUploading(false);
    }
  }

  const suggestions = useMemo(
    () => [
      "How is my network performing today?",
      "How much did I earn yesterday?",
      "Which publisher is generating the highest profit?",
      "Which campaigns are losing money?",
      "Which advertisers haven't paid?",
      "Which campaigns should I focus on?",
      "Which publishers are performing poorly?",
    ],
    [],
  );

  return (
    <section className="panel panel--fill panel--scroll intel">
      <div className="intel__head">
        <div>
          <p className="eyebrow">AI Network Intelligence</p>
          <h2>Understand, investigate, protect, recover</h2>
          <p className="intel__lead">
            Numbers, matching, and risk scores come from Millionsight data. The narrator explains those
            facts for operators. Publishers cannot open this workspace.
          </p>
        </div>
        <div className="intel__status">
          <span className={status?.llm_configured ? "intel__pill intel__pill--on" : "intel__pill"}>
            {status?.llm_configured ? `Hosted narrator · ${status.model}` : "Deterministic narrator"}
          </span>
          <button type="button" className="btn btn--primary" onClick={() => void scan()} disabled={scanning}>
            {scanning ? "Scanning…" : "Scan network"}
          </button>
        </div>
      </div>

      <nav className="intel__tabs" aria-label="Intelligence views">
        {views.map((item) => (
          <button
            key={item.id}
            type="button"
            className={view === item.id ? "intel__tab intel__tab--on" : "intel__tab"}
            onClick={() => onView(item.id)}
          >
            <strong>{item.label}</strong>
            <span>{item.copy}</span>
          </button>
        ))}
      </nav>

      {view === "insights" && (
        <div className="intel__stack">
          {insights.length === 0 ? (
            <p className="muted empty">No campaign changes crossed the review thresholds. Scan again after more traffic.</p>
          ) : (
            insights.map((row) => (
              <article key={row.id} className={`intel-card intel-card--${row.severity}`}>
                <header>
                  <p className="eyebrow">{row.severity}</p>
                  <h3>{row.title}</h3>
                </header>
                <p>{row.explanation}</p>
                <div className="intel-compare">
                  <div>
                    <span>{row.facts.previous_label || "Previous 7 days"}</span>
                    <strong>
                      {metric(row.facts.previous_7_days, "clicks")} clicks · {metric(row.facts.previous_7_days, "approved")}{" "}
                      approved · CR {metric(row.facts.previous_7_days, "cr_percent")}% · margin{" "}
                      {money(metric(row.facts.previous_7_days, "margin"))}
                    </strong>
                  </div>
                  <div>
                    <span>{row.facts.latest_label || "Latest 7 days"}</span>
                    <strong>
                      {metric(row.facts.latest_7_days, "clicks")} clicks · {metric(row.facts.latest_7_days, "approved")}{" "}
                      approved · CR {metric(row.facts.latest_7_days, "cr_percent")}% · margin{" "}
                      {money(metric(row.facts.latest_7_days, "margin"))}
                    </strong>
                  </div>
                </div>
                {(row.facts.latest_publishers || []).length > 0 && (
                  <div className="table-wrap">
                    <table>
                      <thead>
                        <tr>
                          <th>Publisher</th>
                          <th className="num">Clicks</th>
                          <th className="num">Share</th>
                          <th className="num">CR</th>
                        </tr>
                      </thead>
                      <tbody>
                        {(row.facts.latest_publishers || []).slice(0, 6).map((pub) => (
                          <tr key={pub.affiliate_name}>
                            <td>{pub.affiliate_name}</td>
                            <td className="num">{pub.clicks}</td>
                            <td className="num">{pub.click_share}%</td>
                            <td className="num">{pub.cr_percent}%</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
                <p className="intel__note">{row.facts.recommendation}</p>
              </article>
            ))
          )}
        </div>
      )}

      {view === "copilot" && (
        <div className="intel__stack">
          <div className="intel-suggest">
            {suggestions.map((item) => (
              <button key={item} type="button" onClick={() => setQuestion(item)}>
                {item}
              </button>
            ))}
          </div>
          <div className="intel-chat">
            {history.length === 0 ? (
              <p className="muted empty">Ask how the network performed today, who is profitable, or which advertisers are unpaid.</p>
            ) : (
              [...history].reverse().map((item) => (
                <article key={item.id} className="intel-chat__turn">
                  <p className="intel-chat__q">{item.question}</p>
                  <p className="intel-chat__a">{item.answer}</p>
                </article>
              ))
            )}
          </div>
          <form className="intel-ask" onSubmit={(event) => void ask(event)}>
            <label>
              Ask the network
              <input
                value={question}
                onChange={(event) => setQuestion(event.target.value)}
                placeholder="How is my network performing today?"
                maxLength={1000}
              />
            </label>
            <button type="submit" className="btn btn--primary" disabled={asking}>
              {asking ? "Asking…" : "Ask"}
            </button>
          </form>
        </div>
      )}

      {view === "reconciliation" && (
        <div className="intel__stack">
          <form className="intel-upload" onSubmit={(event) => void upload(event)}>
            <label>
              Advertiser
              <select value={advertiserId} onChange={(event) => setAdvertiserId(event.target.value)}>
                <option value="">Choose advertiser</option>
                {advertisers.map((row) => (
                  <option key={row.id} value={String(row.id)}>
                    {row.name}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Advertiser CSV
              <input
                type="file"
                accept=".csv,text/csv"
                onChange={(event) => setFile(event.target.files?.[0] || null)}
              />
            </label>
            <button type="submit" className="btn btn--primary" disabled={uploading}>
              {uploading ? "Matching…" : "Reconcile report"}
            </button>
          </form>
          <p className="intel__note">
            CSV needs a <code>clickid</code> or <code>click_id</code> column. Optional columns:{" "}
            <code>transaction_id</code>, <code>status</code>, <code>reason</code>. Matching and disputed
            revenue are calculated before the narrator explains the result. Draft emails are not sent.
          </p>
          {selectedRun && (
            <article className="intel-card intel-card--alert">
              <header>
                <p className="eyebrow">Latest run</p>
                <h3>{selectedRun.facts.advertiser_name || `Advertiser ${selectedRun.advertiser_id}`}</h3>
              </header>
              <div className="metrics metrics--context">
                <article className="panel metric">
                  <span>Recorded</span>
                  <strong>{selectedRun.recorded}</strong>
                </article>
                <article className="panel metric">
                  <span>Advertiser approved</span>
                  <strong>{selectedRun.advertiser_approved}</strong>
                </article>
                <article className="panel metric">
                  <span>Disputed revenue</span>
                  <strong>{money(selectedRun.disputed_revenue)}</strong>
                </article>
                <article className="panel metric">
                  <span>Needs review</span>
                  <strong>
                    {selectedRun.missing_count + selectedRun.rejected_count + selectedRun.mismatch_count}
                  </strong>
                </article>
              </div>
              <p>{selectedRun.summary}</p>
              <div className="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>Bucket</th>
                      <th>Count</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr>
                      <td>Missing from advertiser report</td>
                      <td className="num">{selectedRun.missing_count}</td>
                    </tr>
                    <tr>
                      <td>Rejected by advertiser</td>
                      <td className="num">{selectedRun.rejected_count}</td>
                    </tr>
                    <tr>
                      <td>Status mismatch</td>
                      <td className="num">{selectedRun.mismatch_count}</td>
                    </tr>
                    <tr>
                      <td>Duplicate transaction ids</td>
                      <td className="num">{selectedRun.duplicate_count}</td>
                    </tr>
                    <tr>
                      <td>Extra in advertiser report</td>
                      <td className="num">{selectedRun.extra_count}</td>
                    </tr>
                  </tbody>
                </table>
              </div>
              {(selectedRun.facts.missing || []).length > 0 && (
                <p className="intel__note">
                  Missing click ids: {(selectedRun.facts.missing || []).map((row) => row.click_id).join(", ")}
                </p>
              )}
              <label>
                Draft follow-up
                <textarea readOnly rows={8} value={selectedRun.draft_email} />
              </label>
            </article>
          )}
          {runs.length > 1 && (
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Run</th>
                    <th>Advertiser</th>
                    <th>Missing</th>
                    <th>Mismatch</th>
                    <th>Disputed</th>
                  </tr>
                </thead>
                <tbody>
                  {runs.map((row) => (
                    <tr key={row.id}>
                      <td>
                        <button type="button" className="table-link" onClick={() => setSelectedRun(row)}>
                          #{row.id}
                        </button>
                      </td>
                      <td>{row.facts.advertiser_name || row.advertiser_id}</td>
                      <td className="num">{row.missing_count}</td>
                      <td className="num">{row.mismatch_count}</td>
                      <td className="num">{money(row.disputed_revenue)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {view === "fraud" && (
        <div className="intel__stack">
          <p className="intel__note">
            Risk is a documented score: conversion-rate spike 25, fast conversion 25, repeated IP 20, click
            spike 15, geo shift 10, high reject rate 15. Alerts ask for review and never pause a publisher.
          </p>
          {alerts.length === 0 ? (
            <p className="muted empty">No publisher traffic currently scores 25 or higher.</p>
          ) : (
            alerts.map((row) => (
              <article key={row.id} className={`intel-card intel-card--${row.risk}`}>
                <header>
                  <p className="eyebrow">
                    {row.risk} · score {row.score}
                  </p>
                  <h3>
                    {row.facts.affiliate_name || `Publisher ${row.affiliate_id}`}
                    {row.facts.offer_name ? ` · ${row.facts.offer_name}` : ""}
                  </h3>
                </header>
                <p>{row.explanation}</p>
                <ul className="intel-reasons">
                  {(row.facts.reasons || []).map((reason) => (
                    <li key={reason}>{reason}</li>
                  ))}
                </ul>
                <p className="intel__note">{row.facts.recommendation}</p>
              </article>
            ))
          )}
        </div>
      )}
    </section>
  );
}
