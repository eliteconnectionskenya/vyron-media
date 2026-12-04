# VYRON MEDIA

**The world moves. We keep you informed.**

A global digital publication with meaningful African coverage. The first release provides a responsive public homepage, article API, D1 database schema, editorial administration endpoint and a scheduled source-discovery worker that saves candidate stories as drafts for review.

## Departments
World, Business, Technology, Science, Culture and Africa.

## Architecture
- Cloudflare Pages: public website and Pages Functions.
- Cloudflare D1: articles, source registry and discovery records.
- Cloudflare Worker Cron: scheduled RSS discovery (separate Worker deployment).
- External AI provider: intentionally not assumed. Add a provider only after selecting an API and setting its secret; free quotas are limited.

## Deploy the website
1. Connect this GitHub repository to Cloudflare Pages.
2. Framework preset: **None**. Build command: leave blank. Build output directory: `/` (repository root).
3. Add a D1 database named `vyron-media-db` and bind it to Pages Functions as **DB**.
4. Apply `schema.sql` to that D1 database using the Cloudflare D1 console or Wrangler.
5. Set Pages environment variable `ADMIN_TOKEN` to a long random secret. Keep it private.
6. Deploy. Test `/api/health` and `/api/articles`.

## Scheduled discovery worker
The file `discovery-worker/worker.js` is a separate Cloudflare Worker entry point. Its isolated configuration is `discovery-worker/wrangler.toml`. Create a Worker using the `discovery-worker` directory as its working directory (or deploy `discovery-worker/worker.js` with its adjacent Wrangler config). Replace `REPLACE_WITH_YOUR_D1_DATABASE_ID` in that config with your actual D1 database ID, then deploy. The Cron Trigger is configured for every four hours. You can set `FEED_URLS` as a Worker variable (comma-separated RSS/Atom feed URLs). The worker only stores candidate items as **drafts**; it does not automatically publish unverified claims.

## Admin API
POST `/api/admin/articles` with header `Authorization: Bearer YOUR_ADMIN_TOKEN` and JSON body containing `title`, `slug`, `category`, `excerpt`, `body`, `status` (draft or published), and optional `source_url`. Use published only after editorial checks. Never expose ADMIN_TOKEN in browser JavaScript.

## Editorial and safety safeguards
- Discovery candidates are drafts, not published news.
- Verify important factual claims against reliable sources before publication.
- Do not invent quotations, statistics, attribution or images.
- Obtain rights for third-party images; retain source/credit details.
- Require human review for allegations, elections, conflict, health, legal and financial advice, and other high-impact claims.
- Publish corrections transparently. Avoid copying source text or producing repetitive low-value pages.

## Current limitations
This repository does not contain paid API credentials, licensed news feeds, an image-generation key, ad-network approval or an email provider. No unlimited AI generation or autonomous fact verification is claimed. Those integrations require separate credentials, terms review and configuration.
