export const compareReelOrder=(a,b)=>{
 const left=Number.isInteger(a.reelOrder)?a.reelOrder:Number.MAX_SAFE_INTEGER,right=Number.isInteger(b.reelOrder)?b.reelOrder:Number.MAX_SAFE_INTEGER;
 return left-right||String(b.id).localeCompare(String(a.id));
};
export function moveReel(items,id,offset){
 const at=items.findIndex(item=>item.id===id),to=at+offset;
 if(at<0||to<0||to>=items.length)return items;
 const next=[...items];[next[at],next[to]]=[next[to],next[at]];return next;
}
