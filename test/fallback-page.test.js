"use strict";

const assert = require("assert");
const fs = require("fs");
const path = require("path");
const vm = require("vm");

const htmlPath = path.join(__dirname, "..", "fallback.html");
const html = fs.readFileSync(htmlPath, "utf8");
const scriptMatch = html.match(/<script>([\s\S]*?)<\/script>/);
assert.ok(scriptMatch, "expected one inline script");
const script = scriptMatch[1];

assert.match(html, /<!DOCTYPE html>/i);
assert.match(html, /<html lang="en">/);
assert.match(html, /name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover"/);
assert.match(html, /name="description"/);
assert.match(html, /name="color-scheme" content="light dark"/);
assert.match(html, /name="theme-color"/);
assert.match(html, /name="referrer" content="no-referrer"/);
assert.match(html, /<title>Continue to the app<\/title>/);
assert.match(html, /<header>/);
assert.match(html, /<main>/);
assert.match(html, /<footer>/);
assert.match(html, /<h1>Continue to the app<\/h1>/);
assert.match(html, /href="#destinations"/);
assert.match(html, /id="destinations"/);
assert.match(html, /id="suggestion" role="status"/);
assert.match(html, /prefers-reduced-motion:\s*reduce/);
assert.match(html, /prefers-color-scheme:\s*dark/);
assert.match(html, /forced-colors:\s*active/);
assert.match(html, /:focus-visible/);
assert.match(html, /min-height:\s*3\.25rem/);
assert.match(html, /env\(safe-area-inset-top\)/);
assert.ok(!/location\.(replace|href|assign)/.test(script));
assert.ok(!/\bwindow\.location\b/.test(script));
assert.ok(!/innerHTML/.test(script));
assert.ok(!/<base\b/i.test(html));
assert.ok(!/http-equiv\s*=\s*["']refresh["']/i.test(html));
assert.ok(!/<iframe\b/i.test(html));
assert.ok(!/\bjavascript\s*:/i.test(html));
assert.ok(!/\bdata\s*:/i.test(html));

const hrefs = [];
const hrefRe = /<a class="choice"[^>]*href="([^"]+)"/g;
let hrefMatch;
while ((hrefMatch = hrefRe.exec(html))) hrefs.push(hrefMatch[1]);
assert.deepStrictEqual(hrefs, [
  "https://apps.apple.com/app/idXXXXXXXXXX",
  "https://play.google.com/store/apps/details?id=xxxxxxxxxxx",
  "https://devomman.com"
]);
for (const href of hrefs) {
  assert.ok(html.indexOf(">" + href + "<") !== -1, "visible URL should match " + href);
  assert.strictEqual((html.match(new RegExp(href.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "g")) || []).length >= 2, true);
}
assert.match(html, /data-platform="ios"/);
assert.match(html, /data-platform="android"/);
assert.match(html, /data-platform="web"/);
assert.match(html, /rel="noopener noreferrer"/);

const sandbox = {
  module: { exports: {} },
  process: { env: { REDIRECT_TEST: "1" } },
  console: console
};
vm.createContext(sandbox);
vm.runInContext(script, sandbox, { filename: "fallback.html" });
const api = sandbox.module.exports;

const IPHONE = "Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 Version/17.5 Mobile/15E148 Safari/604.1";
const ANDROID = "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 Chrome/126.0.0.0 Mobile Safari/537.36";
const DESKTOP = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/126.0.0.0 Safari/537.36";
const MAC = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 Version/17.0 Safari/605.1.15";
const WINDOWS_PHONE = "Mozilla/5.0 (Mobile; Windows Phone 8.1; Android 4.0; IEMobile/11.0)";

assert.strictEqual(api.platformFrom({ userAgent: IPHONE }), "ios");
assert.strictEqual(api.platformFrom({ userAgent: ANDROID }), "android");
assert.strictEqual(api.platformFrom({ userAgent: DESKTOP }), "web");
assert.strictEqual(api.platformFrom({ userAgent: WINDOWS_PHONE }), "web");
assert.strictEqual(api.platformFrom({ userAgent: MAC, platform: "MacIntel", maxTouchPoints: 5 }), "ios");
assert.strictEqual(api.platformFrom({ userAgent: MAC, platform: "MacIntel", maxTouchPoints: 0 }), "web");

function fakeDocument() {
  const links = {
    ios: card("App Store"),
    android: card("Google Play"),
    web: card("Website")
  };
  return {
    links: links,
    querySelector: function (selector) {
      const match = selector.match(/data-platform="(\w+)"/);
      return match ? links[match[1]] : null;
    },
    getElementById: function (id) {
      if (id === "suggestion") return this.status;
      return null;
    },
    createElement: function () {
      return { className: "", textContent: "" };
    },
    status: { textContent: "Choose a destination. This page will not open one for you." }
  };
}

function card(title) {
  const top = { children: [], appendChild: function (node) { this.children.push(node); } };
  return {
    top: top,
    title: { textContent: title },
    querySelector: function (selector) {
      if (selector === ".choice-top") return top;
      if (selector === ".choice-title") return this.title;
      return null;
    }
  };
}

const doc = fakeDocument();
api.markSuggestion(doc, { userAgent: IPHONE });
assert.strictEqual(doc.links.ios.top.children.length, 1);
assert.strictEqual(doc.links.ios.top.children[0].textContent, "For this device");
assert.strictEqual(doc.links.android.top.children.length, 0);
assert.strictEqual(doc.links.web.top.children.length, 0);
assert.strictEqual(doc.status.textContent, "App Store is the match for this device. It stays closed until you use the link.");

const desktopDoc = fakeDocument();
api.markSuggestion(desktopDoc, { userAgent: DESKTOP });
assert.strictEqual(desktopDoc.links.web.top.children[0].textContent, "For this device");
assert.ok(desktopDoc.status.textContent.indexOf("Website") === 0);

console.log("fallback-page tests passed");
