"use strict";

const assert = require("assert");
const path = require("path");
const { checkHtml, checkRepository } = require("../scripts/check-redirect-html");

function page(body) {
  return "<!DOCTYPE html><html><head><title>Redirect</title></head><body>" + body + "</body></html>";
}

assert.deepStrictEqual(checkHtml("page.html", page('<a href="https://apps.apple.com/app/id1">Store</a>')), []);
assert.deepStrictEqual(checkHtml("page.html", page('<a href="http://127.0.0.1:8080/app">Local</a>')), []);
assert.deepStrictEqual(checkHtml("page.html", page('<a href="myapp://open">App</a>')), []);

function fails(name, html, needle) {
  const problems = checkHtml(name, html);
  assert.ok(problems.some(function (problem) { return problem.indexOf(needle) !== -1; }), problems.join("\n"));
}

fails("page.html", page('<a href="javascript:alert(1)">x</a>'), "dangerous URL scheme");
fails("page.html", page("<a href='data:text/html,hi'>x</a>"), "dangerous URL scheme");
fails("page.html", page('<a href="https://user:pass@apps.apple.com/app/id1">x</a>'), "embedded credentials");
fails("page.html", page('<a href="//evil.example">x</a>'), "protocol-relative");
fails("page.html", page('<meta http-equiv="refresh" content="0;url=https://evil.example">'), "meta refresh");
fails("page.html", page('<base href="https://evil.example/">'), "base tag");
fails("page.html", page('<iframe src="https://evil.example"></iframe>'), "iframe");
fails("page.html", page('<a href="intent://scan/#Intent;scheme=https;package=com.evil;end">x</a>'), "blocked URL");
fails("page.html", "<html><title> </title></html>", "doctype");
fails("redirect-app.html", page("<p>No stores here</p>"), "App Store");

const repoProblems = checkRepository(path.join(__dirname, ".."));
assert.deepStrictEqual(repoProblems, [], repoProblems.join("\n"));

console.log("check-redirect-html tests passed");
