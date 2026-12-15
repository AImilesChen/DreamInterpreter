const storageKey = 'dreaminterpretation.frontend-demo.v1';
export const limits = {characters: 2000, membershipAllowance: 30};

/** This adapter exists only for local review. Values live in the current browser tab. */
export function createDemoStore(storage, now = () => new Date()) {
  const empty = () => ({
    draft: '', profile: null, staff: false, freeUsed: false, request: null, entries: [],
    plan: null, order: null, refunded: false, contactAccepted: false, dataRequest: null,
  });
  function read() {
    try { return JSON.parse(storage.getItem(storageKey)) || empty(); }
    catch { return empty(); }
  }
  const update = fn => {
    const state = read();
    fn(state);
    storage.setItem(storageKey, JSON.stringify(state));
    return state;
  };
  const remaining = state => state.plan ? state.plan.remaining : Number(!state.freeUsed);
  function complete(requestId) {
    return update(state => {
      const request = state.request;
      if (!request || request.id !== requestId || request.status !== 'pending') return;
      if (remaining(state) === 0) {
        request.status = 'blocked';
        return;
      }
      if (state.plan) state.plan.remaining--;
      else state.freeUsed = true;
      request.status = 'complete';
      state.draft = '';
      state.draftEntryId = null;
      if (request.entryId) {
        const entry = state.entries.find(item => item.id === request.entryId);
        if (entry) {
          entry.interpretations = (entry.interpretations || 0) + 1;
          request.savedId = entry.id;
        }
      }
    }).request;
  }
  return {
    read, update, remaining, complete,
    clear: () => storage.removeItem(storageKey),
    start(text, id, entryId = null) {
      return update(state => {
        if (state.request?.status === 'pending' || remaining(state) === 0) return;
        state.request = {id, entryId, text, status: 'pending', savedId: null, createdAt: now().toISOString()};
      }).request;
    },
    saveResult(id) {
      return update(state => {
        const result = state.request;
        if (!state.profile || !result || result.status !== 'complete' || result.savedId) return;
        state.entries.unshift({
          id, title: '', date: '', description: result.text,
          updatedAt: now().toISOString(), interpretations: 1,
        });
        result.savedId = id;
      }).request?.savedId;
    },
    writeEntry(id, fields) {
      return update(state => {
        if (!state.profile) return;
        const entry = state.entries.find(item => item.id === id);
        if (entry) Object.assign(entry, fields, {updatedAt: now().toISOString()});
        else state.entries.unshift({id, ...fields, updatedAt: now().toISOString(), interpretations: 0});
      });
    },
    deleteEntry(id) {
      return update(state => {
        if (!state.profile) return;
        state.entries = state.entries.filter(entry => entry.id !== id);
        if (state.request?.savedId === id) state.request.savedId = null;
      });
    },
  };
}
