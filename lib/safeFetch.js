// Fetches a public web page for the website reader, and nothing else:
// only http(s) on the normal ports, never a private or local address (checked again
// on every redirect), a time limit and a size limit.
import dns from "node:dns/promises";
import net from "node:net";

function isPrivate(ip) {
  if (net.isIPv4(ip)) {
    const [a, b] = ip.split(".").map(Number);
    return a === 0 || a === 10 || a === 127 || a >= 224 ||
      (a === 169 && b === 254) || (a === 172 && b >= 16 && b <= 31) ||
      (a === 192 && b === 168) || (a === 100 && b >= 64 && b <= 127) || (a === 198 && (b === 18 || b === 19));
  }
  const s = ip.toLowerCase();
  if (s.startsWith("::ffff:")) return isPrivate(s.slice(7));
  return s === "::" || s === "::1" || s.startsWith("fc") || s.startsWith("fd") || s.startsWith("fe80");
}

export function normaliseUrl(raw) {
  let s = String(raw || "").trim();
  if (!s || s.length > 300) return null;
  if (!/^https?:\/\//i.test(s)) s = "https://" + s;
  try {
    const u = new URL(s);
    if (!/^https?:$/.test(u.protocol) || u.username || u.password) return null;
    if (u.port && u.port !== "80" && u.port !== "443") return null;
    if (!u.hostname.includes(".")) return null;
    u.hash = "";
    return u;
  } catch { return null; }
}

export async function safeFetch(raw, { maxBytes = 1_500_000, timeoutMs = 6000, redirects = 3 } = {}) {
  let url = raw instanceof URL ? raw : normaliseUrl(raw);
  if (!url) throw new Error("bad-url");
  for (let hop = 0; hop <= redirects; hop++) {
    if (!/^https?:$/.test(url.protocol) || url.username || url.password) throw new Error("bad-url");
    if (url.port && url.port !== "80" && url.port !== "443") throw new Error("bad-url");
    const host = url.hostname.replace(/^\[|\]$/g, "");
    const addrs = net.isIP(host) ? [{ address: host }] : await dns.lookup(host, { all: true });
    if (!addrs.length || addrs.some((a) => isPrivate(a.address))) throw new Error("blocked");

    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), timeoutMs);
    try {
      const res = await fetch(url, {
        redirect: "manual",
        signal: ctrl.signal,
        headers: { "user-agent": "KeptDeskBot/1.0 (+https://keptdesk.com.au)", accept: "text/html,*/*;q=0.5" },
      });
      const loc = res.headers.get("location");
      if (res.status >= 300 && res.status < 400 && loc) { url = new URL(loc, url); continue; }
      const type = res.headers.get("content-type") || "";
      if (!res.ok || !/text\/html|application\/xhtml/i.test(type)) return { url: url.href, ok: false, text: "" };
      const reader = res.body.getReader();
      const chunks = []; let size = 0;
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        size += value.length; chunks.push(value);
        if (size > maxBytes) { ctrl.abort(); break; }
      }
      return { url: url.href, ok: true, text: Buffer.concat(chunks).toString("utf8") };
    } finally { clearTimeout(timer); }
  }
  throw new Error("too-many-redirects");
}

const ENT = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", rsquo: "’", lsquo: "‘", ndash: "–", mdash: "—", hellip: "…" };
function decode(s) {
  return s.replace(/&(#x?[0-9a-f]+|[a-z]+);/gi, (m, e) => {
    if (e[0] === "#") { const n = e[1] === "x" || e[1] === "X" ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10); return Number.isFinite(n) && n < 0x110000 ? String.fromCodePoint(n) : " "; }
    return ENT[e.toLowerCase()] ?? m;
  });
}

// Turns a page into plain text, plus the links and details worth keeping.
export function readPage(html, baseUrl) {
  const title = decode((html.match(/<title[^>]*>([\s\S]*?)<\/title>/i) || [])[1] || "").trim();
  const meta = (name) => decode(((html.match(new RegExp(`<meta[^>]+(?:name|property)=["']${name}["'][^>]*>`, "i")) || [])[0] || "").match(/content=["']([^"']*)["']/i)?.[1] || "");
  const description = meta("description") || meta("og:description");
  const siteName = meta("og:site_name");
  const themeColour = meta("theme-color");

  const links = [];
  for (const m of html.matchAll(/<a\b[^>]*href=["']([^"'#][^"']*)["'][^>]*>([\s\S]*?)<\/a>/gi)) {
    links.push({ href: decode(m[1].trim()), text: decode(m[2].replace(/<[^>]+>/g, " ")).replace(/\s+/g, " ").trim() });
  }

  const text = decode(
    html
      .replace(/<!--[\s\S]*?-->/g, " ")
      .replace(/<(script|style|noscript|svg|iframe|template)\b[\s\S]*?<\/\1>/gi, " ")
      .replace(/<\/(p|div|li|h[1-6]|tr|section|article|header|footer|br)>|<br\s*\/?>/gi, "\n")
      .replace(/<[^>]+>/g, " ")
  ).replace(/[ \t\f\v]+/g, " ").replace(/\n\s*\n+/g, "\n").trim();

  // Contact details a business usually links to.
  const contacts = {};
  for (const { href } of links) {
    const h = href.toLowerCase();
    if (h.startsWith("tel:") && !contacts.phone) contacts.phone = decodeURIComponent(href.slice(4)).replace(/[^\d+ ]/g, "").trim();
    else if (/wa\.me\/|api\.whatsapp\.com\/send/.test(h) && !contacts.whatsapp) contacts.whatsapp = (href.match(/wa\.me\/(\+?\d+)/i)?.[1] || href.match(/phone=(\+?\d+)/i)?.[1] || "");
    else if (/m\.me\/([\w.]+)/.test(h) && !contacts.messenger) contacts.messenger = href.match(/m\.me\/([\w.]+)/i)[1];
    else if (/facebook\.com\/([\w.]+)\/?$/.test(h) && !contacts.messenger) { const p = href.match(/facebook\.com\/([\w.]+)\/?$/i)[1]; if (!/^(sharer|share|profile\.php|groups|pages|events)$/i.test(p)) contacts.messenger = p; }
    else if (/instagram\.com\/([\w.]+)\/?/.test(h) && !contacts.instagram) { const p = href.match(/instagram\.com\/([\w.]+)/i)[1]; if (!/^(p|reel|explore|accounts)$/i.test(p)) contacts.instagram = p; }
  }

  // Pages on the same site that usually hold the useful facts.
  const base = new URL(baseUrl);
  const wanted = /about|service|contact|faq|price|pricing|hours|book|areas?|menu|treatments?|what-we-do/i;
  const seen = new Set([base.pathname.replace(/\/$/, "")]);
  const pages = [];
  for (const { href, text: label } of links) {
    let u; try { u = new URL(href, base); } catch { continue; }
    if (u.hostname.replace(/^www\./, "") !== base.hostname.replace(/^www\./, "") || !/^https?:$/.test(u.protocol)) continue;
    if (/\.(pdf|jpe?g|png|gif|webp|zip|docx?|mp4)$/i.test(u.pathname)) continue;
    const key = u.pathname.replace(/\/$/, "");
    if (seen.has(key)) continue;
    if (wanted.test(u.pathname) || wanted.test(label)) { seen.add(key); u.hash = ""; u.search = ""; pages.push(u); }
    if (pages.length >= 3) break;
  }

  return { title, description, siteName, themeColour, text, contacts, pages };
}
