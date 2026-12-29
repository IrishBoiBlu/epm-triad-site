# EPM Triad — website template

A working, static website for EPM Triad, built from the approved homepage design.
It runs on GitHub Pages and stores form requests and articles in a free
Supabase project.

- Public pages: `index.html`, `insights.html`, `article.html`
- Staff dashboard: `admin.html` (login required)
- Database schema and security rules: `supabase/migrations/`
- Automatic deployment: `.github/workflows/pages.yml`

There is no server to run. The browser talks to Supabase over HTTPS, and
row-level security in the database decides what each request may do.

---

## 1. Local preview

```bash
cd epm-site
python3 -m http.server 8080
```

Open <http://localhost:8080>. The design, articles, and navigation all work.
The form and dashboard need the database steps below.

## 2. Create the free database (Supabase)

1. Create a free account at <https://supabase.com> and a new project.
2. Run the schema file `supabase/migrations/20261229043827_initial_schema.sql`,
   either through the Supabase CLI (`npx supabase db push`) or by pasting it into
   the **SQL Editor**. Then paste `supabase/seed.sql` to add the starter articles.
3. Open **Project Settings → API**. Copy:
   - **Project URL**
   - **anon public** key
4. Paste both into `assets/js/config.js`:

   ```js
   window.EPM_CONFIG = {
     SUPABASE_URL: "https://YOUR-PROJECT.supabase.co",
     SUPABASE_ANON_KEY: "YOUR-ANON-PUBLIC-KEY",
     ...
   };
   ```

5. Open **Authentication → Users** and create the staff account (email and password).
6. Open **Authentication → Providers → Email** and turn **off** "Allow new users to sign up".
   This keeps the dashboard closed to the public.
7. Sign in at `admin.html`. Change the password after the first sign-in.

The three starter articles in `supabase/seed.sql` appear on the homepage unless
the database has published articles of its own.

## 3. What is protected

| Data | Public visitor | Signed-in staff |
| --- | --- | --- |
| Published articles | Read | Read, edit, delete |
| Draft articles | No access | Read, edit, delete |
| Contact requests | Send only | Read, update status, delete |
| Staff account | No access | Sign in |

- The **anon key is safe to publish**. It is not a secret; the security rules
  (`create policy ...`) enforce every action.
- **Never** put the `service_role` key in this repository. It bypasses all rules.
- Requests are insert-only for visitors, so no one can read other people's details.
- Database checks limit field lengths and validate the email format.
- All database values are rendered as text, not HTML, which blocks script injection.
- Sign-ups must be disabled, otherwise any visitor could create a staff account.

For heavier spam control, add Supabase CAPTCHA or a rate limit in front of the form.

## 4. Publish on GitHub Pages

1. Create a new repository on GitHub.
2. Push the contents of `epm-site/` to the `main` branch (the repository root
   must contain `index.html`).
3. In the repository, open **Settings → Pages** and set **Source** to
   **GitHub Actions**.
4. The workflow in `.github/workflows/pages.yml` deploys on every push to `main`.

The site will be served at `https://USERNAME.github.io/REPO/`.

### Use a custom domain

Add a `CNAME` file with the domain, then set the domain in **Settings → Pages**.
Keep `epmtriadinc.com` pointed at the correct host before you switch the live site.

## 5. Editing content

- **Articles:** sign in at `admin.html` → Articles. Add a title, summary, cover
  image URL, and text. Leave a blank line between paragraphs. A line that starts
  with `## ` becomes a subheading.
- **Requests:** open the Requests tab. Change status from New to Contacted to
  Closed. Delete test rows when you are done.
- **Cover images:** use a path such as `assets/img/desk.jpg`, or upload an image
  to a public URL and paste it. Images are not stored in the database.

## 6. Things to confirm before launch

- Replace the owner and renter portal links (currently they point to the contact
  section, because the real portal URLs are not known).
- Confirm the services, fees, and office details with EPM Triad.
- Replace the illustrative property photos with real EPM Triad photos if available.
- Review the Terms and Privacy links, which point to the existing WordPress pages.
- Add analytics only after a privacy review.

## 7. Project structure

```
epm-site/
├─ index.html                  Homepage
├─ insights.html               Article list
├─ article.html                Article reader
├─ admin.html                  Staff dashboard
├─ 404.html
├─ assets/
│  ├─ css/styles.css
│  ├─ img/                     Logo and photos
│  └─ js/
│     ├─ config.js             Supabase URL + anon key (edit this)
│     ├─ data.js               Fallback articles for first load
│     ├─ app.js                Shared data + UI helpers
│     ├─ home.js               Homepage feed and form
│     ├─ content.js            Insights list and article reader
│     └─ admin.js              Login and dashboard
├─ supabase/
│  ├─ config.jsonc             Project settings and sign-in rules
│  ├─ migrations/              Database schema and security rules
│  └─ seed.sql                 Starter articles
├─ .github/workflows/pages.yml GitHub Pages deploy
└─ robots.txt
```

## Notes

- The site works without JavaScript for reading static content, but the article
  list, form, and dashboard need it.
- The design uses Google Fonts and the Supabase JavaScript library from a CDN.
  Both need network access.
- This is a template, not a finished legal or compliance review. Have a
  qualified person review privacy, accessibility, and rental rules before launch.
