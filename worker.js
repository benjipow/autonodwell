// Cloudflare Worker entry point for the Autonodwell website.
// - Serves each page at its own URL (/how-it-works, /vision, /partner, ...) with that page's
//   title, description, canonical, social tags and schema written into the HTML, and with only
//   that page's content visible to crawlers (the other pages ride along in <template> tags so
//   in-page navigation still works). Page details live in site-meta.json.
// - Redirects autonodwell.com to www.autonodwell.com, trailing slashes and old Squarespace URLs.
// - Handles POST /api/inquiry (inquiry form, Try It Free, offer signup). The handler lives in
//   functions/api/inquiry.js. Settings: RESEND_API_KEY (secret), INQUIRY_TO, INQUIRY_FROM.
import { onRequestPost } from "./functions/api/inquiry.js";
import META from "./site-meta.json";

const PRIMARY_HOST = "www.autonodwell.com";
const REDIRECT_HOSTS = new Set(["autonodwell.com"]);
const ORIGIN = META.origin;
const PAGES = META.pages;
const BY_PATH = Object.fromEntries(Object.entries(PAGES).map(([name, p]) => [p.path, name]));

// Old Squarespace and common paths, sent to the closest new page (301).
const LEGACY = {
  // previous Squarespace site (seen in Cloudflare logs)
  "/products": "/", "/site-a-gold": "/", "/invest": "/partner",
  // home
  "/home": "/", "/index": "/", "/index.html": "/",
  // about the company and founder
  "/about": "/about-us", "/aboutus": "/about-us", "/our-story": "/about-us", "/mission": "/about-us", "/our-mission": "/about-us", "/who": "/about-us",
  "/company": "/about-us", "/team": "/about-us", "/our-team": "/about-us", "/people": "/about-us", "/leadership": "/about-us", "/founder": "/about-us",
  // how it works
  "/process": "/how-it-works", "/services": "/how-it-works", "/our-services": "/how-it-works", "/what-we-do": "/how-it-works",
  // contact and partners (the inquiry form)
  "/contact": "/partner", "/contact-us": "/partner", "/get-in-touch": "/partner", "/reach-us": "/partner",
  "/investors": "/partner", "/partners": "/partner", "/lenders": "/partner", "/builders": "/partner",
  // locations and local offers
  "/locations": "/offers", "/service-area": "/offers", "/service-areas": "/offers", "/areas-we-serve": "/offers", "/offer": "/offers", "/deals": "/offers",
  // policies
  "/privacy-policy": "/privacy", "/terms-of-service": "/terms", "/terms-and-conditions": "/terms",
  // start the dream home questionnaire
  "/get-started": "/try-it-free", "/try": "/try-it-free", "/start": "/#start", "/book": "/#start", "/book-now": "/#start", "/appointment": "/#start",
};
// Old Squarespace product pages (e.g. /products/p/model-a-ship) go to the home page, which shows the home models.
const LEGACY_PREFIXES = [["/products/", "/"]];

const esc = s => String(s).replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");
const setAttr = (attr, value) => ({ element(el) { el.setAttribute(attr, value); } });
const setText = text => ({ element(el) { el.setInnerContent(text); } });

function renderPage(html, name) {
  const p = PAGES[name];
  const url = ORIGIN + p.path;
  const webPage = {
    "@context": "https://schema.org", "@type": "WebPage", "@id": url + "#webpage", url, name: p.title,
    description: p.description, isPartOf: { "@id": ORIGIN + "/#website" }, about: { "@id": ORIGIN + "/#organization" }, inLanguage: "en-US",
  };
  return new HTMLRewriter()
    .on("html", { element(el) { el.setAttribute("data-routing", "path"); el.setAttribute("data-page", name); } })
    .on("title", setText(p.title))
    .on('meta[name="description"]', setAttr("content", p.description))
    .on('link[rel="canonical"]', setAttr("href", url))
    .on('meta[property="og:title"], meta[name="twitter:title"]', setAttr("content", p.title))
    .on('meta[property="og:description"], meta[name="twitter:description"]', setAttr("content", p.description))
    .on('meta[property="og:url"]', setAttr("content", url))
    .on("head", { element(el) { if (p.noindex) el.append('<meta name="robots" content="noindex, follow">', { html: true }); } })
    .on("script#ld-page", setText(JSON.stringify(webPage).replace(/</g, "\\u003c")))
    .on('script[id^="ld-faq-"]', { element(el) { if (el.getAttribute("id") !== "ld-faq-" + name) el.remove(); } })
    .on("article.page", {
      element(el) {
        if (el.getAttribute("id") === "page-" + name) {
          el.setAttribute("class", "page active");
        } else {
          // Inert for crawlers; the page's first script puts it back for visitors.
          el.before(`<template data-page="${esc(el.getAttribute("id"))}">`, { html: true });
          el.after("</template>", { html: true });
        }
      },
    })
    .transform(html);
}

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);

    if (url.pathname === "/api/inquiry") {
      if (request.method === "POST") return onRequestPost({ request, env, ctx });
      return new Response("Method not allowed", { status: 405, headers: { Allow: "POST" } });
    }
    if (url.pathname.startsWith("/api/")) return new Response("Not found", { status: 404 });

    // One address: www.autonodwell.com
    if (REDIRECT_HOSTS.has(url.hostname)) {
      url.hostname = PRIMARY_HOST;
      url.protocol = "https:";
      return Response.redirect(url.toString(), 301);
    }

    // /vision/ -> /vision
    if (url.pathname.length > 1 && url.pathname.endsWith("/")) {
      url.pathname = url.pathname.replace(/\/+$/, "");
      return Response.redirect(url.toString(), 301);
    }

    // Old URLs from the previous site
    const lower = url.pathname.toLowerCase();
    const legacy = LEGACY[lower] || LEGACY_PREFIXES.find(([prefix]) => lower.startsWith(prefix))?.[1];
    if (legacy) return Response.redirect(new URL(legacy, url).toString(), 301);

    // Site pages
    const name = BY_PATH[url.pathname];
    if (name && (request.method === "GET" || request.method === "HEAD")) {
      const res = await env.ASSETS.fetch(new Request(new URL("/", url), { headers: request.headers }));
      if (!res.ok) return res;
      const out = renderPage(res, name);
      const headers = new Headers(out.headers);
      headers.set("Link", `<${ORIGIN + PAGES[name].path}>; rel="canonical"`);
      if (PAGES[name].noindex) headers.set("X-Robots-Tag", "noindex, follow");
      return new Response(out.body, { status: 200, headers });
    }

    return env.ASSETS.fetch(request);
  },
};
