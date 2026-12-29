import { useState } from "react";
import SyllabusMapper from "./components/SyllabusMapper.jsx";
import FactChecker from "./components/FactChecker.jsx";
import AnswerEvaluator from "./components/AnswerEvaluator.jsx";
import AnswerGenerator from "./components/AnswerGenerator.jsx";

const TABS = [
  { id: "syllabus", label: "Syllabus Mapper" },
  { id: "fact", label: "Fact Checker" },
  { id: "evaluate", label: "Answer Evaluator" },
  { id: "generate", label: "Answer Generator" },
];

export default function App() {
  const [activeTab, setActiveTab] = useState("syllabus");

  return (
    <div className="page-shell">
      <div className="tricolor-bar fixed-top" />
      <main className="container">
        <header className="hero">
          <img
            src="/logo_transparent.png"
            alt="Civil Guru logo"
            className="hero-logo"
          />
          <p className="hero-tagline">ज्ञान से सेवा , सेवा से उत्कृष्टता</p>
        </header>

        <nav className="tab-bar" role="tablist" aria-label="Civil Guru agents">
          {TABS.map((tab) => (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={activeTab === tab.id}
              className={`tab-btn ${activeTab === tab.id ? "active" : ""}`}
              onClick={() => setActiveTab(tab.id)}
            >
              {tab.label}
            </button>
          ))}
        </nav>

        <div className="tab-panel">
          {activeTab === "syllabus" && <SyllabusMapper />}
          {activeTab === "fact" && <FactChecker />}
          {activeTab === "evaluate" && <AnswerEvaluator />}
          {activeTab === "generate" && <AnswerGenerator />}
        </div>

        <footer className="site-footer">
          <div className="gold-line" />
          <p>CIVIL GURU · KNOW · ANALYZE · EXCEL</p>
        </footer>
      </main>
      <div className="tricolor-bar fixed-bottom" />
    </div>
  );
}
