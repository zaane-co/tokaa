# IG DM Automation

Internal Instagram DM automation tool (a ManyChat alternative): comment-to-DM, button flows, follow gates, DM keywords, welcome messages, story triggers, delays, contacts and logs, across multiple Instagram accounts.

Stack: Next.js 16 + Supabase + Instagram API with Instagram Login (`graph.instagram.com`, v27.0) + optional Upstash QStash.

**Status:** Phases 0 to 8 are built and tested end to end against a fake Instagram API. What's left is connecting the real Meta app. Phase 9 (AI replies) is not built.

## How it works

1. Meta sends a webhook to `/api/webhook/instagram`. The signature is checked, the raw event is stored, and the app replies 200 straight away.
2. The event is processed after the response: it's routed to the account by `entry.id`, deduplicated by comment or message ID, the contact is created or updated, and the inbound message is logged.
3. A matching trigger starts a **flow**: a list of steps (message, buttons, follow gate, delay, add tag, ask a question). Steps run until one needs to wait for a tap, typed input or time. Flows are edited on a visual **canvas** (React Flow; drag nodes, + to insert, click to edit, positions saved in `flow_steps.canvas_position`) or as a plain list.
4. Every send goes through `src/lib/send.ts`, which applies the 24-hour window (private replies to comments are the exception), the per-account rate limit, and logs the result, including Meta error codes.

Order for DMs: quick-reply tap, then an open question, then story reply triggers, then DM keywords, then the welcome message (first DM only), then the fallback reply.

**Instagram rules the app follows:** a comment gets one private reply only, and nothing more can be sent until the person replies. So a comment flow should start with a **Buttons** step; the tap opens the 24-hour window. The follow check only works after the person has interacted in DMs, and a button tap counts.

## 1. Supabase

1. Run the migrations in `supabase/migrations/` in order (SQL editor, or `psql`). All are already applied to the "tools" project.
2. Authentication > Sign In / Providers > Email: turn off **Allow new users to sign up**.
3. Authentication > Users > **Invite user** for each team member.

Every table has RLS on with no policies; only the server (service role key) reads or writes.

## 2. Environment variables

Copy `.env.example` to `.env.local`. Run `npm run gen:keys` to generate the random secrets.

| Variable | What it is |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase project URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Supabase publishable key, used only for dashboard login cookies |
| `SUPABASE_SERVICE_ROLE_KEY` | Supabase secret key, used by the server for all data. Never expose it |
| `META_APP_ID` | **Instagram App ID** (Instagram use case > API setup > Business login settings) |
| `META_APP_SECRET` | **Instagram app secret**, from the same place. Verifies webhooks and exchanges tokens |
| `META_APP_SECRET_ALT` | Optional. The main Meta app secret (App settings > Basic), if webhook signatures don't match the Instagram one |
| `META_WEBHOOK_VERIFY_TOKEN` | Random string; paste the same value into Meta's webhook config |
| `META_REDIRECT_URI` | `https://<your-domain>/api/auth/instagram/callback`. Must match the OAuth redirect URI in Meta exactly |
| `TOKEN_ENCRYPTION_KEY` | 32 random bytes, base64. Access tokens are stored encrypted (AES-256-GCM) |
| `CRON_SECRET` | Bearer secret for the cron endpoints. Vercel Cron sends it automatically |
| `QSTASH_TOKEN`, `QSTASH_CURRENT_SIGNING_KEY`, `QSTASH_NEXT_SIGNING_KEY` | Optional. Upstash QStash for on-time delayed steps. Without them, delays run from the cron |
| `ANTHROPIC_API_KEY` | Unused (Phase 9 not built) |
| `NEXT_PUBLIC_APP_URL` | Public base URL of the app, no trailing slash |

## 3. Deploy

Deploy to Vercel and add every variable above. `vercel.json` sets up three crons:

| Path | Schedule | Job |
|---|---|---|
| `/api/cron/process-pending` | every 5 min | re-processes webhook events that failed |
| `/api/cron/run-jobs` | every minute | sends due delay steps (and rate-limited retries) |
| `/api/cron/refresh-tokens` | daily 03:00 | refreshes tokens that expire within 30 days; failures flag the account |

The Vercel **Hobby** plan only allows daily crons. On Hobby, either set up QStash (so delays don't depend on the cron) or call the endpoints from an external scheduler with `Authorization: Bearer $CRON_SECRET`.

## 4. Meta app

1. developers.facebook.com > Create app > use case **Manage messaging & content on Instagram**.
2. A **business portfolio** must be connected (Meta requires it for the Instagram API setup).
3. Instagram use case > Permissions and features: `instagram_business_basic`, `instagram_business_manage_messages`, `instagram_business_manage_comments`.
4. API setup > **Business login settings**:
   - OAuth redirect URI: `https://<your-domain>/api/auth/instagram/callback`
   - Deauthorize callback URL: `https://<your-domain>/api/meta/deauthorize`
   - Data deletion request URL: `https://<your-domain>/api/meta/data-deletion`
   - Copy the Instagram App ID and app secret into the env.
5. **Configure webhooks**: callback `https://<your-domain>/api/webhook/instagram`, verify token = `META_WEBHOOK_VERIFY_TOKEN`. Subscribe to `comments`, `messages`, `messaging_postbacks`.
6. Add each Instagram account you will automate under **App roles > Roles** (Instagram tester) and accept the invite in Instagram. Accounts must be professional (Business or Creator) and public.
7. On each Instagram account: Settings > Messages and story replies > Message controls > Connected tools > **Allow access to messages**.
8. App settings > Basic: privacy policy URL `https://<your-domain>/privacy`.
9. Meta's docs say webhooks for real users are only delivered when the app is **Live** (Publish). The dashboard Test button works in development.

## 5. Connect an account

Dashboard > Accounts > **Connect Instagram account**. The app exchanges the code for a long-lived token (60 days), stores it encrypted, and subscribes the account to webhooks. Use the switcher in the header to change accounts; every page is scoped to the selected account.

## 6. Example: comment "GUIDE" to get a guide

1. Flows > create "Guide":
   1. **Buttons**: "Want the free guide {first_name}?" with a *Continue the flow* button "Send me the guide"
   2. **Follow gate** (optional)
   3. **Message**: "Here it is: https://..."
   4. **Add tag**: `guide-requested`
2. Triggers > New: Comment keyword, keyword `GUIDE`, flow "Guide", public replies "Check your DMs!".
3. Comment "guide" on a post from another (tester) account.

## 7. Local development

```bash
npm install
npm run dev                                   # http://localhost:3000 (raised header limit for cookie-heavy browsers)
cloudflared tunnel --url http://localhost:3000   # public HTTPS URL for Meta while testing
```

`META_GRAPH_BASE_URL` (unset in normal use) points the app at a fake Graph API for local end-to-end tests.

## Layout

- `src/app/api/webhook/instagram`: verification + signed event intake
- `src/app/api/auth/instagram/*`: Instagram Login (OAuth)
- `src/app/api/cron/*`, `src/app/api/queue/run`: retries, delays, token refresh
- `src/app/api/meta/*`: deauthorize and data deletion callbacks
- `src/lib/meta`: Graph API client, OAuth, messaging, payload schemas
- `src/lib/flows`: step schemas + engine
- `src/lib/webhook`: processing, idempotency, trigger routing
- `src/lib/send.ts`: window check, rate limit, logging
- `src/lib/queue`: scheduled jobs (QStash or cron)
- `src/lib/security`: token encryption, signatures, cron auth
- `src/app/dashboard`: Triggers, Flows, Contacts, Logs, Settings, Accounts
