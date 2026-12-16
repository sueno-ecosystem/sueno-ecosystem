import "server-only";

export interface PostHogDailyPoint {
  day: string;
  visitors: number;
  pageviews: number;
}

export interface PostHogTopPage {
  path: string;
  views: number;
  visitors: number;
}

export interface PostHogSourceRow {
  source: string;
  visitors: number;
  views: number;
}

export interface PostHogAnalyticsSnapshot {
  configured: boolean;
  error?: string;
  visitors7d: number;
  pageviews7d: number;
  visitors30d: number;
  pageviews30d: number;
  mobileSharePct: number | null;
  daily30d: PostHogDailyPoint[];
  topPages30d: PostHogTopPage[];
  sources30d: PostHogSourceRow[];
}

export function isPostHogQueryConfigured(): boolean {
  return Boolean(
    process.env.POSTHOG_PERSONAL_API_KEY?.trim() &&
      process.env.POSTHOG_PROJECT_ID?.trim()
  );
}

async function runHogQL(query: string): Promise<unknown[][] | null> {
  const apiKey = process.env.POSTHOG_PERSONAL_API_KEY?.trim();
  const projectId = process.env.POSTHOG_PROJECT_ID?.trim();
  if (!apiKey || !projectId) return null;

  const baseHost = (
    process.env.POSTHOG_API_HOST?.trim() ||
    process.env.NEXT_PUBLIC_POSTHOG_HOST?.trim() ||
    "https://us.posthog.com"
  )
    .replace(/\.i\.posthog\.com/i, ".posthog.com")
    .replace(/\/+$/, "");

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 6000);

  try {
    const res = await fetch(`${baseHost}/api/projects/${encodeURIComponent(projectId)}/query/`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        query: { kind: "HogQLQuery", query },
      }),
      signal: controller.signal,
      cache: "no-store",
    });

    if (!res.ok) return null;
    const json = (await res.json()) as { results?: unknown[][] };
    return Array.isArray(json.results) ? json.results : null;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

export async function fetchPostHogAnalytics(): Promise<PostHogAnalyticsSnapshot> {
  if (!isPostHogQueryConfigured()) {
    return {
      configured: false,
      visitors7d: 0,
      pageviews7d: 0,
      visitors30d: 0,
      pageviews30d: 0,
      mobileSharePct: null,
      daily30d: [],
      topPages30d: [],
      sources30d: [],
    };
  }

  const [summaryRes, dailyRes, pagesRes, sourcesRes, deviceRes] = await Promise.all([
    runHogQL(`
      SELECT
        countIf(timestamp >= now() - INTERVAL 7 DAY) AS pv7,
        uniqExactIf(distinct_id, timestamp >= now() - INTERVAL 7 DAY) AS uv7,
        count() AS pv30,
        uniqExact(distinct_id) AS uv30
      FROM events
      WHERE event = '$pageview' AND timestamp >= now() - INTERVAL 30 DAY
    `),
    runHogQL(`
      SELECT
        formatDateTime(toStartOfDay(timestamp), '%Y-%m-%d') AS day,
        uniqExact(distinct_id) AS visitors,
        count() AS pageviews
      FROM events
      WHERE event = '$pageview' AND timestamp >= now() - INTERVAL 30 DAY
      GROUP BY day
      ORDER BY day ASC
    `),
    runHogQL(`
      SELECT
        coalesce(nullIf(properties.$pathname, ''), '/') AS path,
        count() AS views,
        uniqExact(distinct_id) AS visitors
      FROM events
      WHERE event = '$pageview' AND timestamp >= now() - INTERVAL 30 DAY
      GROUP BY path
      ORDER BY views DESC
      LIMIT 8
    `),
    runHogQL(`
      SELECT
        coalesce(
          nullIf(properties.utm_source, ''),
          nullIf(properties.$referring_domain, ''),
          'Directo'
        ) AS src,
        uniqExact(distinct_id) AS visitors,
        count() AS views
      FROM events
      WHERE event = '$pageview' AND timestamp >= now() - INTERVAL 30 DAY
      GROUP BY src
      ORDER BY visitors DESC
      LIMIT 8
    `),
    runHogQL(`
      SELECT
        countIf(lower(coalesce(properties.$device_type, properties.device, '')) = 'mobile') AS mob,
        count() AS total
      FROM events
      WHERE event = '$pageview' AND timestamp >= now() - INTERVAL 30 DAY
    `),
  ]);

  if (!summaryRes) {
    return {
      configured: true,
      error: "No se pudo conectar con PostHog. Verifica POSTHOG_PERSONAL_API_KEY y POSTHOG_PROJECT_ID.",
      visitors7d: 0,
      pageviews7d: 0,
      visitors30d: 0,
      pageviews30d: 0,
      mobileSharePct: null,
      daily30d: [],
      topPages30d: [],
      sources30d: [],
    };
  }

  const sRow = summaryRes[0] ?? [0, 0, 0, 0];
  const pageviews7d = Number(sRow[0] ?? 0);
  const visitors7d = Number(sRow[1] ?? 0);
  const pageviews30d = Number(sRow[2] ?? 0);
  const visitors30d = Number(sRow[3] ?? 0);

  const dRow = deviceRes?.[0];
  const mobCount = Number(dRow?.[0] ?? 0);
  const totalDev = Number(dRow?.[1] ?? 0);
  const mobileSharePct = totalDev > 0 ? Math.round((mobCount / totalDev) * 100) : null;

  const daily30d: PostHogDailyPoint[] = (dailyRes ?? []).map((r) => ({
    day: String(r[0] ?? ""),
    visitors: Number(r[1] ?? 0),
    pageviews: Number(r[2] ?? 0),
  }));

  const topPages30d: PostHogTopPage[] = (pagesRes ?? []).map((r) => ({
    path: String(r[0] ?? "/"),
    views: Number(r[1] ?? 0),
    visitors: Number(r[2] ?? 0),
  }));

  const sources30d: PostHogSourceRow[] = (sourcesRes ?? []).map((r) => ({
    source: String(r[0] ?? "Directo"),
    visitors: Number(r[1] ?? 0),
    views: Number(r[2] ?? 0),
  }));

  return {
    configured: true,
    visitors7d,
    pageviews7d,
    visitors30d,
    pageviews30d,
    mobileSharePct,
    daily30d,
    topPages30d,
    sources30d,
  };
}
