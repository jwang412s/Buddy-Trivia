import DrawAvatar from "./DrawAvatar.jsx";

function Avatar({ player, avatars }) {
  const avatar = avatars[player.id];
  if (avatar) {
    return (
      <img
        src={avatar}
        alt={player.name}
        className={`w-10 h-10 rounded-full object-cover border-2 ${
          player.pairedWith ? "border-emerald-500/50" : "border-white/10"
        }`}
      />
    );
  }
  return (
    <div
      className={`w-10 h-10 rounded-full flex items-center justify-center text-lg font-bold ${
        player.pairedWith
          ? "bg-emerald-500/30 text-emerald-300"
          : "bg-white/10 text-white/60"
      }`}
    >
      {player.name[0].toUpperCase()}
    </div>
  );
}

export default function Lobby({ roomCode, lobby, myId, isHost, avatars, pairWith, startGame, updateAvatar, error }) {
  const me = lobby.players.find((p) => p.id === myId);
  const isPaired = !!me?.pairedWith;
  const myAvatar = avatars[myId];
  const allPaired =
    lobby.players.length >= 2 && lobby.players.every((p) => p.pairedWith);

  // Player hasn't drawn their avatar yet — show the draw screen
  if (!isHost && me && !myAvatar) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center p-4">
        <DrawAvatar onSave={updateAvatar} />
      </div>
    );
  }

  return (
    <div className="flex flex-col items-center gap-6 p-4 max-w-md mx-auto">
      {/* Room Code Display */}
      <div className="card text-center w-full">
        <p className="text-sm text-white/50 uppercase tracking-widest mb-1">Room Code</p>
        <p className="text-5xl font-black tracking-[0.3em] text-brand-400">
          {roomCode}
        </p>
        <p className="text-xs text-white/30 mt-2">
          Share this code with other players
        </p>
      </div>

      {/* Players List */}
      <div className="card w-full">
        <h2 className="text-lg font-bold mb-4">
          Players ({lobby.players.length})
        </h2>

        {lobby.players.length === 0 && (
          <p className="text-center text-white/30 text-sm">
            Waiting for players to join...
          </p>
        )}

        <div className="space-y-2">
          {lobby.players.map((player) => {
            const partner = lobby.players.find(
              (p) => p.id === player.pairedWith
            );
            const isMe = player.id === myId;
            const canPair = !isHost && !isPaired && !isMe && !player.pairedWith;

            return (
              <div
                key={player.id}
                className={`flex items-center justify-between p-3 rounded-xl transition-all ${
                  isMe
                    ? "bg-brand-500/20 border border-brand-500/30"
                    : "bg-white/5"
                }`}
              >
                <div className="flex items-center gap-3">
                  <Avatar player={player} avatars={avatars} />
                  <div>
                    <p className="font-medium">
                      {player.name}
                      {isMe && (
                        <span className="text-xs text-brand-400 ml-2">you</span>
                      )}
                    </p>
                    {partner && (
                      <p className="text-xs text-emerald-400">
                        Paired with {partner.name}
                      </p>
                    )}
                  </div>
                </div>

                {canPair && (
                  <button
                    onClick={() => pairWith(player.id)}
                    className="px-3 py-1.5 rounded-lg bg-brand-500/20 text-brand-300 text-sm
                               font-medium hover:bg-brand-500/30 transition-colors"
                  >
                    Pair
                  </button>
                )}

                {player.pairedWith && (
                  <span className="text-emerald-400 text-sm">Paired</span>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Start Game Button (Host only) */}
      {isHost && (
        <button
          onClick={startGame}
          disabled={!allPaired}
          className="btn-primary w-full"
        >
          {lobby.players.length < 2
            ? "Waiting for players..."
            : !allPaired
            ? "Waiting for all pairs..."
            : "Start Game"}
        </button>
      )}

      {!isHost && !isPaired && lobby.players.length >= 2 && (
        <p className="text-white/40 text-sm">
          Tap "Pair" next to the player you want to pair with
        </p>
      )}

      {!isHost && isPaired && (
        <p className="text-white/40 text-sm">
          Waiting for the host to start the game...
        </p>
      )}

      {error && (
        <div className="w-full p-3 bg-red-500/20 border border-red-500/30 rounded-xl text-red-300 text-sm text-center">
          {error}
        </div>
      )}
    </div>
  );
}
