#!/usr/bin/env node
/*
 * EPM Triad — automatic article draft.
 *
 * Writes ONE new article into the Supabase "posts" table as a draft
 * (published = false), so staff can review it at admin.html before it goes live.
 *
 * Run by .github/workflows/auto-blog.yml on a schedule, or by hand with:
 *   node scripts/generate-article.mjs
 *
 * Environment variables:
 *   AI_API_KEY            (secret)  key for the AI provider
 *   AI_MODEL              (secret or variable) model name from the provider
 *   AI_BASE_URL           (optional) OpenAI-compatible base URL
 *                                    default: https://generativelanguage.googleapis.com/v1beta/openai
 *   SUPABASE_URL          the project URL
 *   SUPABASE_SERVICE_KEY  (secret)  Supabase secret key. Server-side only.
 *   AUTO_PUBLISH          (optional) "true" publishes at once. Default: draft.
 */

const SUPABASE_URL = (process.env.SUPABASE_URL || "").replace(/\/+$/, "");
const SUPABASE_SERVICE_KEY = process.env.SUPABASE_SERVICE_KEY || "";
const AI_API_KEY = process.env.AI_API_KEY || "";
const AI_MODEL = process.env.AI_MODEL || "";
const AI_BASE_URL = (process.env.AI_BASE_URL || "https://generativelanguage.googleapis.com/v1beta/openai").replace(/\/+$/, "");
const AUTO_PUBLISH = String(process.env.AUTO_PUBLISH || "").toLowerCase() === "true";

function need(name, value) {
  if (!value) {
    console.error("Missing setting: " + name + ". Add it to the repository secrets.");
    process.exit(1);
  }
}

need("SUPABASE_URL", SUPABASE_URL);
need("SUPABASE_SERVICE_KEY", SUPABASE_SERVICE_KEY);
need("AI_API_KEY", AI_API_KEY);
need("AI_MODEL", AI_MODEL);

const STREAMS = [
  {
    category: "Owner Tips",
    audience: "rental property owners and landlords in North Carolina",
    cover: "assets/img/building.jpg",
    topics: [
      "Preparing a rental home for a new tenant",
      "How to handle a late rent payment with clear rules",
      "Choosing between a short lease and a longer lease",
      "Planning for routine maintenance costs",
      "What to keep in a simple owner record book",
      "Setting clear move-out expectations in the lease",
      "When to update an older rental home",
      "How to pick reliable repair vendors"
    ]
  },
  {
    category: "Renting",
    audience: "renters and tenants who are looking for a home or living in one",
    cover: "assets/img/interior.webp",
    topics: [
      "How to read a lease before you sign",
      "What to write on a move-in checklist",
      "Simple ways to keep a rental home in good shape",
      "How to ask for a repair in writing",
      "Planning your budget for a move",
      "What renters should know about security deposits",
      "Sharing a home with roommates and splitting bills",
      "What to check on a rental tour"
    ]
  }
];

const RULES = `Write a short, helpful article for the website of EPM Triad, a property management company in Winston-Salem, North Carolina.

Hard rules:
- Use plain, simple English. Short sentences. Active voice.
- Do not invent facts, statistics, percentages, studies, prices, fees, laws, court cases, dates, or company names.
- Do not make claims about EPM Triad, its services, its staff, or its results. Do not mention EPM Triad at all.
- Do not give legal, tax, or accounting advice. You may suggest asking a qualified professional.
- No testimonials, awards, or guarantees.
- Keep advice general and practical. Mention that rules differ by state and lease when the topic touches law or leases.
- Do not use markdown bold, links, lists with asterisks, or emoji. Subheadings may start with "## ".
- Never use the words "as an AI", "delve", "unlock", "elevate", or "in today's fast-paced world".
- Write a real title and a real excerpt. Never copy the labels or the instructions into your answer. Never write placeholder text such as [title].
- Write the article only. Do not write notes, a plan, or a word count.

The body must be 450 to 650 words. Separate paragraphs with a blank line. Use two or three "## " subheadings. End with one short line that says the article is general information, not legal or accounting advice.

Do not show your thinking, your notes, or a plan. Do not explain what you will do. Start your answer with the word TITLE.

Return your answer in exactly this shape, with these three labels at the start of a line and nothing else:
TITLE: one line, under 70 characters
EXCERPT: one or two sentences, under 200 characters
BODY:
the article text starts on the next line`;

function sleep(ms) {
  return new Promise(function (resolve) { setTimeout(resolve, ms); });
}

function buildModelList() {
  // Try the chosen model first, then other free models, because free models
  // are often busy. The spare list depends on the provider.
  const chosen = String(AI_MODEL || "").split(",").map(function (m) { return m.trim(); }).filter(Boolean);
  const extra = /openrouter\.ai/.test(AI_BASE_URL)
    ? [
      "openrouter/free",
      "nvidia/nemotron-3.5-super-vl:free",
      "google/gemma-4-31b-it:free",
      "nvidia/nemotron-3.5-lightning:free"
    ]
    : [
      "gemini-3.8-flash",
      "gemini-3.5-flash-lite",
      "gemini-2.5-flash-lite"
    ];
  const list = [];
  chosen.concat(extra).forEach(function (m) {
    if (!list.includes(m)) list.push(m);
  });
  return list;
}

function slugify(text) {
  return String(text || "")
    .toLowerCase()
    .replace(/['\u2019]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 90);
}

async function supabaseFetch(path, options) {
  const res = await fetch(SUPABASE_URL + path, {
    ...options,
    headers: {
      apikey: SUPABASE_SERVICE_KEY,
      Authorization: "Bearer " + SUPABASE_SERVICE_KEY,
      "Content-Type": "application/json",
      ...(options && options.headers ? options.headers : {})
    }
  });
  const text = await res.text();
  let data = null;
  try { data = text ? JSON.parse(text) : null; } catch { data = text; }
  if (!res.ok) {
    throw new Error("Supabase " + res.status + ": " + (typeof data === "string" ? data : JSON.stringify(data)));
  }
  return data;
}

function parseJsonObject(text) {
  const cleaned = String(text || "").replace(/^```(?:json)?\s*/i, "").replace(/```\s*$/i, "").trim();
  const start = cleaned.indexOf("{");
  const end = cleaned.lastIndexOf("}");
  if (start === -1 || end === -1 || end <= start) throw new Error("The model did not return JSON.");
  return JSON.parse(cleaned.slice(start, end + 1));
}

function parseDraft(text) {
  const raw = String(text || "").replace(/\r\n/g, "\n").trim();
  try {
    const json = parseJsonObject(raw);
    if (json && json.body) return json;
  } catch { /* not JSON: read the labels below */ }
  const titleMatch = raw.match(/^\s*TITLE\s*:\s*(.+)$/im);
  const excerptMatch = raw.match(/^\s*EXCERPT\s*:\s*(.+)$/im);
  const bodyMatch = raw.match(/^\s*BODY\s*:\s*([\s\S]*)$/im);
  if (titleMatch && bodyMatch) {
    return { title: titleMatch[1], excerpt: excerptMatch ? excerptMatch[1] : "", body: bodyMatch[1] };
  }
  const lines = raw.split("\n").filter(function (line) { return line.trim(); });
  if (lines.length >= 2) {
    return { title: lines[0].replace(/^#+\s*/, ""), excerpt: "", body: lines.slice(1).join("\n") };
  }
  throw new Error("The model did not return a title and a body.");
}

async function callModel(model, prompt) {
  const res = await fetch(AI_BASE_URL + "/chat/completions", {
    method: "POST",
    headers: {
      Authorization: "Bearer " + AI_API_KEY,
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      model: model,
      temperature: 0.7,
      max_tokens: 4000,
      messages: [
        { role: "system", content: "You are a careful editor who writes plain, accurate general advice. You follow the shape the user asks for." },
        { role: "user", content: prompt }
      ]
    })
  });
  const text = await res.text();
  if (!res.ok) throw new Error("AI " + res.status + ": " + text.slice(0, 400));
  let data;
  try { data = JSON.parse(text); } catch { throw new Error("AI returned a non-JSON response."); }
  const choice = data && data.choices && data.choices[0];
  const message = choice && choice.message ? choice.message : {};
  let content = message.content;
  if (!content) {
    // Some models put the text in a reasoning field.
    content = message.reasoning || message.reasoning_content || "";
  }
  if (!content || !String(content).trim()) {
    const reason = choice && choice.finish_reason ? choice.finish_reason : "unknown";
    const keys = Object.keys(message).join(",") || "none";
    throw new Error("AI returned an empty reply (finish: " + reason + ", fields: " + keys + ").");
  }
  return content;
}

function pickStream(existing) {
  const ownerCount = existing.filter(function (p) { return p.category === "Owner Tips"; }).length;
  const renterCount = existing.filter(function (p) { return p.category === "Renting"; }).length;
  if (ownerCount !== renterCount) return ownerCount < renterCount ? STREAMS[0] : STREAMS[1];
  // Same count: use the one used least recently.
  const last = existing.find(function (p) { return p.category === "Owner Tips" || p.category === "Renting"; });
  if (last && last.category === "Owner Tips") return STREAMS[1];
  return STREAMS[0];
}

function tidyBody(text) {
  return String(text || "")
    .replace(/\r\n/g, "\n")
    .replace(/\*\*(.+?)\*\*/g, "$1")
    .replace(/^\s*[-*]\s+/gm, "")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

function fallbackExcerpt(body) {
  const first = tidyingFirstParagraph(body);
  return first.length > 200 ? first.slice(0, 197).replace(/\s+\S*$/, "") + "..." : first;
}

function tidyingFirstParagraph(body) {
  const para = String(body || "").split(/\n\s*\n/).find(function (p) { return p.trim() && !p.trim().startsWith("## "); });
  return (para || "").replace(/\s+/g, " ").trim();
}

async function main() {
  const existing = await supabaseFetch(
    "/rest/v1/posts?select=title,slug,category,published_at&order=published_at.desc&limit=100",
    { method: "GET" }
  );
  const list = Array.isArray(existing) ? existing : [];
  const stream = pickStream(list);
  const recentTitles = list.slice(0, 30).map(function (p) { return "- " + p.title; }).join("\n") || "(none)";
  const topicList = stream.topics.map(function (t, i) { return (i + 1) + ". " + t; }).join("\n");
  const topic = stream.topics[Math.floor(Math.random() * stream.topics.length)];

  const prompt = `Audience: ${stream.audience}.
Topic hint: "${topic}". Choose an angle that is not a duplicate of the titles below.

Recent article titles (do not repeat these or write the same idea again):
${recentTitles}

Other topic ideas (pick one only if it fits better than the hint):
${topicList}

${RULES}`;

  let draft = null;
  let lastError = null;
  const models = buildModelList();
  for (let i = 0; i < models.length && !draft; i++) {
    const model = models[i];
    for (let attempt = 1; attempt <= 2 && !draft; attempt++) {
      try {
        const raw = await callModel(model, prompt);
        const parsed = parseDraft(raw);
        let title = String(parsed.title || "").replace(/\s+/g, " ").trim();
        if (title.length > 70) title = title.slice(0, 70).replace(/\s+\S*$/, "").replace(/[.,;:!?-]+$/, "");
        const body = tidyBody(parsed.body);
        let excerpt = String(parsed.excerpt || "").replace(/\s+/g, " ").trim();
        if (title.length < 4) throw new Error("Title is too short.");
        if (/\[|\]|\btitle\b/i.test(title)) throw new Error("Title looks like placeholder text.");
        const wordCount = body.split(/\s+/).filter(Boolean).length;
        if (wordCount < 300) throw new Error("Body is too short (" + wordCount + " words).");
        if (wordCount > 1200) throw new Error("Body is too long (" + wordCount + " words).");
        if (/\bword count\b|\bconstraints check\b|\bhard rules\b/i.test(body)) throw new Error("Body looks like the model's notes.");
        if (!slugify(title)) throw new Error("Title has no usable words.");
        if (excerpt.length < 10) excerpt = fallbackExcerpt(body);
        if (excerpt.length > 240) excerpt = excerpt.slice(0, 237).replace(/\s+\S*$/, "") + "...";
        draft = { title, excerpt, body };
        console.log("Model used: " + model);
      } catch (err) {
        lastError = err;
        console.warn("Attempt " + attempt + " with " + model + " failed: " + err.message);
        if (attempt < 2) await sleep(4000);
      }
    }
  }
  if (!draft) {
    console.error("Could not create an article: " + (lastError ? lastError.message : "unknown error"));
    process.exit(1);
  }

  if (AUTO_PUBLISH && !/general information|not legal|not accounting/i.test(draft.body)) {
    draft.body += "\n\nThis article is general information, not legal or accounting advice.";
  }

  // Build a unique slug.
  let base = slugify(draft.title);
  let slug = base;
  for (let n = 2; n <= 20; n++) {
    const found = await supabaseFetch(
      "/rest/v1/posts?select=id&slug=eq." + encodeURIComponent(slug) + "&limit=1",
      { method: "GET" }
    );
    if (!Array.isArray(found) || found.length === 0) break;
    slug = base.replace(/-{2,}/g, "-").slice(0, 86) + "-" + n;
  }

  const now = new Date().toISOString();
  const row = {
    title: draft.title,
    slug: slug,
    category: stream.category,
    excerpt: draft.excerpt,
    body: draft.body,
    cover_url: stream.cover,
    published: AUTO_PUBLISH,
    published_at: now
  };

  const inserted = await supabaseFetch("/rest/v1/posts?select=id,slug,title,published", {
    method: "POST",
    headers: { Prefer: "return=representation" },
    body: JSON.stringify(row)
  });

  const saved = Array.isArray(inserted) ? inserted[0] : inserted;
  console.log((row.published ? "Published" : "Draft saved") + ": " + draft.title);
  console.log("Category: " + stream.category + " | Slug: " + slug + " | Words: " + draft.body.split(/\s+/).length);
  if (saved && saved.id) console.log("Post id: " + saved.id);
}

main().catch(function (err) {
  console.error("Failed: " + (err && err.message ? err.message : err));
  process.exit(1);
});
