/* Motor de cálculo: preço médio, ganho realizado, apuração de IR, Graham, metas.
   Funções puras, sem acesso a tela ou rede. Testado em tests/engine.test.js */
(function (root) {
  'use strict';

  var CLASSES = ['Ações', 'FIIs', 'ETFs', 'Renda fixa', 'Cripto'];

  var DEFAULT_RULES = {
    acoesAliq: 0.15,
    acoesIsencao: 20000,
    fiiAliq: 0.20,
    etfAliq: 0.15,          // fontes divergem (15% ou 17,5%): configurável
    criptoIsencao: 35000,
    darfMin: 10
  };

  // Faixas progressivas de ganho de capital (usadas em cripto vendida em corretora brasileira)
  var FAIXAS_GC = [[5e6, 0.15], [10e6, 0.175], [30e6, 0.20], [Infinity, 0.225]];

  function r(x, d) {
    var f = Math.pow(10, d == null ? 2 : d);
    return Math.round((x + Number.EPSILON) * f) / f;
  }

  var RANK = { Desdobramento: 0, Compra: 1, Venda: 2 };

  function sortOps(ops) {
    return ops.map(function (o, i) { return { o: o, i: i }; }).sort(function (a, b) {
      if (a.o.data !== b.o.data) return a.o.data < b.o.data ? -1 : 1;
      var ra = RANK[a.o.tipo], rb = RANK[b.o.tipo];
      if (ra !== rb) return ra - rb;
      return a.i - b.i;
    }).map(function (x) { return x.o; });
  }

  /* Posição por ativo, preço médio (compras incluem taxas) e ganhos realizados nas vendas.
     Desdobramento/grupamento: o campo qtd guarda o fator (2 = dobra, 0.1 = grupa 10 em 1). */
  function computePositions(ops, upTo) {
    var pos = {}, realized = [], warnings = [];
    sortOps(ops).forEach(function (o) {
      if (upTo && o.data > upTo) return;
      var k = o.ticker;
      var p = pos[k] || (pos[k] = { ticker: k, classe: o.classe, qtd: 0, custo: 0, custodia: 'Brasil' });
      p.classe = o.classe;
      if (o.custodia) p.custodia = o.custodia;
      var q = +o.qtd || 0, pr = +o.preco || 0, fee = +o.taxas || 0;
      if (o.tipo === 'Compra') {
        p.qtd = r(p.qtd + q, 8);
        p.custo += q * pr + fee;
      } else if (o.tipo === 'Venda') {
        if (q > p.qtd + 1e-9) {
          warnings.push('Venda de ' + q + ' ' + k + ' em ' + o.data + ' maior que a posição (' + p.qtd + '). Confira os lançamentos.');
        }
        var qs = Math.min(q, p.qtd);
        var pm = p.qtd > 0 ? p.custo / p.qtd : 0;
        var custoSaida = pm * qs;
        var liquido = q * pr - fee;
        realized.push({
          id: o.id, data: o.data, ticker: k, classe: p.classe, qtd: q,
          bruto: q * pr, ganho: liquido - custoSaida, custodia: o.custodia || p.custodia
        });
        p.custo -= custoSaida;
        p.qtd = r(p.qtd - qs, 8);
        if (p.qtd <= 1e-9) { p.qtd = 0; p.custo = 0; }
      } else if (o.tipo === 'Desdobramento') {
        p.qtd = r(p.qtd * q, 8);
      }
    });
    Object.keys(pos).forEach(function (k) {
      var p = pos[k];
      p.pm = p.qtd > 0 ? p.custo / p.qtd : 0;
    });
    return { pos: pos, realized: realized, warnings: warnings };
  }

  function dayTradeWarnings(ops) {
    var seen = {}, out = [];
    ops.forEach(function (o) {
      if (o.tipo !== 'Compra' && o.tipo !== 'Venda') return;
      if (o.classe === 'Renda fixa') return;
      var k = o.data + '|' + o.ticker;
      var s = seen[k] || (seen[k] = {});
      s[o.tipo] = true;
      if (s.Compra && s.Venda && !s.done) {
        s.done = true;
        out.push('Compra e venda de ' + o.ticker + ' no mesmo dia (' + o.data + '). O app trata como operação comum; day trade tem regras e alíquota próprias (20%).');
      }
    });
    return out;
  }

  function catOf(r_) {
    switch (r_.classe) {
      case 'Ações': return 'acoes';
      case 'FIIs': return 'fiis';
      case 'ETFs': return 'etf';
      case 'Cripto': return r_.custodia === 'Exterior' ? 'cripto_ext' : 'cripto';
      default: return null;
    }
  }

  var CAT_LABEL = {
    acoes: 'Ações', fiis: 'FIIs', etf: 'ETFs', cripto: 'Cripto (Brasil)', cripto_ext: 'Cripto (exterior)'
  };

  function progressivo(ganho) {
    var resto = ganho, ant = 0, imp = 0;
    for (var i = 0; i < FAIXAS_GC.length && resto > 0; i++) {
      var teto = FAIXAS_GC[i][0], al = FAIXAS_GC[i][1];
      var fatia = Math.min(resto, teto - ant);
      imp += fatia * al;
      resto -= fatia;
      ant = teto;
    }
    return imp;
  }

  function ultimoDiaUtilProxMes(mes) {
    var y = +mes.slice(0, 4), m = +mes.slice(5, 7);
    var d = new Date(Date.UTC(y, m + 1, 0));
    while (d.getUTCDay() === 0 || d.getUTCDay() === 6) d.setUTCDate(d.getUTCDate() - 1);
    return d.toISOString().slice(0, 10);
  }

  /* Apuração mensal de ganho de capital (swing trade). Cada classe tem o próprio saldo de prejuízo. */
  function apuracao(realized, rules) {
    rules = Object.assign({}, DEFAULT_RULES, rules || {});
    var grupos = {};
    realized.forEach(function (x) {
      var cat = catOf(x);
      if (!cat) return;
      var k = x.data.slice(0, 7) + '|' + cat;
      var g = grupos[k] || (grupos[k] = { mes: x.data.slice(0, 7), cat: cat, vendas: 0, ganho: 0 });
      g.vendas += x.bruto;
      g.ganho += x.ganho;
    });
    var lista = Object.keys(grupos).map(function (k) { return grupos[k]; })
      .sort(function (a, b) { return a.mes < b.mes ? -1 : a.mes > b.mes ? 1 : (a.cat < b.cat ? -1 : 1); });

    var saldo = { acoes: 0, fiis: 0, etf: 0 };
    var rows = lista.map(function (g) {
      var o = {
        mes: g.mes, cat: g.cat, label: CAT_LABEL[g.cat], vendas: r(g.vendas), ganho: r(g.ganho),
        comp: 0, base: 0, aliq: 0, imposto: 0, status: '', codigo: ''
      };
      if (g.cat === 'cripto_ext') { o.status = 'Fora da apuração'; return o; }
      if (g.cat === 'cripto') {
        o.codigo = '4600';
        if (g.vendas <= rules.criptoIsencao) o.status = 'Isento';
        else if (g.ganho > 0) { o.base = o.ganho; o.imposto = r(progressivo(g.ganho)); o.aliq = o.base ? o.imposto / o.base : 0; o.status = 'DARF'; }
        else o.status = 'Sem imposto';
        return o;
      }
      o.codigo = '6015';
      var aliq = g.cat === 'acoes' ? rules.acoesAliq : g.cat === 'fiis' ? rules.fiiAliq : rules.etfAliq;
      o.aliq = aliq;
      if (g.ganho < 0) { saldo[g.cat] += -g.ganho; o.status = 'Prejuízo'; return o; }
      if (g.ganho === 0) { o.status = 'Sem imposto'; return o; }
      if (g.cat === 'acoes' && g.vendas <= rules.acoesIsencao) { o.status = 'Isento'; return o; }
      o.comp = r(Math.min(saldo[g.cat], g.ganho));
      saldo[g.cat] -= o.comp;
      o.base = r(g.ganho - o.comp);
      o.imposto = r(o.base * aliq);
      o.status = o.imposto > 0 ? 'DARF' : 'Compensado';
      return o;
    });

    // DARF por mês e código, com acúmulo quando o valor é menor que o mínimo
    var porMes = {};
    rows.forEach(function (o) {
      if (o.imposto > 0) {
        var k = o.mes + '|' + o.codigo;
        porMes[k] = (porMes[k] || 0) + o.imposto;
      }
    });
    var darfs = [], carry = { '6015': 0, '4600': 0 };
    Object.keys(porMes).sort().forEach(function (k) {
      var mes = k.split('|')[0], cod = k.split('|')[1];
      var total = r(carry[cod] + porMes[k]);
      if (total < rules.darfMin) { carry[cod] = total; darfs.push({ mes: mes, codigo: cod, valor: total, venc: ultimoDiaUtilProxMes(mes), acumula: true }); }
      else { carry[cod] = 0; darfs.push({ mes: mes, codigo: cod, valor: total, venc: ultimoDiaUtilProxMes(mes), acumula: false }); }
    });
    return { rows: rows, darfs: darfs, saldo: saldo, rules: rules };
  }

  /* Graham */
  function graham(lpa, vpa) {
    return lpa > 0 && vpa > 0 ? Math.sqrt(22.5 * lpa * vpa) : null;
  }
  function grahamStatus(preco, lpa, vpa) {
    var g = graham(lpa, vpa);
    if (g == null || !(preco > 0)) return null;
    var m = (g - preco) / g * 100;
    return { justo: g, margem: m, status: m >= 10 ? 'Desconto' : (m > -10 ? 'Próximo' : 'Acima'), cor: m >= 10 ? 'good' : (m > -10 ? 'warn' : 'bad') };
  }

  /* FIIs: P/VP e dividend yield (rendimento dos últimos 12 meses por cota / cotação) */
  function fiiStatus(preco, rend12, vpa) {
    if (!(vpa > 0) || !(preco > 0)) return null;
    var pvp = preco / vpa;
    var dy = rend12 > 0 ? rend12 / preco * 100 : null;
    var st = pvp <= 0.95 ? ['Desconto', 'good'] : (pvp <= 1.05 ? ['Próximo', 'warn'] : ['Ágio', 'bad']);
    return { pvp: pvp, dy: dy, status: st[0], cor: st[1] };
  }

  /* Proventos */
  function qtdNaData(ops, ticker, data) {
    var p = computePositions(ops, data).pos[ticker];
    return p ? p.qtd : 0;
  }
  function calcPrevisto(ops, prev) {
    var q = qtdNaData(ops, prev.ticker, prev.data_com);
    var bruto = r(q * prev.valor_unitario);
    var retido = prev.tipo === 'JCP' ? r(bruto * 0.15) : 0;
    return { qtd: q, bruto: bruto, retido: retido, liquido: r(bruto - retido) };
  }

  /* Metas */
  function aportesMensais(ops) {
    var m = {};
    ops.forEach(function (o) {
      if (o.tipo !== 'Compra') return;
      var k = o.data.slice(0, 7);
      m[k] = (m[k] || 0) + (+o.qtd) * (+o.preco) + (+o.taxas || 0);
    });
    return m;
  }
  function addMes(mes, n) {
    var y = +mes.slice(0, 4), mm = +mes.slice(5, 7) - 1 + n;
    y += Math.floor(mm / 12); mm = ((mm % 12) + 12) % 12;
    return y + '-' + String(mm + 1).padStart(2, '0');
  }
  function sequencia(aportes, meta, mesAtual) {
    var meses = Object.keys(aportes).sort();
    if (!meses.length || !(meta > 0)) return 0;
    var primeiro = meses[0], n = 0, k = addMes(mesAtual, -1);
    while (k >= primeiro && (aportes[k] || 0) >= meta) { n++; k = addMes(k, -1); }
    if ((aportes[mesAtual] || 0) >= meta) n++;
    return n;
  }
  function projecao(atual, alvo, aporte, rentMensal) {
    var v = atual, n = 0;
    while (v < alvo && n < 600) { v = v * (1 + rentMensal) + aporte; n++; }
    return n >= 600 ? null : n;
  }

  /* Bens e Direitos em uma data (custo de aquisição) */
  var STABLES = { USDT: 1, USDC: 1, DAI: 1, BUSD: 1 };
  function codigoBem(classe, ticker) {
    if (classe === 'Ações') return '03-01';
    if (classe === 'FIIs') return '07-03';
    if (classe === 'ETFs') return '07-09';
    if (classe === 'Renda fixa') return '04-02';
    if (classe === 'Cripto') return ticker === 'BTC' ? '08-01' : (STABLES[ticker] ? '08-03' : '08-02');
    return '99-99';
  }

  var api = {
    CLASSES: CLASSES, DEFAULT_RULES: DEFAULT_RULES, CAT_LABEL: CAT_LABEL,
    round: r, sortOps: sortOps, computePositions: computePositions, dayTradeWarnings: dayTradeWarnings,
    apuracao: apuracao, progressivo: progressivo, ultimoDiaUtilProxMes: ultimoDiaUtilProxMes,
    graham: graham, grahamStatus: grahamStatus, fiiStatus: fiiStatus, qtdNaData: qtdNaData, calcPrevisto: calcPrevisto,
    aportesMensais: aportesMensais, addMes: addMes, sequencia: sequencia, projecao: projecao,
    codigoBem: codigoBem
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.Engine = api;
})(typeof self !== 'undefined' ? self : this);
