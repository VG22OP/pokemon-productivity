// One-shot flags that mark a change as deliberate, so safety checks elsewhere don't mistake it for
// an accident. `reset` is set by "Reset app": it is the only time an empty save may replace a full
// one in the cloud (see cloudSave.js and the server's /save guard).
export const intent = { reset: false }
