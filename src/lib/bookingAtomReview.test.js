import {test} from 'node:test';
import assert from 'node:assert/strict';
import {atomReviewState,reviewBookingAtom,editBookingAtom,currentAtomReviews,unconfirmedReviewAtoms,manualBookingFieldHref,bookingAtomCorrectionReply,bookingEditPath} from './bookingAtomReview.js';

const entry={key:'event.type',label:'Event type',value:'Wedding',reviewValue:'wedding',empty:false,required:false};
test('tick confirms the exact current value regardless of its entry source',()=>{
 const reviews=reviewBookingAtom({},entry,true);
 assert.equal(atomReviewState(reviews,entry),'confirmed');
 assert.equal(atomReviewState(reviews,{...entry,value:'حفل زفاف'}),'confirmed');
 assert.equal(atomReviewState(reviews,{...entry,reviewValue:'birthday'}),null);
 assert.deepEqual(currentAtomReviews(reviews,[{...entry,reviewValue:'birthday'}]),{});
});
test('X preserves the entered value, marks correction and blocks submission until confirmed again',()=>{
 const original=structuredClone(entry);
 const reviews=reviewBookingAtom(reviewBookingAtom({},entry,true),entry,false);
 assert.equal(atomReviewState(reviews,entry),'correction');
 assert.deepEqual(entry,original);
 assert.equal(unconfirmedReviewAtoms(reviews,[entry]).length,1);
 assert.equal(unconfirmedReviewAtoms(reviewBookingAtom(reviews,entry,true),[entry]).length,0);
});
test('blank atoms are excluded from review and cannot be confirmed',()=>{
 const optional={key:'additional.notes',reviewValue:null,empty:true,required:false};
 const required={key:'event.date',reviewValue:null,empty:true,required:true};
 assert.deepEqual(unconfirmedReviewAtoms({},[optional,required]),[]);
 const reviews=reviewBookingAtom(reviewBookingAtom({},optional,true),required,true);
 assert.deepEqual(reviews,{});
 assert.equal(atomReviewState(reviews,optional),null);
 assert.equal(atomReviewState(reviews,required),null);
});
test('opening edit without changing the value keeps confirmation and submission available',()=>{
 const confirmed=reviewBookingAtom({},entry,true);
 const editing=editBookingAtom(confirmed,entry);
 assert.equal(atomReviewState(editing,entry),'confirmed');
 assert.equal(unconfirmedReviewAtoms(editing,[entry]).length,0);
 assert.equal(entry.reviewValue,'wedding');
 const changed={...entry,reviewValue:'birthday'};
 assert.equal(atomReviewState(editing,changed),null);
 assert.equal(unconfirmedReviewAtoms(editing,[changed]).length,1);
 assert.deepEqual(currentAtomReviews(editing,[changed]),{});
 assert.equal(unconfirmedReviewAtoms(editBookingAtom({},entry),[entry]).length,1);
 const correction=reviewBookingAtom(confirmed,entry,false);
 assert.equal(atomReviewState(editBookingAtom(correction,entry),entry),'correction');
});
test('saved editing states recover unchanged confirmations but never confirm modified values',()=>{
 const old={...reviewBookingAtom({},entry,true)};old[entry.key].state='editing';
 assert.equal(atomReviewState(old,entry),'confirmed');
 assert.equal(currentAtomReviews(old,[entry])[entry.key].state,'confirmed');
 assert.equal(unconfirmedReviewAtoms(old,[entry]).length,0);
 assert.deepEqual(currentAtomReviews(old,[{...entry,reviewValue:'birthday'}]),{});
});
test('unselected catalog options do not block submission; selected equipment does',()=>{
 const catalog=[{key:'service:sound',empty:true},{key:'equipment:sound:speaker',empty:true},{key:'equipment:sound:mic',reviewValue:2,empty:false}];
 assert.deepEqual(unconfirmedReviewAtoms({},catalog).map(row=>row.key),['equipment:sound:mic']);
});
test('rejected entries get a replacement question and a real manual-edit destination',()=>{
 const reply=bookingAtomCorrectionReply('event.type','Event type');
 assert.match(reply.content,/How would you like to edit/);
 assert.equal(reply.actions.find(action=>action.goto).goto,'event.type');
 assert.equal(manualBookingFieldHref('event.type'),'/booking?field=event.type#booking-date');
 assert.equal(manualBookingFieldHref('additional.voucherCode'),'/booking?field=additional.voucherCode#voucher');
 assert.equal(manualBookingFieldHref('references.photos'),'/booking?field=references.photos#references');
 assert.equal(manualBookingFieldHref('customer.email'),'/dashboard/profile?field=customer.email');
 const arabic=bookingAtomCorrectionReply('additional.notes','ملاحظات',true);
 assert.match(arabic.content,/كيف تريد تعديل/);assert.doesNotMatch(arabic.content,/[a-z]/i);
});

test('edit links preserve individual equipment atoms and target MC and custom service fields',()=>{
 const equipment={key:'equipment:sound:speaker',reviewPath:'equipment'};
 assert.equal(bookingEditPath(equipment),equipment.key);
 assert.equal(manualBookingFieldHref(bookingEditPath(equipment)),'/booking?field=equipment%3Asound%3Aspeaker#rental-substep');
 for(const key of ['music.mcRequested','music.mcLanguagePairs'])assert.equal(manualBookingFieldHref(key),'/booking?field='+key+'#mc');
 assert.equal(manualBookingFieldHref('music.serviceChoices.event-coordination.requested'),'/booking?field=music.serviceChoices.event-coordination.requested#service-event-coordination');
 assert.equal(manualBookingFieldHref('customer.firstName',false),'/booking?field=customer.firstName#booking-phase-1');
 assert.equal(bookingEditPath({key:'additional.notes'}),'additional.notes');
});
