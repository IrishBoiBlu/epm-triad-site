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
  CONTACT_EMAIL: "info@epmtriadinc.com",
  CONTACT_PHONE: "(336) 408-8210"
};

/* The top contact banner is retired. Remove it if a page still shows it. */
(function () {
  function dropBanner() {
    var bars = document.querySelectorAll(".utility");
    for (var i = 0; i < bars.length; i++) bars[i].remove();
  }
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", dropBanner);
  } else {
    dropBanner();
  }
})();
