/* EPM Triad — shared site logic
 * Loads content from Supabase when configured, otherwise uses local
 * fallback articles. All database values are rendered with textContent.
 */
(function () {
  "use strict";

  var cfg = window.EPM_CONFIG || {};
  var fallback = window.EPM_FALLBACK_POSTS || [];
  var configured =
    typeof cfg.SUPABASE_URL === "string" &&
    /^https:\/\/[a-z0-9-]+\.supabase\.co$/i.test(cfg.SUPABASE_URL) &&
    typeof cfg.SUPABASE_ANON_KEY === "string" &&
    cfg.SUPABASE_ANON_KEY.length > 40;

  var client = null;
  if (configured && window.supabase && typeof window.supabase.createClient === "function") {
    client = window.supabase.createClient(cfg.SUPABASE_URL, cfg.SUPABASE_ANON_KEY, {
      auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true }
    });
  }

  var EPM = {
    config: cfg,
    configured: !!(configured && client),
    client: client,
    fallback: fallback
  };

  /* ---------- helpers ---------- */

  EPM.dateLabel = function (value) {
    var d = value ? new Date(value) : new Date();
    if (isNaN(d.getTime())) return "";
    return d.toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" });
  };

  EPM.safeImage = function (url) {
    if (typeof url !== "string" || !url) return "assets/img/interior.webp";
    if (/^https?:\/\//i.test(url)) return url;
    if (/^assets\/[\w./-]+$/i.test(url)) return url;
    return "assets/img/interior.webp";
  };

  EPM.slugify = function (text) {
    return String(text || "")
      .toLowerCase()
      .replace(/['’]/g, "")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 90);
  };

  function normalizePost(row) {
    return {
      id: row.id || null,
      slug: row.slug || EPM.slugify(row.title),
      title: row.title || "Untitled article",
      category: row.category || "Property Management",
      excerpt: row.excerpt || "",
      body: row.body || "",
      cover_url: EPM.safeImage(row.cover_url),
      published_at: row.published_at || row.created_at || null,
      published: row.published !== false
    };
  }
  EPM.normalizePost = normalizePost;

  EPM.getPosts = async function (limit) {
    if (EPM.client) {
      try {
        var res = await EPM.client
          .from("posts")
          .select("id,slug,title,category,excerpt,body,cover_url,published,published_at,created_at")
          .eq("published", true)
          .order("published_at", { ascending: false })
          .limit(limit || 50);
        if (!res.error && Array.isArray(res.data) && res.data.length) {
          return res.data.map(normalizePost);
        }
        if (res.error) console.warn("Posts query failed. Using fallback articles.", res.error.message);
      } catch (err) {
        console.warn("Posts query failed. Using fallback articles.", err);
      }
    }
    return fallback.slice(0, limit || 50).map(normalizePost);
  };

  EPM.getPost = async function (slug) {
    if (EPM.client && slug) {
      try {
        var res = await EPM.client
          .from("posts")
          .select("id,slug,title,category,excerpt,body,cover_url,published,published_at,created_at")
          .eq("slug", slug)
          .eq("published", true)
          .maybeSingle();
        if (!res.error && res.data) return normalizePost(res.data);
      } catch (err) {
        console.warn("Post lookup failed.", err);
      }
    }
    var local = fallback.find(function (p) { return p.slug === slug; });
    return local ? normalizePost(local) : null;
  };

  /* ---------- post views ---------- */

  EPM.postCard = function (post, index) {
    var article = document.createElement("article");
    article.className = "card reveal";
    if (index) article.style.transitionDelay = (index * 70) + "ms";

    var thumb = document.createElement("div");
    thumb.className = "thumb";
    var img = document.createElement("img");
    img.src = post.cover_url;
    img.alt = "";
    img.loading = "lazy";
    img.width = 640;
    img.height = 360;
    var cat = document.createElement("span");
    cat.className = "cat";
    cat.textContent = post.category;
    thumb.append(img, cat);

    var body = document.createElement("div");
    body.className = "body";
    var date = document.createElement("div");
    date.className = "date";
    var d = document.createElement("span");
    d.className = "d";
    date.append(d, document.createTextNode(EPM.dateLabel(post.published_at)));
    var h3 = document.createElement("h3");
    h3.textContent = post.title;
    var excerpt = document.createElement("p");
    excerpt.className = "excerpt";
    excerpt.textContent = post.excerpt;
    var more = document.createElement("a");
    more.className = "more";
    more.href = "article.html?slug=" + encodeURIComponent(post.slug);
    more.setAttribute("aria-label", "Read article: " + post.title);
    more.append(document.createTextNode("Read article"));
    var arrow = document.createElement("span");
    arrow.setAttribute("aria-hidden", "true");
    arrow.textContent = "\u2192";
    more.append(arrow);

    body.append(date, h3, excerpt, more);
    article.append(thumb, body);
    return article;
  };

  EPM.postRow = function (post, index) {
    var link = document.createElement("a");
    link.className = "post-row reveal";
    link.href = "article.html?slug=" + encodeURIComponent(post.slug);
    if (index) link.style.transitionDelay = (index * 60) + "ms";

    var thumb = document.createElement("div");
    thumb.className = "thumb";
    var img = document.createElement("img");
    img.src = post.cover_url;
    img.alt = "";
    img.loading = "lazy";
    thumb.append(img);

    var body = document.createElement("div");
    body.className = "body";
    var date = document.createElement("div");
    date.className = "date";
    date.style.cssText = "font-size:.64rem;letter-spacing:.1em;text-transform:uppercase;color:#83909B;font-weight:700";
    date.textContent = post.category + " \u00b7 " + EPM.dateLabel(post.published_at);
    var h2 = document.createElement("h2");
    h2.textContent = post.title;
    var p = document.createElement("p");
    p.textContent = post.excerpt;
    body.append(date, h2, p);
    link.append(thumb, body);
    return link;
  };

  EPM.renderReveals = function (scope) {
    var items = (scope || document).querySelectorAll(".reveal:not(.visible)");
    if (!("IntersectionObserver" in window)) {
      items.forEach(function (el) { el.classList.add("visible"); });
      return;
    }
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          entry.target.classList.add("visible");
          io.unobserve(entry.target);
        }
      });
    }, { threshold: 0.12, rootMargin: "0px 0px -40px 0px" });
    items.forEach(function (el) { io.observe(el); });
  };

  /* ---------- shell behaviour ---------- */

  document.addEventListener("DOMContentLoaded", function () {
    document.querySelectorAll("[data-year]").forEach(function (el) {
      el.textContent = new Date().getFullYear();
    });

    var toggle = document.querySelector("[data-menu-open]");
    var panel = document.getElementById("mobile-nav");
    var close = document.querySelector("[data-menu-close]");
    if (toggle && panel) {
      toggle.addEventListener("click", function () {
        panel.classList.add("open");
        panel.setAttribute("aria-hidden", "false");
        document.body.style.overflow = "hidden";
        var first = panel.querySelector("a");
        if (first) first.focus();
      });
    }
    function closeMenu() {
      if (!panel) return;
      panel.classList.remove("open");
      panel.setAttribute("aria-hidden", "true");
      document.body.style.overflow = "";
      if (toggle) toggle.focus();
    }
    if (close) close.addEventListener("click", closeMenu);
    if (panel) {
      panel.querySelectorAll("a").forEach(function (a) {
        a.addEventListener("click", function () {
          panel.classList.remove("open");
          panel.setAttribute("aria-hidden", "true");
          document.body.style.overflow = "";
        });
      });
    }
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && panel && panel.classList.contains("open")) closeMenu();
    });

    EPM.renderReveals(document);

    /* Gentle parallax on the hero image. */
    var media = document.querySelector("[data-parallax]");
    var reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (media && !reduce) {
      var img = media.querySelector("img");
      var ticking = false;
      var update = function () {
        var rect = media.getBoundingClientRect();
        var progress = Math.min(Math.max((window.innerHeight - rect.top) / (window.innerHeight + rect.height), 0), 1);
        if (img) img.style.transform = "translateY(" + ((progress - 0.5) * -26).toFixed(2) + "px) scale(1.08)";
        ticking = false;
      };
      window.addEventListener("scroll", function () {
        if (!ticking) { ticking = true; window.requestAnimationFrame(update); }
      }, { passive: true });
      update();
    }

    /* Sticky header shadow */
    var header = document.querySelector(".site-header");
    if (header) {
      var onScroll = function () {
        header.style.boxShadow = window.scrollY > 8 ? "0 12px 30px -24px rgba(14,38,60,.45)" : "none";
      };
      window.addEventListener("scroll", onScroll, { passive: true });
      onScroll();
    }
  });

  window.EPM = EPM;
})();
