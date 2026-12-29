const subjects = {
  quote: "New Quote Request",
  emergency: "URGENT: Emergency Repair Request",
  portal: "New Portal Access Request",
};
const labels = {
  name: "Name", email: "Email", phone: "Phone", project_type: "Project Type",
  service: "Service Requested", project_details: "Project Details",
  company: "Company", reason: "Reason for Access",
};
const fields = {
  quote: { name: 150, email: 254, phone: 40, project_type: 40, service: 40, project_details: 4000 },
  emergency: { name: 150, phone: 40, project_details: 4000 },
  portal: { name: 150, email: 254, phone: 40, company: 200, reason: 2000 },
};
const required = {
  quote: ["name", "email", "project_type", "service", "project_details"],
  emergency: ["name", "phone", "project_details"],
  portal: ["name", "email", "phone", "reason"],
};
const site = Deno.env.get("SUPABASE_URL");
const secret = JSON.parse(Deno.env.get("SUPABASE_SECRET_KEYS") || "{}").default ||
  Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
const encoder = new TextEncoder();

async function digest(value) {
  const bytes = await crypto.subtle.digest("SHA-256", encoder.encode(value));
  return new Uint8Array(bytes);
}

async function hasSecret(received, expected) {
  if (!expected || !received) return false;
  const [a, b] = await Promise.all([digest(received), digest(expected)]);
  return a.reduce((diff, value, i) => diff | (value ^ b[i]), 0) === 0;
}

async function db(path, method, body, prefer) {
  const headers = { apikey: secret, "Content-Type": "application/json" };
  if (!secret.startsWith("sb_secret_")) headers.Authorization = "Bearer " + secret;
  if (prefer) headers.Prefer = prefer;
  const res = await fetch(site + "/rest/v1/" + path, {
    method,
    headers,
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(10000),
  });
  if (!res.ok) throw new Error("Supabase " + path.split("?")[0] + " HTTP " + res.status);
  return res.status === 204 ? null : res.json();
}

async function deliver(requestId) {
  const key = Deno.env.get("RESEND_API_KEY");
  const from = Deno.env.get("WEBSITE_EMAIL_FROM");
  const to = "texprosoffice@gmail.com";
  if (!key || !from) return { configured: false, sent: 0, failed: 0 };
  const jobs = await db("rpc/claim_website_notifications", "POST", { only_id: requestId });
  let sent = 0;
  let failed = 0;
  for (const job of jobs) {
    try {
      const submitted = new Date(job.created_at).toLocaleString("en-US", { timeZone: "America/Chicago" });
      const lines = Object.entries(job.payload).map(([key, value]) => (labels[key] || key) + ": " + (value || "—"));
      const response = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          Authorization: "Bearer " + key,
          "Content-Type": "application/json",
          "Idempotency-Key": "texpro-website/" + job.request_id,
        },
        body: JSON.stringify({
          from, to: [to], subject: subjects[job.kind],
          text: ["Submitted: " + submitted, "", ...lines].join("\n"),
          ...(job.payload.email ? { reply_to: job.payload.email } : {}),
        }),
        signal: AbortSignal.timeout(8000),
      });
      if (!response.ok) throw new Error("Provider HTTP " + response.status);
      const provider = await response.json();
      await db("website_notifications?request_id=eq." + job.request_id, "PATCH", {
        sent_at: new Date().toISOString(), provider_id: provider.id,
      }, "return=minimal");
      sent++;
    } catch (error) {
      failed++;
      console.error("Notification delivery failed", job.request_id, error.message);
    }
  }
  return { configured: true, sent, failed };
}

function parseForm(kind, input) {
  if (!Object.hasOwn(fields, kind) || !input || typeof input !== "object" || Array.isArray(input)) return null;
  const clean = {};
  for (const [name, max] of Object.entries(fields[kind])) {
    const value = typeof input[name] === "string" ? input[name].trim() : "";
    if (value.length > max || (required[kind].includes(name) && !value)) return null;
    clean[name] = value;
  }
  if (clean.name.length < 2 || (clean.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(clean.email))) return null;
  if (clean.phone && !/^[0-9+().\s-]{7,40}$/.test(clean.phone)) return null;
  if (kind === "quote" && (!["Residential","Commercial","Industrial","Loading Dock","Other"].includes(clean.project_type) ||
    !["Overhead Door","Loading Dock","Commercial Project","Custom / Other"].includes(clean.service))) return null;
  if (clean.project_details && clean.project_details.length < 10) return null;
  return clean;
}

async function readBody(req) {
  const chunks = [];
  const reader = req.body?.getReader();
  if (!reader) throw new Error("Missing body");
  let size = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.length;
    if (size > 12000) {
      await reader.cancel();
      throw new Error("Body too large");
    }
    chunks.push(value);
  }
  const bytes = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.length; }
  return JSON.parse(new TextDecoder().decode(bytes));
}

Deno.serve(async (req) => {
  const headers = { "Cache-Control": "no-store" };
  const origin = req.headers.get("origin") || "";
  const allowed = new Set(["https://texprosolutionsllc.com", "https://www.texprosolutionsllc.com"]);
  for (const item of (Deno.env.get("WEBSITE_ALLOWED_ORIGINS") || "").split(",")) {
    if (item.trim()) allowed.add(item.trim());
  }
  const permitted = allowed.has(origin);
  if (permitted) {
    headers["Access-Control-Allow-Origin"] = origin;
    headers["Access-Control-Allow-Headers"] = "content-type, apikey, authorization, x-client-info";
    headers["Access-Control-Allow-Methods"] = "POST, OPTIONS";
    headers.Vary = "Origin";
  }
  const reply = (body, status = 200) => Response.json(body, { status, headers });
  if (req.method === "OPTIONS") return new Response(null, { status: permitted ? 204 : 403, headers });
  if (req.method !== "POST") return reply({ error: "Method not allowed." }, 405);
  if (await hasSecret(req.headers.get("x-website-cron"), Deno.env.get("WEBSITE_CRON_SECRET"))) {
    try {
      const result = await deliver(null);
      return reply(result, result.configured && !result.failed ? 200 : 503);
    } catch (error) {
      console.error("Notification worker failed", error.message);
      return reply({ error: "Dispatch failed." }, 503);
    }
  }
  if (!permitted) return reply({ error: "Request origin is not allowed." }, 403);
  if (!req.headers.get("content-type")?.startsWith("application/json")) {
    return reply({ error: "JSON is required." }, 415);
  }
  let body;
  try { body = await readBody(req); } catch { return reply({ error: "Invalid form data." }, 400); }
  const { kind, input, requestId, website } = body || {};
  if (website) return reply({ ok: true });
  if (typeof requestId !== "string" || !/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i.test(requestId)) {
    return reply({ error: "Invalid request reference." }, 400);
  }
  const payload = parseForm(kind, input);
  if (!payload) return reply({ error: "Check the required contact and request details." }, 400);
  try {
    const ip = req.headers.get("cf-connecting-ip") || "unknown";
    const day = new Date().toISOString().slice(0, 10);
    const rateKey = Array.from(await digest(secret + ":" + day + ":" + ip), (byte) =>
      byte.toString(16).padStart(2, "0")).join("");
    const saved = await db("rpc/submit_website_request", "POST", {
      request_id: requestId, kind, payload, rate_key: rateKey,
    });
    if (!saved) return reply({ error: "Too many requests. Try again in a few minutes or call our office." }, 429);
    const notification = deliver(requestId).catch((error) => console.error("Notification deferred", error.message));
    if (globalThis.EdgeRuntime?.waitUntil) globalThis.EdgeRuntime.waitUntil(notification);
    else await notification;
    return reply({ ok: true });
  } catch (error) {
    console.error("Website intake failed", error.message);
    return reply({ error: "We could not save your request. Please try again or call our office." }, 503);
  }
});
