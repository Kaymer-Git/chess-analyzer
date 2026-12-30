// Talks to the server. Nothing else in the front end knows the URLs.

export async function fetchSample() {
  return (await (await checked(await fetch("/api/sample"))).json()).pgn;
}

export async function listGames(pgn, signal) {
  return (await post("/api/games", { pgn }, signal)).json();
}

export async function listReviews() {
  return (await checked(await fetch("/api/reviews"))).json();
}

export async function fetchReview(id, signal) {
  return (await checked(await fetch(`/api/reviews/${id}`, { signal }))).json();
}

export async function deleteReview(id) {
  await checked(await fetch(`/api/reviews/${id}`, { method: "DELETE" }));
}

export async function listPlayers() {
  return (await checked(await fetch("/api/players"))).json();
}

export async function fetchInsights(names, signal) {
  const query = new URLSearchParams(names.map((name) => ["player", name]));
  return (await checked(await fetch(`/api/insights?${query}`, { signal }))).json();
}

export async function fetchSources() {
  return (await checked(await fetch("/api/sources"))).json();
}

export async function downloadGames(source, username, count) {
  return (await post("/api/downloads", { source, username, count })).json();
}

export async function listPuzzles(names, signal) {
  const query = new URLSearchParams(names.map((name) => ["player", name]));
  return (await checked(await fetch(`/api/practice?${query}`, { signal }))).json();
}

/** Check a move, or pass null to give up. Only a first try counts as progress. */
export async function answerPuzzle({ review_id, ply }, move, firstTry) {
  return (await post("/api/practice", { review_id, ply, move, first_try: firstTry })).json();
}

/** Yields analysis events as the engine produces them. */
export async function* streamAnalysis(pgn, game, signal) {
  const response = await post("/api/analysis", { pgn, game }, signal);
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

async function post(url, body, signal) {
  return checked(await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
    signal,
  }));
}

async function checked(response) {
  if (response.ok) return response;
  const { detail } = await response.json().catch(() => ({}));
  throw new Error(typeof detail === "string" ? detail : `Request failed (${response.status})`);
}
