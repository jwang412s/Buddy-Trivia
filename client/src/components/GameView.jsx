function AvatarBubble({ avatar, name, size = "w-24 h-24" }) {
  if (avatar) {
    return (
      <div className="flex flex-col items-center gap-2">
        <img
          src={avatar}
          alt={name}
          className={`${size} rounded-full object-cover border-3 border-white/20 shadow-lg`}
        />
        <span className="text-sm font-semibold text-white/70">{name}</span>
      </div>
    );
  }
  return (
    <div className="flex flex-col items-center gap-2">
      <div
        className={`${size} rounded-full bg-white/10 flex items-center justify-center text-3xl font-bold text-white/40`}
      >
        {name?.[0]?.toUpperCase()}
      </div>
      <span className="text-sm font-semibold text-white/70">{name}</span>
    </div>
  );
}

function AvatarScene({ round }) {
  return (
    <div className="card w-full">
      <div className="flex items-center justify-center gap-4">
        {/* Asker */}
        <AvatarBubble avatar={round.askerAvatar} name={round.askerName} />

        {/* Speech bubble with question mark */}
        <div className="flex flex-col items-center gap-1 shrink-0">
          <div className="relative bg-brand-500/20 border border-brand-500/30 rounded-2xl px-4 py-3">
            <span className="text-3xl font-black text-brand-400">?</span>
            {/* Arrow pointing right */}
            <div className="absolute top-1/2 -right-2 -translate-y-1/2 w-0 h-0 border-t-[8px] border-t-transparent border-b-[8px] border-b-transparent border-l-[8px] border-l-brand-500/30" />
          </div>
        </div>

        {/* Partner */}
        <AvatarBubble avatar={round.partnerAvatar} name={round.partnerName} />
      </div>
    </div>
  );
}

export default function GameView({ round, myId, isHost, scores, lastResult, submitAnswer }) {
  const isAsker = !isHost && round?.askerId === myId;

  return (
    <div className="flex flex-col items-center gap-6 p-4 max-w-md mx-auto">
      {/* Round Header */}
      <div className="text-center">
        <p className="text-sm text-white/40 uppercase tracking-widest">
          Round {round?.round}
        </p>
        <h2 className="text-2xl font-bold mt-1">
          {isHost
            ? `${round?.askerName} is asking`
            : isAsker
            ? "You're the Asker!"
            : `${round?.askerName} is asking`}
        </h2>
      </div>

      {/* Avatar Scene (Host only) */}
      {isHost && round && <AvatarScene round={round} />}

      {/* Last Result Flash */}
      {lastResult && (
        <div
          className={`w-full p-4 rounded-xl text-center font-medium animate-pulse ${
            lastResult.correct
              ? "bg-emerald-500/20 border border-emerald-500/30 text-emerald-300"
              : "bg-red-500/20 border border-red-500/30 text-red-300"
          }`}
        >
          {lastResult.answerer}{" "}
          {lastResult.correct ? "got it right! +1" : "got it wrong"}
        </div>
      )}

      {/* Question Suggestion (Asker only) */}
      {isAsker && round?.question && (
        <div className="card w-full text-center">
          <p className="text-xs text-white/40 uppercase tracking-widest mb-2">
            Suggested Question
          </p>
          <p className="text-xl font-medium text-brand-300">
            "{round.question.text}"
          </p>
          <p className="text-xs text-white/30 mt-3">
            Or ask your own question out loud!
          </p>
        </div>
      )}

      {/* Asker Controls */}
      {isAsker && (
        <div className="w-full space-y-3">
          <p className="text-center text-white/50 text-sm">
            Did your partner answer correctly?
          </p>
          <div className="flex gap-3">
            <button
              onClick={() => submitAnswer(true)}
              className="btn-success flex-1 text-xl"
            >
              Correct
            </button>
            <button
              onClick={() => submitAnswer(false)}
              className="btn-danger flex-1 text-xl"
            >
              Wrong
            </button>
          </div>
        </div>
      )}

      {/* Non-asker waiting state (players only, not host) */}
      {!isHost && !isAsker && !lastResult && (
        <div className="card w-full text-center">
          <div className="inline-block w-8 h-8 border-2 border-brand-400 border-t-transparent rounded-full animate-spin mb-3" />
          <p className="text-white/50">
            Listen to the question and answer out loud!
          </p>
        </div>
      )}

      {/* Live Scoreboard */}
      {Object.keys(scores).length > 0 && (
        <div className="card w-full">
          <h3 className="text-sm font-semibold text-white/50 uppercase tracking-widest mb-3">
            Scores
          </h3>
          <div className="space-y-2">
            {Object.entries(scores)
              .sort(([, a], [, b]) => b - a)
              .map(([name, score]) => (
                <div key={name} className="flex items-center justify-between">
                  <span className="font-medium">{name}</span>
                  <div className="flex items-center gap-2">
                    <div className="w-32 h-2 bg-white/10 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-brand-500 rounded-full transition-all duration-500"
                        style={{ width: `${(score / 10) * 100}%` }}
                      />
                    </div>
                    <span className="text-brand-400 font-bold w-6 text-right">
                      {score}
                    </span>
                  </div>
                </div>
              ))}
          </div>
        </div>
      )}
    </div>
  );
}
