// Talks to the server. Nothing else in the front end knows the URLs.

/** A Chess.com player's recent games: { games, next_limit }, where null means no more. */
export async function fetchGames(username, limit, signal) {
  const query = new URLSearchParams({ username, ...(limit && { limit }) });
  return (await checked(await fetch(`/api/games?${query}`, { signal }))).json();
}

export async function fetchReview(id, signal) {
  return (await checked(await fetch(`/api/reviews/${id}`, { signal }))).json();
}

/** Yields analysis events as the engine produces them. */
export async function* streamAnalysis(pgn, signal) {
  const response = await checked(await fetch("/api/analysis", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ pgn }),
    signal,
  }));
  const reader = response.body.pipeThrough(new TextDecoderStream()).getReader();
  let buffer = "";
  while (true) {
    const { value, done } = await reader.read();
    if (done) return;
    const lines = (buffer + value).split("\n");
    buffer = lines.pop();
    for (const line of lines) yield JSON.parse(line);
  }
}

async function checked(response) {
  if (response.ok) return response;
  const { detail } = await response.json().catch(() => ({}));
  throw new Error(typeof detail === "string" ? detail : `Request failed (${response.status})`);
}
