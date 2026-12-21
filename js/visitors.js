(function () {
  "use strict";

  var data = window.PORTFOLIO || {};
  var cfg = (data.profile && data.profile.visitors) || {};
  var code = String(cfg.goatcounter || "").trim().toLowerCase();
  window.portfolioTrack = function () {};
  if (!/^[a-z0-9-]+$/.test(code)) return;
  if (location.protocol === "file:" || /^(localhost|127\.)/.test(location.hostname)) return;

  var base = "https://" + code + ".goatcounter.com";
  var path = location.pathname.replace(/index\.html$/, "") || "/";
  var ready = false, queue = [], seen = {};

  window.goatcounter = { path: path };

  function send(ev) { window.goatcounter.count(ev); }

  window.portfolioTrack = function (id, title) {
    if (seen[id]) return;
    seen[id] = true;
    var ev = { path: "project-" + id, title: "Project: " + title, event: true };
    if (ready) send(ev); else queue.push(ev);
  };

  var s = document.createElement("script");
  s.async = true;
  s.src = "https://gc.zgo.at/count.js";
  s.setAttribute("data-goatcounter", base + "/count");
  s.addEventListener("load", function () {
    if (!window.goatcounter || typeof window.goatcounter.count !== "function") return;
    ready = true;
    queue.splice(0).forEach(send);
  });
  document.head.appendChild(s);

  var section = document.getElementById("visitors");
  if (!section || cfg.showCount === false) return;

  function countFallback(url) {
    return fetch("https://img.shields.io/badge/dynamic/json.json?label=count&query=%24.count&url=" + encodeURIComponent(url), window.AbortSignal && AbortSignal.timeout ? { signal: AbortSignal.timeout(8000) } : {})
      .then(function (r) { return r.json(); })
      .then(function (d) { return { count: /^[\d\s,.]+$/.test(d.message) ? d.message : "0" }; });
  }
  function count(name, start) {
    var url = base + "/counter/" + encodeURIComponent(name) + ".json" + (start ? "?start=" + start : "");
    return fetch(url)
      .then(function (r) { return r.ok ? r.json() : { count: "0" }; }, function () { return countFallback(url); })
      .then(function (d) { return String(d.count || "0"); })
      .catch(function () { return null; });
  }
  function countsThisVisit() { try { return localStorage.getItem("skipgc") !== "t"; } catch (e) { return true; } }
  function toNumber(text) { return parseInt(String(text).replace(/\D/g, ""), 10) || 0; }

  function loadTotals() {
    var today = new Date().toISOString().slice(0, 10);
    return Promise.all([count(path, today), count(path, "week"), count(path, "month"), count(path, "2026-12-01")]).then(function (v) {
      if (v.every(function (x) { return x === null; })) return false;
      var least = countsThisVisit() ? 1 : 0;
      ["today", "week", "month", "total"].forEach(function (k, i) {
        least = Math.max(least, toNumber(v[i]));
        section.querySelector('[data-visits="' + k + '"]').textContent = least.toLocaleString("en-US");
      });
      if (!least) return false;
      section.hidden = false;
      return true;
    });
  }

  function loadProjects() {
    var list = (data.projects || []).filter(function (p) { return !p.hidden && p.status !== "offer"; });
    return Promise.all(list.map(function (p) {
      return count("project-" + p.id).then(function (c) { return { title: p.title, text: c, n: toNumber(c) }; });
    })).then(function (rows) {
      rows = rows.filter(function (r) { return r.n > 0; }).sort(function (a, b) { return b.n - a.n; });
      if (!rows.length) return;
      var ul = document.getElementById("visits-projects");
      rows.forEach(function (r) {
        var li = document.createElement("li"), name = document.createElement("span"), bar = document.createElement("i"), num = document.createElement("b");
        name.textContent = r.title;
        num.textContent = r.text;
        bar.style.setProperty("--w", Math.max(2, r.n / rows[0].n * 100) + "%");
        li.append(name, bar, num);
        ul.appendChild(li);
      });
      document.getElementById("visits-projects-box").hidden = false;
    });
  }

  function setupDetails() {
    if (!cfg.details) return;
    var btn = document.getElementById("visits-details-btn"), box = document.getElementById("visits-details");
    btn.hidden = false;
    btn.addEventListener("click", function () {
      if (!box.firstChild) {
        var frame = document.createElement("iframe");
        frame.src = base + "/?hideui=1";
        frame.title = "Visitor statistics: countries, browsers and referring sites";
        box.appendChild(frame);
      }
      box.hidden = !box.hidden;
      btn.setAttribute("aria-expanded", String(!box.hidden));
      btn.textContent = box.hidden ? "Show countries and browsers" : "Hide countries and browsers";
    });
  }

  loadTotals().then(function (any) {
    if (!any) return;
    setupDetails();
    return loadProjects();
  }).catch(function () {});
})();
