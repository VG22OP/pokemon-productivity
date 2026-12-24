// Reaching the API over more than one address. Pure apart from the `send` it is given, so tests/routes.test.mjs can
// check it; services/api.js uses it.
//
// Some networks refuse to look up the API's own address (Jio's DNS does, for *.aws.neon.tech) but reach the web app's
// site, which forwards to the same API (hosting/functions/api). Addresses are tried in order, and the one that answers
// is used first from then on, so a blocked network pays for the failed attempt once, not on every request.
//
// A request may be sent again on the next address after its reply was lost. That is safe here: uploads carry
// their own ids, saves name the revision they are based on, and the rest set a value.

// send(base) -> a Response, or throws when that address can't be reached. Any answer from the API, errors included,
// is final; only "this address doesn't work" moves on to the next one.
export function createRoutes(bases) {
  let preferred = 0
  return async function viaRoutes(send) {
    const first = preferred
    let failure
    for (let i = 0; i < bases.length; i++) {
      const at = (first + i) % bases.length
      try {
        const res = await send(bases[at])
        preferred = at
        return res
      } catch (error) {
        failure = error
      }
    }
    throw failure
  }
}
