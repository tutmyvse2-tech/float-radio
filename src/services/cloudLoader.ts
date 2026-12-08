// No runtime SDK import before an explicit cloud action. Share concurrent imports.
let pending: Promise<typeof import('../firebase')> | undefined;
export function loadCloud() {
  if (!pending) pending = import('../firebase').catch(error => { pending = undefined; throw error; });
  return pending;
}
