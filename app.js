/* Meus Investimentos: interface e fluxo do app. */
(function () {
  'use strict';
  var E = Engine, St = Store, G = St.Google;

  /* ===== estado ===== */
  var DB = St.Local.load();
  var SET = Object.assign({ clientId: '', brapi: '', etfAliq: 0.15, theme: 'dark', hide: false }, St.getSet('inv.settings', {}));
  var Q = St.getSet('inv.quotes', {});
  var HIDE = !!SET.hide;
  var S = {
    tab: 'dash', mode: 'main', filter: 'Todos', op: 'Compra', draft: null, sync: '', edit: null, confirm: null,
    pf: false, prf: false, ano: new Date().getFullYear(), msg: '', busy: false, gr: { lpa: 5, vpa: 22, p: 37.4 }
  };
  var MESES = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];
  var TITLES = { dash: 'Resumo', cart: 'Carteira', prov: 'Proventos', cripto: 'Cripto', add: 'Lançar operação', goals: 'Metas', ir: 'Imposto de Renda', cfg: 'Ajustes' };

  /* ===== utilitários ===== */
  var BRL = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
  function brl(n) { return HIDE ? 'R$ ••••' : BRL.format(n); }
  function bp(n) { return BRL.format(n); }
  function num(n, d) { d = d == null ? 2 : d; return n.toLocaleString('pt-BR', { minimumFractionDigits: d, maximumFractionDigits: d }); }
  function pc(n) { return (n >= 0 ? '+' : '−') + num(Math.abs(n)) + '%'; }
  function sg(n) { return n >= 0 ? 'pos' : 'neg'; }
  function sbrl(n) { return HIDE ? 'R$ ••••' : (n >= 0 ? '+' : '−') + BRL.format(Math.abs(n)); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function sum(a, f) { return a.reduce(function (s, x) { return s + f(x); }, 0); }
  function hoje() { return new Date().toLocaleDateString('sv'); }
  function mesAtual() { return hoje().slice(0, 7); }
  function fd(iso) { return iso && iso.length >= 10 ? iso.slice(8, 10) + '/' + iso.slice(5, 7) + '/' + iso.slice(0, 4) : (iso || ''); }
  function fm(mes) { return MESES[+mes.slice(5, 7) - 1] + '/' + mes.slice(0, 4); }
  function rules() { return { etfAliq: SET.etfAliq }; }
  function saveSet() { St.setSet('inv.settings', SET); }
  var tt;
  function toast(m) { var t = document.getElementById('toast'); t.textContent = m; t.hidden = false; clearTimeout(tt); tt = setTimeout(function () { t.hidden = true; }, 3600); }

  var IC = {
    dash: '<rect x="3" y="3" width="7" height="9" rx="2"/><rect x="14" y="3" width="7" height="5" rx="2"/><rect x="14" y="12" width="7" height="9" rx="2"/><rect x="3" y="16" width="7" height="5" rx="2"/>',
    cart: '<rect x="3" y="7" width="18" height="13" rx="3"/><path d="M9 7V5a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v2M3 13h18"/>',
    prov: '<circle cx="12" cy="12" r="9"/><path d="M12 7v10M9.5 9.8c0-1 1-1.6 2.5-1.6s2.5.6 2.5 1.7-1 1.5-2.5 1.8-2.5.7-2.5 1.8 1 1.7 2.5 1.7 2.5-.6 2.5-1.6"/>',
    cripto: '<path d="M12 3l8 4.5v9L12 21l-8-4.5v-9z"/><path d="M9.5 9h3.2a1.6 1.6 0 0 1 0 3.2H9.5m0 0h3.6a1.6 1.6 0 0 1 0 3.2H9.5M9.5 9v6.4M11 7.6V9m0 6.4V17"/>',
    goal: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.2"/>',
    ir: '<path d="M7 3h7l5 5v13H7z"/><path d="M14 3v5h5M10 13h6M10 17h6"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
    moon: '<path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z"/>',
    eye: '<path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
    eyeoff: '<path d="M3 3l18 18"/><path d="M10.6 6.1A9.6 9.6 0 0 1 12 6c6.4 0 10 6 10 6a17 17 0 0 1-3.2 3.9M6.6 7.6A17 17 0 0 0 2 12s3.6 6 10 6c1.7 0 3.2-.4 4.5-1"/><path d="M9.9 9.9a3 3 0 0 0 4.2 4.2"/>',
    gear: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>',
    logo: '<path d="M4 17l5-5 4 4 7-8" fill="none" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>'
  };
  function svgi(k) { return '<svg viewBox="0 0 24 24" aria-hidden="true">' + IC[k] + '</svg>'; }
  var TABS = [['dash', 'Resumo', 'dash'], ['cart', 'Carteira', 'cart'], ['prov', 'Proventos', 'prov'], ['cripto', 'Cripto', 'cripto'], ['goals', 'Metas', 'goal'], ['ir', 'Imposto', 'ir']];

  /* ===== persistência ===== */
  function setSync(t) {
    S.sync = t;
    var c = document.getElementById('crumb');
    if (c && S.tab !== 'dash') c.textContent = crumbText();
    else if (c) c.textContent = crumbText();
  }
  function crumbText() {
    var base = S.tab === 'dash' ? new Date().toLocaleDateString('pt-BR', { weekday: 'short', day: 'numeric', month: 'short' }) : '';
    var st = S.sync || (G.isConnected() ? 'Google conectado' : 'Salvo neste aparelho');
    return (base ? base + ' · ' : '') + st;
  }
  function agora() { return new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }); }
  function pushDirty() {
    var tabs = St.Dirty.get();
    if (!tabs.length || !G.isConnected()) return Promise.resolve();
    setSync('Sincronizando…');
    return tabs.reduce(function (p, t) { return p.then(function () { return G.saveTab(t, DB).then(function () { St.Dirty.clear([t]); }); }); }, Promise.resolve())
      .then(function () { setSync('Sincronizado às ' + agora()); })
      .catch(function (e) { setSync('Erro ao sincronizar'); toast('Planilha: ' + e.message + ' Suas alterações continuam salvas neste aparelho.'); });
  }
  function persist() {
    var tabs = Array.prototype.slice.call(arguments);
    St.Dirty.add(tabs);
    var ok = St.Local.save(DB);
    if (!ok) toast('Não foi possível salvar neste aparelho (armazenamento cheio ou bloqueado).');
    return pushDirty();
  }
  G.onAuthLost = function () { setSync('Reconecte ao Google'); render(); };

  /* Traz a planilha sem perder o que foi alterado aqui e ainda não foi enviado */
  function pullMerge() {
    return G.loadAll().then(function (remote) {
      var local = DB, dirty = St.Dirty.get();
      var remoteVazio = !remote.ops.length && !remote.provs.length && !Object.keys(remote.ativos).length;
      var localTem = local.ops.length || local.provs.length || Object.keys(local.ativos).length;
      var merged;
      if (remoteVazio && localTem) { merged = local; dirty = Object.keys(St.TABS); toast('Dados deste aparelho enviados para a planilha.'); }
      else if (!St.getSet('inv.migr2', false) && localTem) {
        merged = St.unionMerge(local, remote); dirty = Object.keys(St.TABS);
        St.setSet('inv.db.backup', local); toast('Dados deste aparelho e da planilha foram combinados.');
      } else {
        merged = St.mergeDirty(local, remote, dirty);
        if (dirty.length) toast('Suas alterações pendentes foram enviadas para a planilha.');
      }
      St.setSet('inv.migr2', true);
      DB = merged; St.Local.save(DB); St.Dirty.add(dirty);
      return pushDirty();
    });
  }

  function connectGoogle() {
    if (!SET.clientId) { toast('Informe o Client ID do Google primeiro.'); return; }
    S.busy = true; render();
    G.connect(SET.clientId.trim()).then(pullMerge)
      .catch(function (e) { toast(e.message); setSync('Falha ao conectar'); })
      .then(function () { S.busy = false; render(); });
  }

  /* ===== modelo ===== */
  function model() {
    var res = E.computePositions(DB.ops);
    var hs = [];
    Object.keys(res.pos).forEach(function (k) {
      var p = res.pos[k];
      if (p.qtd <= 0) return;
      var a = DB.ativos[k] || {};
      var h = { ticker: k, nome: a.nome || k, classe: p.classe, qtd: p.qtd, pm: p.pm, custo: p.custo, custodia: p.custodia, ativo: a };
      if (p.classe === 'Renda fixa') {
        h.valor = a.valor_atual > 0 ? a.valor_atual : p.custo; h.preco = null; h.sem = !(a.valor_atual > 0);
      } else {
        var q = Q[k], pr = q ? q.p : (a.preco_manual > 0 ? a.preco_manual : 0);
        h.preco = pr || p.pm; h.sem = !pr; h.valor = p.qtd * h.preco;
      }
      h.ganho = h.valor - h.custo; h.gp = h.custo > 0 ? h.ganho / h.custo * 100 : 0;
      h.gr = null; h.fii = null;
      if (p.classe === 'FIIs' && !h.sem) h.fii = E.fiiStatus(h.preco, +a.lpa, +a.vpa);
      if (p.classe === 'Ações') {
        var gj = E.graham(+a.lpa, +a.vpa);
        if (gj != null) h.gr = h.sem ? { justo: gj, margem: null, status: 'Sem cotação', cor: '' } : E.grahamStatus(h.preco, +a.lpa, +a.vpa);
      }
      hs.push(h);
    });
    hs.sort(function (a, b) { return b.valor - a.valor; });
    return { hs: hs, res: res };
  }
  function ensureAtivo(t, classe) {
    if (!DB.ativos[t]) {
      DB.ativos[t] = { ticker: t, nome: t, classe: classe, cnpj: '', lpa: 0, vpa: 0, preco_manual: 0, valor_atual: 0, coingecko_id: classe === 'Cripto' ? (Quotes.CG[t] || '') : '' };
    } else DB.ativos[t].classe = classe;
  }

  /* ===== gráficos ===== */
  function donut(parts, total) {
    var R = 54, C = 2 * Math.PI * R, off = 0;
    var s = '<svg class="donut" viewBox="0 0 140 140" role="img" aria-label="Alocação por classe"><circle cx="70" cy="70" r="54" fill="none" stroke="var(--card2)" stroke-width="16"/>';
    parts.forEach(function (p, i) {
      var len = p.v / total * C;
      s += '<circle cx="70" cy="70" r="54" fill="none" stroke="var(--c' + (i + 1) + ')" stroke-width="16" stroke-dasharray="' + Math.max(len - 2, 0.5) + ' ' + (C - len + 2) + '" stroke-dashoffset="' + (-off) + '" transform="rotate(-90 70 70)"/>';
      off += len;
    });
    return s + '<text x="70" y="66" text-anchor="middle" font-size="11" fill="var(--muted)">Total</text><text x="70" y="84" text-anchor="middle" font-size="15" font-weight="700" fill="var(--text)">' + (HIDE ? '••••' : (total >= 1e6 ? num(total / 1e6, 2) + ' mi' : num(total / 1000, 1) + ' mil')) + '</text></svg>';
  }
  function area(series, labels) {
    var W = 600, H = 210, pl = 44, pr = 10, pt = 14, pb = 26;
    var mn = Math.min.apply(null, series), mx = Math.max.apply(null, series);
    if (mx === mn) { mx = mn + 1; }
    mn = Math.max(0, mn - (mx - mn) * 0.15);
    function X(i) { return pl + i * (W - pl - pr) / (series.length - 1); }
    function Y(v) { return pt + (1 - (v - mn) / (mx - mn)) * (H - pt - pb); }
    var d = series.map(function (v, i) { return (i ? 'L' : 'M') + X(i).toFixed(1) + ' ' + Y(v).toFixed(1); }).join(' ');
    var f = d + ' L' + X(series.length - 1) + ' ' + (H - pb) + ' L' + X(0) + ' ' + (H - pb) + ' Z';
    var g = '';
    for (var k = 0; k < 3; k++) {
      var v = mn + (mx - mn) * k / 2, y = Y(v);
      g += '<line x1="' + pl + '" x2="' + (W - pr) + '" y1="' + y + '" y2="' + y + '" stroke="var(--line)"/><text x="' + (pl - 6) + '" y="' + (y + 4) + '" text-anchor="end" font-size="12" fill="var(--muted)">' + (HIDE ? '•••' : (v >= 1e6 ? num(v / 1e6, 1) + ' mi' : Math.round(v / 1000) + ' mil')) + '</text>';
    }
    var xl = '';
    [0, 3, 6, 9, 11].forEach(function (i) { xl += '<text x="' + X(i) + '" y="' + (H - 6) + '" text-anchor="middle" font-size="12" fill="var(--muted)">' + labels[i] + '</text>'; });
    var last = series.length - 1;
    return '<svg viewBox="0 0 ' + W + ' ' + H + '" style="width:100%;height:auto;display:block" role="img" aria-label="Total investido nos últimos 12 meses"><defs><linearGradient id="ag" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="var(--accent)" stop-opacity=".35"/><stop offset="1" stop-color="var(--accent)" stop-opacity="0"/></linearGradient></defs>' + g +
      '<path d="' + f + '" fill="url(#ag)"/><path d="' + d + '" fill="none" stroke="var(--accent)" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/>' + xl +
      '<circle cx="' + X(last) + '" cy="' + Y(series[last]) + '" r="5" fill="var(--accent)" stroke="var(--card)" stroke-width="2.5"/></svg>';
  }
  function bars(arr, labels, meta) {
    var mx = Math.max.apply(null, arr.concat([meta || 0, 1]));
    var top = Math.max.apply(null, arr);
    return '<div class="bars">' + arr.map(function (v, i) {
      var last = i === arr.length - 1, ok = meta != null && v >= meta && meta > 0;
      return '<div class="' + (ok ? 'ok' : (last ? 'hi' : '')) + '" title="' + labels[i] + ': ' + brl(v) + '"><b>' + (((last || v === top) && v > 0) ? (HIDE ? '•••' : num(v, 0)) : '') + '</b><i style="height:' + (v / mx * 100 * 0.78) + '%"></i><em>' + labels[i].charAt(0) + '</em></div>';
    }).join('') + '</div>';
  }
  function last12() { var m = mesAtual(), a = []; for (var i = 11; i >= 0; i--) a.push(E.addMes(m, -i)); return a; }
  function mesLabel(m) { return MESES[+m.slice(5, 7) - 1]; }

  /* ===== telas ===== */
  function emptyCard(msg) {
    return '<div class="card empty"><div class="mid">Comece pelo primeiro lançamento</div><p class="note" style="margin:0 0 14px">' + msg + '</p><button class="btn" data-a="tab" data-v="add">Lançar operação</button></div>';
  }
  function connBanner() {
    if (SET.clientId && !G.isConnected() && St.getSet('inv.connected', false)) {
      var pend = St.Dirty.get().length;
      return '<div class="banner"><span>Sessão do Google encerrada. ' + (pend ? 'Suas alterações estão salvas neste aparelho e vão para a planilha quando você reconectar.' : 'Reconecte para sincronizar com a planilha.') + '</span><button class="btn sm" data-a="connect">Reconectar</button></div>';
    }
    return '';
  }

  function vDash() {
    var M = model(), withC = S.mode === 'all';
    var hs = M.hs.filter(function (h) { return withC || h.classe !== 'Cripto'; });
    var h = '';
    h += '<div><div class="seg"><button data-a="mode" data-v="main" class="' + (withC ? '' : 'on') + '">Carteira principal</button><button data-a="mode" data-v="all" class="' + (withC ? 'on' : '') + '">Com cripto</button></div></div>';
    if (!hs.length) return h + emptyCard('Cadastre suas compras e o app calcula preço médio, ganho, proventos e imposto.');
    var tot = sum(hs, function (x) { return x.valor; }), cst = sum(hs, function (x) { return x.custo; }), gain = tot - cst;
    var cls = E.CLASSES.filter(function (c) { return withC || c !== 'Cripto'; }).map(function (c) { return { n: c, v: sum(hs.filter(function (x) { return x.classe === c; }), function (x) { return x.valor; }) }; }).filter(function (c) { return c.v > 0; });
    var ms = last12(), ser = ms.map(function (m) {
      var pos = E.computePositions(DB.ops, m + '-31').pos;
      return Object.keys(pos).reduce(function (s, k) { return s + ((withC || pos[k].classe !== 'Cripto') ? pos[k].custo : 0); }, 0);
    });
    var ptot = sum(DB.provs.filter(function (p) { return p.data.slice(0, 7) === mesAtual(); }), function (p) { return p.bruto - p.retido; });
    var nDesc = hs.filter(function (x) { return x.gr && x.gr.cor === 'good'; }).length, nAll = hs.filter(function (x) { return x.gr && x.gr.margem != null; }).length;
    var ap = E.apuracao(M.res.realized, rules()), anoN = String(new Date().getFullYear());
    var impAno = sum(ap.darfs.filter(function (d) { return d.mes.slice(0, 4) === anoN; }), function (d) { return d.valor; });
    var semCot = hs.filter(function (x) { return x.sem; }).length;
    h += '<div class="grid g21"><div class="card"><div class="lbl">Patrimônio total</div><div class="big num">' + brl(tot) + '</div>' +
      '<div class="num"><span class="' + sg(gain) + '" style="font-weight:600">' + sbrl(gain) + ' (' + pc(cst > 0 ? gain / cst * 100 : 0) + ')</span> <span class="lbl">sobre o custo</span></div>' +
      (semCot ? '<div class="note" style="margin-top:6px">' + semCot + ' ativo(s) sem cotação, usando preço médio. Atualize as cotações na Carteira.</div>' : '') +
      '<h2 style="margin:16px 0 0;font-size:15px">Total investido (custo)</h2><div style="margin-top:6px">' + area(ser, ms.map(mesLabel)) + '</div></div>' +
      '<div class="card"><h2>Alocação</h2><div class="donutwrap">' + donut(cls, tot) + '<div class="legend">' + cls.map(function (c, i) { return '<div><span class="dot" style="background:var(--c' + (i + 1) + ')"></span><span>' + c.n + '</span><span class="num">' + num(c.v / tot * 100, 1) + '%</span></div>'; }).join('') + '</div></div></div></div>';
    h += '<div class="grid g3"><div class="card"><div class="lbl">Proventos em ' + MESES[new Date().getMonth()].toLowerCase() + '</div><div class="mid num">' + brl(ptot) + '</div><div class="note">Líquido recebido no mês</div></div>' +
      '<div class="card"><div class="lbl">Ativos com desconto (Graham)</div><div class="mid num">' + (nAll ? nDesc + ' de ' + nAll : '—') + '</div><div class="note">' + (nAll ? 'Ações com margem de segurança de 10% ou mais' : 'Informe LPA e VPA nas ações') + '</div></div>' +
      '<div class="card"><div class="lbl">DARF em ' + anoN + '</div><div class="mid num">' + brl(impAno) + '</div><div class="note">Ver detalhes na aba Imposto</div></div></div>';
    h += metasCard(tot);
    var opp = hs.filter(function (x) { return x.gr && x.gr.cor === 'good'; }).sort(function (a, b) { return b.gr.margem - a.gr.margem; }).slice(0, 3);
    if (opp.length) {
      h += '<div class="card"><h2>Melhores margens de Graham</h2>' + opp.map(function (x) {
        return '<div class="row"><div><b>' + esc(x.ticker) + '</b><div class="sub">Cotação ' + bp(x.preco) + ' · justo ' + bp(x.gr.justo) + '</div></div><span class="pill good num">' + num(x.gr.margem, 1) + '% de margem</span></div>';
      }).join('') + '<p class="note" style="margin:10px 0 0">Filtro de análise, não recomendação de compra.</p></div>';
    }
    if (M.res.warnings.length) h += '<div class="banner bad"><span>' + esc(M.res.warnings[0]) + '</span><button class="btn sm sec" data-a="tab" data-v="add">Ver lançamentos</button></div>';
    return h;
  }

  function mainTotal() {
    var M = model();
    return sum(M.hs.filter(function (h) { return S.mode === 'all' || h.classe !== 'Cripto'; }), function (h) { return h.valor; });
  }
  function metasTotal() { var M = model(); return sum(M.hs.filter(function (h) { return S.mode === 'all' || h.classe !== 'Cripto'; }), function (h) { return h.valor; }); }
  function marcosOrd() { return DB.metas.marcos.slice().sort(function (a, b) { return a - b; }); }
  function nextMarco(t) { return marcosOrd().filter(function (m) { return m > t; })[0]; }
  function aporteMes() { return E.aportesMensais(DB.ops)[mesAtual()] || 0; }
  function ritmo() {
    var ap = E.aportesMensais(DB.ops), m = mesAtual(), a = [];
    for (var i = 1; i <= 3; i++) { var k = E.addMes(m, -i); if (ap[k] != null || a.length) a.push(ap[k] || 0); }
    return a.length ? sum(a, function (x) { return x; }) / a.length : aporteMes();
  }
  function mesAno(n) { var k = E.addMes(mesAtual(), n); return MESES[+k.slice(5, 7) - 1] + '/' + k.slice(0, 4); }

  function metasCard(t) {
    var nx = nextMarco(t), meta = DB.metas.aporte, done = aporteMes();
    return '<button class="card" data-a="tab" data-v="goals" style="border:0;text-align:left;width:100%;color:inherit;font:inherit"><div class="head"><h2 style="margin:0">Metas</h2><span class="lbl">Ver tudo ›</span></div>' +
      (nx ? '<div style="margin-top:12px"><div class="head"><span>Próximo marco: <b class="num">' + brl(nx) + '</b></span><span class="lbl num">' + num(t / nx * 100, 0) + '%</span></div><div class="bar" style="margin-top:8px"><i style="width:' + Math.min(t / nx * 100, 100) + '%"></i></div></div>' : '<div class="lbl" style="margin-top:10px">Nenhum marco pendente. Adicione um na aba Metas.</div>') +
      '<div style="margin-top:14px"><div class="head"><span>Aporte do mês</span><span class="lbl num">' + brl(done) + ' de ' + brl(meta) + '</span></div><div class="bar" style="margin-top:8px"><i style="width:' + (meta > 0 ? Math.min(done / meta * 100, 100) : 0) + '%;background:var(--good)"></i></div></div></button>';
  }

  function cotStatus() {
    var ts = Object.keys(Q).map(function (k) { return Q[k].t; });
    if (!ts.length) return 'Nenhuma cotação buscada ainda.';
    return 'Cotações de ' + new Date(Math.max.apply(null, ts)).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) + ' (podem ter atraso).';
  }

  /* Células de avaliação: Graham para ações, P/VP e DY para FIIs */
  function valCells(h) {
    var lbl = function (t) { return '<span class="lbl">' + t + '</span>'; };
    if (h.classe === 'FIIs') {
      var a = h.ativo || {};
      if (!(+a.vpa > 0)) return { j: lbl('informe o VPA'), m: lbl('—'), p: lbl('—') };
      if (h.sem) return { j: lbl('P/VP: sem cotação'), m: lbl('—'), p: '<span class="pill">Sem cotação</span>' };
      var f = h.fii;
      return { j: 'P/VP ' + num(f.pvp), m: f.dy != null ? 'DY ' + num(f.dy, 1) + '%' : lbl('DY: informe o rendimento'), p: '<span class="pill ' + f.cor + '">' + f.status + '</span>' };
    }
    if (h.classe !== 'Ações') return { j: lbl('n/d'), m: lbl('—'), p: lbl('—') };
    var st = h.gr;
    return {
      j: st ? bp(st.justo) : lbl('informe LPA e VPA'),
      m: st && st.margem != null ? '<span class="' + (st.margem >= 0 ? 'pos' : 'neg') + '">' + pc(st.margem) + '</span>' : lbl('—'),
      p: st ? '<span class="pill ' + st.cor + '">' + st.status + '</span>' : lbl('—')
    };
  }
  function vCart() {
    var M = model(), hs = M.hs.filter(function (h) { return h.classe !== 'Cripto'; });
    if (!hs.length) return emptyCard('Sua carteira aparece aqui depois do primeiro lançamento.');
    var list = hs.filter(function (a) { return S.filter === 'Todos' || a.classe === S.filter; });
    var chips = ['Todos', 'Ações', 'FIIs', 'ETFs', 'Renda fixa'].map(function (c) { return '<button class="chip ' + (S.filter === c ? 'on' : '') + '" data-a="filter" data-v="' + c + '">' + c + '</button>'; }).join('');
    var tv = sum(list, function (x) { return x.valor; }), tc = sum(list, function (x) { return x.custo; });
    var rows = list.map(function (a) {
      var fx = a.classe === 'Renda fixa', gi = a.classe === 'Ações' || a.classe === 'FIIs', gc = valCells(a);
      return '<tr><td><button class="lnk" style="color:var(--text);text-align:left;padding:0" data-a="aedit" data-v="' + esc(a.ticker) + '"><div class="t" style="font-weight:600">' + esc(a.ticker) + '</div><div class="n">' + esc(a.nome === a.ticker ? a.classe : a.nome) + '</div></button></td>' +
        '<td>' + (fx ? '—' : num(a.qtd, a.qtd % 1 ? 4 : 0)) + '</td><td>' + (fx ? '—' : bp(a.pm)) + '</td><td>' + (fx ? '—' : bp(a.preco) + (a.sem ? '<div class="n">sem cotação</div>' : '')) + '</td><td>' + brl(a.valor) + (fx && a.sem ? '<div class="n">a custo</div>' : '') + '</td>' +
        '<td class="' + sg(a.ganho) + '">' + sbrl(a.ganho) + '<div class="n">' + pc(a.gp) + '</div></td>' +
        (gi ? '<td><input class="inl-s" data-f="lpa" data-t="' + esc(a.ticker) + '" type="number" step="any" inputmode="decimal" aria-label="' + (a.classe === 'FIIs' ? 'Rendimento dos últimos 12 meses por cota de ' : 'LPA de ') + esc(a.ticker) + '" value="' + (a.ativo.lpa || '') + '"></td><td><input class="inl-s" data-f="vpa" data-t="' + esc(a.ticker) + '" type="number" step="any" inputmode="decimal" aria-label="VPA de ' + esc(a.ticker) + '" value="' + (a.ativo.vpa || '') + '"></td>' : '<td><span class="lbl">—</span></td><td><span class="lbl">—</span></td>') +
        '<td>' + gc.j + '</td><td>' + gc.m + '</td><td>' + gc.p + '</td></tr>';
    }).join('');
    var gr = S.gr, gs = E.grahamStatus(gr.p, gr.lpa, gr.vpa);
    return '<div class="chips">' + chips + '</div>' +
      '<div class="card"><div class="head"><h2 style="margin:0">' + (S.filter === 'Todos' ? 'Todos os ativos' : S.filter) + '</h2><span class="num"><b>' + brl(tv) + '</b> <span class="' + sg(tv - tc) + '">' + pc(tc > 0 ? (tv - tc) / tc * 100 : 0) + '</span></span></div>' +
      '<div class="tw" style="margin-top:8px"><table><thead><tr><th>Ativo</th><th>Qtd</th><th>Preço médio</th><th>Cotação</th><th>Valor</th><th>Ganho</th><th>LPA ou rend. 12m</th><th>VPA</th><th>Preço justo ou P/VP</th><th>Margem ou DY</th><th>Avaliação</th></tr></thead><tbody>' + rows + '</tbody></table></div>' +
      '<div class="head" style="margin-top:14px"><span class="note">' + cotStatus() + ' Preencha LPA e VPA na própria linha. Para FIIs, informe o rendimento dos últimos 12 meses por cota no lugar do LPA. Toque no nome do ativo para editar o preço manual e o CNPJ.</span><button class="btn sm sec" data-a="quotes"' + (S.busy ? ' disabled' : '') + '>' + (S.busy ? 'Buscando…' : 'Atualizar cotações') + '</button></div>' +
      (S.msg ? '<p class="note" style="margin:8px 0 0;color:var(--warn)">' + esc(S.msg) + '</p>' : '') + '</div>' +
      '<div class="card"><h2>Calculadora de Graham</h2><div class="formula">Preço justo = √(22,5 × LPA × VPA)</div><div class="form" style="margin-top:14px;grid-template-columns:repeat(3,1fr)">' +
      '<div class="field"><label for="g_lpa">LPA (R$)</label><input id="g_lpa" type="number" step="0.01" inputmode="decimal" value="' + gr.lpa + '"></div>' +
      '<div class="field"><label for="g_vpa">VPA (R$)</label><input id="g_vpa" type="number" step="0.01" inputmode="decimal" value="' + gr.vpa + '"></div>' +
      '<div class="field"><label for="g_p">Cotação (R$)</label><input id="g_p" type="number" step="0.01" inputmode="decimal" value="' + gr.p + '"></div></div><div id="gout" style="margin-top:14px">' + gOut(gs) + '</div>' +
      '<p class="note" style="margin:12px 0 0">Graham só faz sentido com lucro positivo e foi pensado para ações. Para FIIs, a Carteira mostra P/VP (abaixo de 0,95 indica desconto) e o dividend yield.</p></div>';
  }
  function gOut(gs) {
    if (!gs) return '<div class="lbl">LPA e VPA precisam ser positivos. Resultado: n/d.</div>';
    return '<div class="head"><div><div class="lbl">Preço justo</div><div class="mid num">' + bp(gs.justo) + '</div></div><div style="text-align:right"><div class="lbl">Margem de segurança</div><div class="mid num ' + (gs.margem >= 0 ? 'pos' : 'neg') + '">' + pc(gs.margem) + '</div></div><span class="pill ' + gs.cor + '">' + gs.status + '</span></div>';
  }

  function kcls(k) { return k === 'JCP' ? 'warn' : (k === 'Dividendo' ? 'acc' : 'good'); }
  function liq(p) { return p.bruto - p.retido; }

  function vProv() {
    var M = model(), ms = last12();
    var porMes = ms.map(function (m) { return sum(DB.provs.filter(function (p) { return p.data.slice(0, 7) === m; }), liq); });
    var tot12 = sum(porMes, function (x) { return x; }), inv = sum(M.hs.filter(function (h) { return h.classe === 'Ações' || h.classe === 'FIIs' || h.classe === 'ETFs'; }), function (h) { return h.custo; });
    var prevs = DB.prevs.slice().sort(function (a, b) { return a.data_pagamento < b.data_pagamento ? -1 : 1; });
    var pendT = 0;
    var pend = prevs.map(function (p) {
      var c = E.calcPrevisto(DB.ops, p); pendT += c.liquido;
      return '<div class="row" style="flex-direction:column;align-items:stretch;gap:10px"><div class="head" style="flex-wrap:nowrap;align-items:flex-start"><div><b>' + esc(p.ticker) + '</b> <span class="pill ' + kcls(p.tipo) + '">' + esc(p.tipo) + '</span><div class="sub num">' +
        (c.qtd > 0 ? num(c.qtd, c.qtd % 1 ? 4 : 0) + ' × ' + bp(p.valor_unitario) : '<span style="color:var(--warn)">Sem posição na data com</span>') + ' · data com ' + fd(p.data_com) + ' · paga em ' + fd(p.data_pagamento) + '</div></div><div style="text-align:right"><b class="num">' + brl(c.liquido) + '</b>' + (c.retido ? '<div class="sub num">retido ' + brl(c.retido) + '</div>' : '') + '</div></div>' +
        '<div style="display:flex;gap:8px;align-items:center"><label class="sub" for="r_' + p.id + '" style="white-space:nowrap">Valor recebido</label><input class="inl" id="r_' + p.id + '" type="number" step="0.01" inputmode="decimal" value="' + c.liquido.toFixed(2) + '"><button class="btn sm" data-a="confirm" data-v="' + p.id + '"' + (c.qtd > 0 ? '' : ' disabled') + '>Confirmar</button><button class="lnk" data-a="delprev" data-v="' + p.id + '">Excluir</button></div></div>';
    }).join('');
    var tickers = M.hs.filter(function (h) { return h.classe !== 'Cripto' && h.classe !== 'Renda fixa'; });
    var dl = '<datalist id="ptk">' + tickers.map(function (h) { return '<option value="' + esc(h.ticker) + '">'; }).join('') + '</datalist>';
    var form = S.pf ? '<div class="card"><h2>Adicionar provento recebido</h2><div class="form"><div class="field"><label for="p_t">Ativo</label><input id="p_t" list="ptk" autocomplete="off" placeholder="Ex.: ITUB4"></div>' +
      '<div class="field"><label for="p_d">Data do pagamento</label><input id="p_d" type="date" value="' + hoje() + '"></div>' +
      '<div class="field"><label for="p_k">Tipo</label><select id="p_k"><option>Dividendo</option><option>JCP</option><option>Rendimento</option></select></div>' +
      '<div class="field"><label for="p_v">Valor bruto (R$)</label><input id="p_v" type="number" step="0.01" inputmode="decimal"></div>' +
      '<div class="field full"><label for="p_r">Imposto retido (R$)</label><input id="p_r" type="number" step="0.01" inputmode="decimal" placeholder="JCP: calcula 15% se ficar vazio"></div>' +
      '<div class="full" style="display:flex;gap:10px"><button class="btn" data-a="psave" style="flex:1">Salvar provento</button><button class="btn sec" data-a="pform">Cancelar</button></div></div></div>' : '';
    var pform = S.prf ? '<div class="card"><h2>Adicionar provento previsto</h2><div class="form"><div class="field"><label for="q_t">Ativo</label><input id="q_t" list="ptk" autocomplete="off"></div>' +
      '<div class="field"><label for="q_k">Tipo</label><select id="q_k"><option>Dividendo</option><option>JCP</option><option>Rendimento</option></select></div>' +
      '<div class="field"><label for="q_c">Data com</label><input id="q_c" type="date" value="' + hoje() + '"></div>' +
      '<div class="field"><label for="q_p">Data do pagamento</label><input id="q_p" type="date" value="' + hoje() + '"></div>' +
      '<div class="field full"><label for="q_v">Valor por cota ou ação (R$)</label><input id="q_v" type="number" step="0.0001" inputmode="decimal"></div>' +
      '<div class="full" style="display:flex;gap:10px"><button class="btn" data-a="qsave" style="flex:1">Salvar previsto</button><button class="btn sec" data-a="prform">Cancelar</button></div></div><p class="note" style="margin:10px 0 0">O app calcula a quantidade que você tinha na data com, a partir dos seus lançamentos.</p></div>' : '';
    var rec = DB.provs.slice().sort(function (a, b) { return a.data < b.data ? 1 : -1; }).slice(0, 15).map(function (p) {
      return '<div class="row"><div><b>' + esc(p.ticker) + '</b><div class="sub">' + fd(p.data) + ' · <span class="pill ' + kcls(p.tipo) + '">' + esc(p.tipo) + '</span>' + (p.retido ? ' · retido ' + brl(p.retido) : '') + '</div></div><div style="text-align:right"><b class="num">' + brl(liq(p)) + '</b><div><button class="lnk" data-a="delprov" data-v="' + p.id + '">Excluir</button></div></div></div>';
    }).join('');
    return '<div class="head no-print"><span class="note" style="max-width:480px">Registre o provento previsto e o app calcula quanto você tem a receber. Confirme quando o dinheiro cair.</span><div style="display:flex;gap:8px;flex-wrap:wrap">' +
      (SET.brapi ? '<button class="btn sm sec" data-a="fetchdiv"' + (S.busy ? ' disabled' : '') + '>Buscar na brapi</button>' : '') + '<button class="btn sm sec" data-a="prform">Previsto</button><button class="btn sm" data-a="pform">Provento recebido</button></div></div>' + dl + form + pform +
      '<div class="grid g3"><div class="card"><div class="lbl">Recebido (12 meses)</div><div class="mid num">' + brl(tot12) + '</div></div><div class="card"><div class="lbl">A receber</div><div class="mid num">' + brl(pendT) + '</div><div class="note">' + prevs.length + ' previsto(s)</div></div>' +
      '<div class="card"><div class="lbl">Yield on cost (12 meses)</div><div class="mid num">' + (inv > 0 ? num(tot12 / inv * 100) + '%' : '—') + '</div></div></div>' +
      '<div class="card"><h2>A receber</h2>' + (pend || '<div class="lbl">Nenhum provento previsto. Adicione um previsto ou busque na brapi.</div>') + '<p class="note" style="margin:10px 0 0">Se o valor que caiu na corretora for diferente, ajuste o campo antes de confirmar. JCP já considera os 15% retidos.</p></div>' +
      '<div class="card"><h2>Recebidos por mês</h2>' + bars(porMes, ms.map(mesLabel)) + '</div>' +
      '<div class="card"><h2>Últimos recebimentos</h2>' + (rec || '<div class="lbl">Nada registrado ainda.</div>') + '<p class="note" style="margin:10px 0 0">Dividendos e rendimentos de FIIs são isentos. JCP tem 15% retidos na fonte. O app separa cada tipo para o relatório de IR.</p></div>';
  }

  function vCripto() {
    var M = model(), hs = M.hs.filter(function (h) { return h.classe === 'Cripto'; });
    var mes = mesAtual();
    var vendasBr = sum(M.res.realized.filter(function (r) { return r.classe === 'Cripto' && r.custodia !== 'Exterior' && r.data.slice(0, 7) === mes; }), function (r) { return r.bruto; });
    var lim = E.DEFAULT_RULES.criptoIsencao;
    var h = '<div class="card"><span class="tag">CARTEIRA SEPARADA</span><p class="note" style="margin:8px 0 0">Não entra no patrimônio principal. Use “Com cripto” no Resumo para ver o consolidado.</p></div>';
    if (!hs.length) return h + emptyCard('Lance uma compra com a classe Cripto para ver sua carteira aqui.');
    var v = sum(hs, function (x) { return x.valor; }), c = sum(hs, function (x) { return x.custo; }), g = v - c;
    h += '<div class="grid g3"><div class="card"><div class="lbl">Valor atual</div><div class="mid num">' + brl(v) + '</div></div><div class="card"><div class="lbl">Custo total</div><div class="mid num">' + brl(c) + '</div></div>' +
      '<div class="card"><div class="lbl">Ganho / prejuízo</div><div class="mid num ' + sg(g) + '">' + sbrl(g) + '</div><div class="note num">' + pc(c > 0 ? g / c * 100 : 0) + '</div></div></div>';
    h += '<div class="card"><div class="head"><h2 style="margin:0">Ativos</h2><button class="btn sm sec" data-a="quotes"' + (S.busy ? ' disabled' : '') + '>' + (S.busy ? 'Buscando…' : 'Atualizar cotações') + '</button></div><div class="tw" style="margin-top:8px"><table><thead><tr><th>Moeda</th><th>Qtd</th><th>Preço médio</th><th>Cotação</th><th>Valor</th><th>Ganho</th><th>Custódia</th></tr></thead><tbody>' +
      hs.map(function (a) {
        return '<tr><td><button class="lnk" style="color:var(--text);text-align:left;padding:0" data-a="aedit" data-v="' + esc(a.ticker) + '"><div style="font-weight:600">' + esc(a.ticker) + '</div><div class="n">' + esc(a.nome) + '</div></button></td><td>' + num(a.qtd, 6).replace(/,?0+$/, '') + '</td><td>' + bp(a.pm) + '</td><td>' + bp(a.preco) + (a.sem ? '<div class="n">sem cotação</div>' : '') + '</td><td>' + brl(a.valor) + '</td><td class="' + sg(a.ganho) + '">' + sbrl(a.ganho) + '<div class="n">' + pc(a.gp) + '</div></td><td><span class="n" style="font-size:13px">' + esc(a.custodia) + '</span></td></tr>';
      }).join('') + '</tbody></table></div>' + (S.msg ? '<p class="note" style="margin:8px 0 0;color:var(--warn)">' + esc(S.msg) + '</p>' : '') + '</div>';
    h += '<div class="card"><h2>Limite de isenção do mês <small>corretoras brasileiras</small></h2><div class="head"><span class="num">Vendas em ' + MESES[new Date().getMonth()].toLowerCase() + ': <b>' + brl(vendasBr) + '</b></span><span class="lbl num">limite ' + bp(lim) + '</span></div><div class="bar" style="margin:10px 0"><i style="width:' + Math.min(vendasBr / lim * 100, 100) + '%;' + (vendasBr > lim ? 'background:var(--bad)' : '') + '"></i></div>' +
      '<p class="note" style="margin:0">Vendas de até R$ 35 mil no mês têm ganho isento. Acima disso, o ganho do mês é tributado. Moedas com custódia no exterior (Binance, por exemplo) seguem outra regra: o app controla custo e ganho, mas não apura o imposto delas. Consulte um contador.</p></div>';
    return h;
  }

  function draft() { return S.draft || (S.draft = { cl: 'Ações', t: '', d: hoje(), q: '', p: '', f: '', c: 'Brasil', o: '' }); }
  function vAdd() {
    var d = draft(), M = model();
    var rf = d.cl === 'Renda fixa', desd = S.op === 'Desdobramento';
    var ops = DB.ops.slice().sort(function (a, b) { return a.data < b.data ? 1 : (a.data > b.data ? -1 : 0); }).slice(0, 30);
    var recent = ops.map(function (o) {
      var tot = o.tipo === 'Desdobramento' ? '' : bp((+o.qtd) * (+o.preco));
      return '<div class="row"><div><b>' + esc(o.ticker) + '</b><div class="sub">' + fd(o.data) + ' · ' + (o.tipo === 'Desdobramento' ? 'fator ' + o.qtd : (o.classe === 'Renda fixa' ? bp(+o.qtd) : num(+o.qtd, +o.qtd % 1 ? 4 : 0) + ' × ' + bp(+o.preco))) + '</div></div><div style="text-align:right"><span class="pill ' + (o.tipo === 'Compra' ? 'good' : (o.tipo === 'Venda' ? 'bad' : 'acc')) + '">' + o.tipo + '</span><div class="num sub">' + (HIDE ? 'R$ ••••' : tot) + '</div><button class="lnk" data-a="delop" data-v="' + o.id + '">Excluir</button></div></div>';
    }).join('');
    var dl = Object.keys(DB.ativos).map(function (k) { return '<option value="' + esc(k) + '">'; }).join('');
    return '<div class="grid g21"><div class="card"><div class="seg"><button data-a="op" data-v="Compra" class="' + (S.op === 'Compra' ? 'on' : '') + '">Compra</button><button data-a="op" data-v="Venda" class="' + (S.op === 'Venda' ? 'on' : '') + '">Venda</button><button data-a="op" data-v="Desdobramento" class="' + (desd ? 'on' : '') + '">Desdobramento</button></div>' +
      '<div class="form" style="margin-top:16px"><div class="field"><label for="f_cl">Classe</label><select id="f_cl">' + E.CLASSES.map(function (c) { return '<option' + (d.cl === c ? ' selected' : '') + '>' + c + '</option>'; }).join('') + '</select></div>' +
      '<div class="field"><label for="f_t">' + (rf ? 'Título (nome)' : 'Ativo') + '</label><input id="f_t" list="tk" autocomplete="off" placeholder="' + (rf ? 'Ex.: CDB 110% CDI' : 'Ex.: PETR4') + '" value="' + esc(d.t) + '"><datalist id="tk">' + dl + '</datalist></div>' +
      '<div class="field"><label for="f_d">Data</label><input id="f_d" type="date" value="' + esc(d.d) + '"></div>' +
      '<div class="field"><label for="f_q">' + (desd ? 'Fator (2 = dobra, 0,1 = grupa 10 em 1)' : (rf ? 'Valor (R$)' : 'Quantidade')) + '</label><input id="f_q" type="number" step="any" inputmode="decimal" value="' + esc(d.q) + '"></div>' +
      (desd || rf ? '' : '<div class="field"><label for="f_p">Preço unitário (R$)</label><input id="f_p" type="number" step="any" inputmode="decimal" value="' + esc(d.p) + '"></div><div class="field"><label for="f_f">Taxas e corretagem (R$)</label><input id="f_f" type="number" step="0.01" inputmode="decimal" value="' + esc(d.f) + '"></div>') +
      (d.cl === 'Cripto' ? '<div class="field"><label for="f_c">Custódia</label><select id="f_c"><option' + (d.c === 'Brasil' ? ' selected' : '') + '>Brasil</option><option' + (d.c === 'Exterior' ? ' selected' : '') + '>Exterior</option></select></div>' : '') +
      '<div class="full" id="fsum"></div><div class="full"><button class="btn" data-a="save" style="width:100%">Salvar ' + S.op.toLowerCase() + '</button></div></div></div>' +
      '<div class="card"><h2>Últimos lançamentos</h2>' + (recent || '<div class="lbl">Nenhum lançamento ainda.</div>') + '</div></div>';
  }
  function fSum() {
    var d = draft(), q = +d.q || 0, p = +d.p || 0, f = +d.f || 0, t = d.t.trim().toUpperCase();
    if (S.op === 'Desdobramento' || d.cl === 'Renda fixa') return '';
    var base = q * p, tot = S.op === 'Compra' ? base + f : base - f;
    var pos = E.computePositions(DB.ops).pos[t];
    var h = '<div class="card" style="background:var(--card2);padding:14px"><div class="head"><span class="lbl">' + (S.op === 'Compra' ? 'Total a pagar' : 'Total a receber') + '</span><b class="num mid" style="font-size:20px">' + brl(tot) + '</b></div>';
    if (S.op === 'Venda' && pos && pos.qtd > 0) {
      var r = (p * q - f) - pos.pm * Math.min(q, pos.qtd);
      h += '<div class="note num" style="margin-top:6px">Posição ' + num(pos.qtd, pos.qtd % 1 ? 4 : 0) + ' · preço médio ' + bp(pos.pm) + '. Resultado estimado: <b class="' + sg(r) + '">' + sbrl(r) + '</b></div>';
    }
    if (S.op === 'Compra' && pos && pos.qtd > 0 && q > 0) {
      h += '<div class="note num" style="margin-top:6px">Novo preço médio: <b>' + bp((pos.custo + tot) / (pos.qtd + q)) + '</b> (hoje ' + bp(pos.pm) + ')</div>';
    }
    return h + '</div>';
  }

  function vGoals() {
    var t = metasTotal(), nx = nextMarco(t), ms = marcosOrd(), rit = ritmo(), rent = DB.metas.rent;
    var seg = '<div><div class="seg"><button data-a="mode" data-v="main" class="' + (S.mode === 'main' ? 'on' : '') + '">Carteira principal</button><button data-a="mode" data-v="all" class="' + (S.mode === 'all' ? 'on' : '') + '">Com cripto</button></div></div>';
    var nxc;
    if (nx) {
      var pct = Math.min(t / nx * 100, 100), C = 2 * Math.PI * 44, n = E.projecao(t, nx, rit, rent), n2 = E.projecao(t, nx, rit + 500, rent);
      nxc = '<div class="card"><div style="display:flex;gap:18px;align-items:center;flex-wrap:wrap"><svg viewBox="0 0 110 110" style="width:120px;height:120px;flex:none" role="img" aria-label="Progresso até o próximo marco"><circle cx="55" cy="55" r="44" fill="none" stroke="var(--card2)" stroke-width="10"/><circle cx="55" cy="55" r="44" fill="none" stroke="var(--accent)" stroke-width="10" stroke-linecap="round" stroke-dasharray="' + (pct / 100 * C) + ' ' + C + '" transform="rotate(-90 55 55)"/><text x="55" y="61" text-anchor="middle" font-size="20" font-weight="700" fill="var(--text)">' + num(pct, 0) + '%</text></svg>' +
        '<div style="flex:1;min-width:200px"><div class="lbl">Próximo marco</div><div class="big num" style="font-size:32px">' + brl(nx) + '</div><div class="num">Faltam <b>' + brl(nx - t) + '</b></div>' +
        '<p class="note" style="margin:8px 0 0">' + (n == null ? 'Sem aportes recentes, não há como projetar. Defina uma meta de aporte e lance suas compras.' : 'Com a média de ' + brl(rit) + ' por mês e rentabilidade estimada de ' + num(rent * 100, 1) + '% ao mês, você chega em <b>' + mesAno(n) + '</b>.' + (n2 != null && n2 < n ? ' Aportando ' + brl(500) + ' a mais por mês, chega ' + (n - n2) + (n - n2 === 1 ? ' mês' : ' meses') + ' antes.' : '')) + '</p></div></div></div>';
    } else nxc = '<div class="card"><div class="mid">' + (ms.length ? 'Todos os marcos conquistados' : 'Nenhum marco definido') + '</div><p class="note" style="margin:6px 0 0">Adicione um marco abaixo.</p></div>';
    var list = ms.map(function (m) {
      var done = m <= t, isn = nx === m;
      var sub = done ? 'Conquistado' : (isn ? 'Faltam ' + brl(m - t) : 'Meta futura');
      return '<div class="row" style="justify-content:flex-start"><span class="ms ' + (done ? 'done' : (isn ? 'nx' : '')) + '">' + (done ? svgi('check') : '') + '</span><div style="flex:1;min-width:0"><b class="num">' + brl(m) + '</b><div class="sub">' + sub + '</div></div><button class="lnk" data-a="mrm" data-v="' + m + '" aria-label="Remover marco de ' + num(m, 0) + ' reais">Remover</button></div>';
    }).join('');
    return seg + nxc + '<div class="card"><h2>Marcos de patrimônio</h2>' + (list || '<div class="lbl">Nenhum marco ainda.</div>') + '<div style="display:flex;gap:8px;align-items:center;margin-top:14px"><label class="sub" for="mv" style="white-space:nowrap">Novo marco (R$)</label><input class="inl" id="mv" type="number" step="1000" inputmode="decimal" placeholder="Ex.: 75000"><button class="btn sm" data-a="madd">Adicionar</button></div>' +
      '<p class="note" style="margin:10px 0 0">A projeção é uma estimativa e não garante resultado futuro.</p></div>' +
      '<div class="card"><h2>Aporte mensal</h2><div class="form" style="margin-bottom:16px"><div class="field"><label for="gm">Meta de aporte por mês (R$)</label><input id="gm" type="number" step="100" inputmode="decimal" value="' + DB.metas.aporte + '"></div><div class="field"><label for="gr">Rentabilidade mensal estimada (%)</label><input id="gr" type="number" step="0.1" inputmode="decimal" value="' + num(DB.metas.rent * 100, 1).replace(',', '.') + '"></div></div><div id="aporteOut">' + aporteHtml() + '</div></div>';
  }
  function aporteHtml() {
    var meta = DB.metas.aporte, done = aporteMes(), ok = meta > 0 && done >= meta, pct = meta > 0 ? Math.min(done / meta * 100, 100) : 0;
    var ap = E.aportesMensais(DB.ops), ms = last12(), st = E.sequencia(ap, meta, mesAtual());
    return '<div class="head"><span class="num"><b class="mid">' + brl(done) + '</b> <span class="lbl">de ' + brl(meta) + ' em ' + MESES[new Date().getMonth()].toLowerCase() + '</span></span><span class="pill ' + (ok ? 'good' : 'acc') + '">' + (ok ? 'Meta batida' : 'Faltam ' + brl(Math.max(meta - done, 0))) + '</span></div>' +
      '<div class="bar" style="margin:12px 0"><i style="width:' + pct + '%' + (ok ? ';background:var(--good)' : '') + '"></i></div>' +
      '<div class="lbl" style="margin-top:16px">Sequência batendo a meta</div><div class="mid num">' + st + ' ' + (st === 1 ? 'mês seguido' : 'meses seguidos') + '</div>' +
      '<h2 style="margin:18px 0 0;font-size:15px">Aportes por mês</h2>' + bars(ms.map(function (m) { return ap[m] || 0; }), ms.map(mesLabel), meta) + '<p class="note" style="margin:0">Barras verdes bateram a meta. O aporte soma suas compras lançadas no mês.</p>';
  }

  /* ----- Imposto de Renda ----- */
  function irData(ano) {
    var fim = ano + '-12-31', ops = DB.ops.filter(function (o) { return o.data <= fim; });
    var calc = E.computePositions(ops), ap = E.apuracao(calc.realized, rules());
    var rows = ap.rows.filter(function (r) { return r.mes.slice(0, 4) === String(ano); });
    var darfs = ap.darfs.filter(function (d) { return d.mes.slice(0, 4) === String(ano); });
    var bens = Object.keys(calc.pos).map(function (k) { return calc.pos[k]; }).filter(function (p) { return p.qtd > 0; })
      .sort(function (a, b) { return E.codigoBem(a.classe, a.ticker) < E.codigoBem(b.classe, b.ticker) ? -1 : 1; })
      .map(function (p) {
        var a = DB.ativos[p.ticker] || {};
        var un = p.classe === 'FIIs' || p.classe === 'ETFs' ? 'cotas' : (p.classe === 'Ações' ? 'ações' : '');
        var d = p.classe === 'Renda fixa' ? esc(p.ticker) + (a.cnpj ? ' (CNPJ ' + esc(a.cnpj) + ')' : '') + '. Valor aplicado.' :
          (p.classe === 'Cripto' ? num(p.qtd, 8).replace(/,?0+$/, '') + ' ' + esc(p.ticker) + ', custódia: ' + esc(p.custodia) + '.' :
            num(p.qtd, p.qtd % 1 ? 4 : 0) + ' ' + un + ' ' + esc(p.ticker) + (a.nome && a.nome !== p.ticker ? ' (' + esc(a.nome) + ')' : '') + (a.cnpj ? ', CNPJ ' + esc(a.cnpj) : ', CNPJ a preencher') + '. Preço médio ' + bp(p.pm) + '.');
        return { cod: E.codigoBem(p.classe, p.ticker), ticker: p.ticker, classe: p.classe, desc: d, custo: p.custo };
      });
    var provs = DB.provs.filter(function (p) { return p.data.slice(0, 4) === String(ano); });
    function agrup(tipo) {
      var m = {};
      provs.filter(function (p) { return p.tipo === tipo; }).forEach(function (p) { var g = m[p.ticker] || (m[p.ticker] = { ticker: p.ticker, bruto: 0, retido: 0, cnpj: (DB.ativos[p.ticker] || {}).cnpj || '' }); g.bruto += p.bruto; g.retido += p.retido; });
      return Object.keys(m).sort().map(function (k) { return m[k]; });
    }
    var div = agrup('Dividendo'), fii = agrup('Rendimento'), jcp = agrup('JCP');
    var tot = function (l, f) { return sum(l, function (x) { return x[f]; }); };
    var avisos = calc.warnings.concat(E.dayTradeWarnings(ops.filter(function (o) { return o.data.slice(0, 4) === String(ano); })));
    if (rows.some(function (r) { return r.cat === 'cripto_ext'; })) avisos.push('Há vendas de cripto com custódia no exterior em ' + ano + '. O app não apura imposto delas (regra própria, sem a isenção de R$ 35 mil). Consulte um contador.');
    if (ap.rules.etfAliq !== 0.15) avisos.push('Alíquota de ETF configurada em ' + num(ap.rules.etfAliq * 100, 1) + '%.');
    return { ano: ano, rows: rows, darfs: darfs, bens: bens, div: div, fii: fii, jcp: jcp, saldo: ap.saldo, avisos: avisos,
      impTotal: sum(darfs, function (d) { return d.valor; }), isentos: tot(div, 'bruto') + tot(fii, 'bruto'), jcpBruto: tot(jcp, 'bruto'), jcpRet: tot(jcp, 'retido'),
      cripto: sum(bens.filter(function (b) { return b.classe === 'Cripto'; }), function (b) { return b.custo; }) };
  }

  function vIR() {
    var anos = {}; anos[new Date().getFullYear()] = 1;
    DB.ops.forEach(function (o) { anos[o.data.slice(0, 4)] = 1; });
    var ls = Object.keys(anos).sort().reverse();
    var d = irData(S.ano);
    var sel = '<div class="field" style="max-width:200px"><label for="ir_ano">Ano-base</label><select id="ir_ano">' + ls.map(function (a) { return '<option' + (+a === S.ano ? ' selected' : '') + '>' + a + '</option>'; }).join('') + '</select></div>';
    if (!DB.ops.length && !DB.provs.length) return sel + emptyCard('O relatório de IR é montado a partir dos seus lançamentos e proventos.');
    var mrows = d.rows.map(function (o) {
      var cl = { DARF: 'acc', Isento: 'good', 'Prejuízo': 'bad', Compensado: 'warn' }[o.status] || '';
      return '<tr><td><b>' + fm(o.mes) + '</b><div class="n">' + o.label + '</div></td><td>' + brl(o.vendas) + '</td><td class="' + sg(o.ganho) + '">' + sbrl(o.ganho) + '</td><td>' + (o.comp ? brl(o.comp) : '—') + '</td><td>' + (o.imposto ? brl(o.imposto) : '—') + '</td><td><span class="pill ' + cl + '">' + o.status + '</span></td></tr>';
    }).join('');
    var paper = paperHtml(d);
    return sel + (d.avisos.length ? '<div class="banner">' + d.avisos.map(function (a) { return '<span>' + esc(a) + '</span>'; }).join('') + '</div>' : '') +
      '<div class="grid g4"><div class="card"><div class="lbl">DARF no ano</div><div class="mid num">' + brl(d.impTotal) + '</div></div><div class="card"><div class="lbl">Prejuízo a compensar</div><div class="mid num">' + brl(d.saldo.acoes + d.saldo.fiis + d.saldo.etf) + '</div></div>' +
      '<div class="card"><div class="lbl">Rend. isentos</div><div class="mid num">' + brl(d.isentos) + '</div></div><div class="card"><div class="lbl">Exclusiva (JCP líquido)</div><div class="mid num">' + brl(d.jcpBruto - d.jcpRet) + '</div></div></div>' +
      '<div class="card"><h2>Apuração mensal<small>operações comuns (swing trade)</small></h2>' + (mrows ? '<div class="tw"><table><thead><tr><th>Mês</th><th>Vendas</th><th>Resultado</th><th>Compensado</th><th>Imposto</th><th>Situação</th></tr></thead><tbody>' + mrows + '</tbody></table></div>' : '<div class="lbl">Nenhuma venda em ' + S.ano + '.</div>') +
      '<p class="note" style="margin:12px 0 0">Ações: 15%, com isenção para vendas de até R$ 20 mil no mês. FIIs: 20%, sem isenção. ETFs: ' + num(SET.etfAliq * 100, 1) + '%, sem isenção. O prejuízo compensa apenas ganhos da mesma classe. Day trade não é calculado.</p></div>' +
      '<div class="card"><h2>DARFs</h2>' + (d.darfs.length ? d.darfs.map(function (x) { return '<div class="row"><div><b>' + fm(x.mes) + '</b><div class="sub">Código ' + x.codigo + ' · vence em ' + fd(x.venc) + (x.acumula ? ' · abaixo de R$ 10: acumula para o mês seguinte' : '') + '</div></div><b class="num">' + brl(x.valor) + '</b></div>'; }).join('') + '<p class="note" style="margin:10px 0 0">O vencimento considera só sábados e domingos. Confira feriados nacionais.</p>' : '<div class="lbl">Nenhum DARF em ' + S.ano + '.</div>') + '</div>' +
      '<div class="head no-print"><h2 style="margin:0;font-size:20px">Prévia do relatório</h2><div style="display:flex;gap:8px"><button class="btn sm sec" data-a="print">Imprimir</button><button class="btn sm" data-a="pdf">Gerar PDF</button></div></div>' + paper +
      '<p class="note">Os códigos de Bens e Direitos e as regras seguem a legislação vigente na data da construção do app. Confirme tudo no programa da Receita antes de entregar a declaração.</p>';
  }

  function paperHtml(d) {
    function t(rowsHtml, head) { return '<table><thead><tr>' + head + '</tr></thead><tbody>' + rowsHtml + '</tbody></table>'; }
    function lista(l, nome) {
      if (!l.length) return '<div class="mut">Nenhum registro.</div>';
      return t(l.map(function (x) { return '<tr><td>' + esc(x.ticker) + (x.cnpj ? ' · CNPJ ' + esc(x.cnpj) : ' · CNPJ a preencher') + '</td><td style="text-align:right">' + BRL.format(x.bruto) + '</td>' + (nome === 'jcp' ? '<td style="text-align:right">' + BRL.format(x.retido) + '</td>' : '') + '</tr>'; }).join(''), '<th>Fonte pagadora</th><th style="text-align:right">' + (nome === 'jcp' ? 'Bruto' : 'Valor') + '</th>' + (nome === 'jcp' ? '<th style="text-align:right">Retido</th>' : ''));
    }
    return '<div class="paper"><h3>Relatório de apoio ao Imposto de Renda</h3><div class="mut">Ano-base ' + d.ano + ' · Exercício ' + (d.ano + 1) + ' · Gerado em ' + fd(hoje()) + '</div>' +
      '<h4>1. Resumo</h4><table><tbody><tr><td>DARFs de ganho de capital no ano</td><td style="text-align:right">' + BRL.format(d.impTotal) + '</td></tr><tr><td>Prejuízo acumulado a compensar</td><td style="text-align:right">' + BRL.format(d.saldo.acoes + d.saldo.fiis + d.saldo.etf) + '</td></tr><tr><td>Rendimentos isentos (dividendos e FIIs)</td><td style="text-align:right">' + BRL.format(d.isentos) + '</td></tr><tr><td>Tributação exclusiva (JCP, líquido)</td><td style="text-align:right">' + BRL.format(d.jcpBruto - d.jcpRet) + '</td></tr></tbody></table>' +
      '<h4>2. Bens e Direitos em 31/12/' + d.ano + ' (custo de aquisição)</h4>' + (d.bens.length ? t(d.bens.map(function (b) { return '<tr><td style="white-space:nowrap">' + b.cod + '</td><td>' + b.desc + '</td><td style="text-align:right;white-space:nowrap">' + BRL.format(b.custo) + '</td></tr>'; }).join(''), '<th>Grupo-Cód.</th><th>Discriminação</th><th style="text-align:right">Valor</th>') : '<div class="mut">Nenhuma posição em 31/12.</div>') +
      '<h4>3. Rendimentos isentos: dividendos (código 09)</h4>' + lista(d.div) + '<h4>4. Rendimentos isentos: FIIs (código 26)</h4>' + lista(d.fii) +
      '<h4>5. Tributação exclusiva na fonte: JCP (código 10)</h4>' + lista(d.jcp, 'jcp') +
      '<h4>6. Ganhos de capital e DARFs</h4>' + (d.rows.length ? t(d.rows.map(function (o) { return '<tr><td>' + fm(o.mes) + ' · ' + o.label + '</td><td style="text-align:right">' + BRL.format(o.vendas) + '</td><td style="text-align:right">' + BRL.format(o.ganho) + '</td><td style="text-align:right">' + BRL.format(o.imposto) + '</td><td>' + o.status + '</td></tr>'; }).join(''), '<th>Mês</th><th style="text-align:right">Vendas</th><th style="text-align:right">Resultado</th><th style="text-align:right">Imposto</th><th>Situação</th>') : '<div class="mut">Sem vendas no ano.</div>') +
      (d.avisos.length ? '<h4>Avisos</h4>' + d.avisos.map(function (a) { return '<div class="mut">' + esc(a) + '</div>'; }).join('') : '') +
      '<p class="mut" style="margin:14px 0 0;font-size:11px">Documento de apoio gerado pelo app. Confira os valores no programa da Receita Federal antes de entregar a declaração.</p></div>';
  }

  /* ----- PDF ----- */
  function loadScript(src) {
    return new Promise(function (res, rej) { var s = document.createElement('script'); s.src = src; s.onload = res; s.onerror = function () { rej(new Error('Não foi possível carregar ' + src)); }; document.head.appendChild(s); });
  }
  function gerarPDF() {
    var d = irData(S.ano);
    var libs = window.jspdf ? Promise.resolve() : loadScript('lib/jspdf.umd.min.js');
    toast('Gerando PDF…');
    libs.then(function () { return window.jspdf.jsPDF.API.autoTable ? null : loadScript('lib/jspdf.plugin.autotable.min.js'); }).then(function () {
      var doc = new window.jspdf.jsPDF({ unit: 'pt', format: 'a4' });
      var m = function (n) { return BRL.format(n).replace(/ /g, ' '); };
      var y = 48;
      doc.setFontSize(16); doc.text('Relatório de apoio ao Imposto de Renda', 40, y); y += 16;
      doc.setFontSize(9); doc.setTextColor(100); doc.text('Ano-base ' + d.ano + ' · Exercício ' + (d.ano + 1) + ' · Gerado em ' + fd(hoje()), 40, y); doc.setTextColor(0); y += 10;
      function tabela(titulo, head, body, extra) {
        if (!body.length) body = [['Nenhum registro.'].concat(new Array(head.length - 1).fill(''))];
        doc.autoTable(Object.assign({ startY: y + 28, head: [head], body: body, theme: 'grid', styles: { fontSize: 8, cellPadding: 3 }, headStyles: { fillColor: [40, 40, 44] }, margin: { left: 40, right: 40 }, didDrawPage: function () { } }, extra || {}));
        var py = doc.lastAutoTable.finalY; doc.setFontSize(10); doc.setFont(undefined, 'bold'); doc.text(titulo, 40, doc.lastAutoTable.settings.startY - 8); doc.setFont(undefined, 'normal');
        y = py;
      }
      tabela('1. Resumo', ['Item', 'Valor'], [['DARFs de ganho de capital no ano', m(d.impTotal)], ['Prejuízo acumulado a compensar', m(d.saldo.acoes + d.saldo.fiis + d.saldo.etf)], ['Rendimentos isentos (dividendos e FIIs)', m(d.isentos)], ['Tributação exclusiva (JCP, líquido)', m(d.jcpBruto - d.jcpRet)]], { columnStyles: { 1: { halign: 'right' } } });
      tabela('2. Bens e Direitos em 31/12/' + d.ano + ' (custo de aquisição)', ['Grupo-Cód.', 'Discriminação', 'Valor'], d.bens.map(function (b) { return [b.cod, b.desc.replace(/&amp;/g, '&'), m(b.custo)]; }), { columnStyles: { 0: { cellWidth: 60 }, 2: { halign: 'right', cellWidth: 80 } } });
      tabela('3. Dividendos (código 09, isento)', ['Fonte pagadora', 'CNPJ', 'Valor'], d.div.map(function (x) { return [x.ticker, x.cnpj || 'a preencher', m(x.bruto)]; }), { columnStyles: { 2: { halign: 'right' } } });
      tabela('4. Rendimentos de FIIs (código 26, isento)', ['Fonte pagadora', 'CNPJ', 'Valor'], d.fii.map(function (x) { return [x.ticker, x.cnpj || 'a preencher', m(x.bruto)]; }), { columnStyles: { 2: { halign: 'right' } } });
      tabela('5. JCP (código 10, tributação exclusiva)', ['Fonte pagadora', 'CNPJ', 'Bruto', 'Retido'], d.jcp.map(function (x) { return [x.ticker, x.cnpj || 'a preencher', m(x.bruto), m(x.retido)]; }), { columnStyles: { 2: { halign: 'right' }, 3: { halign: 'right' } } });
      tabela('6. Ganhos de capital', ['Mês', 'Classe', 'Vendas', 'Resultado', 'Imposto', 'Situação'], d.rows.map(function (o) { return [fm(o.mes), o.label, m(o.vendas), m(o.ganho), m(o.imposto), o.status]; }), { columnStyles: { 2: { halign: 'right' }, 3: { halign: 'right' }, 4: { halign: 'right' } } });
      tabela('7. DARFs', ['Mês', 'Código', 'Vencimento', 'Valor', 'Observação'], d.darfs.map(function (x) { return [fm(x.mes), x.codigo, fd(x.venc), m(x.valor), x.acumula ? 'Abaixo de R$ 10: acumula' : '']; }), { columnStyles: { 3: { halign: 'right' } } });
      if (d.avisos.length) { doc.setFontSize(9); doc.text('Avisos', 40, y + 24); doc.autoTable({ startY: y + 30, body: d.avisos.map(function (a) { return [a]; }), theme: 'plain', styles: { fontSize: 8 }, margin: { left: 40, right: 40 } }); y = doc.lastAutoTable.finalY; }
      doc.setFontSize(8); doc.setTextColor(110); doc.text('Documento de apoio. Confira os valores no programa da Receita Federal antes de entregar a declaração.', 40, Math.min(y + 22, 810));
      doc.save('Relatorio IR ' + d.ano + '.pdf');
    }).catch(function (e) { toast(e.message + ' Use o botão Imprimir e salve como PDF.'); });
  }

  /* ----- Ajustes ----- */
  function vCfg() {
    var conn = G.isConnected(), url = G.url();
    return '<div class="card"><h2>Planilha do Google</h2><p class="note" style="margin:0 0 12px">Seus dados ficam em uma planilha criada pelo app no seu Google Drive, e funcionam mesmo sem o Claude. O app só enxerga a planilha que ele mesmo criou.</p>' +
      '<div class="field"><label for="c_id">Client ID do Google (OAuth)</label><input id="c_id" autocomplete="off" placeholder="1234-abc.apps.googleusercontent.com" value="' + esc(SET.clientId) + '"></div>' +
      '<div class="head" style="margin-top:12px"><span class="pill ' + (conn ? 'good' : '') + '">' + (conn ? 'Conectado' : 'Não conectado') + '</span><div style="display:flex;gap:8px;flex-wrap:wrap">' +
      (conn ? '<button class="btn sm sec" data-a="disconnect">Desconectar</button>' : '<button class="btn sm" data-a="connect"' + (S.busy ? ' disabled' : '') + '>' + (S.busy ? 'Conectando…' : 'Conectar ao Google') + '</button>') + '</div></div>' +
      (url ? '<p class="note" style="margin:10px 0 0"><a href="' + url + '" target="_blank" rel="noopener" style="color:var(--accent)">Abrir minha planilha</a></p>' : '') +
      '<p class="note" style="margin:10px 0 0">Sem o Client ID, o app funciona só com os dados guardados neste aparelho. O passo a passo para criá-lo está no README.</p></div>' +
      '<div class="card"><h2>Cotações</h2><div class="field"><label for="c_br">Chave da brapi (opcional)</label><input id="c_br" type="password" autocomplete="off" placeholder="Cole aqui o token" value="' + esc(SET.brapi) + '"></div><p class="note" style="margin:10px 0 0">PETR4, VALE3, ITUB4 e MGLU3 funcionam sem chave. Para os demais, crie uma conta gratuita em brapi.dev. A chave fica só neste aparelho, nunca na planilha. Cripto usa a CoinGecko, sem chave.</p></div>' +
      '<div class="card"><h2>Regras de imposto</h2><div class="field" style="max-width:260px"><label for="c_etf">Alíquota de ETFs de renda variável</label><select id="c_etf"><option value="0.15"' + (SET.etfAliq === 0.15 ? ' selected' : '') + '>15%</option><option value="0.175"' + (SET.etfAliq === 0.175 ? ' selected' : '') + '>17,5%</option></select></div><p class="note" style="margin:10px 0 0">As fontes divergem sobre a alíquota de ETFs. Confirme com seu contador e ajuste aqui.</p></div>' +
      '<div class="card"><h2>Backup</h2><div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn sm sec" data-a="export">Exportar backup (JSON)</button><label class="btn sm sec" for="c_imp" style="cursor:pointer">Importar backup</label><input id="c_imp" type="file" accept="application/json"></div><p class="note" style="margin:10px 0 0">O backup tem todos os seus lançamentos, proventos, ativos e metas.</p></div>' +
      (St.getSet('inv.db.backup', null) ? '<div class="card"><h2>Cópia anterior</h2><p class="note" style="margin:0 0 12px">O app guarda uma cópia dos dados deste aparelho de antes da última combinação com a planilha. Restaurar traz esses dados de volta e envia para a planilha.</p><button class="btn sm sec" data-a="restore">Restaurar cópia anterior</button></div>' : '') +
      '<div class="card"><h2>Dados deste aparelho</h2><p class="note" style="margin:0 0 12px">Apaga a cópia local. Se estiver conectado, a planilha do Google não é alterada.</p><button class="btn sm sec" data-a="wipe">Apagar dados locais</button></div>';
  }

  /* ----- modal ----- */
  function renderModal() {
    var el = document.getElementById('modal'), h = '';
    if (S.confirm) {
      h = '<div class="modal" data-a="mclose"><div class="card" role="dialog" aria-modal="true" data-stop="1"><h2>' + esc(S.confirm.title) + '</h2><p class="note" style="margin:0 0 16px;font-size:14px">' + esc(S.confirm.msg) + '</p><div style="display:flex;gap:10px"><button class="btn" style="flex:1;background:var(--bad)" data-a="mok">' + esc(S.confirm.ok || 'Excluir') + '</button><button class="btn sec" data-a="mclose">Cancelar</button></div></div></div>';
    } else if (S.edit) {
      var a = DB.ativos[S.edit] || { ticker: S.edit }, cl = a.classe;
      h = '<div class="modal" data-a="mclose"><div class="card" role="dialog" aria-modal="true" data-stop="1"><h2>' + esc(S.edit) + '</h2><div class="form">' +
        '<div class="field full"><label for="e_n">Nome</label><input id="e_n" value="' + esc(a.nome || '') + '"></div>' +
        (cl === 'Renda fixa' ? '<div class="field full"><label for="e_va">Valor atual do título (R$)</label><input id="e_va" type="number" step="0.01" inputmode="decimal" value="' + (a.valor_atual || '') + '"></div>' :
          '<div class="field"><label for="e_pm">Preço manual (R$)</label><input id="e_pm" type="number" step="any" inputmode="decimal" value="' + (a.preco_manual || '') + '"></div>') +
        (cl === 'Ações' || cl === 'FIIs' ? '<div class="field"><label for="e_l">LPA (R$)</label><input id="e_l" type="number" step="any" inputmode="decimal" value="' + (a.lpa || '') + '"></div><div class="field"><label for="e_v">VPA (R$)</label><input id="e_v" type="number" step="any" inputmode="decimal" value="' + (a.vpa || '') + '"></div>' : '') +
        (cl === 'Cripto' ? '<div class="field full"><label for="e_cg">Id na CoinGecko</label><input id="e_cg" value="' + esc(a.coingecko_id || '') + '" placeholder="Ex.: bitcoin"></div>' : '<div class="field full"><label for="e_cn">CNPJ (usado no relatório de IR)</label><input id="e_cn" value="' + esc(a.cnpj || '') + '" placeholder="00.000.000/0000-00"></div>') +
        '<div class="full" style="display:flex;gap:10px"><button class="btn" style="flex:1" data-a="asave">Salvar</button><button class="btn sec" data-a="mclose">Cancelar</button></div></div>' +
        '<p class="note" style="margin:12px 0 0">O preço manual só vale quando a cotação automática falha.</p></div></div>';
    }
    el.innerHTML = h;
  }
  function ask(title, msg, fn, ok) { S.confirm = { title: title, msg: msg, fn: fn, ok: ok }; renderModal(); }

  /* ===== render ===== */
  function nav() {
    document.getElementById('side').innerHTML = '<div class="brand"><i><svg viewBox="0 0 24 24">' + IC.logo + '</svg></i>Meus Investimentos</div><button class="nav addbtn" data-a="tab" data-v="add">' + svgi('plus') + 'Lançar operação</button>' +
      TABS.map(function (t) { return '<button class="nav ' + (S.tab === t[0] ? 'on' : '') + '" data-a="tab" data-v="' + t[0] + '">' + svgi(t[2]) + t[1] + '</button>'; }).join('') +
      '<div class="foot"><button class="nav ' + (S.tab === 'cfg' ? 'on' : '') + '" data-a="tab" data-v="cfg">' + svgi('gear') + 'Ajustes</button><button class="nav" data-a="eye" id="eye2"></button><button class="nav" data-a="theme" id="thm2"></button></div>';
    document.getElementById('tabbar').innerHTML = TABS.map(function (t) { return '<button class="tab ' + (S.tab === t[0] ? 'on' : '') + '" data-a="tab" data-v="' + t[0] + '">' + svgi(t[2]) + t[1] + '</button>'; }).join('');
    var dk = document.documentElement.getAttribute('data-theme') === 'dark';
    document.getElementById('plus1').innerHTML = svgi('plus');
    document.getElementById('cfg1').innerHTML = svgi('gear');
    var e1 = document.getElementById('eye1'); e1.innerHTML = svgi(HIDE ? 'eyeoff' : 'eye'); e1.setAttribute('aria-pressed', HIDE);
    document.getElementById('eye2').innerHTML = svgi(HIDE ? 'eyeoff' : 'eye') + (HIDE ? 'Mostrar valores' : 'Ocultar valores');
    document.getElementById('thm1').innerHTML = svgi(dk ? 'sun' : 'moon');
    document.getElementById('thm2').innerHTML = svgi(dk ? 'sun' : 'moon') + (dk ? 'Tema claro' : 'Tema escuro');
  }
  function render() {
    nav();
    document.getElementById('ttl').textContent = TITLES[S.tab];
    document.getElementById('crumb').textContent = crumbText();
    var v = { dash: vDash, cart: vCart, prov: vProv, cripto: vCripto, add: vAdd, goals: vGoals, ir: vIR, cfg: vCfg }[S.tab]();
    document.getElementById('view').innerHTML = (S.tab === 'cfg' ? '' : connBanner()) + v;
    if (S.tab === 'add') document.getElementById('fsum').innerHTML = fSum();
    renderModal();
  }
  function setTheme(t) {
    document.documentElement.setAttribute('data-theme', t); SET.theme = t; saveSet();
    var m = document.querySelector('meta[name=theme-color]'); if (m) m.setAttribute('content', t === 'dark' ? '#000000' : '#f2f2f7');
    nav();
  }

  /* ===== ações ===== */
  function saveOp() {
    var d = draft(), tipo = S.op, cl = d.cl, t = d.t.trim();
    if (!t) return toast('Informe o ativo.');
    if (cl !== 'Renda fixa') t = t.toUpperCase();
    if (!d.d) return toast('Informe a data.');
    var q = +d.q, p = +d.p, f = +d.f || 0, op;
    if (tipo === 'Desdobramento') {
      if (!(q > 0)) return toast('Informe o fator do desdobramento.');
      op = { tipo: tipo, qtd: q, preco: 0, taxas: 0 };
    } else if (cl === 'Renda fixa') {
      if (!(q > 0)) return toast('Informe o valor em reais.');
      op = { tipo: tipo, qtd: q, preco: 1, taxas: 0 };
    } else {
      if (!(q > 0)) return toast('Informe a quantidade.');
      if (!(p > 0)) return toast('Informe o preço unitário.');
      op = { tipo: tipo, qtd: q, preco: p, taxas: f };
    }
    if (tipo === 'Venda') {
      var pos = E.computePositions(DB.ops.filter(function (o) { return o.data <= d.d; })).pos[t];
      if (!pos || pos.qtd + 1e-9 < op.qtd) return toast('Você não tinha essa quantidade em ' + fd(d.d) + ' (posição: ' + (pos ? num(pos.qtd, 4).replace(/,?0+$/, '') : '0') + ').');
    }
    op.id = St.uid(); op.data = d.d; op.classe = cl; op.ticker = t; op.custodia = cl === 'Cripto' ? d.c : 'Brasil'; op.obs = d.o || '';
    DB.ops.push(op); ensureAtivo(t, cl);
    S.draft = { cl: cl, t: '', d: d.d, q: '', p: '', f: '', c: d.c, o: '' };
    persist('Operacoes', 'Ativos'); render(); toast(tipo + ' de ' + t + ' salva.');
  }

  function refreshQuotes() {
    var M = model(), items = M.hs.filter(function (h) { return h.classe !== 'Renda fixa'; }).map(function (h) { return { ticker: h.ticker, classe: h.classe, coingecko_id: (DB.ativos[h.ticker] || {}).coingecko_id }; });
    if (!items.length) return toast('Nada para atualizar.');
    S.busy = true; S.msg = ''; render();
    Quotes.refresh(items, SET.brapi).then(function (r) {
      Object.keys(r.quotes).forEach(function (k) { Q[k] = r.quotes[k]; });
      St.setSet('inv.quotes', Q);
      S.msg = r.erros.slice(0, 3).join(' ');
      S.busy = false; render();
      toast(Object.keys(r.quotes).length ? Object.keys(r.quotes).length + ' cotação(ões) atualizada(s).' : 'Nenhuma cotação atualizada.');
    }).catch(function (e) { S.busy = false; S.msg = e.message; render(); });
  }

  function fetchDivs() {
    var M = model(), alvo = M.hs.filter(function (h) { return h.classe === 'Ações' || h.classe === 'FIIs'; });
    if (!alvo.length) return toast('Nenhuma ação ou FII na carteira.');
    S.busy = true; render();
    var erros = [], novos = 0, i = 0;
    function next() {
      if (i >= alvo.length) return Promise.resolve();
      var h = alvo[i++];
      return Quotes.dividends(h.ticker, SET.brapi).then(function (lista) {
        lista.forEach(function (d) {
          var dupP = DB.prevs.some(function (p) { return p.ticker === d.ticker && p.tipo === d.tipo && p.data_pagamento === d.data_pagamento; });
          var dupR = DB.provs.some(function (p) { return p.ticker === d.ticker && p.tipo === d.tipo && p.data === d.data_pagamento; });
          if (dupP || dupR || E.qtdNaData(DB.ops, d.ticker, d.data_com) <= 0) return;
          d.id = St.uid(); DB.prevs.push(d); novos++;
        });
      }).catch(function (e) { erros.push(e.message); }).then(next);
    }
    next().then(function () {
      S.busy = false; if (novos) persist('Previstos'); render();
      toast(novos ? novos + ' provento(s) previsto(s) adicionado(s).' : (erros.length ? erros[0] : 'Nenhum provento novo encontrado.'));
    });
  }

  document.addEventListener('click', function (e) {
    if (e.target.closest('[data-stop]') && !e.target.closest('[data-a]:not(.modal)')) return;
    var b = e.target.closest('[data-a]'); if (!b) return;
    if (b.classList.contains('modal') && e.target !== b) return;
    var a = b.getAttribute('data-a'), v = b.getAttribute('data-v'), el = function (id) { return document.getElementById(id); };
    if (a === 'tab') { S.tab = v; S.msg = ''; render(); window.scrollTo(0, 0); }
    else if (a === 'mode') { S.mode = v; render(); }
    else if (a === 'filter') { S.filter = v; render(); }
    else if (a === 'op') { S.op = v; render(); }
    else if (a === 'eye') { HIDE = !HIDE; SET.hide = HIDE; saveSet(); render(); }
    else if (a === 'theme') setTheme(document.documentElement.getAttribute('data-theme') === 'dark' ? 'light' : 'dark');
    else if (a === 'save') saveOp();
    else if (a === 'delop') ask('Excluir lançamento', 'O lançamento será removido e os cálculos refeitos. Isso não pode ser desfeito.', function () { DB.ops = DB.ops.filter(function (o) { return o.id !== v; }); persist('Operacoes'); });
    else if (a === 'quotes') refreshQuotes();
    else if (a === 'fetchdiv') fetchDivs();
    else if (a === 'aedit') { if (!DB.ativos[v]) ensureAtivo(v, (model().hs.filter(function (h) { return h.ticker === v; })[0] || {}).classe || 'Ações'); S.edit = v; renderModal(); }
    else if (a === 'asave') {
      var at = DB.ativos[S.edit], n = function (id) { var x = el(id); return x ? x.value : null; };
      if (n('e_n') != null) at.nome = n('e_n').trim() || at.ticker;
      if (n('e_pm') != null) at.preco_manual = +n('e_pm') || 0;
      if (n('e_va') != null) at.valor_atual = +n('e_va') || 0;
      if (n('e_l') != null) at.lpa = +n('e_l') || 0;
      if (n('e_v') != null) at.vpa = +n('e_v') || 0;
      if (n('e_cn') != null) at.cnpj = n('e_cn').trim();
      if (n('e_cg') != null) at.coingecko_id = n('e_cg').trim();
      S.edit = null; persist('Ativos'); render(); toast('Ativo salvo.');
    }
    else if (a === 'mclose') { S.confirm = null; S.edit = null; renderModal(); }
    else if (a === 'mok') { var fn = S.confirm && S.confirm.fn; S.confirm = null; if (fn) fn(); render(); }
    else if (a === 'pform') { S.pf = !S.pf; S.prf = false; render(); }
    else if (a === 'prform') { S.prf = !S.prf; S.pf = false; render(); }
    else if (a === 'psave') {
      var tk = el('p_t').value.trim().toUpperCase(), bruto = +el('p_v').value, kk = el('p_k').value, rt = el('p_r').value;
      if (!tk) return toast('Informe o ativo.'); if (!(bruto > 0)) return toast('Informe o valor bruto.');
      DB.provs.push({ id: St.uid(), data: el('p_d').value || hoje(), ticker: tk, tipo: kk, bruto: bruto, retido: rt !== '' ? +rt : (kk === 'JCP' ? E.round(bruto * 0.15) : 0), obs: '' });
      ensureAtivo(tk, (DB.ativos[tk] || {}).classe || 'Ações');
      S.pf = false; persist('Proventos', 'Ativos'); render(); toast('Provento salvo.');
    }
    else if (a === 'qsave') {
      var qt = el('q_t').value.trim().toUpperCase(), qv = +el('q_v').value;
      if (!qt) return toast('Informe o ativo.'); if (!(qv > 0)) return toast('Informe o valor por cota.');
      DB.prevs.push({ id: St.uid(), ticker: qt, tipo: el('q_k').value, data_com: el('q_c').value, data_pagamento: el('q_p').value, valor_unitario: qv });
      S.prf = false; persist('Previstos'); render(); toast('Provento previsto salvo.');
    }
    else if (a === 'confirm') {
      var p = DB.prevs.filter(function (x) { return x.id === v; })[0]; if (!p) return;
      var c = E.calcPrevisto(DB.ops, p), rec = +el('r_' + v).value;
      if (!(rec >= 0)) return toast('Informe o valor recebido.');
      var pagto = p.data_pagamento <= hoje() ? p.data_pagamento : hoje();
      DB.provs.push({ id: St.uid(), data: pagto, ticker: p.ticker, tipo: p.tipo, bruto: c.bruto, retido: E.round(Math.max(c.bruto - rec, 0)), obs: 'confirmado' });
      DB.prevs = DB.prevs.filter(function (x) { return x.id !== v; });
      persist('Proventos', 'Previstos'); render(); toast(p.ticker + ': ' + brl(rec) + ' confirmado.');
    }
    else if (a === 'delprev') { DB.prevs = DB.prevs.filter(function (x) { return x.id !== v; }); persist('Previstos'); render(); }
    else if (a === 'delprov') ask('Excluir provento', 'O provento será removido do histórico e do relatório de IR.', function () { DB.provs = DB.provs.filter(function (x) { return x.id !== v; }); persist('Proventos'); });
    else if (a === 'madd') {
      var mv = +el('mv').value;
      if (!(mv > 0)) { toast('Informe um valor maior que zero.'); el('mv').focus(); return; }
      if (DB.metas.marcos.indexOf(mv) >= 0) return toast('Esse marco já existe.');
      DB.metas.marcos.push(mv); persist('Metas'); render(); toast('Marco adicionado.');
    }
    else if (a === 'mrm') { DB.metas.marcos = DB.metas.marcos.filter(function (m) { return m !== +v; }); persist('Metas'); render(); }
    else if (a === 'pdf') gerarPDF();
    else if (a === 'print') window.print();
    else if (a === 'connect') { SET.clientId = (el('c_id') ? el('c_id').value : SET.clientId).trim(); saveSet(); connectGoogle(); }
    else if (a === 'disconnect') { G.disconnect(); setSync('Desconectado'); render(); }
    else if (a === 'export') {
      var blob = new Blob([JSON.stringify(DB, null, 2)], { type: 'application/json' }), u = URL.createObjectURL(blob), lk = document.createElement('a');
      lk.href = u; lk.download = 'investimentos-backup-' + hoje() + '.json'; document.body.appendChild(lk); lk.click(); lk.remove(); setTimeout(function () { URL.revokeObjectURL(u); }, 2000);
    }
    else if (a === 'restore') ask('Restaurar cópia anterior', 'Os dados atuais serão trocados pela cópia anterior. Quer continuar?', function () {
      var bk = St.getSet('inv.db.backup', null); if (!bk) return;
      DB = Object.assign(St.emptyDB(), bk); persist.apply(null, Object.keys(St.TABS)); toast('Cópia anterior restaurada.');
    }, 'Restaurar');
    else if (a === 'wipe') ask('Apagar dados locais', 'A cópia deste aparelho será apagada. Faça um backup antes se não tiver os dados na planilha.', function () { DB = St.emptyDB(); St.Local.save(DB); Q = {}; St.setSet('inv.quotes', Q); toast('Dados locais apagados.'); }, 'Apagar');
  });

  document.addEventListener('input', function (e) {
    var id = e.target.id, d = S.draft;
    if (id.indexOf('f_') === 0 && d) {
      var k = { f_cl: 'cl', f_t: 't', f_d: 'd', f_q: 'q', f_p: 'p', f_f: 'f', f_c: 'c', f_o: 'o' }[id];
      if (k) d[k] = e.target.value;
      if (id !== 'f_cl' && id !== 'f_c') document.getElementById('fsum').innerHTML = fSum();
    } else if (id === 'g_lpa' || id === 'g_vpa' || id === 'g_p') {
      S.gr = { lpa: +document.getElementById('g_lpa').value, vpa: +document.getElementById('g_vpa').value, p: +document.getElementById('g_p').value };
      document.getElementById('gout').innerHTML = gOut(E.grahamStatus(S.gr.p, S.gr.lpa, S.gr.vpa));
    } else if (id === 'gm') { DB.metas.aporte = +e.target.value || 0; document.getElementById('aporteOut').innerHTML = aporteHtml(); }
    else if (id === 'gr') { DB.metas.rent = (+e.target.value || 0) / 100; }
  });
  document.addEventListener('change', function (e) {
    var id = e.target.id, ds = e.target.dataset || {};
    if (ds.f === 'lpa' || ds.f === 'vpa') {
      var h1 = model().hs.filter(function (x) { return x.ticker === ds.t; })[0];
      if (!DB.ativos[ds.t]) ensureAtivo(ds.t, h1 ? h1.classe : 'Ações');
      var at0 = DB.ativos[ds.t];
      at0[ds.f] = +e.target.value || 0; persist('Ativos');
      var tr = e.target.closest('tr'), h0 = model().hs.filter(function (x) { return x.ticker === ds.t; })[0];
      if (tr && h0) { var gc0 = valCells(h0); tr.children[8].innerHTML = gc0.j; tr.children[9].innerHTML = gc0.m; tr.children[10].innerHTML = gc0.p; }
      return;
    }
    if (id === 'f_cl' || id === 'f_c') { draft()[id === 'f_cl' ? 'cl' : 'c'] = e.target.value; render(); }
    else if (id === 'gm' || id === 'gr') persist('Metas');
    else if (id === 'ir_ano') { S.ano = +e.target.value; render(); }
    else if (id === 'c_id') { SET.clientId = e.target.value.trim(); saveSet(); }
    else if (id === 'c_br') { SET.brapi = e.target.value.trim(); saveSet(); }
    else if (id === 'c_etf') { SET.etfAliq = +e.target.value; saveSet(); toast('Alíquota de ETFs atualizada.'); }
    else if (id === 'c_imp') {
      var f = e.target.files[0]; if (!f) return;
      var rd = new FileReader();
      rd.onload = function () {
        try {
          var j = JSON.parse(rd.result); if (!j || !Array.isArray(j.ops)) throw new Error('x');
          St.setSet('inv.db.backup', DB);
          DB = Object.assign(St.emptyDB(), j); St.Local.save(DB);
          persist.apply(null, Object.keys(St.TABS)); render(); toast('Backup importado.');
        } catch (err) { toast('Arquivo inválido. Use um backup exportado por este app.'); }
      };
      rd.readAsText(f);
    }
  });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && (S.confirm || S.edit)) { S.confirm = null; S.edit = null; renderModal(); } });

  /* ===== início ===== */
  document.documentElement.setAttribute('data-theme', SET.theme || 'dark');
  render();
  if (G.isConnected()) { setSync('Sincronizando…'); pullMerge().catch(function (e) { setSync('Falha ao sincronizar'); toast('Planilha: ' + e.message); }).then(render); }
  if (window.matchMedia && !SET.theme) setTheme('dark');
})();
