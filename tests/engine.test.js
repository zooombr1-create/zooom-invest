const E = require('../engine.js');
const assert = require('assert');
let n = 0;
function t(name, fn) { fn(); n++; console.log('ok -', name); }
const near = (a, b, e = 0.005) => assert.ok(Math.abs(a - b) <= e, a + ' != ' + b);

const op = (data, tipo, ticker, qtd, preco, taxas = 0, classe = 'Ações', extra = {}) =>
  Object.assign({ id: data + tipo + ticker + qtd, data, tipo, ticker, qtd, preco, taxas, classe }, extra);

t('preço médio inclui taxas e média ponderada', () => {
  const r = E.computePositions([op('2026-01-05', 'Compra', 'PETR4', 100, 30, 10), op('2026-02-05', 'Compra', 'PETR4', 100, 40, 10)]);
  const p = r.pos.PETR4;
  assert.strictEqual(p.qtd, 200);
  near(p.pm, (3000 + 10 + 4000 + 10) / 200);
});

t('venda realiza ganho e mantém o preço médio', () => {
  const r = E.computePositions([op('2026-01-05', 'Compra', 'PETR4', 100, 30), op('2026-02-05', 'Venda', 'PETR4', 40, 35, 5)]);
  near(r.realized[0].ganho, 40 * 35 - 5 - 40 * 30);
  near(r.pos.PETR4.pm, 30);
  assert.strictEqual(r.pos.PETR4.qtd, 60);
});

t('zerar posição zera custo', () => {
  const r = E.computePositions([op('2026-01-05', 'Compra', 'X', 10, 5), op('2026-01-06', 'Venda', 'X', 10, 6)]);
  assert.strictEqual(r.pos.X.qtd, 0); assert.strictEqual(r.pos.X.custo, 0);
});

t('desdobramento 2:1 dobra a quantidade e divide o preço médio', () => {
  const r = E.computePositions([op('2026-01-05', 'Compra', 'A', 100, 40), op('2026-03-01', 'Desdobramento', 'A', 2, 0)]);
  assert.strictEqual(r.pos.A.qtd, 200); near(r.pos.A.pm, 20);
});

t('grupamento 10:1 (fator 0.1)', () => {
  const r = E.computePositions([op('2026-01-05', 'Compra', 'B', 100, 2), op('2026-03-01', 'Desdobramento', 'B', 0.1, 0)]);
  assert.strictEqual(r.pos.B.qtd, 10); near(r.pos.B.pm, 20);
});

t('compra e venda no mesmo dia: compra primeiro', () => {
  const r = E.computePositions([op('2026-01-05', 'Venda', 'C', 10, 12), op('2026-01-05', 'Compra', 'C', 10, 10)]);
  assert.strictEqual(r.warnings.length, 0); near(r.realized[0].ganho, 20);
});

t('venda maior que a posição gera aviso', () => {
  const r = E.computePositions([op('2026-01-05', 'Compra', 'C', 10, 10), op('2026-01-06', 'Venda', 'C', 20, 12)]);
  assert.strictEqual(r.warnings.length, 1);
});

t('aviso de day trade', () => {
  const w = E.dayTradeWarnings([op('2026-01-05', 'Compra', 'C', 10, 10), op('2026-01-05', 'Venda', 'C', 10, 11)]);
  assert.strictEqual(w.length, 1);
});

t('ações: vendas até 20 mil são isentas', () => {
  const ops = [op('2026-01-02', 'Compra', 'A', 100, 100), op('2026-01-20', 'Venda', 'A', 100, 150)]; // vendas 15.000, ganho 5.000
  const a = E.apuracao(E.computePositions(ops).realized);
  assert.strictEqual(a.rows[0].status, 'Isento'); assert.strictEqual(a.rows[0].imposto, 0);
});

t('ações: acima de 20 mil tributa o ganho todo a 15%', () => {
  const ops = [op('2026-01-02', 'Compra', 'A', 100, 100), op('2026-01-20', 'Venda', 'A', 100, 250)]; // vendas 25.000, ganho 15.000
  const a = E.apuracao(E.computePositions(ops).realized);
  assert.strictEqual(a.rows[0].imposto, 2250);
  assert.strictEqual(a.darfs.length, 1); assert.strictEqual(a.darfs[0].codigo, '6015');
});

t('prejuízo de um mês compensa ganho tributável do mês seguinte', () => {
  const ops = [
    op('2026-01-02', 'Compra', 'A', 100, 100), op('2026-01-20', 'Venda', 'A', 100, 90),            // -1000, vendas 9.000
    op('2026-02-02', 'Compra', 'B', 100, 100), op('2026-02-20', 'Venda', 'B', 100, 250)            // +15000, vendas 25.000
  ];
  const a = E.apuracao(E.computePositions(ops).realized);
  const fev = a.rows.find(x => x.mes === '2026-02');
  assert.strictEqual(fev.comp, 1000); assert.strictEqual(fev.base, 14000); assert.strictEqual(fev.imposto, 2100);
});

t('ganho isento não consome prejuízo acumulado', () => {
  const ops = [
    op('2026-01-02', 'Compra', 'A', 100, 100), op('2026-01-20', 'Venda', 'A', 100, 90),
    op('2026-02-02', 'Compra', 'B', 10, 100), op('2026-02-20', 'Venda', 'B', 10, 200)
  ];
  const a = E.apuracao(E.computePositions(ops).realized);
  assert.strictEqual(a.saldo.acoes, 1000);
  assert.strictEqual(a.rows[1].status, 'Isento');
});

t('FII: 20% sem isenção', () => {
  const ops = [op('2026-01-02', 'Compra', 'F', 10, 100, 0, 'FIIs'), op('2026-01-20', 'Venda', 'F', 10, 110, 0, 'FIIs')];
  const a = E.apuracao(E.computePositions(ops).realized);
  assert.strictEqual(a.rows[0].imposto, 20);
});

t('ETF usa a alíquota configurada', () => {
  const ops = [op('2026-01-02', 'Compra', 'E', 10, 100, 0, 'ETFs'), op('2026-01-20', 'Venda', 'E', 10, 200, 0, 'ETFs')];
  const real = E.computePositions(ops).realized;
  assert.strictEqual(E.apuracao(real).rows[0].imposto, 150);
  assert.strictEqual(E.apuracao(real, { etfAliq: 0.175 }).rows[0].imposto, 175);
});

t('cripto Brasil: até 35 mil isento, acima tributa o ganho todo', () => {
  const c = (d, tipo, q, p) => op(d, tipo, 'BTC', q, p, 0, 'Cripto', { custodia: 'Brasil' });
  let a = E.apuracao(E.computePositions([c('2026-01-02', 'Compra', 1, 10000), c('2026-01-20', 'Venda', 1, 30000)]).realized);
  assert.strictEqual(a.rows[0].status, 'Isento');
  a = E.apuracao(E.computePositions([c('2026-01-02', 'Compra', 1, 10000), c('2026-01-20', 'Venda', 1, 40000)]).realized);
  assert.strictEqual(a.rows[0].imposto, 4500); assert.strictEqual(a.darfs[0].codigo, '4600');
});

t('cripto no exterior fica fora da apuração', () => {
  const c = (d, tipo, q, p) => op(d, tipo, 'ETH', q, p, 0, 'Cripto', { custodia: 'Exterior' });
  const a = E.apuracao(E.computePositions([c('2026-01-02', 'Compra', 1, 1000), c('2026-01-20', 'Venda', 1, 90000)]).realized);
  assert.strictEqual(a.rows[0].status, 'Fora da apuração'); assert.strictEqual(a.darfs.length, 0);
});

t('progressivo cripto passa de 5 milhões', () => {
  near(E.progressivo(6e6), 5e6 * 0.15 + 1e6 * 0.175);
});

t('DARF abaixo de R$ 10 acumula para o mês seguinte', () => {
  const ops = [
    op('2026-01-02', 'Compra', 'F', 1, 100, 0, 'FIIs'), op('2026-01-20', 'Venda', 'F', 1, 130, 0, 'FIIs'),   // 30 → 6
    op('2026-02-02', 'Compra', 'G', 1, 100, 0, 'FIIs'), op('2026-02-20', 'Venda', 'G', 1, 130, 0, 'FIIs')    // 30 → 6
  ];
  const a = E.apuracao(E.computePositions(ops).realized);
  assert.strictEqual(a.darfs[0].acumula, true); assert.strictEqual(a.darfs[1].acumula, false); assert.strictEqual(a.darfs[1].valor, 12);
});

t('vencimento: último dia útil do mês seguinte', () => {
  assert.strictEqual(E.ultimoDiaUtilProxMes('2026-01'), '2026-02-27'); // 28/02/2026 é sábado
  assert.strictEqual(E.ultimoDiaUtilProxMes('2026-12'), '2027-01-29'); // 31/01/2027 é domingo
  assert.strictEqual(E.ultimoDiaUtilProxMes('2026-04'), '2026-05-29'); // 31/05/2026 é domingo
});

t('Graham', () => {
  near(E.graham(5, 22), Math.sqrt(22.5 * 5 * 22));
  assert.strictEqual(E.graham(-1, 10), null);
  assert.strictEqual(E.grahamStatus(37.4, 5, 22).status, 'Desconto');
  assert.strictEqual(E.grahamStatus(41.5, 1.5, 7).status, 'Acima');
});

t('FII: P/VP e dividend yield', () => {
  const r = E.fiiStatus(9.5, 1.2, 10);
  near(r.pvp, 0.95); near(r.dy, 1.2 / 9.5 * 100); assert.strictEqual(r.status, 'Desconto');
  assert.strictEqual(E.fiiStatus(10.2, 0, 10).status, 'Próximo'); assert.strictEqual(E.fiiStatus(11, 1, 10).status, 'Ágio');
  assert.strictEqual(E.fiiStatus(10, 1, 0), null); assert.strictEqual(E.fiiStatus(10, 1, 0), null);
});

t('provento previsto usa a quantidade na data com', () => {
  const ops = [op('2026-01-05', 'Compra', 'M', 100, 10, 0, 'FIIs'), op('2026-02-10', 'Compra', 'M', 100, 10, 0, 'FIIs')];
  const p = E.calcPrevisto(ops, { ticker: 'M', tipo: 'Rendimento', data_com: '2026-02-05', valor_unitario: 0.1 });
  assert.strictEqual(p.qtd, 100); near(p.liquido, 10);
  const j = E.calcPrevisto(ops, { ticker: 'M', tipo: 'JCP', data_com: '2026-03-01', valor_unitario: 0.5 });
  near(j.bruto, 100); near(j.retido, 15); near(j.liquido, 85);
});

t('aportes mensais, sequência e projeção', () => {
  const ops = [
    op('2026-09-05', 'Compra', 'A', 10, 200), op('2026-10-05', 'Compra', 'A', 10, 210), op('2026-11-05', 'Compra', 'A', 5, 100),
    op('2026-12-02', 'Compra', 'A', 10, 200)
  ];
  const ap = E.aportesMensais(ops);
  assert.strictEqual(ap['2026-10'], 2100);
  assert.strictEqual(E.sequencia(ap, 2000, '2026-12'), 1); // nov quebrou, dez bateu
  assert.strictEqual(E.sequencia(ap, 2000, '2026-11'), 2); // set e out bateram, nov ainda em andamento
  assert.strictEqual(E.addMes('2026-12', 1), '2027-01'); assert.strictEqual(E.addMes('2026-01', -1), '2025-12');
  assert.strictEqual(E.projecao(0, 1000, 100, 0), 10);
});

t('código de bens e direitos', () => {
  assert.strictEqual(E.codigoBem('Cripto', 'BTC'), '08-01'); assert.strictEqual(E.codigoBem('Cripto', 'ETH'), '08-02');
  assert.strictEqual(E.codigoBem('Cripto', 'USDT'), '08-03'); assert.strictEqual(E.codigoBem('FIIs', 'X'), '07-03');
});

console.log('\n' + n + ' testes passaram');
