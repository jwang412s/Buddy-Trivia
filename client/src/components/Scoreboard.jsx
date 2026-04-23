export default function Scoreboard({ winner, scores, resetToHome }) {
  const sorted = Object.entries(scores).sort(([, a], [, b]) => b - a);

  return (
    <div className="flex flex-col items-center gap-6 p-4 max-w-md mx-auto">
      {/* Winner Announcement */}
      <div className="text-center">
        <div className="text-6xl mb-4">&#127942;</div>
        <h1 className="text-3xl font-black text-brand-400">{winner} Wins!</h1>
        <p className="text-white/50 mt-2">Game Over</p>
      </div>

      {/* Final Scores */}
      <div className="card w-full">
        <h3 className="text-sm font-semibold text-white/50 uppercase tracking-widest mb-4">
          Final Scores
        </h3>
        <div className="space-y-3">
          {sorted.map(([name, score], i) => (
            <div
              key={name}
              className={`flex items-center justify-between p-3 rounded-xl ${
                i === 0
                  ? "bg-brand-500/20 border border-brand-500/30"
                  : "bg-white/5"
              }`}
            >
              <div className="flex items-center gap-3">
                <span
                  className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-bold ${
                    i === 0
                      ? "bg-brand-500 text-white"
                      : i === 1
                      ? "bg-white/20 text-white"
                      : "bg-white/10 text-white/50"
                  }`}
                >
                  {i + 1}
                </span>
                <span className="font-semibold">{name}</span>
              </div>
              <span className="text-2xl font-black text-brand-400">{score}</span>
            </div>
          ))}
        </div>
      </div>

      {/* Play Again */}
      <button onClick={resetToHome} className="btn-primary w-full">
        Play Again
      </button>
    </div>
  );
}
