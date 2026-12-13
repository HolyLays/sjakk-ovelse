// Chess.com Published-Data API (public, no key needed, CORS enabled).
// Docs: https://www.chess.com/news/view/published-data-api

const API = 'https://api.chess.com/pub';

async function getJson(url) {
  const res = await fetch(url, { headers: { Accept: 'application/json' } });
  if (res.status === 404) throw new Error('Not found on chess.com. Check the username.');
  if (res.status === 429) throw new Error('Chess.com is rate-limiting requests. Wait a moment and try again.');
  if (!res.ok) throw new Error(`Chess.com returned HTTP ${res.status}`);
  return res.json();
}

/** Returns the monthly archive URLs for a player, newest first. */
export async function getArchives(username) {
  const name = username.trim().toLowerCase();
  if (!/^[a-z0-9_-]{2,30}$/.test(name)) throw new Error('That does not look like a chess.com username.');
  const data = await getJson(`${API}/player/${encodeURIComponent(name)}/games/archives`);
  return (data.archives || []).slice().reverse();
}

/** Returns the standard-chess games of one monthly archive, newest first. */
export async function getGames(archiveUrl) {
  const data = await getJson(archiveUrl);
  return (data.games || [])
    .filter((g) => g.rules === 'chess' && g.pgn)
    .sort((a, b) => (b.end_time || 0) - (a.end_time || 0));
}

/** "https://api.chess.com/pub/player/x/games/2026/11" -> "November 2026" */
export function archiveLabel(url) {
  const m = url.match(/(\d{4})\/(\d{2})$/);
  if (!m) return url;
  const d = new Date(Date.UTC(+m[1], +m[2] - 1, 1));
  return d.toLocaleString(undefined, { month: 'long', year: 'numeric', timeZone: 'UTC' });
}

/** Extract a chess.com game id from a game link (live or daily). */
export function parseGameUrl(text) {
  const m = String(text).match(/chess\.com\/(?:[a-z]{2}\/)?(?:game|analysis\/game)\/(live|daily)\/(\d+)/i);
  return m ? { type: m[1].toLowerCase(), id: m[2] } : null;
}

/**
 * The public API cannot fetch a game by id, so find it in a player's archives.
 * Searches the newest `maxMonths` months.
 */
export async function findGameById(username, id, maxMonths = 24, onProgress) {
  const archives = await getArchives(username);
  for (let i = 0; i < Math.min(maxMonths, archives.length); i++) {
    if (onProgress) onProgress(archiveLabel(archives[i]));
    const games = await getGames(archives[i]);
    const g = games.find((x) => x.url && x.url.endsWith('/' + id));
    if (g) return g;
  }
  return null;
}
