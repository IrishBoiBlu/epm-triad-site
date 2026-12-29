# EPM Triad — website

A working static website for EPM Triad, built from the approved homepage design.
The code lives in this GitHub repository. The public site is served by Hostinger
at **epmtriadinc.com**. Form requests and articles are stored in a free Supabase
project.

- Public pages: `index.html`, `insights.html`, `article.html`, `404.html`
- Staff dashboard: `admin.html` (login required)
- Database schema and security rules: `supabase/schema.sql`
- Optional preview deploy: `.github/workflows/pages.yml` (GitHub Pages)

There is no server code to run. The browser talks to Supabase over HTTPS, and
row-level security in the database decides what each request may do.

---

## 1. Local preview

```bash
cd epm-site
python3 -m http.server 8080
```

Open <http://localhost:8080>. The design, articles and navigation all work.
The form and dashboard need the database steps below.

## 2. Create the free database (Supabase)

1. Create a free account at <https://supabase.com> and a new project.
2. Open **SQL Editor**, paste the contents of `supabase/schema.sql`, and run it.
3. Open **Project Settings → API**. Copy the **Project URL** and the
   **anon public** key.
4. Paste both into `assets/js/config.js`:

   ```js
   window.EPM_CONFIG = {
     SUPABASE_URL: "https://YOUR-PROJECT.supabase.co",
     SUPABASE_ANON_KEY: "YOUR-ANON-PUBLIC-KEY",
     ...
   };
   ```

5. Open **Authentication → Users** and create the staff account.
6. Open **Authentication → Providers → Email** and turn **off** "Allow new users
   to sign up". This keeps the dashboard closed to the public.
7. Sign in at `admin.html`. Change the password after the first sign-in.

The three starter articles in `schema.sql` appear on the homepage until the
database has published articles of its own.

## 3. What is protected

| Data | Public visitor | Signed-in staff |
| --- | --- | --- |
| Published articles | Read | Read, edit, delete |
| Draft articles | No access | Read, edit, delete |
| Contact requests | Send only | Read, update status, delete |
| Staff account | No access | Sign in |

- The **anon key is safe to publish**. The security rules (`create policy ...`)
  enforce every action.
- **Never** put the `service_role` key in this repository. It bypasses all rules.
- Requests are insert-only for visitors, so no one can read other people's details.
- Database checks limit field lengths and validate the email format.
- All database values are rendered as text, not HTML, which blocks script injection.
- Sign-ups must be disabled, otherwise any visitor could create a staff account.

For heavier spam control, add Supabase CAPTCHA or a rate limit in front of the form.

## 4. Publish on Hostinger (epmtriadinc.com)

Upload the site files to the hosting account that already holds the domain.

The repository root is the site root. Upload the contents of this repository
(not the folder itself) to **`public_html`** in Hostinger, so that
`public_html/index.html` is the homepage.

Methods, from easiest to most advanced:

1. **File Manager** in hPanel: open **Files → File Manager**, go to
   `public_html`, delete the old site files, then upload the site files. Upload
   the folder `assets` with its contents inside it, and keep the folder names.
2. **FTP**: connect with the FTP details in hPanel and copy the files into
   `public_html`.
3. **Git deploy** (Business plans): hPanel → **Advanced → GIT**, connect this
   repository, branch `main`, and set the deploy path to `public_html`.

After the upload, open <https://epmtriadinc.com>. Use HTTPS in the address
(hosting SSL must be active).

Do not upload `.github/` or `supabase/` if you only want the public pages; they
are harmless but not needed on the server. Keep `assets/` exactly as it is.

## 5. Editing content

- **Articles:** sign in at `admin.html` → Articles. Add a title, summary, cover
  image path, and text. Leave a blank line between paragraphs. A line that
  starts with `## ` becomes a subheading.
- **Requests:** open the Requests tab. Change status from New to Contacted to
  Closed. Delete test rows when you are done.
- **Cover images:** use a path such as `assets/img/building.jpg`, or upload an
  image to a public URL and paste it. Images are not stored in the database.

## 6. Things to confirm before launch

- Replace the owner and renter portal links (they point to the contact section,
  because the real portal URLs are not known).
- Confirm the services, fees and office details with EPM Triad.
- Replace the illustrative property photos with real EPM Triad photos.
- Review the Terms and Privacy links, which point to the old WordPress pages.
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
├─ supabase/schema.sql         Tables, policies, starter content
├─ .github/workflows/pages.yml Optional GitHub Pages preview
└─ robots.txt
```

## Notes

- The site works without JavaScript for reading static content, but the article
  list, form and dashboard need it.
- The design uses Google Fonts and the Supabase JavaScript library from a CDN.
  Both need network access.
- This is a template, not a finished legal or compliance review. Have a
  qualified person review privacy, accessibility and rental rules before launch.
