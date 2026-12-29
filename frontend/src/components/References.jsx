export default function References({ references }) {
  if (!references || references.length === 0) return null;

  return (
    <div className="block-section">
      <div className="micro-label">Sources Used</div>
      <div className="badge-row">
        {references.map((ref, idx) => {
          const url = (ref.url || "").trim();
          const isSafeUrl = url.startsWith("https://") || url.startsWith("http://");
          if (isSafeUrl) {
            return (
              <a
                key={`${url}-${idx}`}
                className="source-badge source-link"
                href={url}
                target="_blank"
                rel="noopener noreferrer"
              >
                {ref.label} ↗
              </a>
            );
          }
          return (
            <span key={`${ref.label}-${idx}`} className="source-badge">
              {ref.label}
            </span>
          );
        })}
      </div>
    </div>
  );
}
