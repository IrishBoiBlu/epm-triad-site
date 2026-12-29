# Automatic article drafts

`generate-article.mjs` writes one new article into the `posts` table as a draft
(`published = false`). It runs from `.github/workflows/auto-blog.yml` every
Tuesday at 13:00 UTC. It alternates between the **Owner Tips** and **Renting**
categories, and it is told not to repeat recent titles.

A draft is invisible on the site until a staff member opens `admin.html` →
Articles, reads it, and ticks **Published**.

## Settings to add

In GitHub: **Settings → Secrets and variables → Actions**.

Secrets:

| Name | Value |
| --- | --- |
| `AI_API_KEY` | Key from your AI provider |
| `AI_MODEL` | Model name from the provider |
| `SUPABASE_SERVICE_KEY` | Supabase **secret** key (Project Settings → API keys) |

Variables (optional):

| Name | Default | Value |
| --- | --- | --- |
| `AI_BASE_URL` | `https://inference.baseten.co/v1` | Any OpenAI-compatible address |
| `AUTO_PUBLISH` | `false` | Set `true` only if you trust the drafts |

The service key bypasses the security rules, so keep it in GitHub secrets only.
Never put it in the website files.

## Run it now

Actions → **Weekly article draft** → **Run workflow**.

## Check the result

Open `admin.html`, sign in, and look at the newest row. Read the text before you
publish it. If the model wrote something wrong or dull, delete the row and run
the workflow again.
