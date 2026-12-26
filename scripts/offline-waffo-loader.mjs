// Module-resolution hook: map @waffo/pancake-ts to the offline mock so the
// real handlers in backend/api.mjs run against a mock provider with the
// network disabled. Loaded by scripts/offline-waffo.mjs via --import.
export async function resolve(specifier, context, nextResolve) {
  if (specifier === "@waffo/pancake-ts") {
    return {
      shortCircuit: true,
      url: new URL("./offline-waffo-mock.mjs", import.meta.url).href,
    };
  }
  return nextResolve(specifier, context);
}
