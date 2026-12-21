/* global URL */
// No bearer tokens or certificate material in links.
export function setupLink(value) {
  if (value.length > 1024 || value.includes("#")) return null;
  const match = value.split("?");
  if (
    match.length > 2 ||
    !["yakkie://setup", "yakkie://setup/"].includes(match[0])
  )
    return null;
  const result = { gateway: "", from: "", to: "" };
  if (!match[1]) return result;
  try {
    for (const part of match[1].split("&")) {
      const [key, encoded, extra] = part.split("=");
      if (
        !Object.hasOwn(result, key) ||
        result[key] ||
        !encoded ||
        extra !== undefined
      )
        return null;
      const v = decodeURIComponent(encoded);
      if (key === "gateway") {
        if (!v.startsWith("https://") || !/^[a-zA-Z0-9.:-]+$/.test(v.slice(8)))
          return null;
        const url = new URL(v);
        if (
          !url.hostname ||
          url.username ||
          url.password ||
          url.search ||
          url.hash
        )
          return null;
      } else if (
        !["hu", "en", "es", "fr"].includes(v) &&
        !(key === "from" && v === "auto")
      )
        return null;
      result[key] = v;
    }
    return result;
  } catch {
    return null;
  }
}

export function setupFile(value) {
  if (!value || value.length > 16384) return null;
  const [base, token, certificate = "", extra] = value.trim().split("#");
  if (
    extra !== undefined ||
    !token ||
    !/^[!-~]+$/.test(token) ||
    !/^[A-Za-z0-9+/=]*$/.test(certificate)
  )
    return null;
  try {
    const url = new URL(base);
    if (
      url.protocol !== "https:" ||
      url.username ||
      url.password ||
      url.search ||
      url.hash ||
      !url.hostname
    )
      return null;
    return { base, token, certificate };
  } catch {
    return null;
  }
}

// Pairing tickets are short-lived and separate from permanent access tokens.
export function pairLink(value) {
  if (typeof value !== "string" || value.length > 4096) return null;
  const [origin, ticket, certificate, extra] = value.split("&");
  if (
    extra !== undefined ||
    !origin.startsWith("yakkie://setup?gateway=") ||
    !ticket ||
    !/^pair=[A-Za-z0-9_-]{43}$/.test(ticket) ||
    (certificate !== undefined && !/^cert=[A-Za-z0-9_-]+$/.test(certificate))
  )
    return null;
  const address = setupLink(origin);
  if (!address?.gateway) return null;
  const der = (certificate?.slice(5) || "")
    .replace(/-/g, "+")
    .replace(/_/g, "/");
  if (der.length % 4 === 1) return null;
  return {
    gateway: address.gateway,
    code: ticket.slice(5),
    cert: der.padEnd(Math.ceil(der.length / 4) * 4, "="),
  };
}
