// Usage counts for the site's funnel, and where a visit came from.
// Each count sends its name, a short tag, the page path without its query, and a visit code: a random
// code this browser tab makes up and forgets when the tab closes.
// No cookies, no IP addresses, nothing typed into a form, and two visits can't be linked.
// Browsers that ask not to be tracked (Global Privacy Control or Do Not Track) send nothing.
(function () {
  var store = {
    get: function (k) { try { return sessionStorage.getItem(k); } catch (e) { return null; } },
    set: function (k, v) { try { sessionStorage.setItem(k, v); } catch (e) {} }
  };
  var off = navigator.globalPrivacyControl === true || navigator.doNotTrack === "1" || window.doNotTrack === "1";

  // Where this visit came from: campaign tags on the first page of the visit, kept for this tab only.
  // Attached to a form the visitor chooses to send, so a lead says which email or ad it came from.
  // A page opened from a tagged link replaces whatever was noted earlier in the same tab.
  var src = null, tags = {};
  try { src = JSON.parse(store.get("pf-src") || "null"); } catch (e) {}
  try {
    var q = new URLSearchParams(location.search);
    ["utm_source", "utm_medium", "utm_campaign", "utm_content", "utm_term", "ref"].forEach(function (k) {
      var v = (q.get(k) || "").slice(0, 80);
      if (v) tags[k] = v;
    });
  } catch (e) {}
  if (!src || Object.keys(tags).length) {
    src = tags;
    try {
      if (document.referrer) { var h = new URL(document.referrer).host; if (h && h !== location.host) src.referrer = h.slice(0, 80); }
      src.landing = location.pathname.slice(0, 120);
    } catch (e) {}
    store.set("pf-src", JSON.stringify(src));
  }
  window.pfSource = function () { return src; };

  var sid = store.get("pf-sid");
  if (!/^[a-z0-9]{12}$/.test(sid || "")) {
    try {
      sid = Array.from(crypto.getRandomValues(new Uint8Array(12)), function (b) { return "abcdefghijklmnopqrstuvwxyz0123456789"[b % 36]; }).join("");
    } catch (e) { sid = ""; }
    store.set("pf-sid", sid); store.set("pf-i", "0");
  }

  // The site is still on GitHub Pages, which can't receive counts, so they go to the Patient Focused Worker.
  // Plain text keeps the browser from needing a pre-check for another address. Use "/api/e" once the domain moves.
  var API = "https://patient-focused.dulaneydevon.workers.dev/api/e";

  function count(name, tag) {
    if (off) return;
    try {
      var i = (+store.get("pf-i") || 0) + 1;
      store.set("pf-i", String(i));
      var body = JSON.stringify({ name: name, tag: String(tag || "").slice(0, 60), sid: sid, i: i, path: location.pathname.slice(0, 160), src: src.utm_source || src.ref || "" });
      var sent = navigator.sendBeacon && navigator.sendBeacon(API, new Blob([body], { type: "text/plain" }));
      if (!sent) fetch(API, { method: "POST", headers: { "content-type": "text/plain" }, body: body, keepalive: true, mode: "no-cors" }).catch(function () {});
    } catch (e) {}
  }

  // Lead emails say where the visit came from: the source is added to a form as hidden fields when it's sent.
  window.pfAddSource = function (fd) {
    try { Object.keys(src || {}).forEach(function (k) { fd.append("source_" + k, src[k]); }); } catch (e) {}
  };
  document.addEventListener("submit", function (e) {
    var f = e.target;
    if (!f || !/formsubmit\.co/.test(f.action || "")) return;
    try {
      Array.prototype.forEach.call(f.querySelectorAll("input[data-pf-src]"), function (x) { x.remove(); });
      Object.keys(src || {}).forEach(function (k) {
        var x = document.createElement("input");
        x.type = "hidden"; x.name = "source_" + k; x.value = src[k]; x.setAttribute("data-pf-src", "");
        f.appendChild(x);
      });
    } catch (err) {}
    count("form_submit", f.id || (f.closest("[id]") || {}).id || "");
  }, true);
  window.pfCount = count;

  count("view");

  // Funnel steps: opening the diagnostic form, touching the calculator, downloading the report.
  function wrap(fn, name) {
    var orig = window[fn];
    if (typeof orig !== "function") return;
    window[fn] = function () { count(name); return orig.apply(this, arguments); };
  }
  function ready() {
    wrap("openForm", "form_open");
    wrap("openAudit", "audit_open");
    wrap("sendReportLead", "report_lead");
    var usedCalc = false;
    document.addEventListener("input", function (e) {
      if (!usedCalc && e.target && e.target.type === "range") { usedCalc = true; count("calc_use"); }
    });
    var report = document.getElementById("reportBtn");
    if (report) report.addEventListener("click", function () { count("report_download"); });
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", ready); else ready();
})();
