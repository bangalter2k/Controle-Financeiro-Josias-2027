/* =========================================================
   Controle Financeiro 2027 — lógica do site
   Os dados ficam salvos no navegador (localStorage).
   ========================================================= */
(function () {
  'use strict';

  const ANO = 2027;
  const CHAVE = 'controle-financeiro-josias-2027';

  const MESES = [
    ['JANEIRO', 'Janeiro', 'Jan', 'janeiro.html'],
    ['FEVEREIRO', 'Fevereiro', 'Fev', 'fevereiro.html'],
    ['MARÇO', 'Março', 'Mar', 'marco.html'],
    ['ABRIL', 'Abril', 'Abr', 'abril.html'],
    ['MAIO', 'Maio', 'Mai', 'maio.html'],
    ['JUNHO', 'Junho', 'Jun', 'junho.html'],
    ['JULHO', 'Julho', 'Jul', 'julho.html'],
    ['AGOSTO', 'Agosto', 'Ago', 'agosto.html'],
    ['SETEMBRO', 'Setembro', 'Set', 'setembro.html'],
    ['OUTUBRO', 'Outubro', 'Out', 'outubro.html'],
    ['NOVEMBRO', 'Novembro', 'Nov', 'novembro.html'],
    ['DEZEMBRO', 'Dezembro', 'Dez', 'dezembro.html'],
  ].map(([id, nome, curto, arq]) => ({ id, nome, curto, arq }));

  const BLOCOS = [
    { k: 'entradas', titulo: 'Entradas', cor: 'verde', opts: ['Recebido', 'Pendente'], ok: 'Recebido', saida: false },
    { k: 'fixas', titulo: 'Despesas fixas', cor: 'ambar', opts: ['Pago', 'Pendente'], ok: 'Pago', saida: true },
    { k: 'variaveis', titulo: 'Despesas variáveis', cor: 'vermelho', opts: ['Pago', 'Pendente'], ok: 'Pago', saida: true },
    { k: 'outros', titulo: 'Outros / Reserva', cor: 'cinza', opts: ['Pago', 'Pendente'], ok: 'Pago', saida: true },
  ];
  const BLOCO = Object.fromEntries(BLOCOS.map(b => [b.k, b]));
  const SAIDAS = BLOCOS.filter(b => b.saida).map(b => b.k);

  /* ---------- utilitários ---------- */
  const BRL = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
  const NUM = new Intl.NumberFormat('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const PCT = new Intl.NumberFormat('pt-BR', { style: 'percent', minimumFractionDigits: 1, maximumFractionDigits: 1 });
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const num = v => { const x = Number(v); return Number.isFinite(x) ? x : 0; };
  const r2 = v => Math.round(v * 100) / 100;
  const fmt = v => BRL.format(r2(num(v)) || 0);
  const fmtIn = v => (num(v) ? NUM.format(v) : '');
  const clone = o => JSON.parse(JSON.stringify(o));
  const soma = (arr, f) => r2(arr.reduce((s, i) => s + num(i[f]), 0));

  // Aceita "1.621,50", "1621,5", "1621.50", "R$ 1.621" etc.
  function lerValor(txt) {
    let s = String(txt || '').replace(/R\$|\s/g, '');
    if (!s) return 0;
    const neg = s.startsWith('-');
    s = s.replace(/-/g, '');
    if (s.includes(',')) s = s.replace(/\./g, '').replace(',', '.');
    else if ((s.match(/\./g) || []).length > 1) s = s.replace(/\./g, '');
    else if (/^\d{1,3}\.\d{3}$/.test(s)) s = s.replace('.', '');
    const v = parseFloat(s);
    return Number.isFinite(v) ? r2(neg ? -v : v) : 0;
  }

  /* ---------- dados ---------- */
  function normalizar(d) {
    const base = clone(window.DADOS_INICIAIS);
    if (!d || typeof d !== 'object' || !d.meses) d = base;
    d.nome = d.nome || base.nome;
    d.metaReserva = num(d.metaReserva);
    MESES.forEach(m => {
      const md = (d.meses[m.id] = d.meses[m.id] || {});
      BLOCOS.forEach(b => {
        md[b.k] = (Array.isArray(md[b.k]) ? md[b.k] : []).map(it => {
          const o = {
            desc: String(it.desc == null ? '' : it.desc),
            orcado: num(it.orcado),
            realizado: num(it.realizado),
            status: b.opts.includes(it.status) ? it.status : 'Pendente',
          };
          if (it.reserva) o.reserva = true;
          return o;
        });
      });
      if (!md.outros.some(i => i.reserva)) {
        md.outros.unshift({ desc: 'Reserva de Emergência', orcado: 0, realizado: 0, status: 'Pendente', reserva: true });
      }
    });
    d.parcelas = (Array.isArray(d.parcelas) ? d.parcelas : []).map(p => ({
      desc: String(p.desc == null ? '' : p.desc),
      parcela: num(p.parcela),
      total: Math.max(0, Math.round(num(p.total))),
      pagas: Math.max(0, Math.round(num(p.pagas))),
      termino: String(p.termino == null ? '' : p.termino),
    }));
    return d;
  }

  function carregar() {
    try {
      const s = localStorage.getItem(CHAVE);
      if (s) return normalizar(JSON.parse(s));
    } catch (e) { /* segue com os dados iniciais */ }
    return normalizar(clone(window.DADOS_INICIAIS));
  }

  let db = carregar();
  let timerSalvar = null;

  function salvar(imediato) {
    clearTimeout(timerSalvar);
    const fazer = () => {
      try {
        localStorage.setItem(CHAVE, JSON.stringify(db));
        indicador('Salvo ✓');
      } catch (e) {
        indicador('Não foi possível salvar neste navegador', true);
      }
    };
    if (imediato) fazer(); else timerSalvar = setTimeout(fazer, 300);
  }

  let timerInd = null;
  function indicador(txt, erro) {
    const el = $('#salvo');
    if (!el) return;
    el.textContent = txt;
    el.classList.toggle('erro', !!erro);
    el.classList.add('ver');
    clearTimeout(timerInd);
    if (!erro) timerInd = setTimeout(() => el.classList.remove('ver'), 1600);
  }

  let timerAviso = null;
  function aviso(txt) {
    let el = $('#aviso');
    if (!el) { el = document.createElement('div'); el.id = 'aviso'; el.className = 'aviso'; document.body.appendChild(el); }
    el.textContent = txt;
    el.classList.add('ver');
    clearTimeout(timerAviso);
    timerAviso = setTimeout(() => el.classList.remove('ver'), 2600);
  }

  /* ---------- cálculos ---------- */
  function calcMes(id) {
    const m = db.meses[id];
    const c = {};
    BLOCOS.forEach(b => { c[b.k] = { orc: soma(m[b.k], 'orcado'), real: soma(m[b.k], 'realizado') }; });
    c.saidas = r2(SAIDAS.reduce((s, k) => s + c[k].real, 0));
    c.saidasOrc = r2(SAIDAS.reduce((s, k) => s + c[k].orc, 0));
    c.saldo = r2(c.entradas.real - c.saidas);
    c.saldoPrev = r2(c.entradas.orc - c.saidasOrc);
    c.pctGasto = c.entradas.real > 0 ? c.saidas / c.entradas.real : 0;
    // A pagar: itens de saída ainda "Pendente" (usa o realizado se já lançado, senão o orçado)
    let pend = 0, qtd = 0;
    SAIDAS.forEach(k => m[k].forEach(i => {
      if (i.status === 'Pendente') {
        const v = i.realizado > 0 ? i.realizado : i.orcado;
        if (v > 0) { pend += v; qtd++; }
      }
    }));
    c.pendente = r2(pend);
    c.qtdPendente = qtd;
    const res = m.outros.find(i => i.reserva) || { orcado: 0, realizado: 0 };
    c.reservaMeta = num(res.orcado);
    c.reservaGuardado = num(res.realizado);
    return c;
  }

  function reservaAcumulada() {
    return r2(MESES.reduce((s, m) => s + calcMes(m.id).reservaGuardado, 0));
  }

  /* ---------- estrutura comum ---------- */
  function renderTopo(pagina, mesId) {
    $('#topo').innerHTML = `
      <div class="wrap topo-inner">
        <a class="marca" href="index.html">
          <span class="marca-ico">${esc((db.nome || 'C').charAt(0).toUpperCase())}</span>
          <span><strong>Controle Financeiro</strong><small>${esc(db.nome)} · ${ANO}</small></span>
        </a>
        <nav class="nav-principal">
          <a href="index.html" class="${pagina === 'anual' ? 'ativo' : ''}">Painel anual</a>
          <a href="metas.html" class="${pagina === 'metas' ? 'ativo' : ''}">Metas &amp; parcelas</a>
        </nav>
        <span class="salvo" id="salvo" aria-live="polite"></span>
      </div>
      <nav class="wrap nav-meses" aria-label="Meses">
        ${MESES.map(m => `<a href="${m.arq}" class="${m.id === mesId ? 'ativo' : ''}">${m.curto}</a>`).join('')}
      </nav>`;
    const ativo = $('.nav-meses a.ativo');
    if (ativo) ativo.scrollIntoView({ block: 'nearest', inline: 'center' });
  }

  function renderRodape() {
    $('#rodape').innerHTML = `
      <div class="wrap rodape-inner">
        <div>
          <strong>Seus dados</strong>
          <p>Tudo o que você edita é salvo automaticamente neste navegador. Para usar em outro aparelho ou guardar uma cópia de segurança, exporte o backup e importe onde quiser.</p>
        </div>
        <div class="rodape-acoes">
          <button class="btn" type="button" data-acao="exportar">⬇ Exportar backup</button>
          <label class="btn" tabindex="0">⬆ Importar backup<input type="file" accept=".json,application/json" id="importar" hidden></label>
          <button class="btn btn-perigo" type="button" data-acao="restaurar">Restaurar dados da planilha</button>
        </div>
      </div>`;

    $('#rodape').addEventListener('click', e => {
      const b = e.target.closest('[data-acao]');
      if (!b) return;
      if (b.dataset.acao === 'exportar') exportar();
      if (b.dataset.acao === 'restaurar') {
        if (confirm('Isso apaga tudo o que foi editado no site e volta aos dados originais da planilha. Deseja continuar?\n\nDica: exporte um backup antes.')) {
          db = normalizar(clone(window.DADOS_INICIAIS));
          salvar(true);
          render();
          aviso('Dados da planilha restaurados');
        }
      }
    });
    $('#importar').addEventListener('change', e => {
      const f = e.target.files && e.target.files[0];
      if (!f) return;
      const leitor = new FileReader();
      leitor.onload = () => {
        try {
          const d = JSON.parse(leitor.result);
          if (!d || !d.meses) throw new Error('formato');
          if (!confirm('Importar este backup vai substituir os dados atuais deste navegador. Continuar?')) return;
          db = normalizar(d);
          salvar(true);
          render();
          aviso('Backup importado com sucesso');
        } catch (err) {
          alert('Não consegui ler esse arquivo. Use um backup exportado por este site (.json).');
        } finally {
          e.target.value = '';
        }
      };
      leitor.readAsText(f);
    });
  }

  function exportar() {
    const hoje = new Date();
    const dt = [hoje.getFullYear(), String(hoje.getMonth() + 1).padStart(2, '0'), String(hoje.getDate()).padStart(2, '0')].join('-');
    const blob = new Blob([JSON.stringify(db, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `backup-controle-financeiro-${ANO}_${dt}.json`;
    document.body.appendChild(a);
    a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500);
    aviso('Backup exportado');
  }

  /* =========================================================
     PÁGINA DO MÊS
     ========================================================= */
  function linhaMes(b, it, i) {
    const okCls = it.status === b.ok ? 'st--ok' : 'st--pend';
    return `
      <tr data-i="${i}">
        <td>
          <div class="cel${it.reserva ? ' cel--reserva' : ''}">
            <input class="in in-desc" data-f="desc" value="${esc(it.desc)}" placeholder="Descrição" aria-label="${esc(b.titulo)}: descrição">
            ${it.reserva ? '<span class="tag-reserva" title="Esta linha alimenta a página Metas & parcelas">Reserva</span>' : ''}
          </div>
        </td>
        <td class="num" data-rot="Orçado"><input class="in in-num" data-f="orcado" inputmode="decimal" value="${fmtIn(it.orcado)}" placeholder="0,00" aria-label="Orçado"></td>
        <td class="num" data-rot="Realizado"><input class="in in-num" data-f="realizado" inputmode="decimal" value="${fmtIn(it.realizado)}" placeholder="0,00" aria-label="Realizado"></td>
        <td class="st-cel"><select class="st ${okCls}" data-f="status" aria-label="Status">${b.opts.map(o => `<option${o === it.status ? ' selected' : ''}>${o}</option>`).join('')}</select></td>
        <td class="del-cel">${it.reserva ? '' : '<button class="ico" type="button" data-acao="del" title="Remover linha" aria-label="Remover linha">×</button>'}</td>
      </tr>`;
  }

  function blocoMes(m, b) {
    return `
      <article class="bloco bloco--${b.cor}" data-bloco="${b.k}">
        <header><h2>${b.titulo}</h2><span class="selo" data-calc="selo-${b.k}"></span></header>
        <div class="tbl-wrap">
          <table class="tbl tbl-mes">
            <thead><tr><th>Descrição</th><th class="num">Meta / Orçado</th><th class="num">Realizado (R$)</th><th>Status</th><th></th></tr></thead>
            <tbody>${m[b.k].map((it, i) => linhaMes(b, it, i)).join('')}</tbody>
            <tfoot><tr>
              <td>Total ${b.titulo.toLowerCase()}</td>
              <td class="num" data-rot="Orçado" ><span data-calc="orc-${b.k}"></span></td>
              <td class="num" data-rot="Realizado"><span data-calc="real-${b.k}"></span></td>
              <td></td><td></td>
            </tr></tfoot>
          </table>
        </div>
        <button class="add" type="button" data-acao="add">+ Adicionar linha</button>
      </article>`;
  }

  function renderMes(id) {
    const idx = MESES.findIndex(m => m.id === id);
    const info = MESES[idx];
    const ant = MESES[idx - 1], prox = MESES[idx + 1];
    const m = db.meses[id];
    document.title = `${info.nome} ${ANO} · Controle Financeiro`;

    $('#app').innerHTML = `
      <section class="page-head">
        <div>
          <p class="eyebrow">Controle financeiro mensal</p>
          <h1>${info.nome} / ${ANO}</h1>
          <p class="sub">Orçado vs. realizado · status de pagamento · saldo líquido</p>
        </div>
        <div class="head-acoes">
          ${ant ? `<a class="btn" href="${ant.arq}">← ${ant.nome}</a>` : ''}
          ${prox ? `<a class="btn" href="${prox.arq}">${prox.nome} →</a>` : ''}
        </div>
      </section>

      <section class="kpis">
        <div class="kpi kpi--verde"><div class="rot">Entradas (realizado)</div><div class="val" data-calc="k-ent"></div><div class="det" data-calc="k-ent-d"></div></div>
        <div class="kpi kpi--verm"><div class="rot">Despesas totais (realizado)</div><div class="val" data-calc="k-sai"></div><div class="det" data-calc="k-sai-d"></div></div>
        <div class="kpi kpi--navy"><div class="rot">Saldo do mês (sobra)</div><div class="val" data-calc="k-sal"></div><div class="det" data-calc="k-sal-d"></div></div>
        <div class="kpi kpi--ambar"><div class="rot">A pagar (pendente)</div><div class="val" data-calc="k-pen"></div><div class="det" data-calc="k-pen-d"></div></div>
      </section>

      <section class="blocos">${BLOCOS.map(b => blocoMes(m, b)).join('')}</section>

      <section class="saldo-mes">
        <div><div class="rot">Saldo líquido do mês (entradas − saídas)</div><div class="val" data-calc="saldo"></div></div>
        <div class="situacao" data-calc="situacao"></div>
      </section>

      ${ant ? `<div class="ferramentas-mes">
        <button class="btn" type="button" data-acao="copiar">Copiar orçamento de ${ant.nome}</button>
        <span>Traz as descrições e valores orçados de ${ant.nome}, com realizado zerado e status pendente.</span>
      </div>` : ''}`;

    atualizarMes(id);
  }

  function setCalc(chave, html, neg) {
    $$(`[data-calc="${chave}"]`).forEach(el => {
      el.innerHTML = html;
      if (neg !== undefined) el.classList.toggle('neg', !!neg);
    });
  }

  function atualizarMes(id) {
    const m = db.meses[id];
    const c = calcMes(id);

    setCalc('k-ent', fmt(c.entradas.real));
    setCalc('k-ent-d', `Previsto: ${fmt(c.entradas.orc)}`);
    setCalc('k-sai', fmt(c.saidas));
    setCalc('k-sai-d', `Orçado: ${fmt(c.saidasOrc)}`);
    setCalc('k-sal', fmt(c.saldo), c.saldo < 0);
    setCalc('k-sal-d', `Previsto: ${fmt(c.saldoPrev)}`);
    setCalc('k-pen', fmt(c.pendente));
    setCalc('k-pen-d', c.qtdPendente ? `${c.qtdPendente} ${c.qtdPendente === 1 ? 'item pendente' : 'itens pendentes'}` : 'Tudo pago 🎉');

    BLOCOS.forEach(b => {
      setCalc(`orc-${b.k}`, fmt(c[b.k].orc));
      setCalc(`real-${b.k}`, fmt(c[b.k].real));
      const selo = $(`[data-calc="selo-${b.k}"]`);
      selo.classList.remove('ok', 'alerta');
      if (c[b.k].orc > 0) {
        if (b.saida) {
          const dentro = c[b.k].real <= c[b.k].orc;
          selo.textContent = dentro ? 'Dentro da meta' : 'Acima da meta';
          selo.classList.add(dentro ? 'ok' : 'alerta');
        } else {
          selo.textContent = `${PCT.format(c[b.k].real / c[b.k].orc)} do previsto`;
        }
      } else selo.textContent = '—';

      // destaca realizados acima do orçado
      if (b.saida) {
        $$(`[data-bloco="${b.k}"] tbody tr`).forEach(tr => {
          const it = m[b.k][+tr.dataset.i];
          const inp = $('[data-f="realizado"]', tr);
          if (it && inp) inp.classList.toggle('acima', it.orcado > 0 && it.realizado > it.orcado);
        });
      }
    });

    setCalc('saldo', fmt(c.saldo), c.saldo < 0);
    const sit = $('[data-calc="situacao"]');
    sit.classList.remove('ok', 'alerta');
    if (c.saldo > 0) { sit.textContent = 'Situação: positiva (sobrou dinheiro no mês)'; sit.classList.add('ok'); }
    else if (c.saldo < 0) { sit.textContent = 'Situação: atenção (gastos maiores que a entrada)'; sit.classList.add('alerta'); }
    else sit.textContent = 'Situação: zerado / equilibrado';
  }

  function eventosMes(id) {
    const app = $('#app');
    const alvo = el => {
      const bl = el.closest('[data-bloco]');
      const tr = el.closest('tr[data-i]');
      if (!bl || !tr) return null;
      return { k: bl.dataset.bloco, i: +tr.dataset.i, item: db.meses[id][bl.dataset.bloco][+tr.dataset.i] };
    };

    app.addEventListener('input', e => {
      const el = e.target;
      if (!el.dataset.f || el.tagName === 'SELECT') return;
      const a = alvo(el);
      if (!a) return;
      a.item[el.dataset.f] = el.dataset.f === 'desc' ? el.value : lerValor(el.value);
      salvar();
      atualizarMes(id);
    });

    app.addEventListener('change', e => {
      const el = e.target;
      if (el.tagName !== 'SELECT') return;
      const a = alvo(el);
      if (!a) return;
      a.item.status = el.value;
      el.classList.toggle('st--ok', el.value === BLOCO[a.k].ok);
      el.classList.toggle('st--pend', el.value !== BLOCO[a.k].ok);
      salvar();
      atualizarMes(id);
    });

    app.addEventListener('focusout', e => {
      const el = e.target;
      if (el.classList && el.classList.contains('in-num')) el.value = fmtIn(lerValor(el.value));
    });

    app.addEventListener('click', e => {
      const b = e.target.closest('[data-acao]');
      if (!b) return;
      const acao = b.dataset.acao;

      if (acao === 'add') {
        const k = b.closest('[data-bloco]').dataset.bloco;
        db.meses[id][k].push({ desc: '', orcado: 0, realizado: 0, status: 'Pendente' });
        salvar(true);
        renderMes(id);
        const linhas = $$(`[data-bloco="${k}"] tbody tr`);
        const ult = linhas[linhas.length - 1];
        if (ult) $('.in-desc', ult).focus();
      }

      if (acao === 'del') {
        const a = alvo(b);
        if (!a) return;
        const temValor = a.item.desc || a.item.orcado || a.item.realizado;
        if (temValor && !confirm(`Remover a linha "${a.item.desc || 'sem descrição'}"?`)) return;
        db.meses[id][a.k].splice(a.i, 1);
        salvar(true);
        renderMes(id);
      }

      if (acao === 'copiar') {
        const idx = MESES.findIndex(m => m.id === id);
        const ant = MESES[idx - 1];
        if (!ant) return;
        if (!confirm(`Copiar descrições e valores orçados de ${ant.nome} para ${MESES[idx].nome}?\n\nAs linhas atuais de ${MESES[idx].nome} serão substituídas (realizado zerado e status pendente).`)) return;
        const origem = db.meses[ant.id];
        BLOCOS.forEach(bl => {
          db.meses[id][bl.k] = origem[bl.k].map(it => {
            const o = { desc: it.desc, orcado: it.orcado, realizado: 0, status: 'Pendente' };
            if (it.reserva) o.reserva = true;
            return o;
          });
        });
        salvar(true);
        renderMes(id);
        aviso(`Orçamento de ${ant.nome} copiado`);
      }
    });
  }

  /* =========================================================
     PAINEL ANUAL
     ========================================================= */
  function passoBonito(x) {
    if (x <= 0) return 1;
    const p = Math.pow(10, Math.floor(Math.log10(x)));
    const m = x / p;
    return (m <= 1 ? 1 : m <= 2 ? 2 : m <= 2.5 ? 2.5 : m <= 5 ? 5 : 10) * p;
  }
  const curto = v => (Math.abs(v) >= 1000 ? `${(v / 1000).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} mil` : v.toLocaleString('pt-BR', { maximumFractionDigits: 0 }));

  function grafico(linhas) {
    const max = Math.max(0, ...linhas.map(l => Math.max(l.c.entradas.real, l.c.saidas)));
    if (max <= 0) return '<p class="vazio">O gráfico aparece assim que houver valores realizados lançados nos meses.</p>';
    const W = 1000, H = 300, pl = 58, pr = 10, pt = 14, pb = 30;
    const iw = W - pl - pr, ih = H - pt - pb, gw = iw / 12;
    const bw = Math.min(20, (gw - 12) / 2);
    const passo = passoBonito(max / 4);
    const topo = Math.ceil(max / passo) * passo;
    const y = v => pt + ih - (v / topo) * ih;
    let s = '';
    for (let v = 0; v <= topo + 0.001; v += passo) {
      s += `<line x1="${pl}" x2="${W - pr}" y1="${y(v)}" y2="${y(v)}" stroke="#E2E8F0" stroke-width="1"/>`;
      s += `<text x="${pl - 8}" y="${y(v) + 4}" text-anchor="end">${curto(v)}</text>`;
    }
    linhas.forEach((l, i) => {
      const cx = pl + i * gw + gw / 2;
      const e = l.c.entradas.real, sd = l.c.saidas;
      if (e > 0) s += `<rect x="${cx - bw - 1.5}" y="${y(e)}" width="${bw}" height="${Math.max(1, pt + ih - y(e))}" rx="3" fill="#1E6B52"><title>${l.m.nome} — entradas: ${fmt(e)}</title></rect>`;
      if (sd > 0) s += `<rect x="${cx + 1.5}" y="${y(sd)}" width="${bw}" height="${Math.max(1, pt + ih - y(sd))}" rx="3" fill="#9B2C2C"><title>${l.m.nome} — saídas: ${fmt(sd)}</title></rect>`;
      s += `<text x="${cx}" y="${H - 10}" text-anchor="middle">${l.m.curto}</text>`;
    });
    return `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Entradas e saídas por mês">${s}</svg>`;
  }

  function renderAnual() {
    document.title = `Painel anual ${ANO} · Controle Financeiro`;
    const linhas = MESES.map(m => ({ m, c: calcMes(m.id) }));
    const T = { ent: 0, fix: 0, varr: 0, out: 0, sai: 0, sob: 0 };
    linhas.forEach(({ c }) => {
      T.ent += c.entradas.real; T.fix += c.fixas.real; T.varr += c.variaveis.real;
      T.out += c.outros.real; T.sai += c.saidas; T.sob += c.saldo;
    });
    Object.keys(T).forEach(k => { T[k] = r2(T[k]); });
    const pct = (sai, ent) => (ent > 0 ? sai / ent : 0);
    const celPct = p => `<span class="pct-barra ${p > 1 ? 'alto' : ''}">${PCT.format(p)}<span class="barra"><span style="width:${Math.min(100, p * 100)}%"></span></span></span>`;
    const res = reservaAcumulada();

    $('#app').innerHTML = `
      <section class="hero">
        <p class="eyebrow">Resumo financeiro anual — ${ANO}</p>
        <h1>Olá, ${esc(db.nome)}! Bem-vindo ao seu controle financeiro de ${ANO}</h1>
        <p class="texto">Este é o seu painel central para acompanhar entradas, metas, reserva e cada passo das suas conquistas ao longo do ano. Organize seus meses com clareza e faça ${ANO} render ainda mais!</p>
      </section>

      <section class="kpis">
        <div class="kpi kpi--verde"><div class="rot">Entrada total ${ANO}</div><div class="val">${fmt(T.ent)}</div></div>
        <div class="kpi kpi--verm"><div class="rot">Despesas totais ${ANO}</div><div class="val">${fmt(T.sai)}</div></div>
        <div class="kpi kpi--navy"><div class="rot">Saldo acumulado ${ANO}</div><div class="val ${T.sob < 0 ? 'neg' : ''}">${fmt(T.sob)}</div></div>
        <div class="kpi kpi--teal"><div class="rot">Reserva acumulada</div><div class="val">${fmt(res)}</div><div class="det">Meta anual: ${fmt(db.metaReserva)}</div></div>
      </section>

      <section class="card">
        <header>
          <h2>Entradas x saídas por mês</h2>
          <div class="legenda"><span><i style="background:#1E6B52"></i>Entradas</span><span><i style="background:#9B2C2C"></i>Saídas</span></div>
        </header>
        <div class="corpo grafico">${grafico(linhas)}</div>
      </section>

      <section class="card tabela">
        <header><h2>Mês a mês</h2><span class="sub" style="margin:0">Clique no mês para abrir e editar</span></header>
        <div class="tbl-wrap">
          <table class="tbl tbl-anual">
            <thead><tr>
              <th>Mês</th><th class="num">Entradas</th><th class="num">Desp. fixas</th><th class="num">Desp. variáveis</th>
              <th class="num">Outros / reserva</th><th class="num">Total saídas</th><th class="num">Sobra do mês</th><th class="num">% gasto</th>
            </tr></thead>
            <tbody>
              ${linhas.map(({ m, c }) => `<tr>
                <td class="ro"><a href="${m.arq}">${m.nome}</a></td>
                <td class="num ro">${fmt(c.entradas.real)}</td>
                <td class="num ro">${fmt(c.fixas.real)}</td>
                <td class="num ro">${fmt(c.variaveis.real)}</td>
                <td class="num ro">${fmt(c.outros.real)}</td>
                <td class="num ro">${fmt(c.saidas)}</td>
                <td class="num ro ${c.saldo < 0 ? 'neg' : ''}">${fmt(c.saldo)}</td>
                <td class="num ro">${celPct(c.pctGasto)}</td>
              </tr>`).join('')}
            </tbody>
            <tfoot>
              <tr>
                <td>Total ${ANO}</td><td class="num">${fmt(T.ent)}</td><td class="num">${fmt(T.fix)}</td><td class="num">${fmt(T.varr)}</td>
                <td class="num">${fmt(T.out)}</td><td class="num">${fmt(T.sai)}</td><td class="num ${T.sob < 0 ? 'neg' : ''}">${fmt(T.sob)}</td><td class="num">${PCT.format(pct(T.sai, T.ent))}</td>
              </tr>
              <tr class="media">
                <td>Média mensal</td><td class="num">${fmt(T.ent / 12)}</td><td class="num">${fmt(T.fix / 12)}</td><td class="num">${fmt(T.varr / 12)}</td>
                <td class="num">${fmt(T.out / 12)}</td><td class="num">${fmt(T.sai / 12)}</td><td class="num">${fmt(T.sob / 12)}</td><td class="num">${PCT.format(pct(T.sai, T.ent))}</td>
              </tr>
            </tfoot>
          </table>
        </div>
      </section>`;
  }

  /* =========================================================
     METAS & PARCELAS
     ========================================================= */
  function linhaParcela(p, i) {
    return `
      <tr data-p="${i}">
        <td><input class="in in-desc" data-pf="desc" value="${esc(p.desc)}" placeholder="Descrição / credor" aria-label="Descrição"></td>
        <td class="num"><input class="in in-num" data-pf="parcela" inputmode="decimal" value="${fmtIn(p.parcela)}" placeholder="0,00" aria-label="Valor da parcela"></td>
        <td><input class="in in-int" data-pf="total" type="number" min="0" step="1" inputmode="numeric" value="${p.total || ''}" placeholder="0" aria-label="Total de parcelas"></td>
        <td><input class="in in-int" data-pf="pagas" type="number" min="0" step="1" inputmode="numeric" value="${p.pagas || ''}" placeholder="0" aria-label="Parcelas pagas"></td>
        <td class="num ro" data-pc="rest"></td>
        <td class="num ro" data-pc="saldo"></td>
        <td><input class="in" data-pf="termino" value="${esc(p.termino)}" placeholder="Mês / ano" aria-label="Previsão de término" style="min-width:120px"></td>
        <td style="white-space:nowrap">
          <button class="ico mais" type="button" data-acao="pagar" title="Marcar mais uma parcela como paga">+1 paga</button>
          <button class="ico" type="button" data-acao="pdel" title="Remover" aria-label="Remover">×</button>
        </td>
      </tr>`;
  }

  function renderMetas() {
    document.title = `Metas & parcelas ${ANO} · Controle Financeiro`;
    let acum = 0;
    const linhasRes = MESES.map(m => {
      const c = calcMes(m.id);
      acum = r2(acum + c.reservaGuardado);
      const dif = r2(c.reservaGuardado - c.reservaMeta);
      return `<tr>
        <td class="ro"><a href="${m.arq}">${m.nome}</a></td>
        <td class="num ro">${fmt(c.reservaMeta)}</td>
        <td class="num ro">${fmt(c.reservaGuardado)}</td>
        <td class="num ro ${dif < 0 ? 'neg' : ''}">${fmt(dif)}</td>
        <td class="num ro">${fmt(acum)}</td>
      </tr>`;
    }).join('');
    const totMeta = r2(MESES.reduce((s, m) => s + calcMes(m.id).reservaMeta, 0));

    $('#app').innerHTML = `
      <section class="page-head">
        <div>
          <p class="eyebrow">Metas, reserva e parcelamentos — ${ANO}</p>
          <h1>Metas &amp; parcelas</h1>
          <p class="sub">Evolução da reserva de emergência e controle das dívidas parceladas</p>
        </div>
      </section>

      <section class="kpis">
        <div class="kpi kpi--teal">
          <div class="rot">Meta anual da reserva</div>
          <input class="in-kpi" id="metaReserva" inputmode="decimal" value="${fmtIn(db.metaReserva)}" placeholder="0,00" aria-label="Meta anual da reserva">
          <div class="det">Clique no valor para editar</div>
        </div>
        <div class="kpi kpi--verde"><div class="rot">Reserva acumulada (até agora)</div><div class="val" data-calc="m-acum"></div></div>
        <div class="kpi kpi--navy"><div class="rot">% atingido da meta anual</div><div class="val" data-calc="m-pct"></div><div class="barra"><span data-calc="m-barra" style="width:0"></span></div></div>
        <div class="kpi kpi--verm"><div class="rot">Saldo devedor total (parcelas)</div><div class="val" data-calc="m-dev"></div><div class="det" data-calc="m-dev-d"></div></div>
      </section>

      <div class="duas-col">
        <section class="bloco bloco--teal">
          <header><h2>1. Evolução da reserva de emergência</h2></header>
          <div class="tbl-wrap">
            <table class="tbl">
              <thead><tr><th>Mês</th><th class="num">Meta mensal</th><th class="num">Guardado</th><th class="num">Diferença</th><th class="num">Acumulado</th></tr></thead>
              <tbody>${linhasRes}</tbody>
              <tfoot><tr>
                <td>Total ${ANO}</td><td class="num">${fmt(totMeta)}</td><td class="num">${fmt(acum)}</td>
                <td class="num ${acum - totMeta < 0 ? 'neg' : ''}">${fmt(acum - totMeta)}</td><td class="num">${fmt(acum)}</td>
              </tr></tfoot>
            </table>
          </div>
          <p class="nota">Os valores vêm da linha <strong>Reserva de Emergência</strong> (bloco Outros / Reserva) de cada mês: meta = orçado, guardado = realizado.</p>
        </section>

        <section class="bloco bloco--navy" data-parcelas>
          <header><h2>2. Parcelamentos e acordos</h2><span class="selo">Ex.: Serasa, IPVA, compras</span></header>
          <div class="tbl-wrap">
            <table class="tbl tbl-parc">
              <thead><tr>
                <th>Descrição / credor</th><th class="num">Parcela (R$)</th><th>Total</th><th>Pagas</th>
                <th class="num">Restantes</th><th class="num">Saldo devedor</th><th>Previsão término</th><th></th>
              </tr></thead>
              <tbody>${db.parcelas.map(linhaParcela).join('')}</tbody>
              <tfoot><tr>
                <td>Total parcelamentos</td><td class="num" data-calc="p-parc"></td><td></td><td></td>
                <td class="num" data-calc="p-rest"></td><td class="num" data-calc="p-saldo"></td><td></td><td></td>
              </tr></tfoot>
            </table>
          </div>
          <button class="add" type="button" data-acao="padd">+ Adicionar parcelamento</button>
        </section>
      </div>`;

    atualizarMetas();
  }

  function atualizarMetas() {
    const acum = reservaAcumulada();
    const pct = db.metaReserva > 0 ? acum / db.metaReserva : 0;
    setCalc('m-acum', fmt(acum));
    setCalc('m-pct', PCT.format(pct));
    const barra = $('[data-calc="m-barra"]');
    if (barra) barra.style.width = `${Math.min(100, pct * 100)}%`;

    let tParc = 0, tRest = 0, tSaldo = 0, ativos = 0;
    db.parcelas.forEach((p, i) => {
      const rest = Math.max(0, p.total - p.pagas);
      const saldo = r2(p.parcela * rest);
      tParc += p.parcela; tRest += rest; tSaldo += saldo;
      if (rest > 0) ativos++;
      const tr = $(`tr[data-p="${i}"]`);
      if (tr) {
        $('[data-pc="rest"]', tr).textContent = rest;
        $('[data-pc="saldo"]', tr).textContent = fmt(saldo);
      }
    });
    setCalc('p-parc', fmt(tParc));
    setCalc('p-rest', String(tRest));
    setCalc('p-saldo', fmt(tSaldo));
    setCalc('m-dev', fmt(tSaldo));
    setCalc('m-dev-d', ativos ? `${ativos} ${ativos === 1 ? 'parcelamento ativo' : 'parcelamentos ativos'}` : 'Nenhuma dívida em aberto');
  }

  function eventosMetas() {
    const app = $('#app');

    app.addEventListener('input', e => {
      const el = e.target;
      if (el.id === 'metaReserva') {
        db.metaReserva = lerValor(el.value);
        salvar(); atualizarMetas(); return;
      }
      const f = el.dataset.pf;
      const tr = el.closest('tr[data-p]');
      if (!f || !tr) return;
      const p = db.parcelas[+tr.dataset.p];
      if (f === 'desc' || f === 'termino') p[f] = el.value;
      else if (f === 'parcela') p.parcela = lerValor(el.value);
      else p[f] = Math.max(0, Math.round(num(el.value)));
      salvar(); atualizarMetas();
    });

    app.addEventListener('focusout', e => {
      const el = e.target;
      if (el.id === 'metaReserva' || (el.classList && el.classList.contains('in-num'))) el.value = fmtIn(lerValor(el.value));
    });

    app.addEventListener('click', e => {
      const b = e.target.closest('[data-acao]');
      if (!b) return;
      const tr = b.closest('tr[data-p]');
      if (b.dataset.acao === 'padd') {
        db.parcelas.push({ desc: '', parcela: 0, total: 0, pagas: 0, termino: '' });
        salvar(true); renderMetas();
        const linhas = $$('tr[data-p]');
        if (linhas.length) $('.in-desc', linhas[linhas.length - 1]).focus();
      }
      if (b.dataset.acao === 'pagar' && tr) {
        const p = db.parcelas[+tr.dataset.p];
        if (p.total && p.pagas >= p.total) { aviso('Todas as parcelas já estão pagas'); return; }
        p.pagas += 1;
        $('[data-pf="pagas"]', tr).value = p.pagas;
        salvar(true); atualizarMetas();
        aviso(`${p.desc || 'Parcelamento'}: ${p.pagas}${p.total ? '/' + p.total : ''} pagas`);
      }
      if (b.dataset.acao === 'pdel' && tr) {
        const p = db.parcelas[+tr.dataset.p];
        if ((p.desc || p.parcela) && !confirm(`Remover "${p.desc || 'parcelamento'}"?`)) return;
        db.parcelas.splice(+tr.dataset.p, 1);
        salvar(true); renderMetas();
      }
    });
  }

  /* =========================================================
     INICIALIZAÇÃO
     ========================================================= */
  const pagina = document.body.dataset.page;
  const mesId = document.body.dataset.mes;

  function render() {
    renderTopo(pagina, mesId);
    if (pagina === 'mes' && db.meses[mesId]) renderMes(mesId);
    else if (pagina === 'metas') renderMetas();
    else renderAnual();
  }

  render();
  renderRodape();
  if (pagina === 'mes' && db.meses[mesId]) eventosMes(mesId);
  if (pagina === 'metas') eventosMetas();

  // Se o site estiver aberto em outra aba e algo mudar lá, atualiza aqui também
  window.addEventListener('storage', e => {
    if (e.key === CHAVE) { db = carregar(); render(); }
  });
})();
