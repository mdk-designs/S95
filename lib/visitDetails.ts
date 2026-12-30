import { randomInt } from "node:crypto";

/** No look-alike characters, so a reference can be read out over the phone. */
const ALPHABET = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ";

/** e.g. "NL-261230-7F3K" (Dubai date, then random). */
export function newReference(prefix: string): string {
  const date = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Dubai" }).format(new Date()).replace(/-/g, "").slice(2);
  const code = Array.from({ length: 4 }, () => ALPHABET[randomInt(ALPHABET.length)]).join("");
  return `${prefix}-${date}-${code}`;
}

/** Approximate place from the hosting provider's headers. The IP address is never stored. */
export function approximateLocation(headers: Headers): string {
  const country = headers.get("x-vercel-ip-country") ?? "";
  let city = headers.get("x-vercel-ip-city") ?? "";
  try {
    city = decodeURIComponent(city);
  } catch {
    // Keep the raw value
  }
  let countryName = country;
  try {
    if (country) countryName = new Intl.DisplayNames(["en"], { type: "region" }).of(country) ?? country;
  } catch {
    // Unknown code: show it as it is
  }
  return [city, countryName].filter(Boolean).join(", ").slice(0, 120);
}

/** Extra rows for the sheet and email, after the visitor's own answers. */
export function visitRows(headers: Headers, source: unknown, reference: string): [string, string][] {
  return [
    ["How they found us", String(source ?? "").replace(/\s+/g, " ").trim().slice(0, 200) || "Unknown"],
    ["Approximate location", approximateLocation(headers) || "Unknown"],
    ["Reference", reference],
  ];
}
