// Every FormSubmit form on the site sends in the background and, on success,
// is replaced by the data request: what report to pull, a note to forward to
// the office manager, and what happens next. The same request goes out by
// email (FormSubmit _autoresponse) so the requester has a copy.
// Business contact info only. No patient data is asked for or sent.
(function () {
  var TO = "hello@im-patient-focused.com";

  var NOTE =
    "Hi, could you pull a report from our scheduling system for the last 12 months? " +
    "For each procedure type: total scheduled, total cancelled, and total no-shows. " +
    "Counts only, no patient names or details. Please email it to " + TO + ". " +
    "It should take about 15 minutes. Thanks!";

  var AUTORESPONSE =
    "Thanks for requesting a cancellation diagnostic from Patient Focused.\n\n" +
    "Here is the one report we need. Your office manager can pull it from your scheduling system in about 15 minutes:\n\n" +
    "- The last 12 months, broken out by procedure type\n" +
    "- Total scheduled, total cancelled, and total no-shows for each\n" +
    "- Counts only. No patient names, dates of birth, record numbers or chart detail.\n\n" +
    "A note you can forward to your office manager:\n\n" + NOTE + "\n\n" +
    "Once it arrives, we send back a written report and a short recorded walkthrough of your numbers. " +
    "If your system can't pull it cleanly, reply to this email and we'll set up a simple tracking sheet instead.\n\n" +
    "Patient Focused\n" + TO;

  var css =
    ".pf-done{text-align:left;color:var(--navy,#0B1F33);font-size:14px;line-height:1.55}" +
    ".pf-done h3{font-family:var(--serif,Georgia,serif);font-weight:400;font-size:22px;margin:0 0 8px}" +
    ".pf-done p{margin:0 0 12px;color:var(--slate,#334155)}" +
    ".pf-done ul{margin:0 0 14px;padding-left:18px;color:var(--slate,#334155)}" +
    ".pf-done li{margin-bottom:4px}" +
    ".pf-tag{font-family:var(--mono,monospace);font-size:10px;letter-spacing:.15em;text-transform:uppercase;color:var(--teal,#1F7A6E);margin-bottom:10px}" +
    ".pf-note{background:var(--ice,#F1F5F9);border:1px solid var(--border,#E2E8F0);border-radius:10px;padding:12px 14px;font-size:13px;color:var(--navy,#0B1F33);margin-bottom:8px}" +
    ".pf-copy{background:none;border:1px solid var(--teal,#1F7A6E);color:var(--teal,#1F7A6E);border-radius:8px;padding:7px 12px;font:inherit;font-size:13px;font-weight:500;cursor:pointer;margin-bottom:14px}" +
    ".pf-copy:hover{background:var(--teal,#1F7A6E);color:#fff}" +
    ".pf-small{font-size:12px;color:var(--muted,#64748B)}" +
    ".pf-err{display:none;margin-top:10px;font-size:13px;color:#B42318;text-align:center}" +
    ".pf-err a{color:inherit}";

  function el(tag, attrs, html) {
    var n = document.createElement(tag);
    for (var k in attrs) n.setAttribute(k, attrs[k]);
    if (html != null) n.innerHTML = html;
    return n;
  }
  function hidden(form, name, value) {
    if (form.querySelector('[name="' + name + '"]')) return;
    form.appendChild(el("input", { type: "hidden", name: name, value: value }));
  }
  function esc(s) { return s.replace(/&/g, "&amp;").replace(/</g, "&lt;"); }

  function successPanel() {
    var box = el("div", { class: "pf-done", role: "status", tabindex: "-1" },
      '<div class="pf-tag">&check; Received</div>' +
      "<h3>Here&rsquo;s the one report we need.</h3>" +
      "<p>Your office manager can pull it from your scheduling system in about 15 minutes:</p>" +
      "<ul><li>The last 12 months, by procedure type</li>" +
      "<li>Total scheduled, cancelled, and no-shows for each</li>" +
      "<li>Counts only. No patient names, dates of birth, record numbers or chart detail.</li></ul>" +
      "<p style=\"margin-bottom:6px\"><strong>Forward this to your office manager:</strong></p>" +
      '<div class="pf-note">' + esc(NOTE) + "</div>" +
      '<button type="button" class="pf-copy">Copy note</button>' +
      "<p>Once it arrives, we send back a written report and a short recorded walkthrough of your numbers.</p>" +
      '<p class="pf-small">We&rsquo;ve emailed you this request too. If your system can&rsquo;t pull it cleanly, reply to that email and we&rsquo;ll set up a simple tracking sheet instead.</p>');
    var btn = box.querySelector(".pf-copy");
    btn.addEventListener("click", function () {
      var done = function () { btn.textContent = "Copied"; };
      try {
        navigator.clipboard.writeText(NOTE).then(done, function () { selectNote(box); });
      } catch (e) { selectNote(box); }
    });
    return box;
  }
  function selectNote(box) {
    try {
      var r = document.createRange(); r.selectNodeContents(box.querySelector(".pf-note"));
      var s = window.getSelection(); s.removeAllRanges(); s.addRange(r);
    } catch (e) {}
  }

  function wire(form) {
    var action = form.getAttribute("action") || "";
    if (action.indexOf("formsubmit.co/") === -1) return;
    var ajax = action.indexOf("/ajax/") === -1 ? action.replace("formsubmit.co/", "formsubmit.co/ajax/") : action;
    hidden(form, "_captcha", "false");
    hidden(form, "_template", "table");
    hidden(form, "_autoresponse", AUTORESPONSE);
    hidden(form, "page", location.pathname);

    var err = el("div", { class: "pf-err", role: "alert" },
      'That didn&rsquo;t go through. Try again, or email <a href="mailto:' + TO + '">' + TO + "</a>.");
    form.appendChild(err);

    form.addEventListener("submit", function (e) {
      e.preventDefault();
      var btn = form.querySelector('[type="submit"]');
      if (btn) { btn.disabled = true; btn.style.opacity = ".6"; }
      err.style.display = "none";
      fetch(ajax, { method: "POST", body: new FormData(form), headers: { Accept: "application/json" } })
        .then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) { return r.ok && String(j.success) === "true"; }); })
        .catch(function () { return false; })
        .then(function (ok) {
          if (btn) { btn.disabled = false; btn.style.opacity = ""; }
          if (!ok) { err.style.display = "block"; return; }
          // the form's own wrapper: hide old "within one business day" notes and the form
          var wrap = form.parentNode;
          var old = wrap.querySelectorAll(".f-success, .m-note");
          for (var i = 0; i < old.length; i++) old[i].style.display = "none";
          if (wrap.classList.contains("modal-card")) {
            var heads = wrap.querySelectorAll(".modal-title, .modal-sub");
            for (var h = 0; h < heads.length; h++) heads[h].style.display = "none";
          }
          var panel = successPanel();
          form.parentNode.replaceChild(panel, form);
          panel.focus();
        });
    });
  }

  function init() {
    document.head.appendChild(el("style", {}, css));
    var forms = document.querySelectorAll("form");
    for (var i = 0; i < forms.length; i++) wire(forms[i]);
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
