// Token Radar dashboard: renders window.RADAR with no network. Board, live-token
// view, model sandbox, and a per-protocol detail drawer with the costed farm plan.
(function () {
  var D = window.RADAR;
  if (!D) { document.body.textContent = 'No radar data loaded.'; return; }
  var rows = D.rows.slice();
  var state = { search: '', category: '', chain: '', verdict: '', watch: false, sort: 'implied', gw: D.model.growth_weight, ppm: D.model.farmer_share_ppm, apy: D.model.idle_apy * 100 };

  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function money(n) {
    if (n == null || !isFinite(n)) return '-';
    if (n >= 1e9) return '$' + (n / 1e9).toFixed(2) + 'B';
    if (n >= 1e6) return '$' + (n / 1e6).toFixed(2) + 'M';
    if (n >= 1e3) return '$' + (n / 1e3).toFixed(1) + 'K';
    return '$' + Math.round(n);
  }
  function money2(n) { return '$' + Number(n).toLocaleString('en-US', { maximumFractionDigits: 2, minimumFractionDigits: 2 }); }
  function pct(n) { if (n == null || !isFinite(n)) return '-'; return (n > 0 ? '+' : '') + n.toFixed(1) + '%'; }
  function clampChange(c) { var v = c == null ? 0 : c; return Math.min(D.model.growth_cap, Math.max(D.model.growth_floor, v)); }
  function verdictFor(nph) { if (nph >= 25) return 'STRONG'; if (nph >= 5) return 'WORTH IT'; if (nph >= 0) return 'MARGINAL'; return 'SKIP'; }

  // The sandbox recomputes implied value and farm economics from the row's stored
  // factors, so the board re-ranks live without refetching anything.
  function recompute(r) {
    var growthMult = 1 + (clampChange(r.change_7d) / 100) * state.gw;
    var implied = Math.max(1, Math.round(r.tvl_usd * r.peer_multiple * r.size_multiplier * growthMult * r.maturity_multiplier * r.breadth_multiplier));
    var expected = Math.round(implied * (state.ppm / 1000000) * (r.capital_usd / 100) * 100) / 100;
    var opp = Math.round(r.capital_usd * (state.apy / 100) * (r.hold_days / 365) * 100) / 100;
    var total = Math.round((r.gas_usd + opp) * 100) / 100;
    var net = Math.round((expected - total) * 100) / 100;
    var nph = Math.round((net / r.hours) * 100) / 100;
    return { implied: implied, growthMult: growthMult, expected: expected, opp: opp, total: total, net: net, nph: nph, verdict: verdictFor(nph) };
  }

  function $(id) { return document.getElementById(id); }

  // Header meta and stat cards.
  $('meta').innerHTML = ['Snapshot ' + esc(D.as_of), 'Source: DefiLlama', 'Floor ' + money(D.floor_usd), 'Model ' + esc(D.model_version)]
    .map(function (t) { return '<span>' + t + '</span>'; }).join('');
  var top = rows[0];
  var strong = rows.filter(function (r) { return r.verdict === 'STRONG'; }).length;
  var worth = rows.filter(function (r) { return r.verdict === 'WORTH IT'; }).length;
  $('stats').innerHTML = [
    [String(D.board_size), 'protocols ranked'],
    [String(D.watchlist_size), 'watchlist covered'],
    [money(top ? top.implied_value_usd : 0), 'top implied value' + (top ? ' (' + esc(top.name) + ')' : '')],
    [strong + ' STRONG / ' + worth + ' WORTH IT', 'farm verdicts'],
  ].map(function (s) { return '<div class="stat"><b>' + esc(s[0]) + '</b><span>' + esc(s[1]) + '</span></div>'; }).join('');

  // Filter option lists.
  function fillSelect(el, values) {
    var cur = el.value;
    el.innerHTML = '<option value="">' + el.options[0].text + '</option>' + values.map(function (v) { return '<option>' + esc(v) + '</option>'; }).join('');
    el.value = cur;
  }
  var cats = Array.from(new Set(rows.map(function (r) { return r.category || 'Uncategorized'; }))).sort();
  fillSelect($('f-category'), cats);
  var chains = Array.from(new Set(rows.flatMap(function (r) { return r.chains; }))).sort();
  fillSelect($('f-chain'), chains);

  // Tabs.
  document.querySelectorAll('.tab').forEach(function (btn) {
    btn.addEventListener('click', function () {
      document.querySelectorAll('.tab').forEach(function (b) { b.classList.remove('active'); });
      btn.classList.add('active');
      ['board', 'live', 'how'].forEach(function (t) { $('tab-' + t).classList.toggle('hidden', t !== btn.dataset.tab); });
    });
  });

  function filtered() {
    var q = state.search.trim().toLowerCase();
    var list = rows.map(function (r) { return { r: r, c: recompute(r) }; }).filter(function (x) {
      var r = x.r;
      if (q && (r.name.toLowerCase().indexOf(q) < 0 && r.slug.toLowerCase().indexOf(q) < 0)) return false;
      if (state.category && (r.category || 'Uncategorized') !== state.category) return false;
      if (state.chain && r.chains.indexOf(state.chain) < 0) return false;
      if (state.verdict && x.c.verdict !== state.verdict) return false;
      if (state.watch && !r.watchlist) return false;
      return true;
    });
    var key = state.sort;
    list.sort(function (a, b) {
      if (key === 'tvl') return b.r.tvl_usd - a.r.tvl_usd;
      if (key === 'change') return (b.r.change_7d == null ? -1e9 : b.r.change_7d) - (a.r.change_7d == null ? -1e9 : a.r.change_7d);
      if (key === 'age') return (b.r.age_days == null ? -1 : b.r.age_days) - (a.r.age_days == null ? -1 : a.r.age_days);
      if (key === 'netph') return b.c.nph - a.c.nph;
      return b.c.implied - a.c.implied;
    });
    return list;
  }

  function renderBoard() {
    var list = filtered();
    var strongN = list.filter(function (x) { return x.c.verdict === 'STRONG'; }).length;
    var worthN = list.filter(function (x) { return x.c.verdict === 'WORTH IT'; }).length;
    $('count').textContent = 'Showing ' + list.length + ' of ' + rows.length + ' rows' + (list.length !== rows.length ? ' (filtered)' : '') + ' - ' + strongN + ' STRONG, ' + worthN + ' WORTH IT';
    $('board-body').innerHTML = list.map(function (x, i) {
      var r = x.r, c = x.c;
      var chg = r.change_7d == null ? '<span>-</span>' : '<span class="' + (r.change_7d >= 0 ? 'pos' : 'neg') + '">' + pct(r.change_7d) + '</span>';
      return '<tr data-slug="' + esc(r.slug) + '"><td>' + (i + 1) + '</td>' +
        '<td><b>' + esc(r.name) + '</b>' + (r.watchlist ? '<span class="badge">WATCHLIST</span>' : '') + '<span class="sub">' + esc(r.slug) + '</span></td>' +
        '<td>' + esc(r.category || '-') + '</td><td>' + esc(r.chains[0] || '-') + '</td>' +
        '<td class="num">' + money(r.tvl_usd) + '</td><td class="num">' + chg + '</td>' +
        '<td class="num">' + (r.age_days == null ? '-' : r.age_days + 'd') + '</td>' +
        '<td class="num"><b>' + money(c.implied) + '</b></td>' +
        '<td><span class="chip ' + c.verdict + '">' + c.verdict + '</span></td></tr>';
    }).join('');
  }

  function renderLive() {
    $('live-body').innerHTML = D.live.map(function (p) {
      var ratio = p.mcap_usd != null && p.tvl_usd > 0 ? (p.mcap_usd / p.tvl_usd).toFixed(2) + 'x' : '-';
      var chg = p.change_7d == null ? '-' : pct(p.change_7d);
      return '<tr><td><b>' + esc(p.name) + '</b><span class="sub">' + esc(p.slug) + '</span></td>' +
        '<td>' + esc(p.category || '-') + '</td><td>' + esc(p.chains[0] || '-') + '</td>' +
        '<td class="num">' + money(p.tvl_usd) + '</td><td class="num">' + money(p.mcap_usd) + '</td>' +
        '<td class="num">' + ratio + '</td><td class="num">' + chg + '</td></tr>';
    }).join('');
  }

  // Detail drawer.
  function openDetail(slug) {
    var r = rows.find(function (x) { return x.slug === slug; });
    if (!r) return;
    var c = recompute(r);
    var steps = r.farm_steps.map(function (s) {
      var m = s.match(/^(.*?) Cost: (.*?) Time: (.*?)\.?$/);
      if (!m) return '<li>' + esc(s) + '</li>';
      return '<li>' + esc(m[1]) + '<div class="cost">Cost: ' + esc(m[2]) + ' - Time: ' + esc(m[3]) + '</div></li>';
    }).join('');
    $('drawer-body').innerHTML =
      '<h2>' + esc(r.name) + '</h2><div class="slug">' + esc(r.slug) + ' - ' + esc(r.category || 'Uncategorized') + (r.watchlist ? ' - Watchlist' : '') + '</div>' +
      '<h3>Implied value</h3><div class="kv">' +
      '<div><b>' + money(c.implied) + '</b><span>implied value</span></div>' +
      '<div><b>' + money(r.tvl_usd) + '</b><span>TVL</span></div>' +
      '<div><b>' + pct(r.change_7d) + '</b><span>7-day TVL change</span></div>' +
      '<div><b>' + (r.age_days == null ? 'unknown' : r.age_days + ' days') + '</b><span>running with no token</span></div></div>' +
      '<h3>Model breakdown</h3><table class="model-table"><tbody>' +
      '<tr><td>TVL</td><td>' + money(r.tvl_usd) + '</td></tr>' +
      '<tr><td>Peer multiple (' + esc(r.category || 'global') + ' peers)</td><td>' + r.peer_multiple.toFixed(3) + 'x</td></tr>' +
      '<tr><td>Size factor</td><td>' + r.size_multiplier.toFixed(3) + 'x</td></tr>' +
      '<tr><td>Growth (' + pct(clampChange(r.change_7d)) + ' clamped)</td><td>' + c.growthMult.toFixed(3) + 'x</td></tr>' +
      '<tr><td>No-token time</td><td>' + r.maturity_multiplier.toFixed(3) + 'x</td></tr>' +
      '<tr><td>Chain breadth (' + r.chains.length + ' chain' + (r.chains.length === 1 ? '' : 's') + ')</td><td>' + r.breadth_multiplier.toFixed(3) + 'x</td></tr>' +
      '<tr><td><b>Implied value</b></td><td><b>' + money(c.implied) + '</b></td></tr></tbody></table>' +
      '<h3>Farm economics</h3><div class="kv">' +
      '<div><b>' + money2(r.capital_usd) + '</b><span>capital</span></div>' +
      '<div><b>' + r.hold_days + ' days</b><span>hold</span></div>' +
      '<div><b>' + money2(r.gas_usd) + '</b><span>gas (' + esc(r.chains[0] || 'main chain') + ')</span></div>' +
      '<div><b>' + money2(c.opp) + '</b><span>opportunity cost</span></div>' +
      '<div><b>' + money2(c.expected) + '</b><span>expected allocation</span></div>' +
      '<div><b>' + money2(c.total) + '</b><span>total cost</span></div>' +
      '<div><b>' + money2(c.net) + '</b><span>net over ' + r.hours + 'h</span></div>' +
      '<div><b>' + money2(c.nph) + '/h</b><span>net per hour</span></div></div>' +
      '<div class="verdict-line ' + c.verdict + '"><b>' + c.verdict + '</b> - ' + money2(c.nph) + ' net per hour under the sandbox assumptions.</div>' +
      '<h3>Farm plan</h3><ol class="steps">' + steps + '</ol>';
    $('drawer').classList.remove('hidden');
  }
  $('board-body').addEventListener('click', function (e) {
    var tr = e.target.closest('tr');
    if (tr) openDetail(tr.dataset.slug);
  });
  $('drawer-close').addEventListener('click', function () { $('drawer').classList.add('hidden'); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') $('drawer').classList.add('hidden'); });

  // Filters and sort.
  $('f-search').addEventListener('input', function (e) { state.search = e.target.value; renderBoard(); });
  $('f-category').addEventListener('change', function (e) { state.category = e.target.value; renderBoard(); });
  $('f-chain').addEventListener('change', function (e) { state.chain = e.target.value; renderBoard(); });
  $('f-verdict').addEventListener('change', function (e) { state.verdict = e.target.value; renderBoard(); });
  $('f-watch').addEventListener('change', function (e) { state.watch = e.target.checked; renderBoard(); });
  $('f-sort').addEventListener('change', function (e) { state.sort = e.target.value; renderBoard(); });

  // Sandbox sliders.
  function bindSlider(inputId, outputId, fmt, apply) {
    $(inputId).addEventListener('input', function (e) {
      var v = parseFloat(e.target.value);
      $(outputId).textContent = fmt(v);
      apply(v);
      renderBoard();
    });
  }
  bindSlider('in-growth', 'out-growth', function (v) { return v.toFixed(2); }, function (v) { state.gw = v; });
  bindSlider('in-share', 'out-share', function (v) { return v + ' ppm'; }, function (v) { state.ppm = v; });
  bindSlider('in-apy', 'out-apy', function (v) { return v + '%'; }, function (v) { state.apy = v; });
  $('sandbox-reset').addEventListener('click', function () {
    state.gw = D.model.growth_weight; state.ppm = D.model.farmer_share_ppm; state.apy = D.model.idle_apy * 100;
    $('in-growth').value = state.gw; $('out-growth').textContent = state.gw.toFixed(2);
    $('in-share').value = state.ppm; $('out-share').textContent = state.ppm + ' ppm';
    $('in-apy').value = state.apy; $('out-apy').textContent = state.apy + '%';
    renderBoard();
  });

  renderBoard();
  renderLive();
})();
