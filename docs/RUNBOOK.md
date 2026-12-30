# Runbook

How to set up, run and repair the Black Rock India website and portal. Requirement status is in
[LAUNCH_CHECKLIST.md](LAUNCH_CHECKLIST.md).

## Work on it locally

You need Node 22, pnpm and Docker.

1. `pnpm install`
2. `cp e2e/functions.env supabase/functions/.env`
3. `pnpm db:start`, then `pnpm db:reset`
4. Copy `apps/site/.env.example` and `apps/portal/.env.example` to `.env` beside each. Fill in the publishable key
   from `pnpm exec supabase status`.
5. `pnpm dev:site` or `pnpm dev:portal`

Demo accounts are in `supabase/seed.sql`, all with the password `demo-password-1`. Staff accounts ask you to
set up an authenticator at first sign-in. Emails sent by sign-in arrive at <http://127.0.0.1:54324>.

Before every commit run `pnpm check` and `pnpm test:db`. Run `pnpm test:e2e` when a screen, a function or a
policy changed. It builds both apps and uses ports 4321, 5173 and 8790, so stop the development servers first.

After changing the database, add a migration, then run `pnpm db:reset`, `pnpm db:types` and `pnpm test:db`.
Never edit a migration that has reached staging.

## First set-up

Open every account with the company mailbox, add a second named owner and turn on two-factor
authentication (SEC-15).

### 1. GitHub

1. Make the repository **private**, and make `main` the default branch. Scheduled workflows run only from the
   default branch.
2. Under Settings, Environments, create `staging`, `production` and `backup`. Give `production` a required reviewer.
   GitHub offers that rule on private repositories only on some plans. Without it, limit who can run workflows.
3. Protect `main` so that changes need the three CI jobs to pass.

### 2. Supabase

Create two projects, **in separate Supabase organisations**: staging on the Free plan, production on Pro from
go-live. For each one, in Authentication settings:

| Setting                                    | Value                                                                                               |
| ------------------------------------------ | --------------------------------------------------------------------------------------------------- |
| Allow new users to sign up                 | Off                                                                                                 |
| Minimum password length                    | 10                                                                                                  |
| Leaked password protection                 | On (needs a paid plan)                                                                              |
| Site URL                                   | The portal address                                                                                  |
| Multi-factor, authenticator app            | Enabled, for both enrolment and verification                                                        |
| Email link expiry                          | 86400 seconds                                                                                       |
| CAPTCHA protection                         | Turnstile, with the Turnstile **secret** key                                                        |
| Email templates, Invite and Reset password | Paste `supabase/templates/invite.html` and `recovery.html`. Subjects are in `supabase/config.jsonc` |
| SMTP                                       | See "Resend" below                                                                                  |

Do not run `supabase config push`. The configuration file holds local addresses.

Without SMTP, Supabase delivers sign-in emails only to members of the Supabase organisation, at two an hour.
Invites to importers will not work until SMTP is set.

### 3. Cloudflare

1. Create an API token from the "Edit Cloudflare Workers" template.
2. Create a Turnstile widget for the `www` address. The portal shows the check inside a frame from the
   website, so the portal origin itself loads nothing from Cloudflare. For staging, use a second widget.
3. After the first deployment, add the custom domains: `www` to `black-rock-india-site` and `portal` to
   `black-rock-india-portal`. Add a redirect rule from the bare domain to `www`.
4. Turn on Web Analytics for `www` if wanted. Choose the manual snippet and keep its token.

### 4. Resend and DNS

1. Add the sending domain `mail.black-rock-india.com` in Resend and create the SPF and DKIM records it shows.
2. Add a DMARC record for the main domain. Start with
   `v=DMARC1; p=none; rua=mailto:Admin@black-rock-india.com`, read the reports for two weeks, then move to
   `p=quarantine`. The office mailbox must have its own SPF and DKIM first, or its mail will suffer.
3. Create an API key limited to sending for the `RESEND_API_KEY` secret. In Supabase, set SMTP to host `smtp.resend.com`, port 465, user
   `resend`, the API key as the password, and `notifications@mail.black-rock-india.com` as the sender.
   Then raise the email rate limit from 30 an hour if you plan to invite many people together.

The mail sender also asks Resend whether messages were delivered. A key limited to sending cannot answer that,
and the notification log then stays at "sent". Use a full access key if you want bounces shown.

### 5. Settings in GitHub

Repository **variables** switch each workflow on: `DEPLOY_ENABLED`, `MONITOR_STAGING`, `MONITOR_PRODUCTION` and
`BACKUPS_ENABLED`, each `true` when ready.

| Where                      | Variables                                                                                                                                                                                                          | Secrets                                                                                                        |
| -------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------- |
| `staging` and `production` | `SITE_URL`, `PORTAL_URL`, `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_PROJECT_REF`, `TURNSTILE_SITE_KEY`, `STORAGE_LIMIT_MB` (1024 on Free, 102400 on Pro). Optional: `CF_ANALYTICS_TOKEN`, `SENTRY_DSN` | `SUPABASE_ACCESS_TOKEN`, `DATABASE_URL`, `CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID`                       |
| `backup`                   | `SUPABASE_URL`, `BACKUP_ENDPOINT`, `BACKUP_BUCKET`, `BACKUP_REGION`                                                                                                                                                | `DATABASE_URL`, `SUPABASE_SECRET_KEY`, `BACKUP_ACCESS_KEY_ID`, `BACKUP_SECRET_ACCESS_KEY`, `BACKUP_PASSPHRASE` |
| Repository                 | `PRODUCTION_SITE_URL`, `PRODUCTION_PORTAL_URL`, `PRODUCTION_SUPABASE_URL`, `PRODUCTION_SUPABASE_PUBLISHABLE_KEY`                                                                                                   |                                                                                                                |

`DATABASE_URL` is the **Session pooler** address from the Connect panel in Supabase. GitHub's machines cannot reach the direct one.
Addresses have no slash at the end.

### 6. Edge Function secrets

For each project:

```bash
pnpm exec supabase secrets set --remote=<project ref> TURNSTILE_SECRET_KEY=... RESEND_API_KEY=... CRON_SECRET=... PORTAL_URL=https://...
```

`CRON_SECRET` is any long random value. `OFFICE_EMAIL` and `MAIL_FROM` are optional and default to the addresses
in `company.ts`. For staging, set `OFFICE_EMAIL` to a test mailbox. The Supabase keys are provided by the platform.

### 7. Scheduled jobs

The database calls the mail sender once a minute. It needs two values in Vault, and **no email is sent until they
are set**. In the SQL editor of each project:

```sql
select vault.create_secret('https://<project ref>.supabase.co/functions/v1', 'functions_url');
select vault.create_secret('<the same value as CRON_SECRET>', 'cron_secret');
```

These two rows are settings, not schema, so they are the one thing entered by hand.

### 8. First Owner

```bash
SUPABASE_URL=... SUPABASE_SECRET_KEY=... node scripts/create-owner.mjs name@company.com "Full Name"
```

The person receives an invite, chooses a password and sets up an authenticator. They add everyone else under
Settings, Staff accounts. Make two Owners.

## Deploy

- **Staging:** merge to `main`. The Deploy workflow runs all checks, builds, migrates the database, then
  publishes the functions, the website and the portal.
- **Production:** Actions, Deploy, Run workflow, choose `production`, and approve it.

Nothing is deployed when a test fails. The production website build also stops when a published product still has
a TODO in it.

**To undo a bad release of an app:** in Cloudflare, open the Worker, Deployments, and roll back. This takes seconds.
**To undo a migration:** write a new migration that reverses it. Take a backup first by running the Backup workflow.

## Products and content

Each product is one file in `apps/site/src/content/products`. All of them start unpublished. Replace each TODO, put photographs
in `apps/site/src/assets`, set `published` to `true` and deploy. `pnpm content` lists what is missing.
Unpublished products appear in local and staging builds and are left out of production.

`pnpm screenshots` takes the portal pictures on the Customer Portal page again, from demo data.

## Rename the company

1. Edit `packages/brand/src/company.ts` and replace the mark in `packages/brand`.
2. Run `pnpm sync:company`.
3. If the shipment prefix changes, add a migration that replaces `private.reference_prefix()`. A unit test fails until the two agree.
   Existing references keep their old prefix.
4. Change the domain in Cloudflare, Resend, Turnstile, the Supabase Site URL and the settings above.
5. Update the name in `supabase/templates` and in the email templates under Settings.

## Everyday problems

| Problem                           | What to do                                                                                                                                                                              |
| --------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Customer did not get the invite   | Customer page, Manage, "Send again". If their mail server refuses it, issue a temporary password from the same place and give it to them by phone. It must be changed at first sign-in. |
| Customer forgot the password      | They use "Forgot password" themselves.                                                                                                                                                  |
| Staff member lost their phone     | Phone them to confirm it is them. Then run `node scripts/reset-authenticator.mjs <email>` with the two variables used for the first Owner.                                              |
| Someone leaves                    | Deactivate them. Open sessions stop working at once.                                                                                                                                    |
| An email failed                   | Notification log shows the reason. Use Resend there.                                                                                                                                    |
| No emails at all                  | Check the two Vault values, then the logs of `send-notifications` in Supabase, then the daily allowance in Resend (100 on the Free plan).                                               |
| Storage warning on the overview   | Move to the Pro plan, then raise `STORAGE_LIMIT_MB`.                                                                                                                                    |
| Someone sees data they should not | Deactivate the user, then add a failing test to `supabase/tests/02_isolation.test.sql` before fixing the policy.                                                                        |
| A key has leaked                  | Rotate it at the provider first, then update the secret. Deleting it from the code is not enough.                                                                                       |

## Backups

Every night the Backup workflow dumps all rows, encrypts them and stores them with a provider other than Supabase. On Sundays it
also copies document files that were not copied before. Supabase's own backups do not include files, so this copy matters on the Pro
plan too.

- Any S3-compatible provider works. Set a rule there that deletes `database/` files after 90 days, and leave
  `files/` alone. Turn on versioning or object lock so that a stolen key cannot erase history.
- **Keep `BACKUP_PASSPHRASE` in the company's password manager.** Without it the backups cannot be opened.
- Database backups are encrypted by us. Document files rely on the provider's own encryption.

### Restore

Allow an hour. The target is four.

1. Create a new Supabase project and apply step 2 of the set-up to it.
2. `pnpm exec supabase db push --remote="<its database address>"`
3. Download the newest file from `database/` and everything under `files/`.
4. Load the rows. The script refuses to touch a database that already has users.
   ```bash
   DATABASE_URL=... BACKUP_PASSPHRASE=... scripts/restore-database.sh <file>.sql.gz.gpg
   ```
5. Load the files.
   ```bash
   SUPABASE_URL=... SUPABASE_SECRET_KEY=... node scripts/files.mjs upload <folder>
   ```
6. Do steps 6 and 7 of the set-up, point the GitHub settings at the new project, and deploy.
7. Sign in as staff and as a customer, open a shipment and download a document. Passwords carry over. If codes from existing
   authenticators are refused, reset them.

Customers must sign in again. Emails queued but unsent at the time of the backup will go out once step 7 of the set-up is done:
clear old ones first if the backup is not recent.

### Rehearsals

Rehearse before go-live and every quarter. Record it here.

| Date             | From                                   | To                            | Result                                                                                                                      |
| ---------------- | -------------------------------------- | ----------------------------- | --------------------------------------------------------------------------------------------------------------------------- |
| 30 December 2026 | Local database with demo and test data | A second, empty local project | All 61 application, sign-in and storage tables identical row for row. All 9 files identical. Rows loaded in under a second. |
| Before go-live   | Production backup file                 | New hosted project            | Not done yet                                                                                                                |

## Monitoring

- The Monitor workflow checks the website, the portal and the database every hour. A failed run emails the person
  who last changed the schedule, and others who watch the repository. It also checks staging every two days, which
  stops a Free plan project from being paused.
- GitHub can start scheduled runs late, and an hour is a long time. For faster alerts, add both addresses to an outside uptime service with a free plan.
- Portal errors go to Sentry when `SENTRY_DSN` is set. Personal data collection is switched off in the code.
- Failed emails, storage use and the day's email count appear on the admin overview.

## Known limits

- A download link works for 60 seconds for anyone who has it.
- The Free plan allows 100 emails a day through Resend. The overview warns at 80.
