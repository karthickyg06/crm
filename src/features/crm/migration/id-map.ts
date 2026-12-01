/**
 * Deterministic UUID mapping for legacy demo ids (c1, l1, d1, …).
 * Stable across re-runs so imports stay idempotent without remote state.
 */

function fnv1a(input: string, seed: number): number {
  let hash = seed >>> 0;
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
}

function toHex(value: number, width: number): string {
  return value.toString(16).padStart(width, "0").slice(-width);
}

export function deterministicUuid(
  entity: "customer" | "lead" | "deal",
  legacyId: string,
): string {
  const key = `yaglob-phase6a:${entity}:${legacyId}`;
  const a = fnv1a(key, 0x811c9dc5);
  const b = fnv1a(key, 0x811c9dc5 ^ 0x9e3779b9);
  const c = fnv1a(key.split("").reverse().join(""), 0x811c9dc5);
  const d = fnv1a(`${key}|tail`, 0x85ebca77);
  const timeLow = toHex(a, 8);
  const timeMid = toHex(b & 0xffff, 4);
  const timeHi = toHex(((b >>> 16) & 0x0fff) | 0x4000, 4); // version 4
  const clock = toHex(((c & 0x3fff) | 0x8000) & 0xffff, 4); // variant 10
  const node = `${toHex(c >>> 16, 4)}${toHex(d, 8)}`.slice(0, 12);
  return `${timeLow}-${timeMid}-${timeHi}-${clock}-${node}`;
}
