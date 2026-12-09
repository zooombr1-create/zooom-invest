# Meus Investimentos

App pessoal (PWA) para acompanhar investimentos no Brasil e preparar o Imposto de Renda.
Funciona no computador e no celular (instalável na tela inicial), e guarda seus dados em uma
planilha do Google Sheets criada na sua conta, sem depender do Claude.

## O que ele faz

- **Carteira**: ações, FIIs, ETFs, renda fixa e cripto, com preço médio (incluindo taxas), ganho em R$ e %, e alocação.
- **Avaliação**: preço justo de Graham, margem de segurança e selo para ações; P/VP e dividend yield para FIIs.
- **Proventos**: você registra o provento previsto, o app calcula quanto você tem a receber pela quantidade que tinha na data com, e você confirma quando cair.
- **Cripto** em carteira separada, com o limite de R$ 35 mil de vendas por mês.
- **Imposto de Renda**: apuração mensal de ganho de capital, compensação de prejuízo, DARFs com vencimento, Bens e Direitos, rendimentos isentos e JCP, com **PDF** e impressão.
- **Metas**: marcos de patrimônio, meta de aporte mensal, sequência de meses e projeção.
- Olhinho para ocultar valores, tema escuro e claro.

## 1. Testar agora, sem configurar nada

Os dados ficam só neste aparelho (localStorage). Abra a pasta num servidor local:

    cd pasta-do-app
    python3 -m http.server 8000

e acesse http://localhost:8000. Para guardar um backup, use Ajustes > Exportar backup.

## 2. Publicar (para usar no celular e sincronizar)

O login do Google e o modo instalável exigem um endereço https. Opções gratuitas:

**GitHub Pages**
1. Crie um repositório (pode ser privado se seu plano permitir Pages; senão, público. O repositório contém só o código, nunca seus dados).
2. Envie todos os arquivos desta pasta.
3. Em Settings > Pages, escolha a branch principal e a pasta raiz.
4. O endereço será algo como `https://SEU-USUARIO.github.io/NOME-DO-REPO/`.

**Netlify (mais rápido)**: arraste a pasta em https://app.netlify.com/drop.

## 3. Configurar o Google (uma única vez)

1. Acesse https://console.cloud.google.com e crie um projeto (ex.: "Meus Investimentos").
2. Em **APIs e serviços > Biblioteca**, ative **Google Sheets API** e **Google Drive API**.
3. Em **APIs e serviços > Tela de permissão OAuth**: tipo **Externo**, preencha nome e e-mail.
   Em **Usuários de teste**, adicione o seu e-mail do Google.
   Escopo usado pelo app: `https://www.googleapis.com/auth/drive.file` (só enxerga a planilha que o app criou).
4. Em **Credenciais > Criar credenciais > ID do cliente OAuth**, tipo **Aplicativo da Web**.
   Em **Origens JavaScript autorizadas**, coloque o endereço do app (ex.: `https://SEU-USUARIO.github.io`, sem barra no final e sem o nome do repositório).
5. Copie o **Client ID**.
6. No app, abra **Ajustes**, cole o Client ID e toque em **Conectar ao Google**.

Na primeira conexão o app cria a planilha **"Meus Investimentos - Dados"** no seu Drive e envia os dados que já estiverem no aparelho.
Em outro aparelho, basta conectar com a mesma conta: o app encontra a planilha sozinho.

Observações:
- Como o app fica em modo de teste, o Google mostra o aviso "app não verificado". É esperado em uso pessoal: Avançado > Continuar.
- O acesso dura cerca de 1 hora. Quando expirar, o app mostra "Reconectar".
- Você pode editar a planilha à mão. O app relê tudo ao conectar.
- **Nada se perde ao reconectar**: tudo o que você lança é salvo no aparelho na hora. Se a sessão do Google tiver expirado, o app guarda as alterações como pendentes e envia para a planilha quando você reconectar. Ao reabrir ou recarregar a página dentro de 1 hora, ele continua conectado sozinho.
- Em **Ajustes > Cópia anterior** fica uma cópia dos dados do aparelho de antes da última combinação com a planilha, caso precise voltar atrás.

## 4. Cotações

- **Ações, FIIs e ETFs**: brapi.dev. PETR4, VALE3, ITUB4 e MGLU3 funcionam sem chave. Para os demais, crie uma conta gratuita e cole a chave em Ajustes. O plano gratuito consulta 1 ativo por requisição e tem atraso.
- **Cripto**: CoinGecko, sem chave. O id da moeda (ex.: `bitcoin`) fica no cadastro do ativo.
- **Renda fixa**: você informa o valor atual do título.
- Se a busca falhar, o app usa o **preço manual** do ativo e, na falta dele, o preço médio (e avisa na tela).
- **LPA e VPA**: preencha direto nas colunas da Carteira. Para **ações**, o preço justo de Graham aparece com LPA e VPA preenchidos, e a margem quando houver cotação. Para **FIIs**, informe no lugar do LPA o rendimento dos últimos 12 meses por cota e o VPA (valor patrimonial por cota): a Carteira mostra P/VP e dividend yield (P/VP até 0,95 indica desconto, até 1,05 está próximo, acima é ágio).
- Dividendos e fundamentos (LPA/VPA) automáticos na brapi dependem de plano pago. Sem eles, você informa o provento previsto e o LPA/VPA manualmente. Com um plano que libere, o botão "Buscar na brapi" preenche os proventos previstos.

## 5. Como lançar

- **Compra/Venda**: ativo, data, quantidade, preço e taxas. A venda é bloqueada se passar da sua posição na data.
- **Renda fixa**: informe o valor aplicado (ou resgatado) em reais. Atualize o valor atual do título no cadastro do ativo.
- **Desdobramento/grupamento**: informe o fator (2 dobra a quantidade; 0,1 agrupa 10 em 1).
- **Cripto**: escolha a custódia, Brasil ou Exterior.
- **CNPJ** de cada ativo (Ajustes do ativo, tocando nele na Carteira) entra no relatório de IR.

## 6. Planilha

Abas: `Operacoes`, `Proventos`, `Previstos`, `Ativos`, `Metas`. Datas no formato AAAA-MM-DD.

## 7. Regras aplicadas e limites (leia antes de declarar)

Confirmadas em fontes de 2026: ações com 15% e isenção para vendas de até R$ 20 mil no mês (se passar, o ganho todo é tributado); FIIs com 20% e sem isenção; DARF código 6015; cripto em corretora brasileira com isenção até R$ 35 mil em vendas no mês.

Simplificações e pontos a validar com um contador:
- **Day trade não é calculado** (alíquota de 20%). O app avisa quando vê compra e venda do mesmo ativo no mesmo dia.
- **ETFs**: fontes divergem entre 15% e 17,5%. Configurável em Ajustes (padrão 15%).
- **Prejuízo** compensa só ganhos da mesma classe (ações, FIIs ou ETFs). Pode superestimar o imposto se você puder compensar entre classes.
- **Cripto no exterior** (ex.: Binance): fora da apuração. A regra é outra (sem a isenção de R$ 35 mil). O app mostra custo e ganho, e avisa.
- **Cripto no Brasil**: usa as faixas progressivas de ganho de capital e DARF código 4600. Prejuízo de cripto não é compensado.
- **Vencimento do DARF**: último dia útil do mês seguinte considerando só fins de semana; confira feriados.
- **Códigos de Bens e Direitos** (03-01 ações, 07-03 FIIs, 07-09 ETFs, 04-02 renda fixa, 08-01/02/03 cripto) devem ser conferidos na tabela oficial do ano.
- **Isenção de rendimentos de FII** depende de condições (por exemplo, cotas negociadas em bolsa e limite de participação). O app trata todo rendimento de FII como isento.
- **Dividendos acima de R$ 50 mil por mês da mesma empresa** passam a ter 10% retidos desde 2026 (Lei 15.270/2025). Não tratado.
- Não cobre BDRs, opções, fundos de investimento, come-cotas, tributação de renda fixa nem ativos no exterior.
- O relatório é um **apoio**. A declaração é sua responsabilidade: confira tudo no programa da Receita.

## 8. Testes do motor de cálculo

    node tests/engine.test.js

## Arquivos

`index.html` (tela e estilos), `app.js` (interface), `engine.js` (cálculos), `storage.js` (local e Google Sheets),
`quotes.js` (cotações), `sw.js` e `manifest.webmanifest` (modo instalável e offline), `lib/` (jsPDF e autotable, para o PDF).
