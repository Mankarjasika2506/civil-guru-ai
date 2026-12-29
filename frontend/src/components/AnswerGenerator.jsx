import { useState } from "react";
import { generateAnswer } from "../api.js";
import References from "./References.jsx";

export default function AnswerGenerator() {
  const [question, setQuestion] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState(null);

  async function handleSubmit(e) {
    e.preventDefault();
    const cleaned = question.trim();
    if (cleaned.length < 5) {
      setError("Please enter a UPSC Mains question.");
      return;
    }
    setError("");
    setLoading(true);
    try {
      const data = await generateAnswer(cleaned);
      setResult(data);
    } catch (err) {
      setError(err.message);
      setResult(null);
    } finally {
      setLoading(false);
    }
  }

  return (
    <section className="agent-section">
      <div className="section-header">
        <h2 className="section-title">ANSWER GENERATOR</h2>
        <p className="section-subtitle">AI-Powered UPSC Mains Model Answers</p>
      </div>

      <form className="agent-form" onSubmit={handleSubmit}>
        <textarea
          className="text-area"
          rows={4}
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          placeholder="Enter your UPSC mains question..."
          maxLength={1500}
          aria-label="UPSC Mains question"
        />
        <button className="primary-btn" type="submit" disabled={loading}>
          {loading ? <span className="spinner" aria-hidden="true" /> : null}
          {loading ? "Generating..." : "Generate Answer →"}
        </button>
      </form>

      {error && <div className="alert-error">{error}</div>}

      {result && (
        <div className="result-wrap">
          <div className="badge-row" style={{ marginBottom: 18 }}>
            <span className="source-badge">Subject: {result.subject}</span>
            <span className="source-badge">Similarity: {result.similarity}</span>
          </div>

          <div className="answer-box">{result.answer}</div>

          <References references={result.references} />
        </div>
      )}
    </section>
  );
}
