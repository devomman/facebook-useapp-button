"use strict";

const fs = require("fs");
const path = require("path");

const DANGEROUS_SCHEMES = ["javascript", "data", "vbscript", "file", "blob", "filesystem"];
const URL_BLOCKED = new Set(DANGEROUS_SCHEMES.concat(["intent", "about", "chrome", "chrome-extension"]));

function checkHtml(name, text) {
  const problems = [];
  if (!/<!doctype html>/i.test(text)) problems.push(name + " is missing a doctype");
  const title = text.match(/<title>([^<]*)<\/title>/i);
  if (!title || !title[1].trim()) problems.push(name + " is missing a title");
  if (!/<\/html>/i.test(text)) problems.push(name + " is missing a closing html tag");
  if (/<base\b/i.test(text)) problems.push(name + " must not include a base tag");
  if (/<iframe\b/i.test(text)) problems.push(name + " must not include an iframe");
  if (/http-equiv\s*=\s*["']refresh["']/i.test(text)) problems.push(name + " must not use a meta refresh");
  if (/(?:href|src)\s*=\s*["']\/\//i.test(text) ||
      /location(?:\.(?:href|assign|replace))?\s*(?:=|\()\s*["']\/\//i.test(text)) {
    problems.push(name + " must not use a protocol-relative redirect");
  }

  const dangerous = new RegExp("\\b(?:" + DANGEROUS_SCHEMES.join("|") + ")\\s*:", "i");
  if (dangerous.test(text)) problems.push(name + " contains a dangerous URL scheme");

  const urlRe = /\b([a-z][a-z0-9+.-]*):\/\/([^"'\\\s<>)]+)/gi;
  let match;
  while ((match = urlRe.exec(text))) {
    const scheme = match[1].toLowerCase();
    const rest = match[2].replace(/[.,;]+$/, "");
    if (URL_BLOCKED.has(scheme)) {
      problems.push(name + " contains a blocked URL (" + scheme + ")");
      continue;
    }
    if (scheme === "http" || scheme === "https") {
      const authority = rest.split(/[/?#]/)[0];
      if (authority.indexOf("@") !== -1) problems.push(name + " contains a URL with embedded credentials");
      continue;
    }
    if (scheme.length > 64 || rest.length === 0 || rest.length > 2048 || /[#;@\\]/.test(rest)) {
      problems.push(name + " contains an unsafe app URL");
    }
  }

  if (name === "redirect-app.html") {
    if (text.indexOf("apps.apple.com") === -1) problems.push(name + " is missing an App Store URL");
    if (text.indexOf("play.google.com") === -1) problems.push(name + " is missing a Play Store URL");
  }
  return problems;
}

function checkRepository(root) {
  const problems = [];
  const readmePath = path.join(root, "README.md");
  if (!fs.existsSync(readmePath)) {
    problems.push("README.md is missing");
  } else {
    const readme = fs.readFileSync(readmePath, "utf8");
    if (readme.indexOf("redirect-app.html") === -1) problems.push("README.md should explain redirect-app.html");
    if (!/Use App/i.test(readme)) problems.push("README.md should explain the Use App button");
    if (readme.indexOf("github.com/omman/") !== -1) problems.push("README.md still points at the old image URL");
  }

  const pngPath = path.join(root, "fbuseappbutton.png");
  if (!fs.existsSync(pngPath)) {
    problems.push("fbuseappbutton.png is missing");
  } else {
    const buf = fs.readFileSync(pngPath);
    if (buf.length < 8 || buf[0] !== 0x89 || buf.toString("ascii", 1, 4) !== "PNG") {
      problems.push("fbuseappbutton.png is not a PNG");
    }
  }

  let names = [];
  try {
    names = fs.readdirSync(root).filter(function (name) { return name.endsWith(".html"); }).sort();
  } catch (err) {
    problems.push("cannot read " + root);
    return problems;
  }
  if (names.indexOf("redirect-app.html") === -1) problems.push("redirect-app.html is missing");
  for (let i = 0; i < names.length; i += 1) {
    const text = fs.readFileSync(path.join(root, names[i]), "utf8");
    problems.push.apply(problems, checkHtml(names[i], text));
  }
  return problems;
}

function main() {
  const problems = checkRepository(path.resolve(__dirname, ".."));
  if (problems.length) {
    for (let i = 0; i < problems.length; i += 1) console.error("error: " + problems[i]);
    process.exit(1);
  }
  console.log("Redirect HTML checks passed.");
}

if (require.main === module) main();

module.exports = { checkHtml: checkHtml, checkRepository: checkRepository };
