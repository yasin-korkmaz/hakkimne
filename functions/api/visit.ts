interface D1PreparedStatement {
  first<T = Record<string, unknown>>(colName?: string): Promise<T | null>;
  run(): Promise<unknown>;
}

interface D1Database {
  prepare(query: string): D1PreparedStatement;
}

interface Env {
  DB?: D1Database;
}

interface PagesContext {
  request: Request;
  env: Env;
}

const BOT_PATTERN =
  /bot|crawl|spider|slurp|preview|headless|lighthouse|pingdom|uptime|curl|python|wget/i;

function jsonResponse(body: Record<string, unknown>, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
    },
  });
}

async function readCurrentTotal(db: D1Database): Promise<number> {
  await db
    .prepare("INSERT OR IGNORE INTO site_stats (id, total_visits) VALUES ('main', 2870);")
    .run();
  const row = await db
    .prepare("SELECT total_visits FROM site_stats WHERE id = 'main';")
    .first<{ total_visits: number }>();
  return typeof row?.total_visits === "number" ? row.total_visits : 2870;
}

export async function onRequestGet(context: PagesContext): Promise<Response> {
  const db = context.env?.DB;
  if (!db) {
    return jsonResponse({ total: null, available: false });
  }
  try {
    const total = await readCurrentTotal(db);
    return jsonResponse({ total, available: true });
  } catch {
    return jsonResponse({ total: null, available: false });
  }
}

export async function onRequestPost(context: PagesContext): Promise<Response> {
  const db = context.env?.DB;
  if (!db) {
    return jsonResponse({ total: null, available: false });
  }

  const ua = context.request.headers.get("User-Agent") || "";
  if (!ua.trim() || BOT_PATTERN.test(ua)) {
    try {
      const total = await readCurrentTotal(db);
      return jsonResponse({ total, available: true, bot: true });
    } catch {
      return jsonResponse({ total: null, available: false });
    }
  }

  try {
    await db
      .prepare("INSERT OR IGNORE INTO site_stats (id, total_visits) VALUES ('main', 2870);")
      .run();
    const updated = await db
      .prepare(
        "UPDATE site_stats SET total_visits = total_visits + 1 WHERE id = 'main' RETURNING total_visits;"
      )
      .first<{ total_visits: number }>();
    const total = typeof updated?.total_visits === "number" ? updated.total_visits : 2870;
    return jsonResponse({ total, available: true });
  } catch {
    return jsonResponse({ total: null, available: false });
  }
}
