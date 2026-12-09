/* Cotações: brapi.dev (ações, FIIs, ETFs) e CoinGecko (cripto).
   Se a API falhar ou bloquear o navegador, o app usa o preço manual do ativo. */
(function (root) {
  'use strict';

  var CG = { BTC: 'bitcoin', ETH: 'ethereum', SOL: 'solana', USDT: 'tether', USDC: 'usd-coin', BNB: 'binancecoin', XRP: 'ripple', ADA: 'cardano', DOGE: 'dogecoin', DOT: 'polkadot', LINK: 'chainlink', AVAX: 'avalanche-2', MATIC: 'matic-network', LTC: 'litecoin' };

  function pool(items, n, fn) {
    var i = 0, out = [];
    function next() {
      if (i >= items.length) return Promise.resolve();
      var it = items[i++];
      return fn(it).then(function (r) { out.push(r); }, function (e) { out.push({ erro: e.message, item: it }); }).then(next);
    }
    var starters = [];
    for (var k = 0; k < Math.min(n, items.length); k++) starters.push(next());
    return Promise.all(starters).then(function () { return out; });
  }

  function brapiQuote(ticker, token) {
    var url = 'https://brapi.dev/api/quote/' + encodeURIComponent(ticker);
    var opts = token ? { headers: { Authorization: 'Bearer ' + token } } : {};
    return fetch(url, opts).then(function (r) {
      if (r.status === 401 || r.status === 403) throw new Error(ticker + ': a brapi pede a chave (token) para este ativo.');
      if (r.status === 429 || r.status === 402) throw new Error('Limite de consultas da brapi atingido.');
      if (!r.ok) throw new Error(ticker + ': erro ' + r.status);
      return r.json();
    }).then(function (j) {
      var x = j && j.results && j.results[0];
      var p = x && (x.regularMarketPrice != null ? x.regularMarketPrice : null);
      if (p == null) throw new Error(ticker + ': sem preço na resposta.');
      return { ticker: ticker, p: +p };
    });
  }

  /* tickers: [{ticker, classe, coingecko_id}] -> {quotes:{ticker:{p,t}}, erros:[]} */
  function refresh(items, token) {
    var bolsa = items.filter(function (a) { return a.classe === 'Ações' || a.classe === 'FIIs' || a.classe === 'ETFs'; });
    var cripto = items.filter(function (a) { return a.classe === 'Cripto'; });
    var quotes = {}, erros = [], now = Date.now();

    var p1 = pool(bolsa, 3, function (a) { return brapiQuote(a.ticker, token); }).then(function (res) {
      res.forEach(function (r) { if (r.erro) erros.push(r.erro); else quotes[r.ticker] = { p: r.p, t: now }; });
    });

    var p2 = Promise.resolve();
    if (cripto.length) {
      var ids = {};
      cripto.forEach(function (a) { var id = a.coingecko_id || CG[a.ticker]; if (id) ids[a.ticker] = id; else erros.push(a.ticker + ': informe o id da CoinGecko no ativo.'); });
      var lista = Object.keys(ids).map(function (k) { return ids[k]; });
      if (lista.length) {
        p2 = fetch('https://api.coingecko.com/api/v3/simple/price?vs_currencies=brl&ids=' + lista.join(',')).then(function (r) {
          if (!r.ok) throw new Error('CoinGecko: erro ' + r.status);
          return r.json();
        }).then(function (j) {
          Object.keys(ids).forEach(function (t) {
            var v = j[ids[t]] && j[ids[t]].brl;
            if (v != null) quotes[t] = { p: +v, t: now }; else erros.push(t + ': sem preço na CoinGecko.');
          });
        }).catch(function (e) { erros.push(e.message === 'Failed to fetch' ? 'CoinGecko: não foi possível conectar.' : e.message); });
      }
    }
    return Promise.all([p1.catch(function (e) { erros.push(e.message); }), p2]).then(function () {
      if (bolsa.length && !Object.keys(quotes).some(function (k) { return bolsa.some(function (a) { return a.ticker === k; }); }) && !erros.length) {
        erros.push('Não foi possível buscar cotações de ações. Informe o preço manual no ativo.');
      }
      return { quotes: quotes, erros: erros };
    });
  }

  /* Proventos via brapi (exige plano com dividendos). Retorna lista no formato de "Previstos". */
  function dividends(ticker, token) {
    var url = 'https://brapi.dev/api/quote/' + encodeURIComponent(ticker) + '?dividends=true';
    return fetch(url, token ? { headers: { Authorization: 'Bearer ' + token } } : {}).then(function (r) {
      if (!r.ok) throw new Error(ticker + ': a brapi não liberou proventos (erro ' + r.status + ').');
      return r.json();
    }).then(function (j) {
      var cd = j && j.results && j.results[0] && j.results[0].dividendsData && j.results[0].dividendsData.cashDividends;
      if (!cd) throw new Error(ticker + ': proventos indisponíveis no seu plano da brapi.');
      return cd.map(function (d) {
        var lab = String(d.label || d.type || '').toUpperCase();
        var tipo = lab.indexOf('JCP') >= 0 || lab.indexOf('JUROS') >= 0 ? 'JCP' : (lab.indexOf('REND') >= 0 ? 'Rendimento' : 'Dividendo');
        return {
          ticker: ticker, tipo: tipo,
          data_com: String(d.lastDatePrior || d.approvedOn || '').slice(0, 10),
          data_pagamento: String(d.paymentDate || '').slice(0, 10),
          valor_unitario: +d.rate || 0
        };
      }).filter(function (d) { return d.data_com && d.data_pagamento && d.valor_unitario > 0; });
    });
  }

  root.Quotes = { refresh: refresh, dividends: dividends, CG: CG };
})(self);
