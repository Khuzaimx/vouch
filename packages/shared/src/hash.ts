import { keccak256, toBytes, type Hex } from "viem";

/**
 * Deterministically serializes any object to JSON with recursively sorted keys and no whitespace.
 */
export function canonicalStringify(obj: any): string {
  if (obj === null || typeof obj !== "object") {
    return JSON.stringify(obj);
  }
  if (Array.isArray(obj)) {
    return "[" + obj.map((item) => canonicalStringify(item)).join(",") + "]";
  }
  const keys = Object.keys(obj).sort();
  const entries = keys.map(
    (key) => JSON.stringify(key) + ":" + canonicalStringify(obj[key])
  );
  return "{" + entries.join(",") + "}";
}

/**
 * Every document hash in the Vouch system uses this function:
 * canonical JSON serialization followed by keccak256.
 */
export function hashCanonicalJson(doc: any): Hex {
  const canonical = canonicalStringify(doc);
  return keccak256(toBytes(canonical));
}

