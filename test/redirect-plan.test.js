"use strict";

const assert = require("assert");
const fs = require("fs");
const path = require("path");
const vm = require("vm");

const htmlPath = path.join(__dirname, "..", "redirect-app.html");
const html = fs.readFileSync(htmlPath, "utf8");
const scriptMatch = html.match(/<script>([\s\S]*?)<\/script>/);
assert.ok(scriptMatch, "expected one inline script");
const script = scriptMatch[1];

const sandbox = {
  module: { exports: {} },
  process: { env: { REDIRECT_TEST: "1" } },
  console: console
};
vm.createContext(sandbox);
vm.runInContext(script, sandbox, { filename: "redirect-app.html" });
const api = sandbox.module.exports;

const IPHONE = "Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1";
const IPAD = "Mozilla/5.0 (iPad; CPU OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1";
const IPOD = "Mozilla/5.0 (iPod touch; CPU iPhone OS 15_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/15.0 Mobile/15E148 Safari/604.1";
const ANDROID = "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Mobile Safari/537.36";
const DESKTOP = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36";
const MAC = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Safari/605.1.15";
const TABLET_WORD = "Mozilla/5.0 (X11; Tablet; rv:109.0) Gecko/20100101 Firefox/115.0";
const WINDOWS_PHONE = "Mozilla/5.0 (Mobile; Windows Phone 8.1; Android 4.0; ARM; Trident/7.0; Touch; rv:11.0; IEMobile/11.0; NOKIA; Lumia 635) like iPhone OS 7_0_3 Mac OS X AppleWebKit/537 (KHTML, like Gecko) Mobile Safari/537";

function env(overrides) {
  return Object.assign({
    userAgent: DESKTOP,
    platform: "Win32",
    maxTouchPoints: 0,
    locationSearch: ""
  }, overrides);
}

function harness(overrides) {
  let hidden = false;
  let now = 0;
  let seq = 1;
  const timers = [];
  const navigations = [];
  const statuses = [];
  const visibilityListeners = [];
  const pagehideListeners = [];

  function pump() {
    let progressed = true;
    while (progressed) {
      progressed = false;
      for (const timer of timers) {
        if (!timer.cleared && !timer.ran && timer.at <= now) {
          timer.ran = true;
          progressed = true;
          timer.fn();
        }
      }
    }
  }

  const deps = Object.assign({
    userAgent: DESKTOP,
    platform: "Win32",
    maxTouchPoints: 0,
    locationSearch: "",
    isHidden: function () { return hidden; },
    setStatus: function (text) { statuses.push(text); },
    replace: function (url) { navigations.push(url); },
    setTimeout: function (fn, ms) {
      const id = seq++;
      timers.push({ id: id, fn: fn, at: now + ms, cleared: false, ran: false });
      return id;
    },
    clearTimeout: function (id) {
      const timer = timers.find(function (item) { return item.id === id; });
      if (timer) timer.cleared = true;
    },
    onVisibilityChange: function (fn) { visibilityListeners.push(fn); },
    onPageHide: function (fn) { pagehideListeners.push(fn); }
  }, overrides || {});

  return {
    deps: deps,
    navigations: navigations,
    statuses: statuses,
    advance: function (ms) {
      now += ms;
      pump();
    },
    hide: function () {
      hidden = true;
      visibilityListeners.forEach(function (fn) { fn(); });
    },
    show: function () {
      hidden = false;
      visibilityListeners.forEach(function (fn) { fn(); });
    },
    pagehide: function () {
      pagehideListeners.forEach(function (fn) { fn(); });
      pump();
    }
  };
}

assert.strictEqual(api.detectPlatform(env({ userAgent: IPHONE })), "ios");
assert.strictEqual(api.detectPlatform(env({ userAgent: IPAD })), "ios");
assert.strictEqual(api.detectPlatform(env({ userAgent: IPOD })), "ios");
assert.strictEqual(api.detectPlatform(env({ userAgent: ANDROID })), "android");
assert.strictEqual(api.detectPlatform(env({ userAgent: DESKTOP })), "web");
assert.strictEqual(api.detectPlatform(env({ userAgent: TABLET_WORD })), "web");
assert.strictEqual(api.detectPlatform(env({ userAgent: WINDOWS_PHONE })), "web");
assert.strictEqual(api.detectPlatform(env({
  userAgent: MAC,
  platform: "MacIntel",
  maxTouchPoints: 5
})), "ios");
assert.strictEqual(api.detectPlatform(env({
  userAgent: MAC,
  platform: "MacIntel",
  maxTouchPoints: 0
})), "web");
assert.strictEqual(api.detectPlatform(env({
  userAgent: "Mozilla/5.0",
  userAgentData: { platform: "Android" }
})), "android");
assert.strictEqual(api.detectPlatform(env({
  userAgent: "Mozilla/5.0",
  userAgentData: { platform: "iOS" }
})), "ios");

assert.strictEqual(api.isSafeHttpUrl(api.CONFIG.iosStoreUrl), true);
assert.strictEqual(api.isSafeHttpUrl(api.CONFIG.androidStoreUrl), true);
assert.strictEqual(api.isSafeHttpUrl(api.CONFIG.webUrl), true);
assert.strictEqual(api.isSafeHttpUrl("http://localhost:8080/redirect"), true);
assert.strictEqual(api.isSafeHttpUrl("http://127.0.0.1/app"), true);
assert.strictEqual(api.isSafeHttpUrl("http://devomman.com"), false);
assert.strictEqual(api.isSafeHttpUrl("javascript:alert(1)"), false);
assert.strictEqual(api.isSafeHttpUrl("data:text/html,hi"), false);
assert.strictEqual(api.isSafeHttpUrl("https://user:pass@apps.apple.com/app/id1"), false);
assert.strictEqual(api.isSafeHttpUrl("https://user@apps.apple.com/app/id1"), false);
assert.strictEqual(api.isSafeHttpUrl("//evil.example"), false);
assert.strictEqual(api.isSafeHttpUrl(" https://example.com"), false);
assert.strictEqual(api.isSafeHttpUrl("https://example.com\\@evil.example"), false);
assert.strictEqual(api.isSafeHttpUrl("https://example.com/%0aevil"), false);
assert.strictEqual(api.isSafeHttpUrl("https://apps.apple.com.evil.example/app"), true);

assert.strictEqual(api.isSafeDeepLink(""), false);
assert.strictEqual(api.isSafeDeepLink("myapp://open"), true);
assert.strictEqual(api.isSafeDeepLink("javascript:alert(1)"), false);
assert.strictEqual(api.isSafeDeepLink("intent://scan/#Intent;scheme=https;end"), false);
assert.strictEqual(api.isSafeDeepLink("myapp://foo#Intent;scheme=https;package=com.evil;end"), false);
assert.strictEqual(api.isSafeDeepLink("myapp://foo;package=com.evil"), false);
assert.strictEqual(api.isSafeDeepLink("https://example.com/path"), false);

assert.strictEqual(api.isSafeAndroidPackage("com.example.app"), true);
assert.strictEqual(api.isSafeAndroidPackage("not a package"), false);
assert.strictEqual(api.isSafeAndroidPackage(".com.example"), false);

const desktopPlan = api.planRedirect(api.CONFIG, env({
  locationSearch: "?url=https://evil.example/phish&next=https://attacker.test"
}));
assert.strictEqual(desktopPlan.type, "navigate");
assert.strictEqual(desktopPlan.url, api.CONFIG.webUrl);

const iphonePlan = api.planRedirect(api.CONFIG, env({ userAgent: IPHONE, locationSearch: "?redirect=https://evil.example" }));
assert.strictEqual(iphonePlan.type, "navigate");
assert.strictEqual(iphonePlan.url, api.CONFIG.iosStoreUrl);

const androidPlan = api.planRedirect(api.CONFIG, env({ userAgent: ANDROID }));
assert.strictEqual(androidPlan.url, api.CONFIG.androidStoreUrl);

assert.strictEqual(api.planRedirect(Object.assign({}, api.CONFIG, {
  webUrl: "javascript:alert(1)"
}), env()).type, "stay");

assert.strictEqual(api.planRedirect(Object.assign({}, api.CONFIG, {
  iosStoreUrl: "https://user:secret@apps.apple.com/app/id1"
}), env({ userAgent: IPHONE })).type, "stay");

const deepConfig = Object.assign({}, api.CONFIG, {
  iosDeepLink: "myapp://open",
  androidDeepLink: "myapp://product/42?ref=fb",
  androidPackage: "com.example.app",
  fallbackDelayMs: 10
});
const iosDeep = api.planRedirect(deepConfig, env({ userAgent: IPHONE }));
assert.strictEqual(iosDeep.type, "deep-link");
assert.strictEqual(iosDeep.deepLink, "myapp://open");
assert.strictEqual(iosDeep.fallbackUrl, api.CONFIG.iosStoreUrl);
assert.strictEqual(iosDeep.delayMs, 700);

const androidDeep = api.planRedirect(deepConfig, env({ userAgent: ANDROID }));
assert.strictEqual(androidDeep.type, "deep-link");
assert.ok(androidDeep.deepLink.indexOf("intent://product/42?ref=fb#Intent;scheme=myapp;package=com.example.app;") === 0);
assert.ok(androidDeep.deepLink.indexOf("S.browser_fallback_url=" + encodeURIComponent(api.CONFIG.androidStoreUrl)) !== -1);
assert.ok(androidDeep.deepLink.indexOf(api.CONFIG.androidStoreUrl) === -1);
assert.strictEqual(androidDeep.fallbackUrl, api.CONFIG.androidStoreUrl);

const injected = api.planRedirect(Object.assign({}, api.CONFIG, {
  androidDeepLink: "myapp://foo#Intent;scheme=https;package=com.evil;S.browser_fallback_url=https://evil.example;end",
  androidPackage: "com.example.app"
}), env({ userAgent: ANDROID }));
assert.strictEqual(injected.type, "navigate");
assert.strictEqual(injected.url, api.CONFIG.androidStoreUrl);

const webIgnoresDeepLink = api.planRedirect(deepConfig, env({ userAgent: DESKTOP }));
assert.strictEqual(webIgnoresDeepLink.type, "navigate");
assert.strictEqual(webIgnoresDeepLink.url, api.CONFIG.webUrl);

assert.strictEqual(api.clampDelay("nope"), 1600);
assert.strictEqual(api.clampDelay(999999), 4000);

const direct = harness({ userAgent: DESKTOP });
api.startRedirect(api.CONFIG, direct.deps);
assert.deepStrictEqual(direct.navigations, [api.CONFIG.webUrl]);

const unsafe = harness();
const stayed = api.startRedirect(Object.assign({}, api.CONFIG, { webUrl: "data:text/html,x" }), unsafe.deps);
assert.strictEqual(stayed.type, "stay");
assert.deepStrictEqual(unsafe.navigations, []);
assert.ok(unsafe.statuses[0].indexOf("did not redirect") !== -1);

const timed = harness({ userAgent: IPHONE });
api.startRedirect(deepConfig, timed.deps);
assert.deepStrictEqual(timed.navigations, ["myapp://open"]);
timed.advance(699);
assert.strictEqual(timed.navigations.length, 1);
timed.advance(1);
assert.deepStrictEqual(timed.navigations, ["myapp://open", api.CONFIG.iosStoreUrl]);

const cancelled = harness({ userAgent: IPHONE });
api.startRedirect(deepConfig, cancelled.deps);
cancelled.hide();
cancelled.advance(5000);
assert.deepStrictEqual(cancelled.navigations, ["myapp://open"]);
cancelled.show();
cancelled.advance(499);
assert.strictEqual(cancelled.navigations.length, 1);
cancelled.advance(1);
assert.deepStrictEqual(cancelled.navigations, ["myapp://open", api.CONFIG.iosStoreUrl]);

const spuriousHide = harness({ userAgent: IPHONE });
api.startRedirect(deepConfig, spuriousHide.deps);
spuriousHide.pagehide();
assert.deepStrictEqual(spuriousHide.navigations, ["myapp://open"]);
spuriousHide.advance(500);
assert.deepStrictEqual(spuriousHide.navigations, ["myapp://open", api.CONFIG.iosStoreUrl]);

const realLeave = harness({ userAgent: IPHONE });
api.startRedirect(deepConfig, realLeave.deps);
realLeave.hide();
realLeave.pagehide();
realLeave.advance(5000);
assert.deepStrictEqual(realLeave.navigations, ["myapp://open"]);

const blockedScheme = harness({
  userAgent: IPHONE,
  replace: function () { throw new Error("navigation blocked"); }
});
api.startRedirect(deepConfig, blockedScheme.deps);
assert.ok(blockedScheme.statuses.indexOf("The app link was blocked. Opening the store…") !== -1);

const queryA = api.planRedirect(api.CONFIG, env({ locationSearch: "" }));
const queryB = api.planRedirect(api.CONFIG, env({ locationSearch: "?url=https://evil.example" }));
assert.deepStrictEqual(queryA, queryB);

assert.ok(!/\bURLSearchParams\b/.test(script));
assert.ok(!/\bwindow\.location\s*=/.test(script));
assert.ok(!/\blocation\.href\s*=/.test(script));
assert.ok(/\blocation\.replace\(/.test(script));
assert.ok(!/=>/.test(script));
assert.ok(!/\b(let|const)\b/.test(script));
assert.ok(/visibilitychange/.test(script));
assert.ok(/pagehide/.test(script));
assert.match(html, /<!DOCTYPE html>/i);
assert.match(html, /<html lang="en">/);
assert.match(html, /name="viewport"/);
assert.match(html, /base-uri 'none'/);
assert.match(html, /name="referrer" content="no-referrer"/);
assert.match(html, /id="redirect-status"/);
assert.match(html, /<noscript>/);

console.log("redirect-plan tests passed");
