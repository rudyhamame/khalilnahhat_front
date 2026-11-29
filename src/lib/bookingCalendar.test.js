import test from 'node:test';
import assert from 'node:assert/strict';
import {calendarDays,dateKey,validBookingDate,torontoToday,draftTimeRange} from './bookingCalendar.js';
test('calendar includes full weeks and the correct leap day',()=>{
 const days=calendarDays(2028,1);assert.equal(days.length%7,0);assert.equal(days[0].getDay(),0);assert.equal(days.at(-1).getDay(),6);
 assert.equal(days.filter(d=>d.getMonth()===1).length,29);
 assert(days.some(d=>dateKey(d)==='2028-02-29'));
});
test('booking rejects impossible, malformed and past dates',()=>{
 assert(validBookingDate('2028-02-29','2028-02-01'));
 for(const date of ['2027-02-29','2028-02-30','2028-13-01','2028-2-01','2028-01-31',null])assert.equal(validBookingDate(date,'2028-02-01'),false);
 assert(validBookingDate('2028-02-01','2028-02-01'));
});
test('minimum date uses Toronto rather than the UTC date',()=>{
 assert.equal(torontoToday(new Date('2026-10-26T02:00:00Z')),'2026-10-25');
 assert.equal(torontoToday(new Date('2026-10-26T05:00:00Z')),'2026-10-26');
});

test('draft times show partial answers, overnight rollover, corrections and clears',()=>{
 assert.deepEqual(draftTimeRange('18:00',null),{start:1080,end:null});
 assert.deepEqual(draftTimeRange(null,'02:30'),{start:null,end:150});
 assert.deepEqual(draftTimeRange('18:00','02:30'),{start:1080,end:1590});
 assert.deepEqual(draftTimeRange('18:00','23:30'),{start:1080,end:1410});
 assert.deepEqual(draftTimeRange(null,null),{start:null,end:null});
});

test('shared calendar availability blocks booked, past, unknown and unloaded days',async()=>{
 const {bookingDayState}=await import('./bookingCalendar.js');const state={status:'ready',data:{year:2099,days:{'2099-01-02':[{start:0,end:1440}],'2099-01-03':[{start:600,end:720}]}}};
 assert.equal(bookingDayState('2099-01-02',state,2099,'2099-01-01'),'booked');assert.equal(bookingDayState('2099-01-03',state,2099,'2099-01-01'),'free');assert.equal(bookingDayState('2098-12-31',state,2099,'2099-01-01'),'unknown');assert.equal(bookingDayState('2099-01-01',state,2099,'2099-01-02'),'past');assert.equal(bookingDayState('2099-01-02',{...state,status:'loading'},2099,'2099-01-01'),'unknown');
});
