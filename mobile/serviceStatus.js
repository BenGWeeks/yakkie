// Use fixed messages only. Network errors may contain private connection details.
export function serviceWarning(code, ui) {
  const messages = {
    setup: [
      "Add your gateway and access token in Settings.",
      "Add meg az átjárót és a hozzáférési tokent a beállításokban.",
      "Añade la pasarela y el token en Ajustes.",
      "Ajoutez la passerelle et le jeton dans les réglages.",
    ],
    auth: [
      "Gateway denied access. Check the token in Settings.",
      "Az átjáró megtagadta a hozzáférést. Ellenőrizd a tokent.",
      "Acceso denegado. Revisa el token en Ajustes.",
      "Accès refusé. Vérifiez le jeton dans les réglages.",
    ],
    tls: [
      "Couldn’t verify the gateway certificate. Check setup and the phone clock.",
      "Az átjáró tanúsítványa nem ellenőrizhető. Ellenőrizd a beállításokat és az órát.",
      "No se pudo verificar el certificado. Revisa los ajustes y la hora.",
      "Certificat non vérifié. Vérifiez les réglages et l’heure.",
    ],
    busy: [
      "Gateway busy. Try again shortly.",
      "Az átjáró foglalt. Próbáld újra később.",
      "Pasarela ocupada. Inténtalo de nuevo en breve.",
      "Passerelle occupée. Réessayez dans un instant.",
    ],
    service: [
      "Gateway responded, but speech processing is unavailable. Try again shortly.",
      "Az átjáró válaszolt, de a beszédfeldolgozás nem érhető el. Próbáld újra később.",
      "La pasarela respondió, pero el procesamiento de voz no está disponible. Inténtalo de nuevo.",
      "La passerelle a répondu, mais le traitement vocal est indisponible. Réessayez.",
    ],
    route: [
      "Unexpected gateway response. Check the address in Settings.",
      "Váratlan válasz. Ellenőrizd az átjáró címét a beállításokban.",
      "Respuesta inesperada. Revisa la dirección en Ajustes.",
      "Réponse inattendue. Vérifiez l’adresse dans les réglages.",
    ],
    timeout: [
      "Gateway timed out. Check the VPN and server, then retry.",
      "Az átjáró nem válaszolt időben. Ellenőrizd a VPN-t és a szervert.",
      "La pasarela tardó demasiado. Revisa la VPN y el servidor.",
      "Délai dépassé. Vérifiez le VPN et le serveur.",
    ],
    network: [
      "Can’t reach the gateway. Check your VPN and whether the server is running.",
      "Az átjáró nem érhető el. Ellenőrizd a VPN-t és a szervert.",
      "No se puede acceder a la pasarela. Comprueba la VPN y el servidor.",
      "Passerelle inaccessible. Vérifiez le VPN et le serveur.",
    ],
  };
  if (code === "OK") return "";
  if (code === "SETUP") return messages.setup[ui];
  if (code === "HTTP_401" || code === "HTTP_403") return messages.auth[ui];
  if (code === "CERT_EXPIRED")
    return [
      "Saved gateway certificate expired. Pair again in Settings.",
      "A mentett tanúsítvány lejárt. Párosítsd újra a Beállításokban.",
      "El certificado guardado ha caducado. Vuelve a vincular en Ajustes.",
      "Le certificat enregistré a expiré. Refaites l’association dans les réglages.",
    ][ui];
  if (code === "TLS") return messages.tls[ui];
  if (code === "HTTP_429") return messages.busy[ui];
  if (code === "TIMEOUT" || code === "HTTP_408" || code === "HTTP_504")
    return messages.timeout[ui];
  if (/^HTTP_5\d\d$/.test(code)) return messages.service[ui];
  if (/^HTTP_\d{3}$/.test(code) || code === "gateway")
    return messages.route[ui];
  return messages.network[ui];
}
