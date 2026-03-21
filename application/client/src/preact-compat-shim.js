// Shim: re-export preact/compat + add React 19's use() polyfill
export * from "preact/compat";
export { default } from "preact/compat";

import { useContext } from "preact/compat";

// React 19's use() polyfill
// Supports Context (useContext) and Promise (throw for Suspense)
export function use(usable) {
  // Context: has Provider property
  if (usable != null && typeof usable === "object" && "Provider" in usable) {
    return useContext(usable);
  }
  // Preact context: has _id property
  if (usable != null && typeof usable === "object" && "_id" in usable) {
    return useContext(usable);
  }
  // Promise/thenable: throw for Suspense to catch
  if (usable != null && typeof usable.then === "function") {
    if (usable.status === "fulfilled") {
      return usable.value;
    }
    if (usable.status === "rejected") {
      throw usable.reason;
    }
    if (usable.status === undefined) {
      usable.status = "pending";
      usable.then(
        (v) => { usable.status = "fulfilled"; usable.value = v; },
        (e) => { usable.status = "rejected"; usable.reason = e; },
      );
    }
    throw usable;
  }
  // Fallback: try useContext
  return useContext(usable);
}
