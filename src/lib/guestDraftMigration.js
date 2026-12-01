import {isPending} from './bookingAttachments.js';
// The guest copy is the recovery copy until the account API confirms the exact draft.
export async function migrateGuestDraft({client,order,draftId,isCurrent=()=>true,clearGuest,upload,unstage}){
 let migrated=order;const staged=[];
 for(const [field,kind] of [['photos','photo'],['files','file']]){
  const items=order.references?.[field]||[];
  if(!items.some(isPending))continue;
  const uploaded=await upload(items,kind);
  staged.push(...items.filter(isPending));
  migrated={...migrated,references:{...migrated.references,[field]:uploaded}};
 }
 if(!isCurrent())return false;
 if(!await client.save(migrated,draftId))throw new Error('The guest booking draft could not be saved to your account. Your browser copy is still available.');
 if(!isCurrent())return false;
 clearGuest(migrated);
 for(const item of staged)try{await unstage?.(item.sha256);}catch{/* The account already owns the uploaded attachment. */}
 return migrated;
}
