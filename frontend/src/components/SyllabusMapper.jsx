import { useState } from "react";
import { mapSyllabus } from "../api.js";
import References from "./References.jsx";

const ALLOWED_GS = new Set(["gs1", "gs2", "gs3", "gs4"]);

export default function SyllabusMapper() {
  const [topic, setTopic] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState(null);

  async function handleSubmit(e) {
    e.preventDefault();
    const cleaned = topic.trim();
    if (cleaned.length < 2) {
      setError("Please enter a topic or headline.");
      return;
    }
    setError("");
    setLoading(true);
    try {
      const data = await mapSyllabus(cleaned);
      setResult(data);
    } catch (err) {
      setError(err.message);
      setResult(null);
    } finally {
      setLoading(false);
    }
  }

  const gsPaper = (result?.gs_paper || "GS1").toUpperCase();
  const gsKey = gsPaper.toLowerCase().replace(/\s+/g, "");
  const gsClass = ALLOWED_GS.has(gsKey) ? `${gsKey}-pill` : "gs1-pill";

  return (
    <section className="agent-section">
      <div className="section-header">
        <h2 className="section-title">SYLLABUS MAPPER</h2>
        <p className="section-subtitle">Map Current Affairs → UPSC GS Papers</p>
      </div>

      <form className="agent-form" onSubmit={handleSubmit}>
        <input
          className="text-input"
          type="text"
          value={topic}
          onChange={(e) => setTopic(e.target.value)}
          placeholder="Enter news headline or current affairs topic..."
          maxLength={500}
          aria-label="Current affairs topic"
        />
        <button className="primary-btn" type="submit" disabled={loading}>
          {loading ? <span className="spinner" aria-hidden="true" /> : null}
          {loading ? "Analyzing..." : "Analyze Topic →"}
        </button>
      </form>

      {error && <div className="alert-error">{error}</div>}

      {result && (
        <div className="result-wrap">
          <div className="gs-center">
            <span className={`gs-pill ${gsClass}`}>{gsPaper}</span>
            <div className="micro-label" style={{ marginTop: 10 }}>
              GS Paper Detected
            </div>
            {result.also_relevant && (
              <div className="secondary-gs">
                Also relevant: <strong>{result.also_relevant}</strong>
              </div>
            )}
          </div>

          <div className="metrics-grid">
            <div className="metric-card">
              <div className="metric-value">{result.subject || "N/A"}</div>
              <div className="metric-label">Subject</div>
            </div>
            <div className="metric-card">
              <div className="metric-value metric-value-sm">{result.topic || "N/A"}</div>
              <div className="metric-label">Topic</div>
            </div>
          </div>

          <div className="divider-tricolor" />

          <div className="glass-card">
            <div className="micro-label">Why This Matters For UPSC</div>
            <p className="body-text">{result.relevance}</p>
          </div>

          {result.question_types?.length > 0 && (
            <div className="block-section">
              <div className="micro-label">Expected Question Types</div>
              <div className="badge-row">
                {result.question_types.map((qt, i) => (
                  <span key={`${qt}-${i}`} className="tag">
                    {qt}
                  </span>
                ))}
              </div>
            </div>
          )}

          {result.related_topics?.length > 0 && (
            <div className="block-section">
              <div className="micro-label">Related UPSC Topics</div>
              <div className="badge-row">
                {result.related_topics.map((rt, i) => (
                  <span key={`${rt}-${i}`} className="tag">
                    {rt}
                  </span>
                ))}
              </div>
            </div>
          )}

          <References references={result.references} />
        </div>
      )}
    </section>
  );
}
