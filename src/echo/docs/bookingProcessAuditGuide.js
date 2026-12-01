import contract from '../../lib/bookingJourneyContract.json' with {type:'json'};
const p=text=>({type:'paragraph',text});
const table=(headers,rows)=>({type:'table',headers,rows});
export const bookingProcessAuditGuideRoute='/admin/echo?tab=service-overview-operations-guide&guide=booking-process-audit';
export const bookingProcessAuditGuide={
 id:'booking-process-audit',title:'Booking — End-to-end Audit',reviewedOn:'2026-11-30',
 introduction:'Audit of the Booking page, Echo AI Smart Cart, request submission, and client/admin booking dashboards. Describes the implemented responsibilities, shared rules, payment boundaries, verification and remaining risks. This is a source and isolated-test audit; it does not certify production email delivery or a live customer transaction.',
 sections:[
 {id:'scope',title:'Scope and ownership',blocks:[
 p('A booking starts as one canonical event order. Public manual controls and Echo AI edit that order through EventOrderProvider. Booking Tree atoms define applicable questions, required fields, review and progress. Catalog and equipment identity come from the same catalog loader. A browser equipment cart is a selection adapter, not a second submission authority.'),
 table(['Surface','Responsibility','Authority'],[
 ['Booking page (/booking)','Personal information and event details; selecting date, time and venue.','Canonical order and account-owned profile fields.'],
 ['Services (/rentals) and 3D room (/room)','DJ/MC choices, rental equipment, quantities, references and setup.','Catalog IDs, Booking Tree gates and shared draft edits.'],
 ['Echo AI Smart Cart (/echo-ai)','Saved draft updates, concept map, atom review and submission.','Saved structured values; chat text alone never books an event.'],
 ['Client Booking (/dashboard/bookings)','Own request, history, quote decisions, deposit report, files and planning.','Owner-scoped API serializer and shared journey facts.'],
 ['Admin Booking (/admin/services)','Availability, quote prices and terms, revisions, client conversation.','Admin-authorized API transitions with revision checks.'],
 ['Transactions (/admin/transactions)','Record or correct actual manual payments; date and inventory confirmation.','Payment ledger and database concurrency controls.'],
 ]),
 {type:'links',items:[['Booking page','/booking'],['Echo AI Smart Cart','/echo-ai'],['Client bookings','/dashboard/bookings'],['Admin bookings','/admin/services'],['Transactions','/admin/transactions'],['Booking Data Atoms','/admin/echo?tab=service-overview-operations-guide&guide=booking-data-atoms']]},
 ]},
 {id:'draft',title:'Draft, AI and review',blocks:[
 p('The cart contains the concept map and Booking review, without an AI conversation. Review starts immediately. Editing and correction open the matching Booking field directly; submission depends on saved, complete and confirmed entries, not assistant availability or thinking state.'),
 p('Guest drafts remain in the browser until an explicit signup/submission handoff saves them to the authenticated client account. Pending attachments are uploaded before that account save. Only a confirmed account save clears the guest browser copy; booking submission follows afterwards. A failed migration preserves the guest copy; a failed submission preserves the account draft. Ordinary login never imports a guest draft. Successful booking email-code verification renews the email-bound handoff even if the original short-lived submission intent expired. Public booking/cart providers reset when account identity changes, so guest readiness cannot consume the signup handoff before account hydration. If an earlier handoff left a matching guest draft behind and the account draft is empty, Restore guest booking explicitly retries its confirmed migration. Signed-in drafts use the account draft ID and version. Manual and AI changes pass through the same field validation, service/equipment reconciliation and save path. A failed save must not be announced as completed. Ending an AI call returns its controls to idle. Legacy saved task labels remain readable. Deleting an account draft cannot delete a different replacement draft during a retry. Loading the rental catalog must not hide saved DJ preferences. Account details are imported from the authenticated profile; AI cannot change account identity or record payments.'),
 p('Review confirmation applies to the exact field value. Editing a field invalidates its old confirmation. Required details and every applicable entered atom must be reviewed before submitting. Selecting equipment does not reserve the event date. Venue selection must split the venue name from its street address, city and postal code.'),
 p('AI booking summaries are owner-scoped and use the dashboard serializer. They include the separate deposit-sent state and deposit lock so the assistant cannot imply a reported transfer is a received payment. The client dashboard remains English-only by the existing product decision; shared labels and the admin support English and Arabic.'),
 ]},
 {id:'submission',title:'Submission and durable receipt',blocks:[
 {type:'steps',items:[
 'Read the current canonical order; no AI reply or conversation save is required.',
 'Apply account identity; validate the draft and require the supported server contract before uploading staged attachments.',
 'Upload pending photos/documents; build service and equipment lines from that same reviewed order, without rereading a separate browser cart.',
 'Save the draft, retain a stable idempotency key for unchanged retries, and submit the canonical order.',
 'Require a server booking ID and reference before retiring the account draft. The guest browser copy has already been removed after its confirmed account migration.',
 'Preserve a successful booking receipt even if local cleanup or draft retirement fails; show the cleanup issue instead of reporting that the booking was never sent.',
 ]},
 p('Submission is not a quotation or confirmation. The server validates catalog identity, required details, ownership and replay identity. Guest handoff attachments move to account storage before the guest copy is cleared. Other staged attachment bytes remain in the browser until submission; invalid or incompatible submissions do not start uploads.'),
 ]},
 {id:'journey',title:'Client and admin milestones',blocks:[
 table(['Stage','Client label','Admin label','Next responsibility'],contract.clientPath.map(key=>{const stage=contract.clientStages[key];return [key,stage.label,stage.adminLabel||stage.label,stage.clientNext||'Review quote decision'];})),
 p('Unavailable dates, modifications, counteroffers, replies, expired quotes, withdrawal and revival remain separate historical events. A client modification of an unpaid booking requires availability to be accepted again and a fresh quote. Previous quote prices and negotiations remain in history, not in the new working quote. Revival is a separate admin recovery action, not part of modification.'),
 {type:'diagram',label:'Booking responsibility handoff',paths:[['Booking page','Canonical draft','Echo AI review','Submitted request','Admin availability','Admin quote','Client acceptance','Client deposit sent','Admin records receipt','Confirmed booking','Event planning','Final payment']],caption:'Only the admin payment ledger can record money and trigger confirmation after deposit, date and stock checks.'},
 ]},
 {id:'quotes',title:'Quotes, revisions and background refresh',blocks:[
 p('The API and both dashboards share cent-based quote arithmetic. Equipment Rental is the sum of its equipment; child equipment is not counted twice. Discount, tax and deposit percentage use the same calculation. Public catalog browsing must not expose internal prices.'),
 p('Client quotes retain Services & pricing, Total and Terms tabs. Payments replaces the former Deposit tab. It shows the booking total, received payments, remaining balance and receipt history. Deposit instructions appear while a deposit is due, and in the current acceptance step. Refunds and voided ledger entries affect the displayed balance correctly. Quote headers contain action buttons only. The admin quote draft builder preserves typed prices and notes through unchanged refreshes and applies saved default terms to untouched fields. A changed quote revision or modification cycle replaces stale drafts.'),
 p('Portrait navigation keeps the primary and secondary tab rows visible. Only the selected column and panel scroll. Services & pricing uses padded rows with readable quantity, unit price and line-total labels; nested equipment remains grouped below Equipment Rental. Message from Echo uses its natural height.'),
 p('Negotiation prices and messages survive identical polling responses. An official changed quote or saved offer revision resets the offer draft. Proposed prices do not become an official quote until the admin adopts or publishes them. Unanswered expired quotes cannot be accepted. Acceptance ends quote expiry: accepted quotes are excluded from expiry sweeps, do not show validity deadlines, and can receive deposit reports or recorded payments after the former deadline.'),
 ]},
 {id:'deposit',title:'Deposit report, receipt and withdrawal lock',blocks:[
 p('Payment totals in Quote → Total, Payments, Transactions, owner-scoped API responses and booking PDF exports use recorded payments net of refunds; voided entries are excluded. A final payment leaves zero outstanding rather than the old quote balance after deposit. The export opens its print window immediately, then fetches the latest owner/admin booking before rendering. Failed refreshes show an error instead of printing an older payment snapshot. Payment history and printable receipts include stable receipt IDs, Toronto payment date/time, method, transaction reference, recorded amounts and current booking totals.'),
 p('The client presses I sent the deposit after paying outside the app. The API stores a timestamp and notifies the admin. Repeated clicks are idempotent. This report creates no ledger entry and does not reserve the date.'),
 p('After a deposit is reported sent or any positive deposit is recorded, client withdrawal is refused by the API and hidden in the header. Undoing acceptance and permanently deleting the booking cannot bypass the lock. A client cannot erase a pending deposit report by editing the request. Admin payment corrections and cancellation remain admin responsibilities.'),
 p('The admin verifies receipt and records the deposit in Transactions. A partial deposit is a real payment step; confirmation waits for the required deposit amount and successful date/equipment checks. Concurrent duplicate payment writes must not create duplicate ledger entries. Existing customers can review payment records and receipts after confirmation.'),
 ]},
 {id:'security',title:'Authorization, revisions and recovery',blocks:[
 p('Every client route must check the authenticated owner; guessed request IDs must not reveal another customer’s request, conversation or files. Admin actions require the admin session. Quote and modification revisions prevent overwriting a changed record. Private file URLs require authorized access. Test accounts, temporary databases and mocked mail are used for verification; no real client booking/payment/email is created by this audit.'),
 p('Reads and background polling must not overwrite unsent form edits. Backend validation remains authoritative when another tab changed a quote, payment or availability. Errors preserve the client draft and show the next recoverable action.'),
 ]},
 {id:'verification',title:'Verification record and remaining risks',blocks:[
 p('Verification on 2026-11-30: the standard frontend suite passed 379/379; the focused Booking suite passed 159/159; Booking contracts, review and dashboard checks passed 113/113; the backend Booking suite passed 134/134. The repeatable test:booking-journey command passed 24 API policy/meeting/profile checks, one real MongoDB/HTTP journey with 14 milestones, and 31 frontend/submission/Docs checks. The journey covers signup, ownership, submission/replay, availability, negotiation/requote, modification/reset, acceptance, deposit report, partial payment, confirmation, planning and final balance.'),
 table(['Boundary','Audit status'],[
 ['Canonical draft → submission','Refactored: submission lines now derive from the reviewed order. Invalid or incompatible submissions fail before file upload.'],
 ['Quote calculations and stage decisions','Refactored into backend-owned pure modules synchronized to the frontend.'],
 ['Admin draft/default-term loading','Refactored: early typed values survive default-term loading and unchanged polling.'],
 ['Client withdrawal after deposit','API and UI guarded; direct bypass routes covered by regression checks.'],
 ['AI text/voice and browser interaction','The previous 35 Booking failures are resolved. Regression coverage includes call stop/pause/resume, failed saves, canonical task history, attachment deletion, draft deletion races and viewport gestures. These simulations do not prove physical microphone or provider call quality.'],
 ['Repeatable commands','Run npm test, npm run test:booking, npm run test:booking-bible, npm run test:booking-journey and npm run test:booking-responsive and npm run test:booking-payment-print in the frontend; run npm run test:booking in the backend. The responsive check uses system Chrome (or CHROME_BIN), with an installed Playwright Chromium as fallback. Screenshots are saved in artifacts/booking-responsive.'],
 ['Live deployment and delivery','This audit does not prove live deployment, actual email receipt, browser-device audio permissions or real inventory counts.'],
 ['Responsive layout and accessibility','Automated Chrome fixture checks cover 320×568, 375×667, 390×844, 768×1024, 1024×1366, 900×1200, 1366×768 and 1440×900. They exercise primary Booking columns, Booking fields/Quote/Payments/Shared files, quote subtabs, keyboard arrows, price-row padding, internal scrolling, deposit reporting, withdrawal removal and the call-window toggle. A print browser regression starts from a stale deposit-only screen snapshot and verifies that the refreshed PDF includes the final payment and zero remaining balance. Example booking and receipt PDFs are rendered and visually inspected. Real phone/tablet hardware remains outside this audit.'],
 ]),
 ]},
 ]
};
