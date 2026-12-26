export function ScoreRing({ score, label }: { score: number; label: string }) {
  const tone = score >= 85 ? "good" : score >= 70 ? "mid" : "bad";
  return (
    <div className={`score-ring score-${tone}`} aria-label={`${label}: ${score}`}>
      <strong>{score}</strong>
      <span>{label}</span>
    </div>
  );
}
