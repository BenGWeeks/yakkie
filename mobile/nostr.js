import { bech32, hex } from "@scure/base";
export function signerKey(result) {
  if (typeof result !== "string") throw Error("Invalid key");
  if (/^[a-f0-9]{64}$/i.test(result)) return result.toLowerCase();
  if (!result.startsWith("npub1")) throw Error("Expected public key");
  const key = bech32.decodeToBytes(result);
  if (key.prefix !== "npub" || key.bytes.length !== 32)
    throw Error("Invalid public key");
  return hex.encode(key.bytes);
}
export function loginEvent(pubkey, url) {
  return {
    kind: 27235,
    created_at: Math.floor(Date.now() / 1000),
    pubkey: signerKey(pubkey),
    tags: [
      ["u", url],
      ["method", "POST"],
    ],
    content: "",
  };
}
