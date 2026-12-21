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

  var projects = (data.projects || []).filter(function (p) { return !p.hidden; });

  function timeout() { return window.AbortSignal && AbortSignal.timeout ? { signal: AbortSignal.timeout(8000) } : {}; }
  function toNumber(value) { return parseInt(String(value).replace(/\D/g, ""), 10) || 0; }
  function format(n) { return n.toLocaleString("en-US"); }
  function countsThisVisit() { try { return localStorage.getItem("skipgc") !== "t"; } catch (e) { return true; } }

  function showTotals(values) {
    var least = countsThisVisit() ? 1 : 0;
    ["today", "week", "month", "total"].forEach(function (k) {
      least = Math.max(least, toNumber(values[k]));
      section.querySelector('[data-visits="' + k + '"]').textContent = format(least);
    });
    section.hidden = !least;
  }

  function showList(kind, rows, max) {
    rows = rows.filter(function (r) { return r.count > 0; }).sort(function (a, b) { return b.count - a.count; }).slice(0, max);
    if (!rows.length) return;
    var box = section.querySelector('[data-list="' + kind + '"]'), ul = box.querySelector("ul");
    ul.textContent = "";
    rows.forEach(function (r) {
      var li = document.createElement("li"), name = document.createElement("span"), num = document.createElement("b"), bar = document.createElement("i");
      name.textContent = r.name;
      num.textContent = format(r.count);
      bar.style.setProperty("--w", Math.max(2, r.count / rows[0].count * 100) + "%");
      li.append(name, num, bar);
      ul.appendChild(li);
    });
    box.hidden = false;
  }

  function showProjects(counts) {
    showList("projects", projects.map(function (p) { return { name: p.title.split(":")[0], count: counts[p.id] || 0 }; }), 8);
  }

  function fromFile() {
    if (!cfg.data) return Promise.reject(new Error("no data file"));
    return fetch(cfg.data, timeout()).then(function (r) {
      if (!r.ok) throw new Error("HTTP " + r.status);
      return r.json();
    }).then(function (d) {
      var counts = {};
      (d.projects || []).forEach(function (p) { counts[p.id] = toNumber(p.count); });
      showTotals(d);
      showList("countries", d.countries || [], 8);
      showList("browsers", d.browsers || [], 8);
      showProjects(counts);
    });
  }

  function countFallback(url) {
    return fetch("https://img.shields.io/badge/dynamic/json.json?label=count&query=%24.count&url=" + encodeURIComponent(url), timeout())
      .then(function (r) { return r.json(); })
      .then(function (d) { return { count: /^[\d\s,.]+$/.test(d.message) ? d.message : "0" }; });
  }
  function count(name, start) {
    var url = base + "/counter/" + encodeURIComponent(name) + ".json" + (start ? "?start=" + start : "");
    return fetch(url)
      .then(function (r) { return r.ok ? r.json() : { count: "0" }; }, function () { return countFallback(url); })
      .then(function (d) { return toNumber(d.count); })
      .catch(function () { return null; });
  }
  function fromCounter() {
    var today = new Date().toISOString().slice(0, 10);
    return Promise.all([count(path, today), count(path, "week"), count(path, "month"), count(path, "2026-12-01")]).then(function (v) {
      if (v.every(function (x) { return x === null; })) return;
      showTotals({ today: v[0], week: v[1], month: v[2], total: v[3] });
      var built = projects.filter(function (p) { return p.status !== "offer"; });
      return Promise.all(built.map(function (p) { return count("project-" + p.id); })).then(function (c) {
        var counts = {};
        built.forEach(function (p, i) { counts[p.id] = c[i]; });
        showProjects(counts);
      });
    });
  }

  fromFile().catch(fromCounter).catch(function () {});
})();
