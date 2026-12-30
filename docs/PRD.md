# Black Rock India: Website, Customer Portal and Admin Panel

Product requirements and architecture guide for a Claude Code build

Version 1.0, 30 December 2026. Prepared for Sanjay B Pujara (CEO, Black Rock India) and Yash Thakker (build owner).

## Summary

Build this as two static web apps on Cloudflare with Supabase as the only backend. It costs nothing per month to launch and US$25 per month once real customers depend on it. With Claude Code doing the build, the public website can be live in the first week and the full platform in three to four weeks of part-time work.

The software is the smaller part of the risk. Three things decide whether this project succeeds:

- **Isolation between importers.** One importer must never see another importer's shipments, documents or invoices. This is enforced in the database and proven by automated tests, and it is the first thing built in the portal phase.
- **Staff keeping shipments current.** The portal shows what the office enters. If updating a shipment takes more than a minute, the portal will go stale and customers will go back to WhatsApp. The admin panel is designed around fast entry from a phone.
- **The brand name.** "BlackRock India" collides with one of the best-known financial brands in the world, which is active in India. This needs a trademark opinion before money is spent on the brand.

The CEO needs to decide three things before launch: the name question, the tagline, and who supplies product content. Everything else in this document is decided and ready to build.

## Decisions taken

| Area | Decision | Reason |
|---|---|---|
| Backend | Supabase only. No Firebase. | The data is relational (customer, shipment, container, document, invoice). Postgres row-level security gives tenant isolation that can be tested in SQL. Firebase file storage now needs a billing account on the pay-as-you-go plan. |
| Hosting | Cloudflare static hosting for both apps. | Static asset requests are free and unlimited, and commercial use is allowed. Vercel's free Hobby plan is restricted to non-commercial use, so it cannot host a company site. |
| App shape | Two static apps in one repository: an Astro website on `www` and a React portal on a `portal` subdomain. No server runtime of our own. | Nothing to patch or scale. The portal sits on its own origin, so scripts on the marketing site can never touch a logged-in session. All privileged logic runs inside Supabase. |
| Tracking | Staff-entered milestones are the source of truth. Live vessel position is a link out by IMO number in version 1. | Black Rock India is the shipper and already holds the vessel name, ETD and ETA. A MarineTraffic-style API is a paid product with no general free tier. |
| Login | Email address is the login ID. Staff send an invite and the customer sets the password. No public sign-up. Staff accounts need an authenticator app. | Staff should never know a customer's password. Shipping documents are commercially sensitive. |
| Portal menu | All ten requested menu items are kept, as different views over one shipment record. | The customer gets the navigation that was asked for, and the build cost stays low because there is one data model behind it. |
| Invoices and payments | Upload the invoice PDF from the accounting system and record its amounts. Record payments received. No invoice generator and no online payment in version 1. | Export invoices have statutory formats and belong in the accounting system. Trade payments move by LC and bank transfer, not by card. |
| Notifications | In-app and email at launch. One-tap "share on WhatsApp" for staff. WhatsApp Business API in phase 2. SMS dropped. | Email and in-app are free. The WhatsApp API needs Meta business verification and charges per message. SMS to overseas buyers is costly and adds nothing over WhatsApp. |
| Product catalogue | About 40 product pages kept as content files in the repository. No content management system in version 1. | Product data changes rarely. A CMS is a second admin panel to build and secure. |
| Brand | Write the name as three words, "Black Rock India". Tagline: "Solid Strength. Reliable Supply." Take a trademark opinion before launch spend. | Covers both minerals and agriculture with a one-word change to the existing lockup. Reduces confusion with BlackRock, Inc. |
| Theme | Light, editorial, nature-led: serif display type with italic accents, soft gradient surfaces, large numerals, mineral and produce photography. | Follows the reference shared (the new devx labs look) and suits a company that sells things taken from the earth. |
| Supabase plan | Free plan through build and user testing. Pro plan (US$25 per month) from go-live. | The Free plan pauses inactive projects and has no automatic backups. Both are acceptable in testing and neither is acceptable once importers rely on the portal. |

## Critical analysis of the brief

### What the brief gets right

- **Staff feed the data.** "We will feed data for the specific importer" is the correct model for an exporter. It needs no paid integrations and it works for bulk vessels, containers and trucks alike.
- **A private login per importer with document access.** This is the main value of the platform. Importers chase documents (draft B/L, invoice, packing list, certificates) more than they chase vessel positions.
- **A separate admin panel with permissions and audit logs.** Correct, and required for the security model below.
- **Two divisions on one site.** Minerals and agriculture have different buyers and different specifications. The site structure keeps them apart under one brand.

### Gaps and risks

**The name.** BlackRock, Inc. is the world's largest asset manager. It has more than 5,500 employees in India and runs the JioBlackRock joint venture with Jio Financial Services. It also publishes fraud warnings about third parties using its name. A trading company called "BlackRock India" at black-rock-india.com should expect three kinds of friction: a trademark or domain complaint, questions from banks and buyers' compliance teams during LC and payment processing, and email filters that treat the domain as an impersonation attempt. This is a business risk flagged by a non-lawyer, and it needs a written opinion from an Indian trademark attorney. Until that opinion arrives:

- Write the name as "Black Rock India" (three words, as the logo already does) and never as "BlackRock".
- Keep the company name, domain and logo in one configuration file so that a rename takes an hour and not a rebuild.
- Add a footer line stating that the company is an independent minerals and agri commodities trader and is not affiliated with BlackRock, Inc.

**"Live tracking" means two different things.** The MarineTraffic link in the brief suggests a live map inside the portal. The brief also says staff will feed the data. These are compatible if the roles are clear: the portal shows the milestones, ETA, quantity and vessel that staff enter, and it links out to a public tracking page for the live position. A vessel-position feed inside the portal is a phase 2 option and is not needed for launch.

**The menu uses freight forwarder vocabulary.** "Bill of Entry" and "OOC" (out of charge) are import-side customs terms. For an export from India the equivalents are the Shipping Bill and the LEO (let export order). Because the company also trades imported coal, gypsum and rock phosphate, both directions occur. Each shipment therefore carries a direction (export or import), and the Customs view shows the fields for that direction.

**Bulk cargo and container cargo need different fields.** Coal, salt, bauxite and gypsum usually move as bulk on a named vessel, with quantity in metric tonnes and no container numbers. Spices, ghee, produce and tiles move in containers with container and seal numbers. The data model supports both modes. A single 50,000 tonne coal shipment can involve thousands of truck trips to the port, so truck-level entry is optional and a cumulative "quantity moved to port" figure is offered for bulk cargo.

**Passwords created by staff.** The brief asks for staff to create the login ID and password. If staff choose the password, staff know the password, and it will be shared on WhatsApp. The invite flow gives the same result (the office controls who gets access) without anyone in the office ever holding a customer's password.

**"Generate invoices" and "payment management".** An invoice generator inside the portal would duplicate the accounting system and must be kept compliant with GST and export rules. Version 1 records and displays invoices and payments and stores the PDFs. Online payment is out of scope.

**Free plans have limits that matter in production.** Supabase's Free plan includes 500 MB of database, 1 GB of file storage and 50,000 monthly users, which is enough capacity. The two limits that matter are that Free projects pause after a week of low activity and that automatic backups are not included. At an estimated 10 MB of documents per shipment, 1 GB of file storage also fills up after roughly 100 shipments. The plan in this document starts free and names the point at which US$25 per month becomes the right call.

**Adoption is a larger risk than technology.** The portal is only as current as the last staff update. The admin panel includes a "stale shipments" list (in transit, no update for five days) and one-tap milestone updates so that the office can keep up from a phone at the port.

**Ownership of accounts.** The domain, Cloudflare, Supabase, Resend and GitHub accounts must be registered to a company mailbox with two owners and two-factor authentication, and must not sit under one person's personal login. This is a launch requirement.

### What to borrow from the reference site

hindexports.com is a useful reference for structure. Worth borrowing: products presented by grade with specification tables, packing options stated per product, a credentials strip (IEC, GST, FIEO and similar), a "Get a quote" action on every product, and a floating WhatsApp button. The reference site has no customer login or tracking, so the portal is a point of difference. One caution from it: the site states "15+ countries" in one place and lists far more markets in another. Black Rock India should publish only figures it can evidence.

## Product overview

### Goals

- Present Black Rock India as a credible exporter of minerals and agricultural products, and turn visitors into qualified enquiries.
- Give every importer a private login to follow their shipments, see ETA, quantity and vessel, and download their shipping documents at any hour.
- Give the office one place to enter shipment data once, in place of repeating it across calls, emails and WhatsApp.
- Keep monthly running cost at or near zero without weakening security.

### Out of scope for version 1

- Online ordering, price lists or a shopping cart.
- Online payment collection.
- Invoice generation and accounting.
- Automatic data feeds from shipping lines, ports or customs systems.
- A native mobile app. The portal is a responsive web app that works on phones.
- Languages other than English.

### Users

| User | Who they are | What they need |
|---|---|---|
| Visitor | Overseas buyer or procurement agent researching suppliers | Product grades and specifications, proof of credibility, a fast way to ask for a quote |
| Customer user | Staff of an importer: purchase, logistics or accounts. Several users per importer | Shipment status and ETA, documents, invoices and outstanding amounts, a way to raise a query |
| Operations staff | Black Rock India office and port team | Create shipments, update milestones, upload documents, answer queries |
| Accounts staff | Black Rock India accounts | Record invoices and payments, see outstanding amounts by customer |
| Owner | CEO and one deputy | Everything above, plus staff accounts, permissions, settings and the audit log |

### Success measures

These are proposed targets, to be confirmed after one month of baseline data.

| Measure | Target |
|---|---|
| Active customers logging in at least once a month | 80% |
| Documents uploaded to the portal within 24 hours of issue | 90% |
| Shipments in transit with no update for five days | Fewer than 5% |
| "Where is my shipment" calls and messages | Halved within three months of launch |
| Cross-customer data exposure incidents | Zero |
| Qualified website enquiries per month | Baseline in month one, then grow |

## Scope by release

| Release | Contents |
|---|---|
| Version 1 (launch) | Public website with both divisions and about 40 product pages. Customer portal with all ten menu items. Admin panel. Email and in-app notifications. Security controls and backups. |
| Phase 2 (after one month of live use) | WhatsApp Business API notifications. CSV import for containers and truck trips. Customer statement download. Vessel position stored in the portal from a free AIS feed. Bulk document download per shipment. |
| Later, if needed | Product editor in the admin panel. More languages. Market pages by country. Installable app shell for staff phones. |

## Public website

### Site map

| Page | Purpose | Key content |
|---|---|---|
| Home | State what the company trades and prove credibility in one screen | Headline and tagline, the two divisions, headline numbers (trading since 2012, products, countries served, tonnes shipped), featured products, credentials strip, portal teaser, enquiry action |
| About | Company story and leadership | Experience from 2012 to date shown as a timeline, key person Sanjay B Pujara (CEO), sourcing network, registrations |
| Minerals and Energy | Division landing page | Product cards for the twelve mineral lines, typical packing and loading ports |
| Agriculture | Division landing page | Categories: fresh produce, grains and flours, spices and seeds, oilseeds, cotton, dairy |
| Product page (about 40) | Answer a buyer's first questions without a call | Origins and grades, specification table, packing options, minimum order, loading port, "Request a quote" with the product pre-filled |
| Quality and Logistics | Show how an order is handled | Inspection and sampling, packing, ports, documentation, how tracking works in the portal |
| Customer Portal | Explain the portal to prospects and give customers the login link | Feature tour with screenshots, "Customer login" button |
| Contact | Enquiry form and contact details | Form, phone numbers, email, office address, map, WhatsApp link |
| Privacy and Terms | Legal pages | Privacy notice, website terms, non-affiliation statement |

The header carries Products, About, Quality and Logistics, Contact and a "Customer login" button. A floating WhatsApp button opens a chat with a pre-filled message.

### Product catalogue

**Minerals and Energy**

| Product | Variants from the brief |
|---|---|
| Coal | Indian domestic, US, Russian, African, Indonesian |
| Stone chips (aggregates) | Sizes to be supplied |
| Salt | Raw and washed, industrial and edible |
| Bentonite | Raw and processed |
| Bauxite | PG grade and non-PG grade |
| Kaolin clay | Raw and processed |
| Silica sand | Raw and processed |
| Gypsum | Indian and imported |
| Rock phosphate | Indian and imported |
| Ball clay | Indian |
| Feldspar | Indian |
| Ceramics, marble and tiles | From Gujarat and Rajasthan |

**Agriculture**

| Category | Products from the brief |
|---|---|
| Fresh produce | Pomegranate, mango, lemon, onion, potato, drumstick, garlic, ginger |
| Grains and flours | Wheat, green millets, corn (maize), all types of flour |
| Spices and seeds | Turmeric (whole and powder), cumin, fennel, coriander, sesame (black and white), fenugreek, mustard, ajwain (carom), red chilli |
| Oilseeds and nuts | Groundnuts |
| Fibre | Cotton, raw and processed |
| Dairy | Pure cow ghee, buffalo ghee, butter |

One item in the brief reads "whole mill" and needs clarifying before it is published.

Each product is one content file with typed fields: name, division, category, summary, origins, a list of grades each with specification rows (parameter, value, test method), packing options, minimum order quantity, loading ports, HS code, photographs and search metadata. Typed fields mean a missing specification fails the build and never reaches the live site as an empty table.

### Website requirements

| ID | Requirement |
|---|---|
| WEB-01 | Every product page has a "Request a quote" action that opens the enquiry form with the product pre-selected. |
| WEB-02 | The enquiry form collects name, company, country, email, phone or WhatsApp number, products, quantity and unit, destination port and message. It is protected by Cloudflare Turnstile and a hidden honeypot field. |
| WEB-03 | A submitted enquiry is stored in the database, emailed to the office mailbox, acknowledged to the buyer by email, and shown in the admin panel's Enquiries inbox. |
| WEB-04 | Pages are statically generated. Largest contentful paint is under 2.5 seconds on a 4G phone. Images are served as WebP or AVIF at responsive sizes. |
| WEB-05 | Each page has a unique title and description, Open Graph image, canonical URL and structured data (Organization on every page, Product on product pages). A sitemap and robots file are generated at build time. |
| WEB-06 | Contact details appear in the footer of every page: Admin@black-rock-india.com, +91 98259 50553, +91 92380 60881, and Office No 02, BAZ-1, First Floor, Adipur, Gandhidham, Gujarat 370205, India. |
| WEB-07 | The site shows only registrations and certificates the company holds (for example IEC and GST, and where held FIEO, APEDA, Spices Board and FSSAI), and only figures it can evidence. |
| WEB-08 | The site meets WCAG 2.1 AA for contrast, keyboard use and image alternative text. |
| WEB-09 | Analytics use Cloudflare Web Analytics, which is free and does not set cookies. No advertising or tracking scripts. |

## Customer portal

All ten menu items from the brief are included. Items 2 to 7 are views over the same shipment record, so staff enter each fact once.

| Menu item | What the customer sees |
|---|---|
| Dashboard | Counts of total shipments, in transit, completed and documents pending. Arrivals due in the next 14 days. The most recent shipment with a progress bar. Outstanding amount by currency. Unread notifications. Quick access tiles for Track Shipment, My Documents, Invoices and Support. |
| Shipment Tracking | A searchable list (by reference, B/L number, container number or vessel) with status filters. The shipment page shows product, quantity, route and Incoterm, a milestone timeline with planned and actual dates, current ETD and ETA with the history of changes and the reason for each delay, the vessel card, and the container list. |
| My Bookings | Every order and booking, past and upcoming: contract or PO reference, booking number, shipping line, product, quantity, booking date and status. |
| Documents Centre | All documents across shipments, filtered by type, shipment or date. Download. Upload of customer-side documents such as an LC copy or import permit. Approve or request a correction on draft documents such as a draft B/L. |
| Customs Clearance | For exports: Shipping Bill number and date, and LEO date. For imports handled by Black Rock India: Bill of Entry number and date, duty status and out-of-charge date. Linked customs documents. |
| Transportation | Inland legs for each shipment: transporter, truck number, LR number and date with the LR copy, origin and destination, dispatch and delivery times. For bulk cargo, cumulative quantity moved to port against the order quantity. |
| Vessel Information | One table of active shipments showing vessel name, IMO number, voyage, load and discharge ports, ETD, ETA, actual sailing and arrival dates, and a link to the vessel's live position. |
| Accounts and Invoices | Invoices with number, date, shipment, currency, amount, due date and status. Payments received with receipts. Total outstanding by currency. |
| Notifications | A feed of shipment updates and document alerts with read and unread state, and email preferences by category. |
| Help and Support | Raise a query against a specific shipment with a category (documents, delay, quality, payment, other), follow the reply thread, and see office contact details. |

### Portal requirements

| ID | Requirement |
|---|---|
| POR-01 | A customer user sees only records belonging to their own company. This is enforced by database policies. Hiding items in the screen is never the control. |
| POR-02 | An importer can have several users. All of them see the same company data. |
| POR-03 | A shipment in "Draft" status is invisible to customers. Staff publish it when the booking is confirmed. |
| POR-04 | Every ETA or ETD change is stored with the old value, new value, reason and time, and the history is visible to the customer. |
| POR-05 | Documents are downloaded through short-lived links (60 seconds). Each download is logged with user and time. |
| POR-06 | A draft document can be approved or returned with a correction note. The decision, user and time are recorded and staff are notified. |
| POR-07 | The portal works on a phone at 360 px width. Tables collapse to cards. |
| POR-08 | First login forces the user to set their own password. "Forgot password" works by email without staff involvement. |
| POR-09 | A user who is deactivated by staff loses access at once, including any open session. |
| POR-10 | Empty states explain what will appear and when, for example "Documents appear here once your shipment is booked." |

## Admin panel

| Module | Functions |
|---|---|
| Overview | Arrivals due this week, stale shipments (in transit with no update for five days), documents waiting for customer approval, overdue invoices, open queries, new website enquiries. |
| Customers and users | Create a customer company. Add users by invite. Deactivate or re-invite a user. See last login. View customer-wise shipment history. |
| Shipments | Create and edit a shipment in one form with sections for booking, cargo, vessel, containers, customs and transport. Duplicate an earlier shipment to save typing. Publish or hold. |
| Milestones | Mark a milestone done with one tap (time defaults to now), add a remark, choose whether to notify the customer. Revise ETA or ETD with a reason. |
| Documents | Upload several files at once against a shipment, tag each with a type, mark draft or final, control customer visibility, replace a version, see approval status and download history. |
| Invoices and payments | Record an invoice with its PDF. Record a payment against an invoice with its receipt. See outstanding by customer and currency. |
| Support desk | Inbox of customer queries. Reply, assign, close. |
| Enquiries | Website leads with status (new, contacted, quoted, won, lost) and a "convert to customer" action. |
| Notification log | What was sent, to whom, by which channel, and whether it was delivered. Resend. |
| Settings (Owner only) | Staff accounts and roles, milestone templates, document types, email templates, company profile. |
| Audit log (Owner only) | Who changed what and when, with before and after values. Read-only. |

### Admin requirements

| ID | Requirement |
|---|---|
| ADM-01 | Staff sign in with email, password and a six-digit code from an authenticator app. Without the second factor, no customer data is readable. |
| ADM-02 | A milestone update takes at most three taps from the shipment page on a phone. |
| ADM-03 | A new customer user is created by invite. Staff never see or set the user's long-term password. Where a customer cannot receive email, staff can issue a one-time temporary password that must be changed at first login. |
| ADM-04 | Every create, update and delete on business tables is written to the audit log automatically by the database. |
| ADM-05 | Internal notes, supplier names and costs are stored in staff-only tables and can never be returned to a customer session. |
| ADM-06 | After any milestone or document update, staff can tap "Share on WhatsApp" to open WhatsApp with a pre-written message and portal link for that customer. This uses a standard WhatsApp link and has no cost. |
| ADM-07 | Staff can preview the portal exactly as a chosen customer sees it, in read-only mode. The preview is recorded in the audit log. |

## Roles and permissions

| Capability | Owner | Operations | Accounts | Customer user |
|---|---|---|---|---|
| View own company's shipments and documents | n/a | n/a | n/a | Yes |
| View all customers and shipments | Yes | Yes | Yes | No |
| Create and edit shipments, milestones, vessel, containers, transport | Yes | Yes | No | No |
| Upload and manage documents | Yes | Yes | Invoices and receipts only | Upload to own shipment only |
| Approve or return draft documents | No | No | No | Yes |
| Record invoices and payments | Yes | No | Yes | No |
| View invoices and payments | Yes | Yes | Yes | Own company only |
| Create customers and invite customer users | Yes | Yes | No | No |
| Reply to queries | Yes | Yes | Yes | Own queries only |
| Manage staff accounts, roles and settings | Yes | No | No | No |
| View the audit log | Yes | No | No | No |

## Shipment model

### Core fields

A shipment reference follows the format in the sample screen: BRI-2026-00125. Each shipment has a direction (export or import), a mode (bulk vessel, container, or road and rail only) and a status.

| Status | Meaning |
|---|---|
| Draft | Being prepared by staff. Not visible to the customer. |
| Booked | Order confirmed and booking in place. |
| At origin | Cargo moving to port, stuffing or loading in progress. |
| In transit | Vessel has sailed. |
| Arrived | Vessel has arrived at the discharge port. |
| Completed | Discharged or delivered and documents closed. |
| On hold | Paused, with a reason shown to the customer. |
| Cancelled | Cancelled, with a reason. |

### Default milestone templates

Templates are editable by the Owner. The office should confirm the order and wording before launch.

| Export, bulk vessel | Export, containers | Import into India |
|---|---|---|
| Order confirmed | Order confirmed | Vessel sailed from load port |
| Cargo dispatch to port started | Booking confirmed with shipping line | Arrived at Indian port |
| Cargo ready at port | Empty containers collected | Bill of Entry filed |
| Vessel nominated | Stuffing completed | Duty paid |
| Shipping Bill filed | Containers gated in at port | Out of charge granted |
| Vessel berthed | Shipping Bill filed | Discharge completed |
| LEO granted | LEO granted | Dispatch to buyer started |
| Loading completed | Loaded on vessel | Delivered |
| Vessel sailed | Vessel sailed |  |
| B/L issued | B/L issued |  |
| Arrived at discharge port | Arrived at discharge port |  |
| Discharge completed | Delivered |  |

The progress bar on the dashboard is the share of customer-visible milestones completed.

### Document types

Proforma invoice, sales contract, commercial invoice, packing list, bill of lading (draft and final), certificate of origin, phytosanitary certificate, fumigation certificate, quality or analysis certificate, weight or draft survey report, insurance certificate, Shipping Bill copy, Bill of Entry copy, LR copy, payment receipt, customer upload (LC copy, import permit), other.

Allowed file types are PDF, JPG and PNG, with a 10 MB limit per file.

## Notifications

| Event | Recipient | In-app | Email |
|---|---|---|---|
| Account invite | New user | No | Yes |
| Booking confirmed (shipment published) | Customer users | Yes | Yes |
| Key milestone reached (sailed, arrived, discharged or delivered) | Customer users | Yes | Yes |
| Other milestone reached | Customer users | Yes | No |
| ETA or ETD changed | Customer users | Yes | Yes |
| Document uploaded or waiting for approval | Customer users | Yes | Yes |
| Document approved or returned | Operations staff | Yes | Yes |
| Invoice recorded, payment recorded | Customer users | Yes | Yes |
| Invoice overdue by seven days | Customer users and Accounts staff | Yes | Yes |
| Reply on a query | The other party | Yes | Yes |
| New website enquiry | Office mailbox | Yes | Yes |

Rules:

- Events for the same shipment within 15 minutes are combined into one email, so a burst of uploads does not send ten messages.
- Emails carry a summary and a link to the portal. They never contain bank details or document attachments. Every email footer states that Black Rock India does not announce bank detail changes by email. Payment redirection fraud by fake email is common in trade, and this rule protects customers from it.
- Emails go into an outbox table and are sent by a background function with retries. Resend's free plan allows 100 emails a day and 3,000 a month. The admin overview warns at 80 in a day.
- Phase 2 adds WhatsApp Business API templates for the same events. Meta charges per delivered message at a rate set by the recipient's country (₹0.115 per utility message to Indian numbers at the time of writing), so the cost depends on where the importers are.

## Vessel and container tracking

| Stage | What is built | Cost |
|---|---|---|
| Version 1 | Staff enter vessel name, IMO number, voyage, ETD and ETA. The portal shows these with the milestone timeline and a "View live position" link that opens the vessel's public tracking page by IMO number in a new tab. For containers, a link opens the shipping line's own tracking page for that container or B/L number. | Zero |
| Phase 2, optional | A scheduled job listens to a free AIS feed (AISStream) for the vessels on active shipments and stores the last known position, shown on a small map in the portal. | Zero, with limits |
| Not planned | MarineTraffic or similar commercial APIs. | Paid, priced by sales quote |

The IMO number is the right key because it stays with the ship when the name changes. Free AIS feeds are best-effort and rely mainly on coastal receivers, so a vessel in mid-ocean may show no recent position. The staff-entered ETA remains the figure customers should rely on.

## Data model

All tables live in Postgres on Supabase. Every table has row-level security switched on with no access by default.

| Table | Purpose | Customer access |
|---|---|---|
| `customers` | Importer companies: name, country, address, status | Read own row |
| `profiles` | One row per login: name, phone, role (owner, operations, accounts, customer), customer link, active flag | Read own row, edit own name and phone only |
| `shipments` | Reference, customer, direction, mode, status, product, grade, quantity and unit, Incoterm, contract and booking details, ports, vessel name, IMO, voyage, ETD, ETA, actual dates, B/L number, date and quantity, customs fields | Read own, published only |
| `shipment_internal` | Staff-only notes, supplier and cost fields | None |
| `eta_revisions` | Old value, new value, reason, changed by, time | Read own |
| `milestones` | Shipment, code, label, planned and actual time, remark, customer-visible flag | Read own, visible only |
| `containers` | Shipment, container number, size and type, seal number, weights | Read own |
| `transport_legs` | Shipment, transporter, truck number, LR number and date, route, dispatch and delivery, quantity | Read own |
| `documents` | Shipment, type, title, storage path, version, status (draft, awaiting approval, approved, correction requested, final), customer-visible flag, uploader | Read own, visible only. Approval through a database function |
| `document_access_log` | Document, user, time, IP address | None |
| `invoices` | Customer, shipment, number, type, date, currency, amount, due date, status, linked PDF | Read own |
| `payments` | Invoice, date, amount, currency, mode, bank reference, linked receipt | Read own |
| `tickets`, `ticket_messages` | Customer queries and reply threads | Read own, create own |
| `notifications` | Per-user feed items with read state | Read own, mark read |
| `email_outbox` | Queued emails with status and retry count | None |
| `enquiries` | Website leads | None |
| `milestone_templates`, `document_types` | Settings | Read |
| `audit_log` | Actor, action, table, record, before and after values, time. Append-only | None |

Row-level security works on rows and cannot hide individual columns. For that reason any field customers must not see lives in a separate staff-only table (`shipment_internal`), and views are created with `security_invoker` so that they respect the same policies.

## Security requirements

| ID | Requirement |
|---|---|
| SEC-01 | Row-level security is enabled on every table in the same migration that creates it. The default is no access. Policies grant customers read access only where the row's customer matches their own profile. |
| SEC-02 | An automated test suite (pgTAP) signs in as customer A and proves that every table and the storage bucket return nothing belonging to customer B, and that an anonymous visitor gets nothing at all. The suite runs on every commit and blocks deployment when it fails. |
| SEC-03 | Public sign-up is switched off. Accounts are created only by staff through a server-side function. |
| SEC-04 | Staff must enrol an authenticator app. Staff policies require a second-factor session (assurance level `aal2`), so a stolen staff password alone is not enough to read any data. |
| SEC-05 | The document bucket is private and has no customer read policy. Downloads go through the `get-document-url` function, which checks the caller's rights, writes the access log and returns a link valid for 60 seconds. |
| SEC-06 | The Supabase secret key exists only in Edge Function secrets and CI secrets. Front-end code uses the publishable key. A secret scanner (gitleaks) runs in CI. |
| SEC-07 | A user cannot change their own role or customer link. This is covered by a test. |
| SEC-08 | Customers have no direct write access to business tables. Their few write actions (raise a query, reply, mark a notification read, approve or return a document, upload to their own shipment) go through narrowly scoped policies or checked database functions. |
| SEC-09 | Passwords are at least 10 characters. Login and the enquiry form are protected by Cloudflare Turnstile. Supabase's built-in rate limits stay on. Leaked-password checking is enabled if the plan includes it. |
| SEC-10 | Both apps send security headers: a strict Content Security Policy, HSTS, no framing by other sites, and a restrictive referrer policy. The portal origin loads no third-party scripts. |
| SEC-11 | Uploads are limited to PDF, JPG and PNG up to 10 MB, enforced by the bucket configuration. |
| SEC-12 | Database triggers write every change on business tables to an append-only audit log. No role can update or delete audit rows through the API. |
| SEC-13 | Deactivating a user revokes their sessions at once. |
| SEC-14 | Backups: a nightly database dump and a weekly copy of the document bucket go to storage with a different provider. A restore is rehearsed before go-live and every quarter. |
| SEC-15 | Domain, Cloudflare, Supabase, Resend and GitHub accounts belong to a company mailbox, have two named owners, and use two-factor authentication. |
| SEC-16 | The sending domain has SPF, DKIM and a DMARC policy so that customers' mail servers accept notification emails and reject forgeries. |
| SEC-17 | A privacy notice explains what personal data is held (names, emails, phone numbers of customer staff) and why. A document retention period is agreed with the company's accountant before launch. |

## Architecture

### Stack

| Layer | Choice | Notes |
|---|---|---|
| Public website | Astro, static output, Tailwind CSS | Product pages generated from typed content files. Served from `www.black-rock-india.com`. |
| Portal and admin | React, TypeScript, Vite, TanStack Router and Query, Tailwind CSS, shadcn/ui, React Hook Form, Zod | A single-page app with customer routes and staff routes. Staff routes load separately. Served from `portal.black-rock-india.com`. |
| Database, auth, files, server logic | Supabase: Postgres with row-level security, Auth, Storage, Edge Functions | The only backend. |
| Hosting, DNS, bot protection, analytics | Cloudflare: static hosting, DNS, Turnstile, Web Analytics | Both apps deploy from the same repository. |
| Email | Resend, used as the custom SMTP sender for Supabase Auth and by API for notifications | Supabase's built-in mailer is capped at two emails an hour and delivers only to project team addresses, so a custom sender is required. |
| Source control and CI | GitHub and GitHub Actions | Lint, type check, tests, deploy, nightly backup. |
| Error tracking | Sentry free plan on the portal | Optional. |
| Tests | Vitest (units), Playwright (end to end), pgTAP (database policies) |  |

Version numbers are deliberately left out. Claude Code should install the current stable release of each tool and read its current documentation first.

### How a request flows

1. A visitor's browser loads the website as static files from Cloudflare. The enquiry form posts to the `submit-enquiry` Edge Function, which verifies the Turnstile token, stores the lead and queues the emails.
2. A customer or staff member loads the portal as static files from Cloudflare and signs in through Supabase Auth. Staff complete the authenticator step.
3. The portal reads and writes through Supabase's data API using the signed-in user's token. Postgres policies decide, row by row, what that user can see or change.
4. Staff upload documents straight to the private bucket. Every download calls `get-document-url`.
5. Database triggers write the audit log and queue notifications. A scheduled function sends queued emails through Resend.
6. A nightly GitHub Action dumps the database and copies new files to separate storage.

### Edge Functions

| Function | Caller | Job |
|---|---|---|
| `submit-enquiry` | Public | Verify Turnstile, validate, rate-limit by IP, insert the enquiry, queue emails |
| `admin-create-user` | Owner, Operations | Create the login and profile, send the invite, or issue a one-time temporary password |
| `admin-set-user-status` | Owner, Operations | Deactivate or reactivate a user and revoke sessions |
| `get-document-url` | Any signed-in user | Check access, log the download, return a 60-second signed link |
| `send-notifications` | Scheduler | Combine and send queued emails, record delivery status, retry failures |

### Repository layout

```
black-rock-india/
  CLAUDE.md                working rules for Claude Code
  docs/PRD.md              this document
  docs/RUNBOOK.md          how to operate, back up and restore
  apps/site/               Astro website (www)
  apps/portal/             React portal and admin (portal.)
  packages/brand/          design tokens, Tailwind preset, logo, company config
  supabase/migrations/     schema, policies, triggers
  supabase/functions/      Edge Functions
  supabase/tests/          pgTAP isolation tests
  supabase/seed.sql        two demo customers for testing
  e2e/                     Playwright tests
  .github/workflows/       CI, deploy, nightly backup
```

### Environments

| Environment | Database | Web addresses | Use |
|---|---|---|---|
| Local | Supabase CLI on the developer's machine | localhost | Daily development and tests |
| Staging | Supabase project on the Free plan | Cloudflare preview addresses | User testing with demo data only |
| Production | Separate Supabase project | `www` and `portal` subdomains | Live |

Keep staging and production in separate Supabase organisations, so that moving production to the Pro plan does not start charges for staging.

### If a single Next.js app is preferred

The same data model, policies and functions work unchanged behind a Next.js app. The trade-off is hosting: Vercel's free plan does not allow commercial use, and server rendering on Cloudflare's free plan is limited to 10 ms of CPU time per request. Choose that route only with a paid host.

## Free plans, limits and cost

| Service | Free allowance | Limit to watch | Paid step |
|---|---|---|---|
| Cloudflare | Static asset requests free and unlimited. 500 builds a month. | None at this scale. | None expected. |
| Supabase | 500 MB database, 1 GB file storage, 5 GB egress, 50,000 monthly users, two active projects. | Projects pause after a week of low activity. No automatic backups. 1 GB of files. | Pro at US$25 a month: 8 GB database, 100 GB files, daily backups kept seven days, no pausing. |
| Resend | 3,000 emails a month, 100 a day. | The daily cap. | Pro at US$20 a month for 50,000 emails. |
| GitHub | Private repository and Actions on the free plan. | Monthly Actions minutes. | None expected. |
| Domain | Not free. | Renewal. | Typically US$10 to 15 a year for a .com. |

**Running cost:** nothing per month through build and user testing, then US$25 a month once production moves to Supabase Pro. The move to Pro is recommended at go-live. If the company wants to stay on the Free plan for longer, these safeguards are mandatory and are part of phase 4:

- A scheduled job that makes a real database query every two days, so a quiet holiday week cannot pause the project.
- The nightly database dump and weekly file copy in SEC-14.
- An alert in the admin overview when file storage passes 70% of the plan allowance.

## Design system

The reference shared is light and editorial: soft gradient surfaces, a serif display face with italic accents, large numerals, rounded cards, a palette of bright colours each paired with a deep shade, and nature photography. The Black Rock India theme applies the same ideas to minerals and produce.

| Token | Value | Use |
|---|---|---|
| Basalt | `#15171A` | Main text, logo, primary buttons |
| Slate | `#5B6068` | Secondary text |
| Paper | `#FBFAF7` | Page background |
| Hairline | `#E7E4DD` | Card and table borders |
| Ember, with tint and deep shade | `#C6682A`, `#F8E9DC`, `#5A2B0E` | Minerals and Energy division |
| Leaf, with tint and deep shade | `#3E8E58`, `#E3F1E6`, `#173D25` | Agriculture division, success states |
| Tide, with tint and deep shade | `#2F6BDB`, `#E2ECFD`, `#132E63` | Logistics, the portal, links, information states |
| Turmeric, with tint and deep shade | `#E0A21B`, `#FBF0D3`, `#5C4208` | Highlights, warning states |
| Danger | `#C4412F` | Errors, overdue |
| Display type | Instrument Serif, regular and italic | Page headlines, with one italic phrase per headline |
| Text and interface type | Geist | Body, navigation, forms, large numerals |
| Reference type | Geist Mono | Shipment references, container and B/L numbers |
| Radius | 20 px cards, 12 px inputs, full pill for badges |  |

Rules:

- Accent colours are for fills, icons, badges and large type. Body text is Basalt, or the deep shade when it sits on a tint. This keeps contrast at WCAG AA.
- Section backgrounds use a soft blend of two tints, for example Tide tint into Leaf tint.
- Photography shows the product itself at close range (a coal seam, salt crystals, cumin seed, a cut pomegranate) on a tinted background in the division colour. No generic stock images of handshakes or cargo ships.
- Statistics use large Geist numerals with a one-line caption, as in the reference.
- The logo's mountain mark is kept. It appears in Basalt on light backgrounds and white on dark. A vector file is needed. If none exists, the supplied JPEG is redrawn as SVG.
- The portal uses the same tokens at higher density. Status badges use one colour each across the product: Tide for in transit, Turmeric for pending, Leaf for completed, Danger for overdue or on hold.
- Fonts are self-hosted from the open-source packages. No calls to third-party font servers.
- Dark mode is not built in version 1.

Tagline: "Solid Strength. Reliable Supply." Supporting line for the home page: "Minerals and agri commodities from India to the world." An alternative if the CEO prefers a new line: "Rooted in the Earth. Delivered Worldwide."

## Non-functional requirements

| Area | Requirement |
|---|---|
| Availability | Target 99.5% a month for the portal. Static deploys need no maintenance windows. |
| Performance | Website pages under 2.5 seconds on a 4G phone. Portal screens show data within 2 seconds on the same connection. Lists are paginated at 25 rows. |
| Devices | Current Chrome, Safari, Edge and Firefox. Phones from 360 px wide. |
| Recovery | Lose at most 24 hours of data. Restore within four hours. Both are proven by the restore rehearsal. |
| Monitoring | Uptime check on both addresses with an email alert. Error tracking on the portal. Failed emails visible in the notification log. |
| Maintainability | TypeScript in strict mode, generated database types, schema changes only through migration files, a runbook that a new developer can follow. |
| Handover | Two people can deploy, restore a backup and create an Owner account. |

## Build plan for Claude Code

### Phases

| Phase | Working days | Deliverables | Exit check |
|---|---|---|---|
| 0. Setup | 1 to 2 | Accounts on a company mailbox, DNS on Cloudflare, repository scaffold, design tokens, company config, CI running | CI passes on an empty build. Both apps show a styled placeholder on Cloudflare preview addresses. |
| 1. Public website | 3 to 4 | All pages in the site map, product content schema with every product entered, enquiry form and function | WEB-01 to WEB-09 pass. Website live on `www`. |
| 2. Data and core portal | 5 to 6 | Schema, policies and isolation tests first. Then sign-in, invites and staff authenticator. Admin: customers, shipments, milestones, documents. Portal: Dashboard, Shipment Tracking, My Bookings, Documents Centre, Vessel Information, Customs, Transportation. | SEC-01 to SEC-08 pass. A demo importer can follow a demo shipment end to end on staging. |
| 3. Remaining modules | 3 to 4 | Invoices and payments, notifications and email, support desk, enquiries inbox, document approval, audit log viewer, notification log | Every menu item and admin module in this document works on staging. |
| 4. Hardening and launch | 2 to 3 | Security headers, end-to-end tests, backups and restore rehearsal, keep-alive job, error tracking, runbook, user testing with the office and two importers | All SEC requirements pass. Restore rehearsed. Sign-off from the CEO. |

### End-to-end tests that must pass before launch

- Staff create a customer and invite a user. The user sets a password, signs in and sees an empty dashboard.
- Staff create and publish a shipment. The customer sees it. A second customer does not.
- Staff upload a document. The customer downloads it. The second customer's attempt on the same file is refused.
- The customer returns a draft B/L with a note. Staff see the note and upload a corrected version.
- Staff change the ETA with a reason. The customer sees the new date, the history and a notification.
- A deactivated user is signed out and cannot sign in again.
- A staff member without the authenticator step cannot read any customer data.

### Prompts to give Claude Code

Use plan mode at the start of each phase, review the plan, then let it build. One phase per session keeps each session focused on a single set of requirements.

**Phase 0**

> Read CLAUDE.md and docs/PRD.md in full. Scaffold the repository exactly as in "Repository layout": a pnpm workspace with apps/site (Astro, static), apps/portal (Vite, React, TypeScript), packages/brand (design tokens from "Design system" as CSS variables and a Tailwind preset, plus company.ts holding name, tagline, domain and contact details), and a Supabase project folder. Add CI for lint, type check and tests. Check the current documentation for each tool before installing it. Build no features yet. Show me the plan before writing files.

**Phase 1**

> Build the public website described in "Public website". Define the product content schema first and create one content file for every product in the catalogue tables, with specification rows marked TODO where data is missing so the build lists what is outstanding. Build every page in the site map using the design tokens. Build the enquiry form and the submit-enquiry function. Verify WEB-01 to WEB-09 and report the result for each.

**Phase 2, part one**

> Create the database from "Data model" and "Security requirements" as migration files. Write the pgTAP isolation tests before the policies and make them fail first. Seed two demo customers with shipments, documents and invoices. Do not write any interface code until every isolation test passes. Then list each SEC requirement and how it is met.

**Phase 2, part two**

> Build sign-in, invite acceptance, password reset and staff authenticator enrolment. Build the admin modules for customers and users, shipments, milestones and documents, then the customer views for Dashboard, Shipment Tracking, My Bookings, Documents Centre, Vessel Information, Customs Clearance and Transportation. Meet POR-01 to POR-10 and ADM-01 to ADM-07. Design the admin screens for a phone first.

**Phase 3**

> Build invoices and payments, the notification feed, the email outbox and send-notifications function with the combining rule, the support desk, the enquiries inbox, document approval, the audit log viewer and the notification log. Add Playwright tests for the flows in "End-to-end tests that must pass before launch".

**Phase 4**

> Add security headers and a Content Security Policy to both apps. Add the nightly backup workflow, the keep-alive job, uptime checks and error tracking. Rehearse a restore into a fresh project and record the steps in docs/RUNBOOK.md. Run the Supabase security and performance advisors and fix every finding. Produce a launch checklist showing the status of every requirement ID in the PRD.

### Working rules for Claude Code

These rules are also supplied as a CLAUDE.md file for the repository root.

- Read docs/PRD.md before planning. Work one phase at a time and get the plan approved before writing code.
- Check the current official documentation for Supabase, Astro, Cloudflare and each library before using an API. Do not rely on memory for versions, key names or configuration formats.
- Every new table enables row-level security, defines its policies and adds isolation tests in the same change.
- Tables that customers can read hold only customer-safe columns. Staff-only data goes in staff-only tables. Views use `security_invoker`.
- The Supabase secret key appears only in Edge Function secrets and CI secrets. It is never committed and never shipped to a browser.
- Schema changes are made only through migration files. No edits in the Supabase dashboard on staging or production.
- A user can never change their own role or customer link.
- The portal origin loads no third-party scripts.
- Company name, tagline, domain and contact details come only from `packages/brand/company.ts`.
- Colours, type and radius come only from the design tokens.
- TypeScript strict mode, generated database types, and Zod validation on every form and function input.
- Tests pass before each commit. Commits are small and described plainly.
- Ask before any destructive action (dropping tables, deleting files, force pushing), before adding a paid service, and before adding a large dependency.
- Tools and MCP servers connect to local or staging only. Nothing automated holds write access to production data.
- Interface text is plain British English with no em dashes.

## Timeline

The estimate is 14 to 19 working days of Claude Code sessions, which is three to four weeks at three to four focused hours a day.

| Week | Work | Result |
|---|---|---|
| 1 | Phases 0 and 1 | Public website live |
| 2 | Phase 2 | Staff can create customers and shipments. A demo importer can sign in and see tracking and documents on staging. |
| 3 | Phase 3 | All ten portal menu items and all admin modules complete on staging |
| 4 | Phase 4 | Security tests passed, user testing done, go-live |

The estimate assumes the name decision does not change the domain mid-build and that product content arrives during week 1. Content is the most likely cause of delay: about 40 products need grades, specifications, packing details and photographs. Start with the ten products that sell most and publish the rest as they are ready.

## Inputs needed from the company

| Item | Needed for | Needed by |
|---|---|---|
| Trademark opinion and final decision on the name | Domain, logo, legal pages | Before launch spend |
| Confirmation of the tagline | Home page, logo lockup | Week 1 |
| Logo as a vector file (SVG, AI or PDF) | Every page | Week 1 |
| Product data for each product: grades, specifications, packing, minimum order, loading ports, photographs | Product pages | Top ten in week 1, rest by week 3 |
| Meaning of "whole mill" in the agriculture list | Product catalogue | Week 1 |
| Registrations and certificates to display, with numbers and scans | Credentials strip, About page | Week 1 |
| Headline figures the company can evidence (countries served, tonnes shipped, customers) | Home page | Week 1 |
| Company history since 2012, CEO profile and photograph | About page | Week 1 |
| Who holds the registrar login for black-rock-india.com and where the Admin@ mailbox is hosted | DNS, email sending | Phase 0 |
| Staff list with a role for each person (Owner, Operations, Accounts) | Admin accounts | Week 2 |
| Number of active importers, shipments per month and documents per shipment | Storage and plan sizing | Week 2 |
| Name of the accounting system that issues invoices | Invoice upload workflow | Week 3 |
| Whether importers' clearing agents need their own logins | Roles | Week 2 |
| Milestone wording and order for each shipment type | Tracking timeline | Week 2 |
| Two importers willing to test before launch | User testing | Week 4 |

## Risks

| Risk | Likelihood | Impact | Response |
|---|---|---|---|
| Trademark or domain challenge to the name | Medium | High | Attorney opinion before launch spend. Name and domain held in one config file. Non-affiliation line in the footer. |
| Staff do not keep shipments updated | High | High | One-tap updates, phone-first admin, stale shipment list, a named person responsible for daily updates. |
| A policy mistake exposes one customer's data to another | Low | Very high | Isolation tests on every commit, staff-only tables, document links issued only by a checked function, security advisor run before launch. |
| Free plan pause or data loss | Medium on Free, low on Pro | High | Move to Pro at go-live. Keep-alive and independent backups in either case. |
| Notification emails land in spam | Medium | Medium | SPF, DKIM and DMARC on a sending subdomain. Plain, short emails. Monitor the notification log. |
| Product content arrives late | High | Medium | Launch with the top ten products. Build fails on missing fields so gaps are visible. |
| One person holds all the knowledge | Medium | High | Company-owned accounts with two owners, runbook, all configuration in the repository. |

## Sources

- [Supabase pricing and plan limits](https://supabase.com/pricing)
- [Supabase: pausing of Free plan projects](https://supabase.com/docs/guides/platform/free-project-pausing)
- [Supabase Auth: custom SMTP and default email limits](https://supabase.com/docs/guides/auth/auth-smtp)
- [Vercel fair use guidelines: Hobby plan and commercial use](https://vercel.com/docs/limits/fair-use-guidelines)
- [Cloudflare Workers static assets: billing](https://developers.cloudflare.com/workers/static-assets/billing-and-limitations)
- [Cloudflare Workers limits](https://developers.cloudflare.com/workers/platform/limits)
- [Cloudflare Pages limits](https://developers.cloudflare.com/pages/platform/limits)
- [Firebase: Cloud Storage pricing plan changes](https://firebase.google.com/docs/storage/faqs-storage-changes-announced-sept-2024)
- [Resend: account quotas and limits](https://resend.com/docs/knowledge-base/account-quotas-and-limits)
- [Meta: pricing on the WhatsApp Business Platform](https://developers.facebook.com/docs/whatsapp/pricing)
- [Business Standard: WhatsApp Business pricing in India](https://www.business-standard.com/world-news/whatsapp-business-pricing-changes-from-today-what-indian-firms-should-know-126100100165_1.html)
- [AISStream: free AIS data stream](https://aisstream.io)
- [BlackRock in India](https://blackrock.com/corporate/about-us/blackrock-in-india)
- [BlackRock: scams and fraud notice](https://www.blackrock.com/corporate/compliance/scams-and-fraud)
- [Hind Exports, the reference site in the brief](https://www.hindexports.com/)
