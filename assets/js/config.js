/* EPM Triad — public site configuration.
 *
 * 1. Create a free project at https://supabase.com
 * 2. Open Project Settings -> API
 * 3. Paste the Project URL and the "anon public" key below.
 * 4. Run supabase/schema.sql in the Supabase SQL editor.
 *
 * The anon key is designed to be public. Data is protected by the
 * row-level security rules in supabase/schema.sql.
 * NEVER put the service_role key in this file.
 */
window.EPM_CONFIG = {
  SUPABASE_URL: "https://swbbphrsdwzuauhwgrzl.supabase.co",
  SUPABASE_ANON_KEY: "sb_publishable_T255WjadMjacdohPERTrSw_kNA3wwRs",
  SITE_NAME: "EPM Triad",
  CONTACT_EMAIL: "info@epmtriad.com",
  CONTACT_PHONE: "(336) 408-8210"
};

/* The staff page also needs the Approve and "Generate 3 posts" controls.
   Wait for the dashboard scripts, then load them. */
(function () {
  if (!document.getElementById("posts-body")) return;
  var tries = 0;
  (function wait() {
    if (window.EPM && window.EPM.client) {
      var script = document.createElement("script");
      script.src = "assets/js/admin-tools.js";
      document.head.append(script);
      return;
    }
    tries++;
    if (tries < 100) setTimeout(wait, 100);
  })();
})();
