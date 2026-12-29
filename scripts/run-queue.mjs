#!/usr/bin/env node
/*
 * EPM Triad — runs the article work for the scheduled GitHub job.
 *
 * Two modes:
 *   queue  — look for a queued "generate 3 posts" request from the staff
 *            dashboard, write those drafts, and date them one week apart.
 *   weekly — write one draft for the coming week (the normal weekly job).
 *
 * Environment variables:
 *   SUPABASE_URL, SUPABASE_SERVICE_KEY  (as in generate-article.mjs)
 *   SCHEDULE  the cron text that started this run (set by the workflow)
 *   MODE      "queue" or "weekly" (manual run from the Actions tab)
 */

import { spawnSync } from "node:child_process";

const SUPABASE_URL = (process.env.SUPABASE_URL || "").replace(/\/+$/, "");
const SERVICE_KEY = process.env.SUPABASE_SERVICE_KEY || "";
const SCHEDULE = String(process.env.SCHEDULE || "").trim();
const MODE = String(process.env.MODE || "").trim();
const QUEUE_CRON = "*/15 * * * *";

if (!SUPABASE_URL || !SERVICE_KEY) {
  console.error("Missing SUPABASE_URL or SUPABASE_SERVICE_KEY.");
  process.exit(1);
}

const headers = {
  apikey: SERVICE_KEY,
  Authorization: "Bearer " + SERVICE_KEY,
  "Content-Type": "application/json"
};

async function rest(path, options) {
  const res = await fetch(SUPABASE_URL + path, {
    ...options,
    headers: { ...headers, ...(options && options.headers) }
  });
  const text = await res.text();
  let data = null;
  try { data = text ? JSON.parse(text) : null; } catch { data = text; }
  if (!res.ok) {
    throw new Error("Supabase " + res.status + ": " + (typeof data === "string" ? data : JSON.stringify(data)));
  }
  return data;
}

// The Tuesday 13:00 UTC of a coming week. The site shows a post on this date.
function plannedDate(weeksAhead) {
  const d = new Date();
  const day = d.getUTCDay();
  let add = (2 - day + 7) % 7;
  if (add === 0 && (d.getUTCHours() > 13 || (d.getUTCHours() === 13 && d.getUTCMinutes() > 0))) add = 7;
  d.setUTCDate(d.getUTCDate() + add + weeksAhead * 7);
  d.setUTCHours(13, 0, 0, 0);
  return d;
}

function writeDrafts(count) {
  let saved = 0;
  for (let i = 0; i < count; i++) {
    // AUTO_PUBLISH stays false: every new article waits for staff approval.
    const run = spawnSync(process.execPath, ["scripts/generate-article.mjs"], { env: process.env, stdio: "inherit" });
    if (run.status === 0) saved++;
  }
  return saved;
}

async function dateTheDrafts(startedAt, count) {
  // New drafts made by this run, oldest first.
  const from = new Date(new Date(startedAt).getTime() - 60000).toISOString();
  const url = "/rest/v1/posts?select=id,title&published=eq.false&created_at=gte."
    + encodeURIComponent(from) + "&order=created_at.asc&limit=" + count;
  const rows = await rest(url, { method: "GET" });
  const list = Array.isArray(rows) ? rows : [];
  for (let i = 0; i < list.length; i++) {
    const when = plannedDate(i).toISOString();
    await rest("/rest/v1/posts?id=eq." + encodeURIComponent(list[i].id), {
      method: "PATCH",
      headers: { Prefer: "return=minimal" },
      body: JSON.stringify({ published_at: when })
    });
    console.log("Planned \"" + (list[i].title || "draft") + "\" for " + when);
  }
  return list.length;
}

async function runQueue() {
  const queued = await rest("/rest/v1/article_batches?status=eq.queued&order=created_at.asc&limit=1", { method: "GET" });
  const batch = Array.isArray(queued) ? queued[0] : null;
  if (!batch) {
    console.log("No queued batch. Nothing to do.");
    return;
  }

  console.log("Queued batch " + batch.id + ": " + batch.post_count + " post(s).");
  const startedAt = new Date().toISOString();
  await rest("/rest/v1/article_batches?id=eq." + encodeURIComponent(batch.id), {
    method: "PATCH",
    headers: { Prefer: "return=minimal" },
    body: JSON.stringify({ status: "running", started_at: startedAt })
  });

  const count = Math.min(Math.max(Number(batch.post_count) || 1, 1), 5);
  const saved = writeDrafts(count);
  if (saved > 0) await dateTheDrafts(startedAt, count);

  const ok = saved === count;
  await rest("/rest/v1/article_batches?id=eq." + encodeURIComponent(batch.id), {
    method: "PATCH",
    headers: { Prefer: "return=minimal" },
    body: JSON.stringify({
      status: ok ? "done" : "failed",
      finished_at: new Date().toISOString(),
      message: ok ? "Saved " + saved + " drafts." : "Saved " + saved + " of " + count + " drafts."
    })
  });

  console.log((ok ? "Batch done" : "Batch failed") + ": saved " + saved + " of " + count + " drafts.");
  if (!ok) process.exit(1);
}

async function main() {
  const wantsQueue = MODE === "queue" || (!MODE && SCHEDULE === QUEUE_CRON);
  if (wantsQueue) {
    await runQueue();
    return;
  }
  console.log("Weekly draft run.");
  if (writeDrafts(1) !== 1) process.exit(1);
}

main().catch(function (err) {
  console.error("Failed: " + (err && err.message ? err.message : err));
  process.exit(1);
});
