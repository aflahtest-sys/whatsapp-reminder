# Construction Client Progress Portal

Next.js 14 (App Router) · Tailwind · Drizzle ORM · PostgreSQL · optional S3/R2 media storage.

Three sides in one app:

| Who | Where | How they sign in |
|---|---|---|
| Project Manager (admin) | `/dashboard`, `/projects/*`, `/team`, `/settings` | email + password |
| Site engineer | `/field` (installable mobile PWA) | invite link from the PM, then email + password |
| Client | `/portal` (read-only, branded) | private magic link `/c/<token>` — no account |

## Run locally

```bash
npm install
cp .env.example .env.local     # set DATABASE_URL, SESSION_SECRET, APP_URL
npm run db:setup               # creates tables + seeds a demo company and project
npm run dev                    # http://localhost:3000
```

Demo PM login: `admin@example.com` / `changeme123` — change it right away.

## What each side can do

**PM:** create projects and custom master timelines (add / edit / reorder / weight / status), see completion %,
white-label the portal (name, logo, colors), register sites, invite site engineers and assign them to sites,
create / revoke client magic links (copy, WhatsApp or email share), review and delete items in the site feed.

**Site engineer (phone):** pick an assigned project, take a photo or pick from the gallery / record video, write a field note,
optionally tag a phase, post. Photos are resized and re-encoded in the browser (about 8 MB -> under 1 MB).
With no signal the update is saved on the phone (IndexedDB) and sent automatically when back online; retries are
idempotent, so nothing posts twice. The app can be added to the home screen and its pages open offline.

**Client:** one tap on the link opens a branded page with the company logo and colors, overall completion %,
a milestone timeline, and a "What's new" feed of photos, videos and notes.

## Security notes

- Client and invite tokens are 256-bit random values; only SHA-256 hashes are stored. The magic link is exchanged for a
  cookie and redirected away, so the token leaves the address bar. Links expire (30 days to 1 year) and can be revoked instantly.
- Media is never public. `/api/media/:id` allows only staff of the owning company (engineers: their assigned sites) or a client
  whose link is valid for that project. Uploads are checked by file signature, size and count; SVG/HTML are rejected.
- Every server action re-checks role and company ownership. Login, magic-link and upload endpoints are rate limited
  (in-memory; use Redis/Upstash if you run several server instances).
- Set a strong `SESSION_SECRET` and serve over HTTPS in production.

## Media storage

Default is local disk (`./storage`). For production use S3 or Cloudflare R2: set `STORAGE_DRIVER=s3`, `S3_BUCKET`,
`S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY`, and for R2 also `S3_ENDPOINT`. Serverless hosts (e.g. Vercel) have no persistent
disk, so use S3/R2 there. Note serverless request-body limits (about 4.5 MB on Vercel) are small for video; for larger
videos add direct-to-bucket uploads with presigned URLs.

## Scripts

`npm test` · `npm run typecheck` · `npm run build` · `npm run db:push`

## Ideas for next iteration

Email/WhatsApp notifications when an update is posted, before/after comparison, weekly PDF progress report,
client comments, audit log, weather-aware delay flags, 2-factor for the PM.
"# construction-progress-portal" 
