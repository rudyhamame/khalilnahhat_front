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
 ['Echo AI Smart Cart (/echo-ai)','Conversation, saved draft updates, concept map, atom review and submission.','Saved structured values; chat text alone never books an event.'],
 ['Client Booking (/dashboard/bookings)','Own request, history, quote decisions, deposit report, files and planning.','Owner-scoped API serializer and shared journey facts.'],
 ['Admin Booking (/admin/services)','Availability, quote prices and terms, revisions, client conversation.','Admin-authorized API transitions with revision checks.'],
 ['Transactions (/admin/transactions)','Record or correct actual manual payments; date and inventory confirmation.','Payment ledger and database concurrency controls.'],
 ]),
 {type:'links',items:[['Booking page','/booking'],['Echo AI Smart Cart','/echo-ai'],['Client bookings','/dashboard/bookings'],['Admin bookings','/admin/services'],['Transactions','/admin/transactions'],['Booking Data Atoms','/admin/echo?tab=service-overview-operations-guide&guide=booking-data-atoms']]},
 ]},
 {id:'draft',title:'Draft, AI and review',blocks:[
 p('Guest drafts remain in the browser. Signed-in drafts use the account draft ID and version. Manual and AI changes pass through the same field validation, service/equipment reconciliation and save path. A failed save must not be announced as completed. Account details are imported from the authenticated profile; AI cannot change account identity or record payments.'),
 p('Review confirmation applies to the exact field value. Editing a field invalidates its old confirmation. Required details and every applicable entered atom must be reviewed before submitting. Selecting equipment does not reserve the event date. Venue selection must split the venue name from its street address, city and postal code.'),
 p('AI booking summaries are owner-scoped and use the dashboard serializer. They include the separate deposit-sent state and deposit lock so the assistant cannot imply a reported transfer is a received payment. The client dashboard remains English-only by the existing product decision; shared labels and the admin support English and Arabic.'),
 ]},
 {id:'submission',title:'Submission and durable receipt',blocks:[
 {type:'steps',items:[
 'Finish the conversation/draft save work and read the current canonical order.',
 'Apply account identity; validate the draft and require the supported server contract before uploading staged attachments.',
 'Upload pending photos/documents; build service and equipment lines from that same reviewed order, without rereading a separate browser cart.',
 'Save the draft, retain a stable idempotency key for unchanged retries, and submit the canonical order and conversation receipt.',
 'Require a server booking ID and reference before clearing local staged copies or retiring the draft.',
 'Preserve a successful booking receipt even if local cleanup or draft retirement fails; show the cleanup issue instead of reporting that the booking was never sent.',
 ]},
 p('Submission is not a quotation or confirmation. The server validates catalog identity, required details, ownership and replay identity. Staged attachment bytes stay in the browser until submission. A compatibility failure or invalid draft must not start uploads.'),
 ]},
 {id:'journey',title:'Client and admin milestones',blocks:[
 table(['Stage','Client label','Admin label','Next responsibility'],contract.clientPath.map(key=>{const stage=contract.clientStages[key];return [key,stage.label,stage.adminLabel||stage.label,stage.clientNext||'Review quote decision'];})),
 p('Unavailable dates, modifications, counteroffers, replies, expired quotes, withdrawal and revival remain separate historical events. A client modification of an unpaid booking requires availability to be accepted again and a fresh quote. Previous quote prices and negotiations remain in history, not in the new working quote. Revival is a separate admin recovery action, not part of modification.'),
 {type:'diagram',label:'Booking responsibility handoff',paths:[['Booking page','Canonical draft','Echo AI review','Submitted request','Admin availability','Admin quote','Client acceptance','Client deposit sent','Admin records receipt','Confirmed booking','Event planning','Final payment']],caption:'Only the admin payment ledger can record money and trigger confirmation after deposit, date and stock checks.'},
 ]},
 {id:'quotes',title:'Quotes, revisions and background refresh',blocks:[
 p('The API and both dashboards share cent-based quote arithmetic. Equipment Rental is the sum of its equipment; child equipment is not counted twice. Discount, tax and deposit percentage use the same calculation. Public catalog browsing must not expose internal prices.'),
 p('Client quotes retain Services & pricing, Total and Terms tabs. Deposit instructions live in Deposit and in the current acceptance step. Quote headers contain action buttons only. The admin quote draft builder preserves typed prices and notes through unchanged refreshes and applies saved default terms to untouched fields. A changed quote revision or modification cycle replaces stale drafts.'),
 p('Negotiation prices and messages survive identical polling responses. An official changed quote or saved offer revision resets the offer draft. Proposed prices do not become an official quote until the admin adopts or publishes them. Expired quotes cannot be accepted or receive new deposit reports.'),
 ]},
 {id:'deposit',title:'Deposit report, receipt and withdrawal lock',blocks:[
 p('The client presses I sent the deposit after paying outside the app. The API stores a timestamp and notifies the admin. Repeated clicks are idempotent. This report creates no ledger entry and does not reserve the date.'),
 p('After a deposit is reported sent or any positive deposit is recorded, client withdrawal is refused by the API and hidden in the header. Undoing acceptance and permanently deleting the booking cannot bypass the lock. A client cannot erase a pending deposit report by editing the request. Admin payment corrections and cancellation remain admin responsibilities.'),
 p('The admin verifies receipt and records the deposit in Transactions. A partial deposit is a real payment step; confirmation waits for the required deposit amount and successful date/equipment checks. Concurrent duplicate payment writes must not create duplicate ledger entries. Existing customers can review payment records and receipts after confirmation.'),
 ]},
 {id:'security',title:'Authorization, revisions and recovery',blocks:[
 p('Every client route must check the authenticated owner; guessed request IDs must not reveal another customer’s request, conversation or files. Admin actions require the admin session. Quote and modification revisions prevent overwriting a changed record. Private file URLs require authorized access. Test accounts, temporary databases and mocked mail are used for verification; no real client booking/payment/email is created by this audit.'),
 p('Reads and background polling must not overwrite unsent form edits. Backend validation remains authoritative when another tab changed a quote, payment or availability. Errors preserve the client draft and show the next recoverable action.'),
 ]},
 {id:'verification',title:'Verification record and remaining risks',blocks:[
 p('The refactor is validated with shared-policy, submission, quote-draft, withdrawal and dashboard rendering regressions, plus the isolated real MongoDB and HTTP client/admin journey. The journey covers signup, ownership, submission/replay, availability, negotiation/requote, modification/reset, acceptance, deposit report, partial payment, confirmation, planning and final balance. The standard frontend suite passed 377/377. The targeted API suite passed 62/62; the updated meeting/profile/withdrawal checks passed separately. The repeatable test:booking-journey command passed 24 API policy/meeting/profile checks, the real 14-milestone HTTP journey, and 27 frontend/submission/Docs checks. It includes submission, quote-draft, deposit, polling and this Docs page regression coverage.'),
 table(['Boundary','Audit status'],[
 ['Canonical draft → submission','Refactored: submission lines now derive from the reviewed order. Invalid or incompatible submissions fail before file upload.'],
 ['Quote calculations and stage decisions','Refactored into backend-owned pure modules synchronized to the frontend.'],
 ['Admin draft/default-term loading','Refactored: early typed values survive default-term loading and unchanged polling.'],
 ['Client withdrawal after deposit','API and UI guarded; direct bypass routes covered by regression checks.'],
 ['AI text/voice and browser interaction','The broad test:booking suite is 118/153, with the same 35 failures as the baseline (107/142). Failures include source-extracted AI task/voice simulations, outdated layout assertions, missing useRef in the viewport harness and old draft-deletion expectations. They remain unresolved and must not be presented as passing.'],
 ['Live deployment and delivery','This audit does not prove live deployment, actual email receipt, browser-device audio permissions or real inventory counts.'],
 ['Responsive layout and accessibility','Existing tabs, keyboard tab handling, compact headers and scrolling preserved. A real browser pass is required before a visual acceptance claim.'],
 ]),
 ]},
 ]
};
