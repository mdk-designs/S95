import { NextResponse } from "next/server";
import { site } from "@/lib/site";
import { newReference, visitRows } from "@/lib/visitDetails";

export const runtime = "nodejs";

const TEL_RE = /^[+()\d\s-]{7,20}$/;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// Light in-memory throttle (per server instance). Use a shared store (e.g. Upstash) if you scale out.
const hits = new Map<string, number[]>();
const WINDOW_MS = 10 * 60 * 1000;
const MAX_HITS = 5;

function limited(ip: string) {
  const now = Date.now();
  for (const [key, times] of hits) {
    if (now - times[times.length - 1] >= WINDOW_MS) hits.delete(key);
  }
  const recent = (hits.get(ip) ?? []).filter((t) => now - t < WINDOW_MS);
  recent.push(now);
  hits.set(ip, recent);
  return recent.length > MAX_HITS;
}

const clean = (v: unknown, max: number) => String(v ?? "").replace(/\r/g, "").trim().slice(0, max);
// Names go into the email subject, so keep them on one line.
const line = (v: unknown, max: number) => clean(v, max).replace(/\s+/g, " ");

// Browsers always send Origin on a POST; reject forms hosted on other sites.
function crossSite(req: Request) {
  const origin = req.headers.get("origin");
  if (!origin) return false;
  try {
    return new URL(origin).host !== req.headers.get("host");
  } catch {
    return true;
  }
}

export async function POST(req: Request) {
  if (crossSite(req)) return NextResponse.json({ error: "Invalid request." }, { status: 403 });
  if (Number(req.headers.get("content-length") ?? 0) > 64 * 1024) return NextResponse.json({ error: "Your message is too long." }, { status: 413 });

  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
  if (limited(ip)) return NextResponse.json({ error: "Too many requests." }, { status: 429 });

  let body: Record<string, unknown>;
  try {
    const parsed: unknown = await req.json();
    if (typeof parsed !== "object" || parsed === null) throw new Error("not an object");
    body = parsed as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }

  // Honeypot: pretend success so bots learn nothing.
  if (clean(body.website, 200)) return NextResponse.json({ ok: true });

  const name = line(body.name, 120);
  const company = line(body.company, 160);
  const email = clean(body.email, 200);
  const phone = line(body.phone, 40);
  const message = clean(body.message, 5000);

  if (!name || !EMAIL_RE.test(email) || !message) {
    return NextResponse.json({ error: "Please complete the required fields." }, { status: 422 });
  }
  if (phone && !TEL_RE.test(phone)) {
    return NextResponse.json({ error: "Please enter a valid phone number, or leave it empty." }, { status: 422 });
  }

  // The Google Apps Script that saves to the enquiries Google Sheet and emails it.
  const webhook = process.env.ENQUIRY_WEBHOOK_URL;
  if (!webhook) {
    if (process.env.NODE_ENV !== "production") {
      console.log("[contact] (not delivered: set ENQUIRY_WEBHOOK_URL)", { name, company, email, message });
      return NextResponse.json({ ok: true });
    }
    return NextResponse.json({ error: `Our online form isn’t available just yet. Please call or WhatsApp us on ${site.phone}.` }, { status: 503 });
  }

  const reference = newReference("S95");
  const res = await fetch(webhook, {
    method: "POST",
    signal: AbortSignal.timeout(30_000),
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      secret: process.env.ENQUIRY_WEBHOOK_SECRET,
      site: site.name,
      formTitle: "Contact form",
      replyTo: email,
      rows: [
        ["Full name", name],
        ["Company", company],
        ["Email", email],
        ["Telephone", phone],
        ["Message", message],
        ...visitRows(req.headers, body.visit_source, reference),
      ],
      files: [],
    }),
  }).catch(() => null);

  // The script answers 200 even when it fails, so check its reply.
  const result = (await res?.json().catch(() => null)) as { ok?: boolean; error?: string } | null | undefined;
  if (!res?.ok || !result?.ok) {
    console.error("[contact] not delivered:", result?.error ?? res?.status ?? "unreachable");
    return NextResponse.json({ error: `We couldn’t send your message. Please try again, or call us on ${site.phone}.` }, { status: 502 });
  }
  return NextResponse.json({ ok: true, reference });
}
