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
| `AI_API_KEY` | Key from your AI provider (OpenRouter) |
| `SUPABASE_SERVICE_KEY` | Supabase **secret** key (Project Settings → API keys) |

Variables:

| Name | Default | Value |
| --- | --- | --- |
| `AI_MODEL` | none | Model name from OpenRouter, e.g. `google/gemma-4-31b-it:free`. You can list more, separated by commas. |
| `AI_BASE_URL` | `https://openrouter.ai/api/v1` | Any OpenAI-compatible address |
| `AUTO_PUBLISH` | `false` | Set `true` only if you trust the drafts |

`AI_MODEL` and `AI_BASE_URL` also work as secrets if you prefer.

Free models on OpenRouter share a rate limit. When one model is busy, the
script tries the next free model in its list. It prints `Model used: ...` when
it succeeds.

The service key bypasses the security rules, so keep it in GitHub secrets only.
Never put it in the website files.

## Run it now

Actions → **Weekly article draft** → **Run workflow**.

## Check the result

Open `admin.html`, sign in, and look at the newest row. Read the text before you
publish it. If the model wrote something wrong or dull, delete the row and run
the workflow again.
