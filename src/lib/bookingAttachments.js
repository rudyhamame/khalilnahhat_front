// Pure attachment values shared by draft saving and the submission transaction.
export const isPending=item=>typeof item?.url==='string'&&item.url.startsWith('pending:');
export function withoutPending(order){
 const references=order?.references;if(!references||!['photos','files'].some(field=>references[field]?.some?.(isPending)))return order;
 return {...order,references:{...references,...Object.fromEntries(['photos','files'].map(field=>[field,(references[field]||[]).filter(item=>!isPending(item))]))}};
}
