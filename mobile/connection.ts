import * as SecureStore from "expo-secure-store";
import { useState } from "react";
import { gatewayUrl } from "./clip";

const key = "yakkie.connection.v1";
const empty = { base: "", token: "", certificate: "" };
type Connection = typeof empty;
function restore() {
  try {
    const data = SecureStore.getItem(key);
    if (!data) return { ...empty, status: "empty" };
    const { base, token, certificate } = JSON.parse(data);
    if (
      typeof base !== "string" ||
      typeof token !== "string" ||
      typeof certificate !== "string" ||
      !token.trim()
    )
      throw Error();
    gatewayUrl(base);
    return { base, token, certificate, status: "saved" };
  } catch {
    return { ...empty, status: "error" };
  }
}
export function useConnection() {
  const [connection, set] = useState(restore);
  function update({ base, token, certificate }: Connection) {
    const next = { base, token, certificate };
    let valid = !!token.trim();
    try {
      gatewayUrl(base);
    } catch {
      valid = false;
    }
    try {
      // One synchronous replacement prevents an old secret being restored with a new host.
      SecureStore.setItem(key, valid ? JSON.stringify(next) : "");
      set({ ...next, status: valid ? "saved" : "empty" });
    } catch {
      set({ ...next, status: "error" });
    }
  }
  return { ...connection, update, forget: () => update(empty) };
}
