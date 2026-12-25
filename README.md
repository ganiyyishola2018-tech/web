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

- Email is not sent until you set `SMTP_URL`. On localhost, read it at `/dev/inbox`.
- The seed prints sample accounts for every role. The staff console is at `/admin`.
- `STAFF_MFA=off` skips the staff authenticator on localhost only.

## Test it

```bash
npm run lint && npm run typecheck
createdb identra_test && npm test                       # rules, permissions, races, audit log
createdb identra_e2e && npm run build && npm run e2e    # the main flows in a real browser
```

Both suites wipe their own database and refuse any database without `test` or `e2e` in its name.

## Deploy it

Any host that runs Node or a container works, with any PostgreSQL 15+ (including Supabase: use its session or direct connection string).

1. Create the database, and a **private** S3-compatible bucket for evidence. No public access is needed.
2. Set the environment variables from `.env.example`. `APP_URL` must be the public `https://` address. Generate new keys; do not reuse the ones from development.
3. Set `TRUSTED_PROXY_COUNT` to the number of proxies in front of the app. If it is wrong, visitors share one rate limit or can avoid it.
4. Run `npm run db:migrate` before each release, then `npm run build && npm start`, or build the `Dockerfile`.
5. Call `GET /api/cron` every five minutes with `Authorization: Bearer $CRON_SECRET`. It sends queued messages, expires transfers and removes unused files.
6. Point the health check at `/api/health`.
7. Sign up in the app, confirm your email, then make yourself the first administrator:
   ```bash
   npm run admin:grant -- you@example.com
   ```
   Add everyone else from **Staff access**. Each person sets up an authenticator on first use. You need at least two reviewers, because an appeal cannot be decided by the person who made the first decision.

### What you must supply

| Feature | Needs | Without it |
|---|---|---|
| Email | `SMTP_URL`, `MAIL_FROM` | Nobody can confirm an account in production |
| Evidence storage | `STORAGE_DRIVER=s3`, `S3_*` | Files are kept on the server's own disk |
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
- **The audit log** is append-only, and each entry contains a hash of the one before it.
- **Direct database access** through Supabase's public API is denied by row-level security. Everything goes through the server.

### Staff roles

| Role | Can |
|---|---|
| Ownership verifier | Decide ownership requests and appeals, manage dealers |
| Investigator | Decide reports, disputes and appeals; moderate conversations |
| Support | Manage accounts and moderate. No evidence, no full numbers |
| Auditor | Read the audit log. No personal details |
| Super admin | Everything, including staff access |

### Mobile

People install the app from the browser: **Add to Home Screen** on iPhone, **Install app** on Android. On iPhone, push needs iOS 16.4 or later and the installed app. For store listings, wrap the site (for example with Capacitor) or build a native client on `/api/v1`, which accepts `Authorization: Bearer` session tokens as well as cookies.
