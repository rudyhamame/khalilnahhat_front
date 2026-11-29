import {test} from 'node:test';
import assert from 'node:assert/strict';
import {isPastBooking,splitBookingHistory} from './bookingHistory.js';
const now=new Date('2026-11-29T04:00:00Z'); // Nov 28, 11 p.m. Toronto
const booking=(date,startTime='',endTime='')=>({status:'confirmed',order:{event:{date,startTime,endTime}}});
test('history separates old and closed bookings from upcoming and undated bookings',()=>{
 const requests=[booking('2026-11-27'),booking('2026-12-05'),{status:'pending'},{...booking('2026-12-05'),status:'cancelled'},{status:'expired'}];
 const groups=splitBookingHistory(requests,now);assert.deepEqual(groups.active,[requests[1],requests[2]]);assert.deepEqual(groups.past,[requests[0],requests[3],requests[4]]);
});
test('today stays active until the event ends; overnight events stay active after midnight',()=>{
 assert.equal(isPastBooking(booking('2026-11-28','18:00','23:30'),now),false);
 assert.equal(isPastBooking(booking('2026-11-28','18:00','22:00'),now),true);
 assert.equal(isPastBooking(booking('2026-11-28','18:00','01:00'),new Date('2026-11-29T05:30:00Z')),false);
 assert.equal(isPastBooking(booking('2026-11-28','18:00','01:00'),new Date('2026-11-29T06:00:00Z')),true);
});
test('legacy event dates are classified without changing saved bookings',()=>{
 const request={status:'confirmed',event:{eventDate:'2026-11-27'}};const before=structuredClone(request);assert.equal(isPastBooking(request,now),true);assert.deepEqual(request,before);
});
