import {withoutPending} from './pendingFiles.js';
import {aiFields,getPath,normalizeEventOrder} from './eventOrderCore.mjs';
function fileIdentity(value){
 if(typeof value==='string'&&value.includes('/khalil-media/')){try{const url=new URL(value);url.searchParams.delete('expires');url.searchParams.delete('signature');return url.href;}catch{}}
 if(Array.isArray(value))return value.map(fileIdentity);
 if(value&&typeof value==='object')return Object.fromEntries(Object.entries(value).map(([key,item])=>[key,fileIdentity(item)]));
 return value;
}
function savedValuesMatch(order,saved){
 if(!saved||typeof saved!=='object')return false;
 const expected=normalizeEventOrder(order),actual=normalizeEventOrder(saved);
 const value=(source,path)=>path==='equipment'?(source.equipment||[]).map(({id,quantity})=>({id,quantity})):getPath(source,path);
 return aiFields.filter(field=>field.locked!=='account').every(field=>JSON.stringify(fileIdentity(value(expected,field.key)))===JSON.stringify(fileIdentity(value(actual,field.key))));
}
// Serialized writes + optimistic versions prevent stale tabs overwriting a draft.
export function accountEventDraft(request,onState=()=>{}){
  let version=null,blocked=false,disposed=false,chain=Promise.resolve(),loadedDraftId=null;
  const retired=new Set(); // draft ids this page deleted: the server refuses writes to them (409), so none is ever sent
  const notify=value=>{if(!disposed)onState(value);};
  const enqueue=(operation,{deletion=false}={})=>{
    const result=chain.then(async()=>{
      if(disposed||(!deletion&&(blocked||version===null)))return false; // an explicit delete loads the draft first when it was not loaded yet
      notify('saving');
      try{await operation();if(disposed)return false;notify('account-saved');return true;}
      catch(error){if(error.status===409)blocked=true;notify(deletion?(error.status===409?'delete-conflict':'delete-failed'):error.status===409?'conflict':'account-failed');return false;}
    });
    chain=result.catch(()=>{});return result;
  };
  return {
    async load(){const {item}=await request('/ai-booking/event-draft');version=item?.version||0;loadedDraftId=item?.draftId||null;return item;},
    save:(fullOrder,draftId)=>retired.has(draftId)?Promise.resolve(false):enqueue(async()=>{
      const order=withoutPending(fullOrder);
      const {item}=await request('/ai-booking/event-draft',{method:'PUT',body:{version,draftId,order}});
      if(!Number.isSafeInteger(item?.version)||item.version<=version)throw Error('Draft save was not confirmed.');
      version=item.version;
      if(draftId&&item.draftId!==draftId||!savedValuesMatch(order,item.order))throw Error('The saved draft does not contain the requested changes.');
      loadedDraftId=item.draftId||draftId;
    }),
    remove:({draftId}={})=>enqueue(async()=>{
      let deletingId=draftId||loadedDraftId;
      // Emptying the draft removes the account's active draft, even when its id changed since this page loaded (a guest draft merged into the account after the email was verified).
      const refresh=async({initial=false}={})=>{const {item}=await request('/ai-booking/event-draft');if(!initial&&item?.draftId&&item.draftId!==deletingId)throw Object.assign(Error('A different draft replaced this one. Reload before deleting it.'),{status:409});if(item?.draftId)deletingId=item.draftId;version=item?.version||0;};
      // A conflicting save must not disable the client's explicit delete action.
      await refresh({initial:true});
      for(let attempt=0;attempt<3;attempt++){
        if(disposed)return;
        try{if(version>0||deletingId){const result=await request(`/ai-booking/event-draft?version=${version}${deletingId?`&draftId=${encodeURIComponent(deletingId)}`:''}`,{method:'DELETE',confirmedDelete:true});if(result.removed!==true||(deletingId&&result.conversationRemoved!==true))throw Error('Draft and conversation deletion was not confirmed.');}version=0;loadedDraftId=null;blocked=false;if(deletingId)retired.add(deletingId);if(draftId)retired.add(draftId);return;}
        catch(error){if(error.status!==409||attempt===2)throw error;await refresh();}
      }
    },{deletion:true}),
    // After a conflict: forget the block, read the server's current version and draft id, so the caller can save its own copy again under them.
    async recover(){blocked=false;const {item}=await request('/ai-booking/event-draft');version=item?.version||0;loadedDraftId=item?.draftId||null;return item;},
    block(){blocked=true;notify('conflict');},
    dispose(){disposed=true;},
  };
}
