// A preview never changes equipment poses unless its caller explicitly enables editing.
export const canMoveRoomItem=(config,item)=>config.movable===true||Boolean(config.movableId&&item?.id===config.movableId);
