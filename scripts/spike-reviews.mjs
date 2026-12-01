#!/usr/bin/env node
// M0 spike: 抓真实商店评论（iTunes RSS，公开接口，无需 key）。
// 用法: node scripts/spike-reviews.mjs [--apps 6] [--pages 10]
// 产物: data/reviews.json  +  data/review-cache/<trackId>-<cc>-<page>.json
import { mkdir, readFile, writeFile, access } from "node:fs/promises";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const CACHE = join(ROOT, "data", "review-cache");

const arg = (name, dflt) => {
  const i = process.argv.indexOf(`--${name}`);
  return i > -1 ? process.argv[i + 1] : dflt;
};
const APP_LIMIT = Number(arg("apps", 6));
const PAGES = Number(arg("pages", 10));
const OUT = join(ROOT, arg("out", "data/reviews.json"));
const COUNTRIES = ["us", "gb", "ca"];
// 品类语料：用官方搜索接口按关键词发现，不硬编码榜单。默认「末日/基地建造/海战」品类。
const TERMS = String(
  arg("terms", "survival base build,war base defense,shelter survival,idle survival,ocean war strategy"),
)
  .split(",")
  .map((s) => s.trim())
  .filter(Boolean);

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function getJSON(url, tries = 3) {
  for (let i = 0; i < tries; i++) {
    try {
      const res = await fetch(url, {
        headers: { "user-agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 Safari/605.1.15" },
        signal: AbortSignal.timeout(20000),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return await res.json();
    } catch (err) {
      if (i === tries - 1) throw err;
      await sleep(600 * (i + 1));
    }
  }
}

async function discoverApps() {
  const seen = new Map();
  for (const term of TERMS) {
    const url = `https://itunes.apple.com/search?term=${encodeURIComponent(term)}&entity=software&country=us&limit=25`;
    try {
      const data = await getJSON(url);
      for (const a of data.results ?? []) {
        if (!seen.has(a.trackId)) {
          seen.set(a.trackId, {
            id: a.trackId,
            name: a.trackName,
            seller: a.sellerName,
            genres: a.genres,
            rating: a.averageUserRating,
            ratingCount: a.userRatingCount,
            url: a.trackViewUrl,
          });
        }
      }
    } catch (err) {
      console.warn(`discover failed: ${term} (${err.message})`);
    }
    await sleep(1500); // 官方限流约 20 req/min
  }
  return [...seen.values()]
    .filter((a) => (a.ratingCount ?? 0) > 5000)
    .sort((a, b) => b.ratingCount - a.ratingCount)
    .slice(0, APP_LIMIT);
}

async function fetchPage(appId, cc, page) {
  const file = join(CACHE, `${appId}-${cc}-${page}.json`);
  try {
    return JSON.parse(await readFile(file, "utf8"));
  } catch {}
  const url = `https://itunes.apple.com/${cc}/rss/customerreviews/page=${page}/id=${appId}/sortby=mostrecent/json`;
  const data = await getJSON(url);
  const entries = (data?.feed?.entry ?? []).filter((e) => e["im:rating"]);
  const rows = entries.map((e) => ({
    id: String(e.id?.label ?? ""),
    appId,
    cc,
    rating: Number(e["im:rating"].label),
    title: e.title?.label ?? "",
    content: e.content?.label ?? "",
    author: e.author?.name?.label ?? "",
    updated: e.updated?.label ?? "",
    version: e["im:version"]?.label ?? "",
  }));
  await writeFile(file, JSON.stringify(rows));
  return rows;
}

async function main() {
  await mkdir(CACHE, { recursive: true });
  await mkdir(dirname(OUT), { recursive: true });
  console.log(`terms=${JSON.stringify(TERMS)}\nout=${OUT}`);
  const apps = await discoverApps();
  console.log(`discovered ${apps.length} apps`);
  await writeFile(join(ROOT, "data", "apps.json"), JSON.stringify(apps, null, 2));

  const all = new Map();
  let failed = 0;
  for (const app of apps) {
    for (const cc of COUNTRIES) {
      for (let page = 1; page <= PAGES; page++) {
        try {
          const rows = await fetchPage(app.id, cc, page);
          if (rows.length === 0) break;
          for (const r of rows) if (r.id && !all.has(r.id)) all.set(r.id, r);
        } catch (err) {
          failed++;
        }
        await sleep(120);
      }
    }
    console.log(`${app.name.slice(0, 32).padEnd(34)} total=${all.size}`);
  }

  const reviews = [...all.values()];
  const byRating = reviews.reduce((m, r) => ((m[r.rating] = (m[r.rating] ?? 0) + 1), m), {});
  const meta = {
    version: 1,
    source: "iTunes RSS customerreviews (public, no key)",
    fetched_at: new Date().toISOString(),
    terms: TERMS,
    apps,
    countries: COUNTRIES,
    count: reviews.length,
    by_rating: byRating,
    failed_requests: failed,
  };
  await writeFile(OUT, JSON.stringify({ meta, reviews }, null, 1));
  console.log(`\nreviews=${reviews.length} by_rating=${JSON.stringify(byRating)} failed=${failed}`);
  console.log(`→ ${OUT}`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
