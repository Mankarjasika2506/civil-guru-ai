import { useState } from "react";
import { verifyClaim } from "../api.js";
import References from "./References.jsx";

const VERDICT_META = {
  PASS: { className: "verdict-pass", label: "VERIFIED — CLAIM IS ACCURATE" },
  FAIL: { className: "verdict-fail", label: "NOT VERIFIED — CLAIM IS INACCURATE" },
  PARTIAL: { className: "verdict-partial", label: "PARTIALLY VERIFIED" },
  UNVERIFIABLE: {
    className: "verdict-unknown",
    label: "UNVERIFIABLE — INSUFFICIENT OFFICIAL EVIDENCE",
  },
  ERROR: { className: "verdict-fail", label: "VERIFICATION ERROR — PLEASE TRY AGAIN" },
};

export default function FactChecker() {
  const [claim, setClaim] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState(null);

  async function handleSubmit(e) {
    e.preventDefault();
    const cleaned = claim.trim();
    if (cleaned.length < 5) {
      setError("Please enter a claim of at least 5 characters.");
      return;
    }
    setError("");
    setLoading(true);
    try {
      const data = await verifyClaim(cleaned);
      setResult(data);
    } catch (err) {
      setError(err.message);
      setResult(null);
    } finally {
      setLoading(false);
    }
  }

  const verdict = VERDICT_META[result?.verdict] || VERDICT_META.UNVERIFIABLE;

  return (
    <section className="agent-section">
      <div className="section-header">
        <h2 className="section-title">FACT CHECKER</h2>
        <p className="section-subtitle">Verify Claims → PIB · PRS Official Sources</p>
      </div>

      <form className="agent-form" onSubmit={handleSubmit}>
        <textarea
          className="text-area"
          rows={4}
          value={claim}
          onChange={(e) => setClaim(e.target.value)}
          placeholder="Enter any news claim or statement to verify..."
          maxLength={1500}
          aria-label="Claim to verify"
        />
        <div className="badge-row">
          <span className="source-badge">PIB Press Releases</span>
          <span className="source-badge">PRS Legislative</span>
          <span className="source-badge">Official Govt Sources</span>
        </div>
        <button className="primary-btn" type="submit" disabled={loading}>
          {loading ? <span className="spinner" aria-hidden="true" /> : null}
          {loading ? "Verifying..." : "Verify Claim →"}
        </button>
      </form>

      {error && <div className="alert-error">{error}</div>}

      {result && (
        <div className="result-wrap">
          <div className={`verdict-banner ${verdict.className}`}>{verdict.label}</div>

          <div className="divider-tricolor" />

          <div className="glass-card glass-card-green">
            <div className="micro-label">Verification Report</div>
            <pre className="report-text">{result.full_report}</pre>
          </div>

          <References references={result.references} />

          <div className="meta-foot">
            {result.evidence_count || 0} official documents checked
          </div>
        </div>
      )}
    </section>
  );
}
