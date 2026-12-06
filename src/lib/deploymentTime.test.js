import test from 'node:test';
import assert from 'node:assert/strict';
import {formatDeploymentTime} from './deploymentTime.js';
test('deployment date includes the actual date, seconds, and Eastern timezone',()=>{
 const winter=formatDeploymentTime('2026-12-06T17:32:45Z');assert.match(winter,/Dec/);assert.match(winter,/2026/);assert.match(winter,/12:32:45/);assert.match(winter,/EST/);
 const summer=formatDeploymentTime('2026-07-06T17:32:45Z');assert.match(summer,/1:32:45/);assert.match(summer,/EDT/);
 assert.equal(formatDeploymentTime(null),null);assert.equal(formatDeploymentTime('invalid'),null);assert.ok(formatDeploymentTime('2026-12-06T17:32:45Z',true));
});
