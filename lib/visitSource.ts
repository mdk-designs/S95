/** How the visitor first arrived, kept for this browser tab only (no cookie). */
const KEY = "visit-source";

const SEARCH_AND_SOCIAL: [RegExp, string][] = [
  [/(^|\.)google\./, "Google search"],
  [/(^|\.)bing\.com$/, "Bing search"],
  [/(^|\.)(duckduckgo|yahoo|ecosia)\.com$/, "Web search"],
  [/(^|\.)instagram\.com$/, "Instagram"],
  [/(^|\.)(facebook\.com|fb\.com)$/, "Facebook"],
  [/(^|\.)(linkedin\.com|lnkd\.in)$/, "LinkedIn"],
  [/(^|\.)(tiktok\.com)$/, "TikTok"],
  [/(^|\.)(twitter\.com|x\.com|t\.co)$/, "X (Twitter)"],
  [/(^|\.)(whatsapp\.com|wa\.me)$/, "WhatsApp"],
  [/(^|\.)(youtube\.com)$/, "YouTube"],
  [/(^|\.)(chatgpt\.com|perplexity\.ai|claude\.ai)$/, "AI assistant"],
];

export function describeSource(pageUrl: string, referrer: string): string {
  const page = new URL(pageUrl);
  const q = page.searchParams;
  const campaign = ["utm_source", "utm_medium", "utm_campaign"].map((k) => q.get(k)?.trim()).filter(Boolean);
  if (campaign.length) return `Campaign: ${campaign.join(" / ")}`;
  if (q.has("gclid")) return "Google Ads";
  try {
    const host = new URL(referrer).hostname.replace(/^www\./, "");
    if (host && host !== page.hostname.replace(/^www\./, "")) {
      return SEARCH_AND_SOCIAL.find(([pattern]) => pattern.test(host))?.[1] ?? `Link on ${host}`;
    }
  } catch {
    // No referrer: typed address, bookmark, or an app that hides where it came from
  }
  return "Direct (typed address, bookmark or app)";
}

/** Call on the first page of a visit; later pages keep the original answer. */
export function rememberVisitSource() {
  try {
    if (!sessionStorage.getItem(KEY)) {
      sessionStorage.setItem(KEY, describeSource(window.location.href, document.referrer).slice(0, 200));
    }
  } catch {
    // Storage blocked: the enquiry still works without it
  }
}

export function visitSource(): string {
  try {
    return sessionStorage.getItem(KEY) ?? "";
  } catch {
    return "";
  }
}
