import { useEffect, useState } from "react";
import { evaluateAnswer } from "../api.js";

const MAX_BYTES = 5 * 1024 * 1024;
const ALLOWED_TYPES = new Set(["image/jpeg", "image/jpg", "image/png"]);

export default function AnswerEvaluator() {
  const [question, setQuestion] = useState("");
  const [file, setFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState(null);

  useEffect(() => {
    if (!file) {
      setPreviewUrl("");
      return;
    }
    const url = URL.createObjectURL(file);
    setPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  function handleFileChange(e) {
    const selected = e.target.files?.[0];
    setError("");
    if (!selected) {
      setFile(null);
      return;
    }
    if (!ALLOWED_TYPES.has(selected.type)) {
      setError("Please upload a JPG, JPEG, or PNG image.");
      setFile(null);
      return;
    }
    if (selected.size > MAX_BYTES) {
      setError("Image size must be 5 MB or less.");
      setFile(null);
      return;
    }
    setFile(selected);
  }

  async function handleSubmit(e) {
    e.preventDefault();
    const cleaned = question.trim();
    if (cleaned.length < 5) {
      setError("Please enter the UPSC question.");
      return;
    }
    if (!file) {
      setError("Please upload a photo of your handwritten answer.");
      return;
    }
    setError("");
    setLoading(true);
    try {
      const data = await evaluateAnswer(cleaned, file);
      setResult(data);
    } catch (err) {
      setError(err.message);
      setResult(null);
    } finally {
      setLoading(false);
    }
  }

  const total = result?.total;
  const scoreColor =
    total == null
      ? "#64748b"
      : total >= 10
        ? "#138808"
        : total >= 7
          ? "#FF9933"
          : "#CC0000";
  const scoreLabel =
    total == null
      ? "PARTIAL SCORE"
      : total >= 12
        ? "EXCELLENT"
        : total >= 9
          ? "GOOD"
          : total >= 6
            ? "AVERAGE"
            : "NEEDS IMPROVEMENT";
  const totalPct = total != null ? Math.round((total / 15) * 100) : 0;

  return (
    <section className="agent-section">
      <div className="section-header">
        <h2 className="section-title">ANSWER EVALUATOR</h2>
        <p className="section-subtitle">Upload Handwritten Answer → Get Instant Feedback</p>
      </div>

      <form className="agent-form" onSubmit={handleSubmit}>
        <input
          className="text-input"
          type="text"
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          placeholder="Enter the UPSC question..."
          maxLength={1000}
          aria-label="UPSC question"
        />

        <label className="upload-box">
          <input
            type="file"
            accept=".jpg,.jpeg,.png,image/jpeg,image/png"
            onChange={handleFileChange}
            hidden
          />
          <span className="upload-title">
            {file ? `Selected: ${file.name}` : "Upload photo of your handwritten answer"}
          </span>
          <span className="upload-hint">JPG, JPEG, or PNG · max 5 MB</span>
        </label>

        <button className="primary-btn" type="submit" disabled={loading}>
          {loading ? <span className="spinner" aria-hidden="true" /> : null}
          {loading ? "Evaluating..." : "Evaluate Answer →"}
        </button>
      </form>

      {error && <div className="alert-error">{error}</div>}

      {(previewUrl || result) && (
        <div className="eval-grid">
          {previewUrl && (
            <div className="glass-card image-card">
              <div className="micro-label">Your Answer</div>
              <img src={previewUrl} alt="Uploaded handwritten answer" className="preview-img" />
            </div>
          )}

          {result && (
            <div className="result-wrap" style={{ marginTop: 0 }}>
              <div className="glass-card score-hero">
                <div className="score-number" style={{ color: scoreColor }}>
                  {total != null ? total : "N/A"}
                </div>
                <div className="metric-label">Out of 15</div>
                {total != null && (
                  <div className="progress-track">
                    <div
                      className="progress-fill"
                      style={{
                        width: `${totalPct}%`,
                        background: `linear-gradient(90deg, #FF9933, ${scoreColor})`,
                      }}
                    />
                  </div>
                )}
                <div className="score-label" style={{ color: scoreColor }}>
                  {scoreLabel}
                </div>
                {!result.all_parsed && (
                  <p className="partial-note">
                    Some criteria could not be parsed (partial sum: {result.partial_total}).
                  </p>
                )}
              </div>

              <div className="glass-card">
                <div className="micro-label">Criterion Breakdown</div>
                <div className="criteria-list">
                  {result.scores.map((item) => {
                    const pct =
                      item.score != null ? Math.round((item.score / item.max) * 100) : 0;
                    return (
                      <div key={item.criterion} className="criterion-row">
                        <div className="criterion-head">
                          <span>{item.criterion}</span>
                          <strong>
                            {item.score != null ? item.score : "N/A"}/{item.max}
                          </strong>
                        </div>
                        <div className="progress-track progress-sm">
                          <div className="progress-fill" style={{ width: `${pct}%` }} />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="glass-card">
                <div className="feedback-item">
                  <div className="micro-label">Strengths</div>
                  <p className="body-text">{result.strengths}</p>
                </div>
                <div className="feedback-item">
                  <div className="micro-label">Weaknesses</div>
                  <p className="body-text">{result.weaknesses}</p>
                </div>
                <div className="feedback-item">
                  <div className="micro-label">Improvements</div>
                  <p className="body-text">{result.improvements}</p>
                </div>
                <div className="feedback-item">
                  <div className="micro-label">OCR Note</div>
                  <p className="body-text">{result.ocr_note}</p>
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
