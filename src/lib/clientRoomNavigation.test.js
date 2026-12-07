import test from 'node:test';
import assert from 'node:assert/strict';
import {PUBLIC_PAGE_PATHS,publicPageSection,publicPageForHash} from './publicPages.js';
import {clientWorkspaceView} from './clientWorkspaceRoutes.js';
import {signInDestination} from './signInDestination.mjs';

test('room navigation opens the authenticated dashboard and preserves old bookmarks',()=>{
 assert.equal(PUBLIC_PAGE_PATHS.room,'/dashboard/room');
 assert.equal(PUBLIC_PAGE_PATHS.simulation,'/dashboard/room');
 assert.equal(publicPageForHash('#room-3d'),'/dashboard/room');
 assert.equal(publicPageSection('/dashboard/room'),null);
 assert.equal(publicPageSection('/room'),null);
 assert.equal(clientWorkspaceView('/dashboard/room'),'room');
 assert.equal(signInDestination({isAdmin:false},'/dashboard/room'),'/dashboard/room');
 assert.equal(signInDestination({isAdmin:false},'//external.test/dashboard/room'),'/');
});
