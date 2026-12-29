/* EPM Triad — Insights list and article reader */
(function () {
  "use strict";

  document.addEventListener("DOMContentLoaded", async function () {
    var EPM = window.EPM;
    if (!EPM) return;

    var list = document.getElementById("post-list");
    var articleEl = document.getElementById("article-view");

    /* ---------- Insights list ---------- */
    if (list) {
      var posts = await EPM.getPosts(50);
      list.textContent = "";
      list.removeAttribute("aria-busy");
      if (!posts.length) {
        var empty = document.createElement("div");
        empty.className = "empty-state";
        empty.textContent = "No articles yet. Check back soon.";
        list.append(empty);
      } else {
        posts.forEach(function (post, i) {
          list.append(EPM.postRow(post, i));
        });
      }
      EPM.renderReveals(list);
    }

    /* ---------- Article reader ---------- */
    if (articleEl) {
      var params = new URLSearchParams(window.location.search);
      var slug = params.get("slug");
      var post = slug ? await EPM.getPost(slug) : null;

      if (!post) {
        articleEl.textContent = "";
        var h1 = document.createElement("h1");
        h1.textContent = "Article not found";
        var p = document.createElement("p");
        p.textContent = "The article you asked for is not available. It may have moved or been removed.";
        var a = document.createElement("a");
        a.className = "btn btn-primary";
        a.href = "insights.html";
        a.textContent = "Browse all articles";
        a.style.marginTop = "18px";
        articleEl.append(h1, p, a);
        return;
      }

      document.title = post.title + " | EPM Triad";
      var meta = document.querySelector('meta[name="description"]');
      if (meta && post.excerpt) meta.setAttribute("content", post.excerpt);

      articleEl.textContent = "";
      var cat = document.createElement("div");
      cat.className = "cat";
      cat.textContent = post.category;
      var title = document.createElement("h1");
      title.textContent = post.title;
      var metaRow = document.createElement("div");
      metaRow.className = "meta";
      metaRow.textContent = EPM.dateLabel(post.published_at) + " \u00b7 EPM Triad";

      articleEl.append(cat, title, metaRow);

      if (post.cover_url) {
        var cover = document.createElement("div");
        cover.className = "article-cover";
        var img = document.createElement("img");
        img.src = post.cover_url;
        img.alt = "";
        img.width = 1200;
        img.height = 600;
        cover.append(img);
        articleEl.append(cover);
      }

      var bodyEl = document.createElement("div");
      bodyEl.className = "article-body";
      renderBody(bodyEl, post.body);
      articleEl.append(bodyEl);

      var back = document.createElement("div");
      back.className = "article-back";
      var backLink = document.createElement("a");
      backLink.className = "btn btn-ghost";
      backLink.href = "insights.html";
      backLink.textContent = "Back to all articles";
      back.append(backLink);
      articleEl.append(back);
    }
  });

  /* Render plain text from the database.
     Blank line = new paragraph. "## " = subheading. "- " = list item. */
  function renderBody(container, text) {
    var value = String(text || "").replace(/\r\n/g, "\n").trim();
    if (!value) {
      var p = document.createElement("p");
      p.textContent = "This article has no content yet.";
      container.append(p);
      return;
    }
    var blocks = value.split(/\n{2,}/);
    var listEl = null;

    blocks.forEach(function (block) {
      var lines = block.split("\n");
      if (lines.length && lines[0].indexOf("## ") === 0) {
        var h = document.createElement("h2");
        h.textContent = lines[0].slice(3);
        container.append(h);
        listEl = null;
        var rest = lines.slice(1).join(" ").trim();
        if (rest) {
          var rp = document.createElement("p");
          rp.textContent = rest;
          container.append(rp);
        }
        return;
      }
      if (/^-\s+/.test(block)) {
        if (!listEl) {
          listEl = document.createElement("ul");
          container.append(listEl);
        }
        lines.forEach(function (line) {
          if (/^-\s+/.test(line)) {
            var li = document.createElement("li");
            li.textContent = line.replace(/^-\s+/, "");
            listEl.append(li);
          }
        });
        return;
      }
      listEl = null;
      var p = document.createElement("p");
      p.textContent = lines.join(" ");
      container.append(p);
    });
  }
})();
