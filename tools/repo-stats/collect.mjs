// Saves the GitHub repo's traffic and download counts as CSV for the stats dashboard.
// GitHub keeps traffic for 14 days only, so each run merges into history kept in .data/ (gitignored).
// Run: node tools/repo-stats/collect.mjs   (needs gh signed in as the repo owner)
import { execFileSync } from "node:child_process";
import { mkdirSync, readFileSync, writeFileSync, existsSync } from "node:fs";
import { join } from "node:path";

const REPO = "repos/Luke-JB-92/Exiles-Augury";
const out = join(import.meta.dirname, ".data");
mkdirSync(out, { recursive: true });
const token = execFileSync("gh", ["auth", "token", "-u", "Luke-JB-92"], { encoding: "utf8" }).trim();
const api = (path) => JSON.parse(execFileSync("gh", ["api", "--paginate", "--slurp", path], { encoding: "utf8", env: { ...process.env, GH_TOKEN: token }, maxBuffer: 1 << 26 })).flat();

const histFile = join(out, "history.json");
const hist = existsSync(histFile) ? JSON.parse(readFileSync(histFile, "utf8")) : { days: {}, repo: {} };
const today = new Date().toISOString().slice(0, 10);

const tv = api(`${REPO}/traffic/views`)[0], tc = api(`${REPO}/traffic/clones`)[0];
for (const v of tv.views) Object.assign((hist.days[v.timestamp.slice(0, 10)] ??= {}), { views: v.count, visitors: v.uniques });
for (const c of tc.clones) Object.assign((hist.days[c.timestamp.slice(0, 10)] ??= {}), { clones: c.count, cloners: c.uniques });
const repo = api(REPO)[0];
hist.repo[today] = { stars: repo.stargazers_count, forks: repo.forks_count, watchers: repo.subscribers_count, views14: tv.count, visitors14: tv.uniques, clones14: tc.count, cloners14: tc.uniques };
writeFileSync(histFile, JSON.stringify(hist, null, 1));

const csv = (cols, rows) => [cols.join(","), ...rows.map((r) => cols.map((c) => { const v = String(r[c] ?? ""); return /[",\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v; }).join(","))].join("\n") + "\n";

const days = Object.keys(hist.days).sort();
writeFileSync(join(out, "traffic.csv"), csv(["date", "views", "visitors", "clones", "cloners"], days.map((d) => ({ date: d, views: 0, visitors: 0, clones: 0, cloners: 0, ...hist.days[d] }))));

const rel = api(`${REPO}/releases?per_page=100`).filter((r) => !r.draft).sort((a, b) => a.published_at.localeCompare(b.published_at));
const count = (r, re) => r.assets.filter((a) => re.test(a.name)).reduce((s, a) => s + a.download_count, 0);
// Bots fetch a release in its first hours, so the counts at the first check after it appeared are the baseline;
// what comes later is mostly people.
(hist.downloads ??= {})[today] = Object.fromEntries(rel.map((r) => [r.tag_name, { installer: count(r, /\.exe$/), zip: count(r, /\.zip$/) }]));
writeFileSync(histFile, JSON.stringify(hist, null, 1));
const firstCheck = (tag) => Object.keys(hist.downloads).sort().find((d) => hist.downloads[d][tag]);
writeFileSync(join(out, "releases.csv"), csv(["release", "published", "installer", "zip", "first_check", "installer_at_first_check", "zip_at_first_check"], rel.map((r) => {
  const f = firstCheck(r.tag_name);
  return { release: r.tag_name, published: r.published_at.slice(0, 10), installer: count(r, /\.exe$/), zip: count(r, /\.zip$/), first_check: f, installer_at_first_check: hist.downloads[f][r.tag_name].installer, zip_at_first_check: hist.downloads[f][r.tag_name].zip };
})));

const refs = api(`${REPO}/traffic/popular/referrers`);
writeFileSync(join(out, "referrers.csv"), csv(["referrer", "views", "visitors"], refs.map((r) => ({ referrer: r.referrer, views: r.count, visitors: r.uniques }))));

const rd = Object.keys(hist.repo).sort();
writeFileSync(join(out, "repo.csv"), csv(["date", "stars", "forks", "watchers", "views14", "visitors14", "clones14", "cloners14"], rd.map((d) => ({ date: d, ...hist.repo[d] }))));
console.log(`saved ${days.length} days, ${rel.length} releases, ${refs.length} referrers to ${out}`);
