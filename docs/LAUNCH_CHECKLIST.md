# Launch checklist

Status on 30 December 2026. **Nothing is deployed.** Everything marked Done has been built and checked on a local
copy of the full system. It has not run on Supabase, Cloudflare or Resend, because those accounts do not exist yet.

- **Done:** built, and checked in the way shown.
- **Part:** built, with something still needed. The note says what.
- **Company:** needs a decision, account or content from the company.

## Website

| ID                            | Status  | Evidence, or what is needed                                                                                                                                     |
| ----------------------------- | ------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| WEB-01 Request a quote        | Done    | On every product page, with the product chosen in the form.                                                                                                     |
| WEB-02 Enquiry form           | Done    | End-to-end test. Turnstile is replaced by a stand-in in tests, so try it once with the real widget.                                                             |
| WEB-03 Stored, emailed, inbox | Done    | End-to-end test follows an enquiry to the inbox, the office email and "convert to customer". Real delivery needs Resend.                                        |
| WEB-04 Speed and images       | Part    | Largest contentful paint measured at 0.6 to 0.7 s on a slowed phone profile, from a local server. No product photographs exist yet. Measure again once they do. |
| WEB-05 Metadata, sitemap      | Done    | Built and checked by hand.                                                                                                                                      |
| WEB-06 Contact details        | Done    | Footer of every page, from one file.                                                                                                                            |
| WEB-07 Evidence only          | Company | No registration numbers or headline figures are shown until supplied.                                                                                           |
| WEB-08 WCAG 2.1 AA            | Done    | Automated checks pass on ten pages. Automation does not find everything: try the site once with a keyboard and a screen reader.                                 |
| WEB-09 Analytics              | Part    | Built. Needs a token.                                                                                                                                           |
| Products                      | Company | 38 of 38 are unpublished. Each needs grades, packing, minimum order, ports and photographs.                                                                     |
| About page                    | Company | Needs the CEO profile, photograph and dates for the timeline.                                                                                                   |

## Customer portal

| ID                                      | Status | Evidence                                                                |
| --------------------------------------- | ------ | ----------------------------------------------------------------------- |
| POR-01 Own records only                 | Done   | Database and end-to-end tests with two customers.                       |
| POR-02 Several users                    | Done   | Database tests.                                                         |
| POR-03 Drafts hidden                    | Done   | Database and end-to-end tests.                                          |
| POR-04 Date history                     | Done   | End-to-end test.                                                        |
| POR-05 60 second links, logged          | Done   | End-to-end test. A second customer asking for the same file gets a 404. |
| POR-06 Approve or return                | Done   | End-to-end test through to version 2 and approval.                      |
| POR-07 360 px                           | Done   | All pages checked for overflow. Try it on a real phone.                 |
| POR-08 Own password, forgotten password | Done   | End-to-end tests.                                                       |
| POR-09 Deactivation                     | Done   | End-to-end test.                                                        |
| POR-10 Empty states                     | Done   | Seen in end-to-end tests.                                               |

## Admin panel

| ID                                | Status  | Evidence                                                                                                            |
| --------------------------------- | ------- | ------------------------------------------------------------------------------------------------------------------- |
| ADM-01 Second factor              | Done    | End-to-end and database tests.                                                                                      |
| ADM-02 Three taps                 | Done    | Two taps, tested at 360 px.                                                                                         |
| ADM-03 Invite, temporary password | Done    | Invite has an end-to-end test. The temporary password was checked by calling the function.                          |
| ADM-04 Audit log                  | Done    | Database tests.                                                                                                     |
| ADM-05 Staff-only data            | Done    | Database tests.                                                                                                     |
| ADM-06 Share on WhatsApp          | Done    | The link is checked. Try the message on a phone.                                                                    |
| ADM-07 Preview                    | Done    | End-to-end test.                                                                                                    |
| Milestone wording                 | Company | The PRD gives three templates. A fourth, for road and rail exports, was written to fill a gap and needs confirming. |

## Security

| ID                                      | Status  | Evidence, or what is needed                                                                                |
| --------------------------------------- | ------- | ---------------------------------------------------------------------------------------------------------- |
| SEC-01 Row-level security               | Done    | A test fails if any table lacks it.                                                                        |
| SEC-02 Isolation tests block deployment | Done    | 194 database tests. The deploy workflow cannot start until they pass.                                      |
| SEC-03 No public sign-up                | Part    | Off locally. Set it on each hosted project.                                                                |
| SEC-04 Second factor for data           | Done    | Enforced in the database.                                                                                  |
| SEC-05 Private bucket                   | Done    | Database and end-to-end tests.                                                                             |
| SEC-06 Secret key, gitleaks             | Done    | Full history scanned, nothing found.                                                                       |
| SEC-07 Own role                         | Done    | Database tests.                                                                                            |
| SEC-08 Narrow writes                    | Done    | Database tests.                                                                                            |
| SEC-09 Passwords, Turnstile             | Part    | Set on each hosted project. Leaked-password checks need a paid plan.                                       |
| SEC-10 Headers                          | Done    | End-to-end tests run with the real headers and fail on any violation.                                      |
| SEC-11 Upload limits                    | Done    | Set on the bucket.                                                                                         |
| SEC-12 Append-only audit                | Done    | Database tests.                                                                                            |
| SEC-13 Sessions revoked                 | Done    | End-to-end test.                                                                                           |
| SEC-14 Backups                          | Part    | Scripts work and a local restore was exact. Needs a storage account, and a rehearsal from a hosted backup. |
| SEC-15 Account ownership                | Company | Two named owners and two-factor on every account.                                                          |
| SEC-16 SPF, DKIM, DMARC                 | Company | Needs DNS access. Steps are in the runbook.                                                                |
| SEC-17 Privacy notice                   | Part    | Drafted, not reviewed by a lawyer. Retention period to be agreed with the accountant.                      |

Supabase's security and performance advisors report nothing at warning level or above.

## Other requirements

| Area                         | Status  | Note                                                                                                                    |
| ---------------------------- | ------- | ----------------------------------------------------------------------------------------------------------------------- |
| Portal data within 2 seconds | Part    | Moving between screens takes 0.1 to 1 s on a slowed phone profile. A first visit with nothing cached takes about 2.6 s. |
| Browsers                     | Part    | Tested in Chromium only. Check Safari, Edge and Firefox.                                                                |
| Monitoring                   | Part    | Workflow written. Switch it on after deployment.                                                                        |
| Handover                     | Company | Name two people, and have each one deploy, restore and create an Owner.                                                 |

## Before go-live, in order

1. **Trademark opinion and final decision on the name.** Everything else spends money on it.
2. Make the GitHub repository private.
3. Open the accounts, follow the runbook and deploy to staging.
4. Confirm the milestone wording, tagline and staff list.
5. Publish the first ten products.
6. User testing by the office and two importers.
7. Legal review of the privacy notice and terms.
8. Move production to Supabase Pro, run the first backup and rehearse a restore from it.
9. Sign-off from the CEO.
