/* EPM Triad — staff dashboard
 * Auth and all reads/writes run through Supabase with row-level security.
 */
(function () {
  "use strict";

  var EPM = window.EPM;
  var db = EPM && EPM.client;
  var session = null;
  var inquiryRows = [];
  var postRows = [];

  var views = {
    setup: document.getElementById("setup-view"),
    auth: document.getElementById("auth-view"),
    app: document.getElementById("app-view")
  };
  var notice = document.getElementById("admin-notice");
  var noticeTimer = null;

  function showView(name) {
    Object.keys(views).forEach(function (key) {
      if (views[key]) views[key].hidden = key !== name;
    });
  }

  function notify(kind, text) {
    if (!notice) return;
    notice.className = "notice show " + kind;
    notice.textContent = text;
    clearTimeout(noticeTimer);
    noticeTimer = setTimeout(function () {
      notice.className = "notice " + kind;
    }, 6000);
  }

  function el(tag, attrs, children) {
    var node = document.createElement(tag);
    if (attrs) {
      Object.keys(attrs).forEach(function (key) {
        if (key === "text") node.textContent = attrs[key];
        else if (key === "className") node.className = attrs[key];
        else node.setAttribute(key, attrs[key]);
      });
    }
    (children || []).forEach(function (child) {
      if (child) node.append(child);
    });
    return node;
  }

  function shortDate(value) {
    if (!value) return "—";
    var d = new Date(value);
    if (isNaN(d.getTime())) return "—";
    return d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
  }

  /* ---------- auth ---------- */

  async function init() {
    if (!db) {
      showView("setup");
      return;
    }
    showView("auth");

    try {
      var res = await db.auth.getSession();
      applySession(res.data ? res.data.session : null);
      db.auth.onAuthStateChange(function (_event, next) {
        applySession(next);
      });
    } catch (err) {
      console.error(err);
      authStatus("err", "Could not reach the database. Check your connection.");
    }

    var loginForm = document.getElementById("login-form");
    if (loginForm) loginForm.addEventListener("submit", handleLogin);

    var logoutBtn = document.getElementById("logout-btn");
    if (logoutBtn) {
      logoutBtn.addEventListener("click", async function () {
        await db.auth.signOut();
        session = null;
        applySession(null);
        authStatus("ok", "You are signed out.");
      });
    }

    document.querySelectorAll(".tab").forEach(function (tab) {
      tab.addEventListener("click", function () { selectTab(tab.id === "tab-posts" ? "posts" : "inquiries"); });
    });

    var newBtn = document.getElementById("new-post-btn");
    if (newBtn) newBtn.addEventListener("click", function () { openEditor(null); });
    var cancelBtn = document.getElementById("cancel-post-btn");
    if (cancelBtn) cancelBtn.addEventListener("click", closeEditor);
    var postForm = document.getElementById("post-form");
    if (postForm) postForm.addEventListener("submit", savePost);

    var genBtn = ensureGenerateButton();
    if (genBtn) genBtn.addEventListener("click", requestBatch);
  }

  function applySession(next) {
    session = next || null;
    var email = document.getElementById("admin-email");
    var logout = document.getElementById("logout-btn");

    if (session && session.user) {
      showView("app");
      if (email) {
        email.textContent = session.user.email || "Staff";
        email.hidden = false;
      }
      if (logout) logout.hidden = false;
      loadAll();
    } else {
      showView("auth");
      if (email) email.hidden = true;
      if (logout) logout.hidden = true;
      var tbody = document.getElementById("inquiries-body");
      var pbody = document.getElementById("posts-body");
      if (tbody) tbody.textContent = "";
      if (pbody) pbody.textContent = "";
    }
  }

  function authStatus(kind, text) {
    var box = document.getElementById("auth-status");
    if (!box) return;
    box.className = "form-status show " + kind;
    box.textContent = text;
  }

  async function handleLogin(event) {
    event.preventDefault();
    var form = event.currentTarget;
    var email = form.elements.email.value.trim();
    var password = form.elements.password.value;
    if (!email || !password) {
      authStatus("err", "Enter your email and password.");
      return;
    }
    var btn = document.getElementById("login-submit");
    btn.disabled = true;
    btn.textContent = "Signing in…";
    authStatus("ok", "Checking your account…");

    try {
      var res = await db.auth.signInWithPassword({ email: email, password: password });
      if (res.error) throw res.error;
      form.reset();
      authStatus("ok", "");
      document.getElementById("auth-status").className = "form-status";
      applySession(res.data.session);
    } catch (err) {
      var msg = "Could not sign in. Check your email and password.";
      if (err && /confirm/i.test(err.message || "")) msg = "Confirm your email address first, then sign in again.";
      if (err && /rate|too many/i.test(err.message || "")) msg = "Too many attempts. Wait a minute and try again.";
      authStatus("err", msg);
    } finally {
      btn.disabled = false;
      btn.textContent = "Sign in";
    }
  }

  /* ---------- tabs ---------- */

  function selectTab(which) {
    var isPosts = which === "posts";
    var tabInq = document.getElementById("tab-inquiries");
    var tabPosts = document.getElementById("tab-posts");
    var panelInq = document.getElementById("panel-inquiries");
    var panelPosts = document.getElementById("panel-posts");
    if (tabInq) tabInq.setAttribute("aria-selected", String(!isPosts));
    if (tabPosts) tabPosts.setAttribute("aria-selected", String(isPosts));
    if (panelInq) panelInq.classList.toggle("active", !isPosts);
    if (panelPosts) panelPosts.classList.toggle("active", isPosts);
  }

  /* ---------- data ---------- */

  async function loadAll() {
    var state = document.getElementById("load-state");
    if (state) state.textContent = "Loading…";
    try {
      var results = await Promise.all([
        db.from("inquiries").select("*").order("created_at", { ascending: false }).limit(300),
        db.from("posts").select("*").order("created_at", { ascending: false }).limit(200)
      ]);
      var inq = results[0], posts = results[1];
      if (inq.error) throw inq.error;
      if (posts.error) throw posts.error;
      inquiryRows = inq.data || [];
      postRows = posts.data || [];
      renderInquiries();
      renderPosts();
      renderStats();
      if (state) state.textContent = "Updated " + new Date().toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
    } catch (err) {
      console.error(err);
      if (state) state.textContent = "";
      notify("err", "Could not load data. " + (err.message || "Check your database rules."));
    }
  }

  function renderStats() {
    var all = inquiryRows.length;
    var fresh = inquiryRows.filter(function (r) { return r.status === "new"; }).length;
    var published = postRows.filter(function (p) { return p.published; }).length;
    document.getElementById("stat-new").textContent = fresh;
    document.getElementById("stat-all").textContent = all;
    document.getElementById("stat-posts").textContent = published;
  }

  function renderInquiries() {
    var body = document.getElementById("inquiries-body");
    var empty = document.getElementById("inquiries-empty");
    body.textContent = "";
    if (!inquiryRows.length) {
      empty.hidden = false;
      return;
    }
    empty.hidden = true;

    inquiryRows.forEach(function (row) {
      var tr = document.createElement("tr");

      var received = el("td", { text: shortDate(row.created_at) });
      received.style.whiteSpace = "nowrap";

      var person = el("td", null, [
        el("strong", { text: row.name || "Unknown" }),
        el("br"),
        el("a", { href: "mailto:" + (row.email || ""), text: row.email || "" })
      ]);
      person.querySelector("a").style.color = "#16539B";
      if (row.phone) {
        person.append(el("br"), el("span", { text: row.phone, className: "muted" }));
      }

      var type = el("td", { text: row.property_type || "—" });
      var message = el("td", null, [el("div", { className: "msg", text: row.message || "" })]);

      var statusCell = document.createElement("td");
      var select = document.createElement("select");
      select.setAttribute("aria-label", "Status for " + (row.name || "request"));
      select.style.cssText = "padding:5px 7px;border:1px solid #DDD7CA;border-radius:6px;font-size:.75rem;background:#fff";
      ["new", "contacted", "closed"].forEach(function (value) {
        var opt = document.createElement("option");
        opt.value = value;
        opt.textContent = value.charAt(0).toUpperCase() + value.slice(1);
        if ((row.status || "new") === value) opt.selected = true;
        select.append(opt);
      });
      select.addEventListener("change", function () {
        updateInquiry(row, select.value, select);
      });
      statusCell.append(select);

      var actions = document.createElement("td");
      var del = el("button", { className: "mini-btn danger", type: "button", text: "Delete" });
      del.addEventListener("click", function () { deleteInquiry(row); });
      actions.append(del);

      tr.append(received, person, type, message, statusCell, actions);
      body.append(tr);
    });
  }

  async function updateInquiry(row, status, select) {
    select.disabled = true;
    try {
      var res = await db.from("inquiries").update({ status: status }).eq("id", row.id);
      if (res.error) throw res.error;
      row.status = status;
      renderStats();
      notify("ok", "Status updated.");
    } catch (err) {
      console.error(err);
      notify("err", "Could not update the status.");
      select.value = row.status || "new";
    } finally {
      select.disabled = false;
    }
  }

  async function deleteInquiry(row) {
    if (!window.confirm("Delete the request from " + (row.name || "this person") + "? This cannot be undone.")) return;
    try {
      var res = await db.from("inquiries").delete().eq("id", row.id);
      if (res.error) throw res.error;
      inquiryRows = inquiryRows.filter(function (r) { return r.id !== row.id; });
      renderInquiries();
      renderStats();
      notify("ok", "Request deleted.");
    } catch (err) {
      console.error(err);
      notify("err", "Could not delete the request.");
    }
  }

  /* ---------- posts ---------- */

  function renderPosts() {
    var body = document.getElementById("posts-body");
    var empty = document.getElementById("posts-empty");
    body.textContent = "";
    if (!postRows.length) {
      empty.hidden = false;
      return;
    }
    empty.hidden = true;

    postRows.forEach(function (post) {
      var tr = document.createElement("tr");

      var titleCell = document.createElement("td");
      var link = el("a", { href: "article.html?slug=" + encodeURIComponent(post.slug || ""), text: post.title || "Untitled" });
      link.style.color = "#16539B";
      link.style.fontWeight = "700";
      link.target = "_blank";
      link.rel = "noopener";
      titleCell.append(link, el("div", { className: "muted", text: post.slug || "" }));

      var cat = el("td", { text: post.category || "—" });

      var planned = post.published_at ? new Date(post.published_at) : null;
      var waiting = !!post.published && planned && planned.getTime() > Date.now();
      var status = document.createElement("td");
      var badge = el("span", {
        className: "badge " + (post.published ? (waiting ? "new" : "contacted") : "closed"),
        text: post.published ? (waiting ? "Scheduled" : "Published") : "Draft"
      });
      status.append(badge);
      if (!post.published || waiting) {
        status.append(el("div", {
          className: "muted",
          text: (waiting ? "Goes live " : "Planned for ") + shortDate(post.published_at)
        }));
      }

      var updated = el("td", { text: shortDate(post.updated_at || post.created_at) });

      var actions = document.createElement("td");
      var actionsWrap = el("div", { className: "row-actions" });
      if (!post.published) {
        var approve = el("button", { className: "mini-btn", type: "button", text: "Approve" });
        approve.addEventListener("click", function () { approvePost(post, approve); });
        actionsWrap.append(approve);
      }
      var edit = el("button", { className: "mini-btn", type: "button", text: "Edit" });
      edit.addEventListener("click", function () { openEditor(post); });
      var del = el("button", { className: "mini-btn danger", type: "button", text: "Delete" });
      del.addEventListener("click", function () { deletePost(post); });
      actionsWrap.append(edit, del);
      actions.append(actionsWrap);

      tr.append(titleCell, cat, status, updated, actions);
      body.append(tr);
    });
  }

  function openEditor(post) {
    var form = document.getElementById("post-form");
    if (!form) return;
    form.hidden = false;
    document.getElementById("post-id").value = post ? post.id : "";
    document.getElementById("post-title").value = post ? post.title : "";
    document.getElementById("post-slug").value = post ? post.slug : "";
    document.getElementById("post-category").value = post ? post.category : "";
    document.getElementById("post-cover").value = post ? post.cover_url : "";
    document.getElementById("post-excerpt").value = post ? post.excerpt : "";
    document.getElementById("post-body").value = post ? post.body : "";
    document.getElementById("post-published").checked = post ? !!post.published : true;
    document.getElementById("save-post-btn").textContent = post ? "Save changes" : "Publish article";
    document.getElementById("post-form-state").textContent = post ? "Editing: " + post.title : "New article";
    form.scrollIntoView({ behavior: "smooth", block: "start" });
    document.getElementById("post-title").focus();
  }

  function closeEditor() {
    var form = document.getElementById("post-form");
    if (form) {
      form.reset();
      form.hidden = true;
      document.getElementById("post-id").value = "";
      document.getElementById("post-form-state").textContent = "";
    }
  }

  async function savePost(event) {
    event.preventDefault();
    var id = document.getElementById("post-id").value;
    var title = document.getElementById("post-title").value.trim();
    var slug = document.getElementById("post-slug").value.trim();
    var category = document.getElementById("post-category").value.trim() || "Property Management";
    var cover = document.getElementById("post-cover").value.trim();
    var excerpt = document.getElementById("post-excerpt").value.trim();
    var body = document.getElementById("post-body").value.trim();
    var published = document.getElementById("post-published").checked;
    var state = document.getElementById("post-form-state");

    if (title.length < 4) { state.textContent = "Add a title of at least 4 characters."; return; }
    if (body.length < 10) { state.textContent = "Add the article text."; return; }

    slug = EPM.slugify(slug || title);
    if (!slug) { state.textContent = "Add a URL slug with letters or numbers."; return; }

    var payload = {
      title: title,
      slug: slug,
      category: category,
      cover_url: cover,
      excerpt: excerpt,
      body: body,
      published: published,
      updated_at: new Date().toISOString()
    };

    var btn = document.getElementById("save-post-btn");
    btn.disabled = true;
    state.textContent = "Saving…";

    try {
      var res;
      if (id) {
        res = await db.from("posts").update(payload).eq("id", id);
      } else {
        res = await db.from("posts").insert([payload]);
      }
      if (res.error) throw res.error;
      closeEditor();
      await loadAll();
      notify("ok", id ? "Article updated." : "Article published.");
    } catch (err) {
      console.error(err);
      if (err && (err.code === "23505" || /duplicate/i.test(err.message || ""))) {
        state.textContent = "That URL slug is already used. Choose another one.";
      } else {
        state.textContent = "Could not save. " + (err.message || "");
      }
    } finally {
      btn.disabled = false;
    }
  }

  /* ---------- article requests (3 drafts at a time) ---------- */

  function ensureGenerateButton() {
    var existing = document.getElementById("gen-posts-btn");
    if (existing) return existing;
    var newBtn = document.getElementById("new-post-btn");
    if (!newBtn || !newBtn.parentNode) return null;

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

    wrap.append(state, btn);
    newBtn.parentNode.insertBefore(wrap, newBtn);
    return btn;
  }

  var batchTimer = null;
  var batchChecks = 0;

  async function requestBatch() {
    var btn = document.getElementById("gen-posts-btn");
    var state = document.getElementById("gen-state");
    if (!btn || !session) return;
    btn.disabled = true;
    if (state) state.textContent = "Sending the request…";
    try {
      var res = await db.from("article_batches").insert([{
        post_count: 3,
        requested_by: session.user && session.user.email ? session.user.email : "staff"
      }]).select("id");
      if (res.error) throw res.error;
      var batch = res.data && res.data[0];
      if (state) state.textContent = "In the queue. This page checks for the drafts.";
      notify("ok", "3 new posts are queued. They arrive as drafts, one for each of the next three weeks.");
      watchBatch(batch ? batch.id : null);
    } catch (err) {
      console.error(err);
      if (state) state.textContent = "";
      notify("err", "Could not send the request. " + (err.message || ""));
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
          await loadAll();
          if (batch.status === "done") notify("ok", "New drafts are ready. Read them, then click Approve.");
        }
      } catch (err) {
        console.error(err);
        clearInterval(batchTimer);
      }
    }, 30000);
  }

  async function approvePost(post, btn) {
    if (btn) { btn.disabled = true; btn.textContent = "Approving…"; }
    try {
      var res = await db.from("posts").update({ published: true, updated_at: new Date().toISOString() }).eq("id", post.id);
      if (res.error) throw res.error;
      post.published = true;
      renderPosts();
      renderStats();
      var planned = post.published_at ? new Date(post.published_at) : null;
      if (planned && planned.getTime() > Date.now()) {
        notify("ok", "Article approved. It goes live on " + shortDate(post.published_at) + ".");
      } else {
        notify("ok", "Article approved and live on the site.");
      }
    } catch (err) {
      console.error(err);
      notify("err", "Could not approve the article.");
      if (btn) { btn.disabled = false; btn.textContent = "Approve"; }
    }
  }

  async function deletePost(post) {
    if (!window.confirm("Delete \"" + (post.title || "this article") + "\"? This cannot be undone.")) return;
    try {
      var res = await db.from("posts").delete().eq("id", post.id);
      if (res.error) throw res.error;
      postRows = postRows.filter(function (p) { return p.id !== post.id; });
      renderPosts();
      renderStats();
      notify("ok", "Article deleted.");
    } catch (err) {
      console.error(err);
      notify("err", "Could not delete the article.");
    }
  }

  document.addEventListener("DOMContentLoaded", init);
})();
