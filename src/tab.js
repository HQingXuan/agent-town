// The newest tab owns the save. Returns a check that turns true once another tab has claimed it.
const OWNER = 'car-town-tab';
export function claimSave(storage) {
  const id = Date.now() + '-' + Math.random();
  storage.setItem(OWNER, id);
  return () => { const owner = storage.getItem(OWNER); return owner !== null && owner !== id; };
}
