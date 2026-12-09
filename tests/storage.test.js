// Simula a planilha com um fetch falso: confere criação, gravação e releitura dos dados.
global.self = global; global.document = { createElement() { return {}; }, head: { appendChild() { } } };
const store = {}; global.localStorage = { getItem: k => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); } };
require('../engine.js'); require('../storage.js');
const St = global.Store, G = St.Google, assert = require('assert');
const sheets = {}; let created = 0;
global.fetch = async (url, opts = {}) => {
  const ok = j => ({ ok: true, status: 200, json: async () => j });
  if (url.includes('/drive/v3/files')) return ok({ files: [] });
  if (url.endsWith('/v4/spreadsheets') && opts.method === 'POST') { created++; return ok({ spreadsheetId: 'SHEET1' }); }
  if (url.includes('values:batchUpdate')) { JSON.parse(opts.body).data.forEach(d => { sheets[d.range.split('!')[0]] = d.values; }); return ok({}); }
  if (url.includes(':clear')) { sheets[decodeURIComponent(url).match(/values\/(\w+)!/)[1]] = []; return ok({}); }
  if (url.includes('valueInputOption=RAW') && opts.method === 'PUT') { sheets[decodeURIComponent(url).match(/values\/(\w+)!/)[1]] = JSON.parse(opts.body).values; return ok({}); }
  if (url.includes('values:batchGet')) return ok({ valueRanges: Object.keys(St.TABS).map(t => ({ values: sheets[t] })) });
  throw new Error('url inesperada ' + url);
};
(async () => {
  G.token = 'x'; G.expires = Date.now() + 3600e3;
  const db = St.emptyDB();
  db.ops.push({ id: 'a1', data: '2026-01-05', tipo: 'Compra', classe: 'Ações', ticker: 'PETR4', qtd: 100, preco: 31.2, taxas: 4.5, custodia: 'Brasil', obs: 'teste' });
  db.provs.push({ id: 'p1', data: '2026-02-01', ticker: 'PETR4', tipo: 'JCP', bruto: 100, retido: 15, obs: '' });
  db.prevs.push({ id: 'v1', ticker: 'MXRF11', tipo: 'Rendimento', data_com: '2026-03-01', data_pagamento: '2026-03-15', valor_unitario: 0.1 });
  db.ativos.PETR4 = { ticker: 'PETR4', nome: 'Petrobras', classe: 'Ações', cnpj: '', lpa: 5, vpa: 22, preco_manual: 0, valor_atual: 0, coingecko_id: '' };
  db.metas = { aporte: 2500, marcos: [25000, 50000, 80000], rent: 0.008 };
  await G.ensureSheet(); assert.strictEqual(created, 1); assert.strictEqual(G.sheetId, 'SHEET1');
  for (const t of Object.keys(St.TABS)) await G.saveTab(t, db);
  assert.deepStrictEqual(sheets.Operacoes[0], St.TABS.Operacoes);
  const back = await G.loadAll();
  assert.deepStrictEqual(back, db);
  console.log('ok - planilha: criação, gravação e releitura idênticas');
})().catch(e => { console.error('FALHA', e.message); process.exit(1); });
