/* Armazenamento: cópia local (localStorage) e planilha do Google Sheets.
   A planilha é criada pelo próprio app, na conta do usuário, e fica no Drive dele. */
(function (root) {
  'use strict';

  var SHEET_NAME = 'Meus Investimentos - Dados';
  var TABS = {
    Operacoes: ['id', 'data', 'tipo', 'classe', 'ticker', 'qtd', 'preco', 'taxas', 'custodia', 'obs'],
    Proventos: ['id', 'data', 'ticker', 'tipo', 'bruto', 'retido', 'obs'],
    Previstos: ['id', 'ticker', 'tipo', 'data_com', 'data_pagamento', 'valor_unitario'],
    Ativos: ['ticker', 'nome', 'classe', 'cnpj', 'lpa', 'vpa', 'preco_manual', 'valor_atual', 'coingecko_id'],
    Metas: ['chave', 'valor']
  };
  var NUM = { qtd: 1, preco: 1, taxas: 1, bruto: 1, retido: 1, valor_unitario: 1, lpa: 1, vpa: 1, preco_manual: 1, valor_atual: 1 };

  function emptyDB() {
    return { ops: [], provs: [], prevs: [], ativos: {}, metas: { aporte: 2000, marcos: [25000, 50000], rent: 0.007 } };
  }

  function uid() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 7); }

  /* ---- DB <-> linhas de planilha ---- */
  function rowsOf(tab, db) {
    var cols = TABS[tab], list;
    if (tab === 'Operacoes') list = db.ops;
    else if (tab === 'Proventos') list = db.provs;
    else if (tab === 'Previstos') list = db.prevs;
    else if (tab === 'Ativos') list = Object.keys(db.ativos).sort().map(function (k) { return db.ativos[k]; });
    else if (tab === 'Metas') {
      list = [
        { chave: 'aporte_mensal', valor: db.metas.aporte },
        { chave: 'marcos', valor: JSON.stringify(db.metas.marcos) },
        { chave: 'rentabilidade_mensal', valor: db.metas.rent }
      ];
    }
    return list.map(function (o) { return cols.map(function (c) { return o[c] == null ? '' : o[c]; }); });
  }

  function objsOf(tab, values) {
    var cols = TABS[tab];
    return (values || []).slice(1).filter(function (row) { return row && row.some(function (c) { return c !== '' && c != null; }); })
      .map(function (row) {
        var o = {};
        cols.forEach(function (c, i) {
          var v = row[i] == null ? '' : row[i];
          o[c] = NUM[c] ? (v === '' ? 0 : +v) : String(v);
        });
        return o;
      });
  }

  function applyTab(db, tab, values) {
    var list = objsOf(tab, values);
    if (tab === 'Operacoes') db.ops = list;
    else if (tab === 'Proventos') db.provs = list;
    else if (tab === 'Previstos') db.prevs = list;
    else if (tab === 'Ativos') { db.ativos = {}; list.forEach(function (a) { db.ativos[a.ticker] = a; }); }
    else if (tab === 'Metas') {
      list.forEach(function (m) {
        if (m.chave === 'aporte_mensal') db.metas.aporte = +m.valor || 0;
        if (m.chave === 'rentabilidade_mensal') db.metas.rent = +m.valor || 0;
        if (m.chave === 'marcos') { try { db.metas.marcos = JSON.parse(m.valor); } catch (e) { /* mantém padrão */ } }
      });
    }
  }

  /* ---- cópia local ---- */
  var KEY = 'inv.db.v1';
  var Local = {
    load: function () {
      try {
        var s = localStorage.getItem(KEY);
        if (s) { var d = JSON.parse(s); return Object.assign(emptyDB(), d); }
      } catch (e) { /* ignora */ }
      return emptyDB();
    },
    save: function (db) { try { localStorage.setItem(KEY, JSON.stringify(db)); return true; } catch (e) { return false; } }
  };
  function getSet(k, def) { try { var v = localStorage.getItem(k); return v == null ? def : JSON.parse(v); } catch (e) { return def; } }
  function setSet(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* ignora */ } }

  /* ---- Google ---- */
  var Google = {
    token: null, expires: 0, client: null, sheetId: getSet('inv.sheetId', null), queue: Promise.resolve(),
    onAuthLost: null,

    ready: function () { return !!(root.google && root.google.accounts && root.google.accounts.oauth2); },

    loadScript: function () {
      return new Promise(function (res, rej) {
        if (Google.ready()) return res();
        var s = document.createElement('script');
        s.src = 'https://accounts.google.com/gsi/client';
        s.onload = function () { res(); };
        s.onerror = function () { rej(new Error('Não foi possível carregar o login do Google. Verifique a conexão.')); };
        document.head.appendChild(s);
      });
    },

    connect: function (clientId) {
      return Google.loadScript().then(function () {
        return new Promise(function (res, rej) {
          Google.client = root.google.accounts.oauth2.initTokenClient({
            client_id: clientId,
            scope: 'https://www.googleapis.com/auth/drive.file',
            callback: function (r) {
              if (r.error) return rej(new Error(r.error_description || r.error));
              Google.token = r.access_token;
              Google.expires = Date.now() + (r.expires_in - 60) * 1000;
              setSet('inv.tok', { t: Google.token, e: Google.expires });
              setSet('inv.connected', true);
              res();
            },
            error_callback: function (e) { rej(new Error(e && e.type === 'popup_closed' ? 'Login cancelado.' : 'Falha no login do Google.')); }
          });
          Google.client.requestAccessToken({ prompt: '' });
        });
      });
    },

    isConnected: function () { return !!Google.token && Date.now() < Google.expires; },
    disconnect: function () {
      if (Google.token && root.google && root.google.accounts) { try { root.google.accounts.oauth2.revoke(Google.token, function () { }); } catch (e) { /* ignora */ } }
      Google.token = null; setSet('inv.connected', false); setSet('inv.tok', null);
    },

    api: function (url, opts) {
      opts = opts || {};
      if (!Google.isConnected()) { if (Google.onAuthLost) Google.onAuthLost(); return Promise.reject(new Error('Sessão do Google expirada. Reconecte em Ajustes.')); }
      opts.headers = Object.assign({ Authorization: 'Bearer ' + Google.token, 'Content-Type': 'application/json' }, opts.headers || {});
      return fetch(url, opts).then(function (r) {
        if (r.status === 401) { Google.token = null; setSet('inv.tok', null); if (Google.onAuthLost) Google.onAuthLost(); throw new Error('Sessão do Google expirada. Reconecte em Ajustes.'); }
        return r.json().then(function (j) {
          if (!r.ok) { var m = (j && j.error && j.error.message) || ('Erro ' + r.status); throw new Error(m); }
          return j;
        });
      });
    },

    ensureSheet: function () {
      if (Google.sheetId) return Promise.resolve(Google.sheetId);
      var q = encodeURIComponent("name='" + SHEET_NAME + "' and mimeType='application/vnd.google-apps.spreadsheet' and trashed=false");
      return Google.api('https://www.googleapis.com/drive/v3/files?q=' + q + '&fields=files(id,name)&orderBy=createdTime').then(function (j) {
        if (j.files && j.files.length) { Google.sheetId = j.files[0].id; setSet('inv.sheetId', Google.sheetId); return Google.sheetId; }
        var body = { properties: { title: SHEET_NAME }, sheets: Object.keys(TABS).map(function (t) { return { properties: { title: t } }; }) };
        return Google.api('https://sheets.googleapis.com/v4/spreadsheets', { method: 'POST', body: JSON.stringify(body) }).then(function (c) {
          Google.sheetId = c.spreadsheetId; setSet('inv.sheetId', Google.sheetId);
          var data = Object.keys(TABS).map(function (t) { return { range: t + '!A1', values: [TABS[t]] }; });
          return Google.api('https://sheets.googleapis.com/v4/spreadsheets/' + Google.sheetId + '/values:batchUpdate', {
            method: 'POST', body: JSON.stringify({ valueInputOption: 'RAW', data: data })
          }).then(function () { return Google.sheetId; });
        });
      });
    },

    loadAll: function () {
      return Google.ensureSheet().then(function (id) {
        var qs = Object.keys(TABS).map(function (t) { return 'ranges=' + encodeURIComponent(t + '!A:Z'); }).join('&');
        return Google.api('https://sheets.googleapis.com/v4/spreadsheets/' + id + '/values:batchGet?valueRenderOption=UNFORMATTED_VALUE&' + qs);
      }).then(function (j) {
        var db = emptyDB(), names = Object.keys(TABS);
        (j.valueRanges || []).forEach(function (vr, i) { applyTab(db, names[i], vr.values); });
        return db;
      });
    },

    /* Grava primeiro e só depois limpa as linhas que sobraram, para uma falha no meio não apagar a aba. */
    saveTab: function (tab, db) {
      Google.queue = Google.queue.catch(function () { }).then(function () {
        return Google.ensureSheet().then(function (id) {
          var base = 'https://sheets.googleapis.com/v4/spreadsheets/' + id + '/values/';
          var values = [TABS[tab]].concat(rowsOf(tab, db));
          return Google.api(base + encodeURIComponent(tab + '!A1') + '?valueInputOption=RAW', { method: 'PUT', body: JSON.stringify({ values: values }) }).then(function () {
            return Google.api(base + encodeURIComponent(tab + '!A' + (values.length + 1) + ':Z') + ':clear', { method: 'POST', body: '{}' });
          });
        });
      });
      return Google.queue;
    },

    url: function () { return Google.sheetId ? 'https://docs.google.com/spreadsheets/d/' + Google.sheetId : null; }
  };

  // restaura o token salvo se ainda estiver válido (evita reconectar a cada recarga)
  (function () { var t = getSet('inv.tok', null); if (t && t.e > Date.now() + 60000) { Google.token = t.t; Google.expires = t.e; } })();

  /* Abas alteradas neste aparelho e ainda não enviadas para a planilha */
  var Dirty = {
    get: function () { return getSet('inv.dirty', []); },
    add: function (tabs) { var d = Dirty.get(); tabs.forEach(function (t) { if (d.indexOf(t) < 0) d.push(t); }); setSet('inv.dirty', d); },
    clear: function (tabs) { setSet('inv.dirty', Dirty.get().filter(function (t) { return tabs.indexOf(t) < 0; })); }
  };
  var KEYS = { Operacoes: 'ops', Proventos: 'provs', Previstos: 'prevs', Ativos: 'ativos', Metas: 'metas' };
  function clone(x) { return JSON.parse(JSON.stringify(x)); }
  /* Fica com a planilha, exceto nas abas alteradas aqui e ainda não enviadas */
  function mergeDirty(local, remote, dirty) {
    var out = clone(remote);
    dirty.forEach(function (t) { out[KEYS[t]] = clone(local[KEYS[t]]); });
    return out;
  }
  /* Junta tudo por id (o local vence em conflito). Usado uma vez, quando não há controle de alterações pendentes. */
  function unionMerge(local, remote) {
    function un(a, b) { var seen = {}, out = []; a.concat(b).forEach(function (x) { if (!seen[x.id]) { seen[x.id] = 1; out.push(x); } }); return out; }
    var out = clone(remote);
    out.ops = un(clone(local.ops), out.ops); out.provs = un(clone(local.provs), out.provs); out.prevs = un(clone(local.prevs), out.prevs);
    out.ativos = Object.assign({}, out.ativos, clone(local.ativos));
    out.metas = clone(local.metas);
    return out;
  }

  root.Store = { Dirty: Dirty, mergeDirty: mergeDirty, unionMerge: unionMerge, TABS: TABS, emptyDB: emptyDB, uid: uid, Local: Local, Google: Google, getSet: getSet, setSet: setSet, rowsOf: rowsOf };
})(self);
