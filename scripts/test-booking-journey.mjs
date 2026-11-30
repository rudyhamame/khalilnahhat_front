import {spawnSync} from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const directory=fs.mkdtempSync(path.join(os.tmpdir(),'echo-booking-evidence-'));
const env={...process.env,ECHO_BOOKING_QA_SNAPSHOTS:path.join(directory,'snapshots.json')};
let failed=false;
try{
 const checks=[
  [path.resolve(root,'../khalil-back'),['src/client-withdrawal.test.js','src/deposit-sent.test.js','src/booking-profile.test.js','test/booking-negotiation.test.js']],
  [path.resolve(root,'../khalil-back'),['test/dashboard-booking-journey.integration.test.js']],
  [root,['src/components/dashboardBookingJourney.test.js','src/lib/submitBooking.test.js','src/lib/bookingQuoteDraft.test.js','src/lib/bookingQuoteCycle.test.js','src/lib/bookingWorkflow.test.js','src/lib/bookingNextAction.test.js','src/lib/contractsSync.test.js','src/components/bookingNegotiationRefresh.test.js','src/components/depositInstructions.test.js','src/echo/docs/bookingProcessAuditGuide.test.js']],
 ];
 for(const [cwd,files] of checks){
  const result=spawnSync(process.execPath,['--test',...files],{cwd,env,stdio:'inherit'});
  if(result.error)throw result.error;
  if(result.status!==0){failed=true;process.exitCode=result.status||1;break;}
 }
}finally{
 if(failed)console.error(`Isolated QA evidence retained at ${directory}`);
 else fs.rmSync(directory,{recursive:true,force:true});
}
