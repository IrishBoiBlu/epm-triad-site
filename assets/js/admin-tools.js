/* EPM Triad — extra staff dashboard tools.
 *
 * Adds two things to admin.html:
 *   - an "Approve" button on each article row (Actions column)
 *   - a "Generate 3 posts" button next to "New article"
 *
 * Neither button needs any change to admin.js. This file is loaded by
 * config.js, and only on the staff page.
 */
(function () {
  "use strict";

  function ready(fn) {
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", fn);
    else fn();
  }

  ready(function () {
    var body = null;
    var db = null;
    var tries = 0;
    var started = false;
    var byTitle = {};
    var observer = new MutationObserver(patchRows);
    var notice = document.getElementById("admin-notice");
    var noticeTimer = null;
    var batchTimer = null;
    var batchChecks = 0;

    start();

    // The other dashboard scripts may load after this one. Wait for them.
    function start() {
      body = document.getElementById("posts-body");
      db = window.EPM && window.EPM.client;
      if (!body || !db) {
        tries++;
        if (tries < 100) setTimeout(start, 100);
        return;
      }
      if (started) return;
      started = true;
      addGenerateButton();
      loadPosts();
      observer.observe(body, { childList: true, subtree: true });
    }

    /* ---------- small helpers ---------- */

    function say(kind, text) {
      if (!notice) return;
      notice.className = "notice show " + kind;
      notice.textContent = text;
      clearTimeout(noticeTimer);
      noticeTimer = setTimeout(function () { notice.className = "notice " + kind; }, 6000);
    }

    function day(value) {
      var d = value ? new Date(value) : null;
      if (!d || isNaN(d.getTime())) return "";
      return d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
    }

    /* ---------- the "Generate 3 posts" button ---------- */

    function addGenerateButton() {
      if (document.getElementById("gen-posts-btn")) return;
      var newBtn = document.getElementById("new-post-btn");
      if (!newBtn || !newBtn.parentNode) return;

      var wrap = document.createElement("div");
      wrap.style.cssText = "display:flex;gap:8px;align-items:center;flex-wrap:wrap";

      var state = document.createElement("span");
      state.id = "gen-state";
      state.className = "muted";
      state.setAttribute("role", "status");
      state.setAttribute("aria-live", "polite");

      var btn = document.createElement("button");
      btn.type = "button";
      btn.id = "gen-posts-btn";
      btn.className = "btn btn-ghost";
      btn.textContent = "Generate 3 posts";
      btn.title = "Adds three new drafts, one for each of the next three weeks.";
      btn.addEventListener("click", requestBatch);

      wrap.append(state, btn);
      newBtn.parentNode.insertBefore(wrap, newBtn);
    }

    async function requestBatch() {
      var btn = document.getElementById("gen-posts-btn");
      var state = document.getElementById("gen-state");
      if (!btn) return;
      btn.disabled = true;
      if (state) state.textContent = "Sending the request…";

      try {
        var who = "";
        var sessionRes = await db.auth.getSession();
        if (sessionRes.data && sessionRes.data.session && sessionRes.data.session.user) {
          who = sessionRes.data.session.user.email || "";
        }
        var res = await db.from("article_batches").insert([{ post_count: 3, requested_by: who }]).select("id");
        if (res.error) throw res.error;
        var batch = res.data && res.data[0];
        if (state) state.textContent = "In the queue. This page checks for the drafts.";
        say("ok", "3 new posts are queued. They arrive as drafts, one for each of the next three weeks.");
        watchBatch(batch ? batch.id : null);
      } catch (err) {
        console.error(err);
        if (state) state.textContent = "";
        say("err", "Could not send the request. " + (err && err.message ? err.message : ""));
      } finally {
        btn.disabled = false;
      }
    }

    function watchBatch(id) {
      var state = document.getElementById("gen-state");
      clearInterval(batchTimer);
      batchChecks = 0;
      batchTimer = setInterval(async function () {
        batchChecks++;
        if (batchChecks > 40) {
          clearInterval(batchTimer);
          if (state) state.textContent = "Still working. Reload the page in a few minutes.";
          return;
        }
        try {
          var res = id
            ? await db.from("article_batches").select("status").eq("id", id).limit(1)
            : await db.from("article_batches").select("status").order("created_at", { ascending: false }).limit(1);
          if (res.error) throw res.error;
          var batch = res.data && res.data[0];
          if (!batch) return;
          if (state) {
            if (batch.status === "queued") state.textContent = "In the queue. Usually under 15 minutes.";
            else if (batch.status === "running") state.textContent = "Writing the drafts now…";
            else if (batch.status === "done") state.textContent = "Drafts ready.";
            else state.textContent = "The last request did not finish. Try again.";
          }
          if (batch.status === "done" || batch.status === "failed") {
            clearInterval(batchTimer);
            loadPosts();
            if (batch.status === "done") say("ok", "New drafts are ready. Reload the page to see them.");
          }
        } catch (err) {
          console.error(err);
          clearInterval(batchTimer);
        }
      }, 30000);
    }

    /* ---------- article rows ---------- */

    async function loadPosts() {
      try {
        var res = await db.from("posts").select("id,title,published,published_at");
        if (res.error) throw res.error;
        byTitle = {};
        (res.data || []).forEach(function (post) { byTitle[post.title] = post; });
        patchRows();
      } catch (err) {
        console.error(err);
      }
    }

    function patchRows() {
      // Pause the watcher while we change the table, so it does not loop.
      observer.disconnect();
      try {
        Array.prototype.forEach.call(body.querySelectorAll("tr"), function (tr) {
          var link = tr.querySelector("td a");
          if (!link) return;
          var post = byTitle[String(link.textContent || "").trim()];
          if (!post) return;

          var planned = post.published_at ? new Date(post.published_at) : null;
          var waiting = !!post.published && planned && planned.getTime() > Date.now();
          var badge = tr.querySelector(".badge");
          if (badge) {
            if (!post.published) {
              badge.className = "badge closed";
              badge.textContent = "Draft";
            } else if (waiting) {
              badge.className = "badge new";
              badge.textContent = "Scheduled";
            }
          }

          // Show the planned date under the status.
          var statusCell = badge ? badge.parentNode : null;
          if (statusCell) {
            var note = statusCell.querySelector(".planned-note");
            if (!post.published || waiting) {
              var text = (waiting ? "Goes live " : "Planned for ") + day(post.published_at);
              if (!note) {
                note = document.createElement("div");
                note.className = "muted planned-note";
                statusCell.append(note);
              }
              if (note.textContent !== text) note.textContent = text;
            } else if (note) {
              note.remove();
            }
          }

          var actions = tr.querySelector(".row-actions");
          if (!actions) return;
          var approveBtn = actions.querySelector(".approve-btn");
          if (post.published) {
            if (approveBtn) approveBtn.remove();
            return;
          }
          if (approveBtn) return;
          var btn = document.createElement("button");
          btn.type = "button";
          btn.className = "mini-btn approve-btn";
          btn.textContent = "Approve";
          btn.addEventListener("click", function () { approve(post, btn); });
          actions.insertBefore(btn, actions.firstChild);
        });
      } finally {
        observer.observe(body, { childList: true, subtree: true });
      }
    }

    async function approve(post, btn) {
      if (btn) { btn.disabled = true; btn.textContent = "Approving…"; }
      try {
        var res = await db.from("posts").update({
          published: true,
          updated_at: new Date().toISOString()
        }).eq("id", post.id);
        if (res.error) throw res.error;
        post.published = true;
        patchRows();
        var planned = post.published_at ? new Date(post.published_at) : null;
        if (planned && planned.getTime() > Date.now()) {
          say("ok", "Article approved. It goes live on " + day(post.published_at) + ".");
        } else {
          say("ok", "Article approved. It is live on the site now.");
        }
      } catch (err) {
        console.error(err);
        say("err", "Could not approve the article.");
        if (btn) { btn.disabled = false; btn.textContent = "Approve"; }
      }
    }
  });
})();
