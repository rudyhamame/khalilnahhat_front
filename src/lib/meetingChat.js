export function mergeMeetingMessages(current,incoming){
 const messages=new Map(current.map(item=>[item.seq,item]));
 for(const item of incoming){const old=messages.get(item.seq);if(!old||(item.revision||item.seq)>=(old.revision||old.seq))messages.set(item.seq,item);}
 return [...messages.values()].sort((a,b)=>a.seq-b.seq);
}
export const meetingMessageStatus=item=>item.seenAt?'seen':item.deliveredAt?'delivered':'sent';
