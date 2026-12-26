# IDENTRA

Every asset. One identity.

Register devices, prove who owns them, report them lost or stolen, and check a device before you buy it.

One codebase provides the mobile app (an installable web app for Android and iOS), the public check pages, the staff console and the API, on PostgreSQL.

## Run it locally

Needs Node 22 and PostgreSQL 15 or later.

```bash
npm install
cp .env.example .env
npm run keys:generate        # paste the output into .env
createdb identra             # or point DATABASE_URL at any empty database
npm run db:migrate
npm run db:seed              # optional sample data, labelled as such in the app
npm run dev                  # http://localhost:3000
```

- Email is not sent until you set `SMTP_URL` (or one of the other options in `.env.example`). On localhost, read it at `/dev/inbox`.
- The seed prints sample accounts for every role. The staff console is at `/admin`, with its own sign-in. Nothing in the app links to it, and people without staff access get the not-found page there.
- `STAFF_MFA=off` skips the staff authenticator on localhost only.

## Test it

```bash
npm run lint && npm run typecheck
createdb identra_test && npm test                       # rules, permissions, races, audit log
createdb identra_e2e && npm run build && npm run e2e    # the main flows in a real browser
```

Both suites wipe their own database and refuse any database without `test` or `e2e` in its name.

## Deploy on Render (no domain needed)

`render.yaml` creates the website and database for you. As written it is a **free trial**:

- Render's free database expires 30 days after it is created and is deleted 14 days later. Do not keep real users' records in it.
- The site sleeps when nobody uses it, so the first visit after a break is slow.
- Without your own domain, Resend delivers only to the address of your own Resend account. You can try everything yourself, but other people cannot confirm an account or sign in on a new phone yet.
- All visitors share one set of rate limits until `TRUSTED_PROXY_COUNT` is set.

1. Create a [Resend](https://resend.com) account with the address you will use in IDENTRA, then create an API key with sending access.
2. In [Render](https://dashboard.render.com), choose **New**, then **Blueprint**, and connect this repository.
3. Enter `RESEND_API_KEY`, and as `FIRST_ADMIN_EMAIL` the same address as your Resend account. Apply.
4. When the service is live, open its **Environment** page and copy `DATA_ENCRYPTION_KEY` and `IDENTIFIER_LOOKUP_KEY` into a password manager.
5. Open the site and sign up with that same address. Confirming it makes you the first super admin. Then open `/admin` (the app does not link to it) and set up an authenticator app.

**Before real people use it:** buy a domain and verify it in Resend, set `MAIL_FROM` to an address on it, add it to the Render service and set `APP_URL` to it, and change both `plan` values in `render.yaml` to paid plans. Move evidence to a private bucket (`STORAGE_DRIVER=s3`) before the database grows large; files already stored in the database must be copied across first.

### Send from Gmail, without a domain

For a pilot. A free Gmail account sends to at most 100 people a day, and everyone sees its address, so make a new account for this.

1. Signed in to that account, open [script.google.com](https://script.google.com), start a new project and paste in `scripts/gmail-sender.gs`.
2. Run `setup` and allow it to send email. The execution log shows a key.
3. Choose **Deploy**, **New deployment**, **Web app**. Execute as **Me**, access **Anyone**. Copy the address ending in `/exec`.
4. On the server, set `GMAIL_SCRIPT_URL` to that address and `GMAIL_SCRIPT_KEY` to the key. They win over `RESEND_API_KEY` and `SMTP_URL`; remove them to switch back.

If email does not arrive, the server log says why on a line starting `email not sent`.

## Deploy it anywhere else

Any host that runs Node or a container works, with any PostgreSQL 15+ (including Supabase: use its session or direct connection string).

1. Create the database, and a **private** S3-compatible bucket for evidence. No public access is needed.
2. Set the environment variables from `.env.example`. `APP_URL` must be the public `https://` address. Generate new keys; do not reuse the ones from development.
3. Set `TRUSTED_PROXY_COUNT` to the number of proxies in front of the app. If it is wrong, visitors share one rate limit or can avoid it.
4. Run `npm run db:migrate` before each release, then `npm run build && npm start`, or build the `Dockerfile`.
5. Call `GET /api/cron` every five minutes with `Authorization: Bearer $CRON_SECRET`. It sends queued messages, expires transfers and removes unused files. With a single always-on server you can set `MAINTENANCE_MINUTES=5` instead.
6. Point the health check at `/api/health`.
7. Sign up in the app, confirm your email, then make yourself the first administrator:
   ```bash
   npm run admin:grant -- you@example.com
   ```
   Add everyone else from **Staff access**. Each person sets up an authenticator on first use. You need at least two reviewers, because an appeal cannot be decided by the person who made the first decision.

### What you must supply

| Feature | Needs | Without it |
|---|---|---|
| Email | `SMTP_URL` or `RESEND_API_KEY`, and `MAIL_FROM`; or a Gmail account for a pilot | Nobody can confirm an account, or sign in on a new phone, in production |
| Evidence storage | `STORAGE_DRIVER=s3`, `S3_*` (or `database` for a small pilot) | Files are kept on the server's own disk |
| Push notifications | `VAPID_*` (from `keys:generate`) | The app says push is unavailable |
| Phone verification | `TWILIO_*` | The app says it is unavailable |
| Manufacturer, network or police checks | A contract, then an adapter in `src/server/external.ts` | Results say only IDENTRA's own records were checked |

The privacy text at `/privacy` describes what the software does. Have a lawyer check it, and add your company's details, before you launch.

### Keys and backups

- `DATA_ENCRYPTION_KEY` encrypts device numbers, phone numbers and evidence. **If you lose it, that data is gone.** Keep a copy away from the database backups.
- `IDENTIFIER_LOOKUP_KEY` makes numbers searchable without storing them in the clear. If it changes, no existing device can be found by number.
- Back up the database and the bucket together.

## How it works

| Path | Contents |
|---|---|
| `db/migrations` | Schema, constraints and triggers |
| `src/server` | Business rules, one file per area. `api.ts` lists every endpoint with its access rule |
| `src/lib` | Identifiers, encryption, status wording |
| `src/app/(open)` | Public pages |
| `src/app/(app)` | The signed-in app |
| `src/app/admin` | Staff console |
| `src/components`, `brand` | Interface parts and brand files |

Rules worth knowing before you change something:

- **Two separate answers.** Device status (reported or not) and ownership status (proven or not) are never merged.
- **Registration proves nothing.** Only a staff decision, a transfer from a verified owner or a resolved dispute sets "Verified".
- **A report is an allegation** until staff review it, and the public page says so.
- **Public pages never reveal** the owner, the full number, the place of loss or the exact dates.
- **Duplicates.** An IMEI is unique everywhere; other numbers are unique within a brand. The database enforces it. The second person is offered a dispute.
- **Evidence** is encrypted and opens only for its owner, or for a staff member who has claimed that case. Each opening is logged. Super admins are not exempt.
- **A profile photo** opens only for the person who added it. Staff cannot see it. A new kind of attachment must be added to `UNUSED` in `files.ts`, or the 30-day clean-up deletes it.
- **The audit log** is append-only, and each entry contains a hash of the one before it.
- **Codes by email.** Signing up needs a 6-digit code, and so does signing in on a phone or browser the person has not used before. The server then remembers that browser for 180 days after its last sign-in, using a random token in a cookie that scripts cannot read; only its hash is stored. Changing or resetting the password, or signing a browser out from the security page, forgets it. A code works once, for 15 minutes, only in the browser that asked for it, and guesses are capped per person.
- **Direct database access** through Supabase's public API is denied by row-level security. Everything goes through the server.

### Staff roles

| Role | Can |
|---|---|
| Ownership verifier | Decide ownership requests and appeals, manage dealers |
| Investigator | Decide reports, disputes and appeals; moderate conversations |
| Support | Manage accounts and moderate. No evidence, no full numbers |
| Auditor | Read the audit log. No personal details |
| Super admin | Everything, including staff access |

### Motion

The logo is two halves closing around one asset, and the app moves the same way. It is CSS and the browser's own view transitions, with no animation library. The rules are at the top of the motion section in `globals.css`.

- `scene.tsx`: the photo at the top of a screen, and the sheet that slides over it. Profile never shows a stock person.
- `plate.tsx`: a device's card. The card that is tapped becomes the card on the next screen, turns over for its QR code, and locks together when it is new. `tint.ts` gives it the device's colour.
- `motion.tsx`: screens arrive from the side the person is moving towards.
- `live.tsx`: photos are filmed by a slow camera that never stops. Nothing starts until the photo has arrived, so slow connections see it too. People in `brand/photos/layers` are cut out and move nearer than their background.
- `orbit.tsx`: what moves around people. Devices circle in front of and behind a cut-out person; where that would cross a face, light crosses the background instead. A person's own photo is framed at its edges.
- `alive.tsx`: photos shift as the phone tilts (`data-depth` is how far, in pixels) and the mark closes around each touch. iPhones only allow tilt after asking, so it is left out there.
- `onboarding.tsx`: three shots that play by themselves, each acting its step out.
- Everything keeps still when the phone asks for reduced motion, until the person presses Play in onboarding or "Turn on motion" in Profile. Those buttons only show on such phones. By the owner's decision there is no button that stops motion. A new animation must look finished without its keyframes, because that is what they see.

### Front page

`/` opens with a full-screen scene drawn by our own WebGL2 code in `src/components/cells`, with no 3D library. 558 cells flow along an infinity shape and never overlap. The page is always dark and uses DM Sans and Instrument Serif; the app keeps Manrope and Inter.

- Moving the pointer wakes nearby cells. Holding Space, a finger or the sparkle button starts a burst of colour. **F** or the ∞ button changes the shape. **P** pauses.
- Blue stands for a registered device, green for a verified owner and red for a report. It is an illustration and never shows real numbers.
- With reduced motion the scene is one still picture. Without WebGL2 a plain gradient stays. On slow devices it lowers its own resolution.
- `window.__render(seconds)` in the browser console draws one exact frame, for making videos.

### Photos

Photographs of people live in `brand/photos`, with their sources and usage rules in its README. Swap a file, run `npm run photos:build`, commit. They come from Pexels: before a commercial launch, replace them with photos that have signed model releases.

### Mobile

People install the app from the browser: **Add to Home Screen** on iPhone, **Install app** on Android. On iPhone, push needs iOS 16.4 or later and the installed app. For store listings, wrap the site (for example with Capacitor) or build a native client on `/api/v1`, which accepts `Authorization: Bearer` session tokens as well as cookies.
