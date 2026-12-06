// Security fix S3 (#53): custom skill names are shown as text, never run as HTML.
const test = require("node:test");
const assert = require("node:assert/strict");
const { escapeHtml } = require("./load-data")();

test("HTML special characters are escaped", () => {
  assert.equal(escapeHtml(`<b>"hi" & 'bye'</b>`), "&lt;b&gt;&quot;hi&quot; &amp; &#39;bye&#39;&lt;/b&gt;");
});

test("a script-like skill name becomes harmless text", () => {
  assert.equal(escapeHtml("<svg onload=alert(1)>"), "&lt;svg onload=alert(1)&gt;");
});

test("ordinary skill names are unchanged", () => {
  for (const name of ["Python", "C++", "Project management", "Node.js"]) assert.equal(escapeHtml(name), name);
});
