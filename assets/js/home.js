/* EPM Triad — homepage: article feed + inquiry form */
(function () {
  "use strict";

  document.addEventListener("DOMContentLoaded", function () {
    var EPM = window.EPM;
    if (!EPM) return;

    /* ---------- articles ---------- */
    var feed = document.getElementById("post-feed");
    var posts = EPM.fallback;

    async function loadFeed() {
      if (!feed) return;
      if (EPM.configured) {
        feed.setAttribute("aria-busy", "true");
        posts = await EPM.getPosts(3);
        feed.textContent = "";
        posts.forEach(function (post, i) {
          feed.append(EPM.postCard(post, i));
        });
        feed.removeAttribute("aria-busy");
        EPM.renderReveals(feed);
      }
      var count = document.querySelector("[data-post-count]");
      if (count) count.textContent = String(posts.length).padStart(2, "0");
    }
    loadFeed();

    /* ---------- inquiry form ---------- */
    var form = document.getElementById("inquiry-form");
    if (!form) return;

    var status = document.getElementById("form-status");
    var submit = form.querySelector('button[type="submit"]');

    function setStatus(kind, text) {
      if (!status) return;
      status.className = "form-status show " + kind;
      status.textContent = text;
    }

    form.addEventListener("submit", async function (e) {
      e.preventDefault();

      /* Honeypot: real people leave this hidden field empty. */
      var trap = form.querySelector('input[name="company_website"]');
      if (trap && trap.value) return;

      var data = {
        name: form.elements.name.value.trim(),
        email: form.elements.email.value.trim(),
        phone: form.elements.phone.value.trim(),
        property_type: form.elements.property_type.value,
        message: form.elements.message.value.trim()
      };
      var consent = form.elements.consent.checked;

      if (data.name.length < 2) {
        setStatus("err", "Please enter your name.");
        form.elements.name.focus();
        return;
      }
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(data.email)) {
        setStatus("err", "Please enter a valid email address.");
        form.elements.email.focus();
        return;
      }
      if (data.message.length < 5) {
        setStatus("err", "Please tell us a little about your property.");
        form.elements.message.focus();
        return;
      }
      if (!consent) {
        setStatus("err", "Please agree to the privacy terms so we can reply.");
        form.elements.consent.focus();
        return;
      }
      if (!EPM.configured) {
        setStatus("err", "The form is not connected yet. Please call or email us using the details on this page.");
        return;
      }

      submit.disabled = true;
      submit.textContent = "Sending…";
      setStatus("ok", "Sending your message…");
      status.className = "form-status show ok";

      try {
        var res = await EPM.client.from("inquiries").insert([data]);
        if (res.error) throw res.error;
        form.reset();
        setStatus("ok", "Thank you. Your message is with our team. We will reply during normal business hours.");
      } catch (err) {
        console.error(err);
        setStatus("err", "We could not send your message. Please try again, or call (336) 408-8210.");
      } finally {
        submit.disabled = false;
        submit.textContent = "Send message";
      }
    });
  });
})();
