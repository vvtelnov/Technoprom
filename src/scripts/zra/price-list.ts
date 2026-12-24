// Прайс-лист ЗРА, вариант B: поиск, выбор цены, переключатели, список «Запрос».
// Таблицы уже лежат в HTML (PriceSheet.astro); скрипт только добавляет поведение.
import { FAMILIES as F, MATERIALS as M, PN, PNL, ALL_DN, rowsOf, rowOf, cell, price, rub, desig, slug } from '../../data/zra/catalog';
import { scrollHint } from './scroll-hint';

type Sel = { f: number; dn: number; p: number | null } | null;
type Item = { m: number; c: string; dn: number; p: number; q: number };
type Parsed = { fam: string | null; ty: string | null; cn: string | null; mat: number | null; dn: number | null; pn: number | null; pnRaw: string | null; pi: number | null; bad: string[]; any: boolean };
type Hit = { m: number; f: number; dn: number; p: number | null };

const EMAIL = 'sale@tehnoprom.info';
const KEY = 'thp-zra-';
const FI: Record<string, number> = Object.fromEntries(F.map((f, i) => [f.c, i]));
const TY: Record<string, string> = { kr: 'краны шаровые', zd: 'задвижки клиновые', ok: 'клапаны обратные' };
const CN: Record<string, string> = { muf: 'муфтовое', pri: 'приварное', fl: 'фланцевое', sn: 'штуцерно-ниппельное' };
const esc = (s: unknown) => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
const store = {
  get<T>(k: string, d: T): T { try { const v = localStorage.getItem(KEY + k); return v == null ? d : JSON.parse(v); } catch { return d; } },
  set(k: string, v: unknown) { try { localStorage.setItem(KEY + k, JSON.stringify(v)); } catch { /* приватный режим */ } },
};

/* ---------- разбор строки поиска: «КШФ 100 16 нерж», «ду 50», «pn 16», «задвижка фланцевая 300» ---------- */
const WORDS: [RegExp, Partial<Parsed> & { skip?: 1 }][] = [
  [/^(кшф)$/, { fam: 'КШФ' }], [/^(кшп)$/, { fam: 'КШП' }], [/^(кшн)$/, { fam: 'КШН' }], [/^(кштх|кш3|кшт)$/, { fam: 'КШТХ' }], [/^(кш)$/, { fam: 'КШ' }],
  [/^(зкф)$/, { fam: 'ЗКФ' }], [/^(зкп)$/, { fam: 'ЗКП' }], [/^(зк)$/, { fam: 'ЗК' }], [/^(ок|ко)$/, { fam: 'ОК' }],
  [/^кран/, { ty: 'kr' }], [/^шар/, { ty: 'kr' }], [/^задв/, { ty: 'zd' }], [/^клап|^обрат/, { ty: 'ok' }], [/^тр[её]хход|^3-?х/, { fam: 'КШТХ' }],
  [/^фланц/, { cn: 'fl' }], [/^привар|^свар/, { cn: 'pri' }], [/^муфт|^резьб/, { cn: 'muf' }], [/^штуц|^нипп/, { cn: 'sn' }],
  [/^нерж|^12х18|^12x18|^aisi|^321$|^корроз/, { mat: 2 }], [/^h2s|^н2s|^серовод|^co2|^кисл|^6%$/, { mat: 1 }], [/^09г2с|^ст20$|^сталь20|^углерод/, { mat: 0 }],
  [/^(сталь|ст|клиновая|клиновые|клиновой|шаровой|шаровые|и|для|до|с)$/, { skip: 1 }],
];
export function parse(q: string): Parsed {
  const o: Parsed = { fam: null, ty: null, cn: null, mat: null, dn: null, pn: null, pnRaw: null, pi: null, bad: [], any: false };
  // Давление: число без единиц — обозначение PN по ГОСТ 26349-84 (PN 16 = 1,6 МПа), МПа = число / 10.
  // Число с «МПа» или с дробной частью («1,6», «16,0») — уже мегапаскали. Дробную часть смотрим по исходной строке.
  let pnLabel = '';
  const setP = (raw: string, unitMpa: boolean, prefixed: boolean) => {
    const frac = raw.includes('.'); o.pn = unitMpa || frac ? +raw : +raw / 10; o.pnRaw = unitMpa || frac ? null : raw;
    pnLabel = (prefixed ? 'PN ' : '') + raw.replace('.', ',') + (unitMpa ? ' МПа' : '');
  };
  const s = q.toLowerCase().replace(/ё/g, 'е').replace(/(\d),(\d)/g, '$1.$2').replace(/(dn|ду|du|pn|ру|py)\s*(\d)/g, '$1$2').replace(/(\d)\s*(мпа|mpa)/g, '$1мпа');
  const tk = s.split(/[\s,;/]+/).filter(Boolean), nums: string[] = [];
  for (let i = 0; i < tk.length; i++) {
    const t = tk[i]; o.any = true; let m: RegExpMatchArray | null;
    if ((m = t.match(/^(?:dn|ду|du)(\d+)$/))) { o.dn = +m[1]; continue; }
    if ((m = t.match(/^(?:pn|ру|py)(\d+(?:\.\d+)?)(мпа)?$/))) { setP(m[1], !!m[2], true); continue; }
    if ((m = t.match(/^(\d+(?:\.\d+)?)мпа$/))) { setP(m[1], true, false); continue; }
    if (/^(dn|ду|du)$/.test(t) && /^\d+$/.test(tk[i + 1] ?? '')) { o.dn = +tk[++i]; continue; }
    if (/^(pn|ру|py)$/.test(t) && /^\d+(\.\d+)?(мпа)?$/.test(tk[i + 1] ?? '')) { const n = tk[++i].match(/^(\d+(?:\.\d+)?)(мпа)?$/)!; setP(n[1], !!n[2], true); continue; }
    if (t === 'мпа') continue;
    if (/^\d+(\.\d+)?$/.test(t)) { nums.push(t); continue; }
    const w = WORDS.find(([r]) => r.test(t));
    if (w) { const v = w[1]; if (v.skip) continue; if (v.fam) o.fam = v.fam; if (v.ty && !o.ty) o.ty = v.ty; if (v.cn) o.cn = v.cn; if (v.mat != null) o.mat = v.mat; continue; }
    o.bad.push(t);
  }
  for (const r of nums) {
    if (o.dn == null && /^\d+$/.test(r) && ALL_DN.includes(+r)) { o.dn = +r; continue; }
    if (o.pn == null) { setP(r, false, false); continue; }
    o.bad.push(r);
  }
  o.pi = o.pn == null ? null : (PN as readonly number[]).findIndex(x => Math.abs(x - o.pn!) < 1e-9);
  if (o.pn != null && o.pi! < 0) { o.bad.push(pnLabel); o.pn = null; o.pnRaw = null; o.pi = null; }
  if (o.fam) { const x = F[FI[o.fam]]; o.ty = x.t; o.cn = x.cn; }
  return o;
}
const famsFor = (o: Parsed) => F.map((_, i) => i).filter(i => (!o.fam || F[i].c === o.fam) && (!o.ty || F[i].t === o.ty) && (!o.cn || F[i].cn === o.cn));

export function init(root: HTMLElement | null = document.querySelector('.pl')) {
  if (!root) return;
  const $ = <T extends Element = HTMLElement>(s: string) => root.querySelector(s) as T;
  const $$ = <T extends Element = HTMLElement>(s: string) => [...root.querySelectorAll(s)] as T[];
  const S = { mat: store.get('mat', 0), mode: store.get('mode', 0) as 0 | 1, sel: null as Sel, cart: store.get<Item[]>('cart', []) };
  S.cart = Array.isArray(S.cart) ? S.cart.filter(x => x && FI[x.c] != null && x.m >= 0 && x.m < 3 && price(x.m, FI[x.c], x.dn, x.p)) : [];
  if (!(S.mat >= 0 && S.mat < 3)) S.mat = 0;

  const toastEl = $('.pl-toast'); let tt = 0;
  const toast = (m: string) => { toastEl.textContent = m; toastEl.classList.add('on'); clearTimeout(tt); tt = window.setTimeout(() => toastEl.classList.remove('on'), 2800); };
  const copy = (t: string, msg: string) => (navigator.clipboard ? navigator.clipboard.writeText(t) : Promise.reject()).then(() => toast(msg)).catch(() => toast('Не удалось скопировать, выделите текст вручную'));

  /* ---------- исполнение и тип цены ---------- */
  function setMat(m: number) {
    S.mat = m; store.set('mat', m); root!.dataset.mat = String(m);
    $$('[data-pl-mat]').forEach(b => b.setAttribute('aria-pressed', String(+b.dataset.plMat! === m)));
    if (S.sel && S.sel.p != null && !price(m, S.sel.f, S.sel.dn, S.sel.p)) setSel(null); else renderBar();
  }
  function setMode(v: 0 | 1) {
    S.mode = v; store.set('mode', v); root!.dataset.mode = v ? 'r' : 'o';
    $$('[data-mode]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.mode === (v ? 'r' : 'o'))));
    renderBar(); if (q.value.trim()) renderSug(false); renderCartIfOpen();
  }
  root.addEventListener('click', e => {
    const t = e.target as HTMLElement;
    const mb = t.closest<HTMLElement>('[data-pl-mat]'); if (mb) return setMat(+mb.dataset.plMat!);
    const md = t.closest<HTMLElement>('button[data-mode]'); if (md) return setMode(md.dataset.mode === 'r' ? 1 : 0);
    const cell = t.closest<HTMLElement>('[data-cell]'); if (cell) { const [f, dn, p] = cell.dataset.cell!.split('|').map(Number); return setSel({ f, dn, p }); }
    if (t.closest('[data-pl-cart]')) return openCart();
  });

  /* ---------- выбор ячейки и панель выбранной позиции ---------- */
  const bar = $('.pl-fbar');
  function setSel(sel: Sel) {
    S.sel = sel;
    $$('.pl-mx button[aria-pressed=true]').forEach(b => b.setAttribute('aria-pressed', 'false'));
    $$('.pl-mx tr.fx').forEach(r => r.classList.remove('fx'));
    if (sel) {
      const sh = $(`#${slug(F[sel.f].c)}`);
      sh.querySelectorAll(`tr[data-dn="${sel.dn}"]`).forEach(r => r.classList.add('fx'));
      if (sel.p != null) sh.querySelectorAll(`[data-cell="${sel.f}|${sel.dn}|${sel.p}"]`).forEach(b => b.setAttribute('aria-pressed', 'true'));
    }
    renderBar();
  }
  function renderBar() {
    const s = S.sel; const v = s && s.p != null ? price(S.mat, s.f, s.dn, s.p) : null;
    if (!s || s.p == null || !v) { bar.hidden = true; return; }
    bar.innerHTML = `<button class="pl-x" type="button" data-unsel aria-label="Снять выбор">✕</button><div class="ds"><b class="pl-mono">${esc(desig(s.f, s.dn, s.p))} МПа</b><small>${esc(F[s.f].n)}, ${esc(M[S.mat].nl)}</small></div><div class="big">${rub(v[S.mode])}</div><div class="row"><span class="pl-lbl">${S.mode ? 'Розница' : 'Опт'}, за шт., без НДС · ${S.mode ? 'опт' : 'розница'} ${rub(v[1 - S.mode])}</span><span class="sp"></span><div class="pl-qty"><button type="button" data-q="-1" aria-label="Меньше">−</button><input value="1" inputmode="numeric" aria-label="Количество"><button type="button" data-q="1" aria-label="Больше">+</button></div><button class="pl-st sm" type="button" data-add><span>В запрос</span><i>→</i></button></div>`;
    bar.hidden = false;
  }
  bar.addEventListener('click', e => {
    const t = e.target as HTMLElement, inp = bar.querySelector('input') as HTMLInputElement;
    const qb = t.closest<HTMLElement>('[data-q]'); if (qb) { inp.value = String(Math.max(1, (parseInt(inp.value) || 1) + +qb.dataset.q!)); return; }
    if (t.closest('[data-unsel]')) return setSel(null);
    if (t.closest('[data-add]') && S.sel && S.sel.p != null) addCart(S.mat, S.sel.f, S.sel.dn, S.sel.p, Math.max(1, parseInt(inp.value) || 1));
  });

  /* ---------- перекрестье строки и столбца ---------- */
  const clearX = () => $$('.pl-mx .hr,.pl-mx .hc').forEach(x => x.classList.remove('hr', 'hc'));
  root.addEventListener('mouseover', e => {
    const td = (e.target as HTMLElement).closest<HTMLElement>('.pl-mx td'); clearX(); if (!td) return;
    td.parentElement!.classList.add('hr'); td.closest('table')!.querySelectorAll(`td[data-c="${td.dataset.c}"]`).forEach(x => x.classList.add('hc'));
  });
  root.addEventListener('mouseleave', clearX);

  /* ---------- поиск ---------- */
  const q = $<HTMLInputElement>('#pl-q'), sug = $('#pl-sug'), sf = $('.pl-sf'), parsedEl = $('.pl-parsed');
  let HS: Hit[] = [], hi = 0, PQ = parse('');
  if (innerWidth < 600) q.placeholder = 'КШФ 100 16 нерж';
  const hits = (o: Parsed): Hit[] => {
    const mats = o.mat != null ? [o.mat] : [S.mat, ...[0, 1, 2].filter(m => m !== S.mat)], out: Hit[] = [];
    for (const m of mats) for (const f of famsFor(o)) for (const r of rowsOf(m, f)) {
      if (o.dn != null && r[0] !== o.dn) continue;
      if (o.pi != null && !cell(r, o.pi)) continue;
      out.push({ m, f, dn: r[0], p: o.pi });
    }
    return out;
  };
  const chips = (o: Parsed) => {
    if (!o.any) return '';
    const a: string[] = [];
    if (o.fam) a.push(o.fam); else { if (o.ty) a.push(TY[o.ty]); if (o.cn) a.push(CN[o.cn] + ' присоед.'); }
    if (o.dn != null) a.push('DN ' + o.dn); if (o.pi != null) a.push(o.pnRaw ? `PN ${o.pnRaw} = ${PNL[o.pi]} МПа` : `PN ${PNL[o.pi]} МПа`); if (o.mat != null) a.push(M[o.mat].k);
    return `<span class="pl-lbl">Распознано:</span>` + (a.length ? a.map(x => `<span class="p">${esc(x)}</span>`).join('') : '<span class="pl-lbl">ничего</span>') + o.bad.map(x => `<span class="u" title="Не распознано">${esc(x)}</span>`).join('');
  };
  function renderSug(open = true) {
    const v = q.value.trim(); sf.classList.toggle('has', !!v);
    PQ = parse(v); parsedEl.innerHTML = chips(PQ);
    const fs = v ? famsFor(PQ) : F.map((_, i) => i);
    $$('.pl-sheet').forEach(s => s.classList.toggle('dim', !fs.includes(+s.dataset.f!)));
    $$('.pl-idx a').forEach(a => a.classList.toggle('dim', !fs.includes(+a.dataset.sh!)));
    if (!v) { sug.hidden = true; q.setAttribute('aria-expanded', 'false'); return; }
    HS = hits(PQ); hi = 0;
    const top = HS.slice(0, 8);
    sug.innerHTML = `<div class="pl-sug-h"><span>Найдено позиций: <b>${HS.length}</b></span><span>↑↓ выбрать · Enter открыть</span></div>` + (top.length ? top.map((h, i) => {
      const r = rowOf(h.m, h.f, h.dn)!; let pv: string;
      if (h.p != null) pv = `${rub(cell(r, h.p)![S.mode])}<small>${PNL[h.p]} МПа</small>`;
      else { const js = [0, 1, 2, 3].filter(j => cell(r, j)); pv = `от ${rub(Math.min(...js.map(j => cell(r, j)![S.mode])))}<small>${PNL[js[0]]}–${PNL[js[js.length - 1]]} МПа</small>`; }
      return `<div class="pl-sg${i === 0 ? ' on' : ''}" role="option" data-i="${i}"><div><b>${esc(desig(h.f, h.dn, h.p))}</b><small>${esc(F[h.f].n)} · ${esc(M[h.m].k)}</small></div><div class="pr">${pv}</div>${h.p != null ? `<button class="add" type="button" data-add="${i}" aria-label="Добавить в запрос">+</button>` : '<span></span>'}</div>`;
    }).join('') : `<div class="pl-none">Такой позиции нет в прайс-листе. Пришлите ТЗ на ${EMAIL}: изготовим по опросному листу.</div>`);
    if (open) { sug.hidden = false; q.setAttribute('aria-expanded', 'true'); }
  }
  function pick(h: Hit) {
    sug.hidden = true; q.setAttribute('aria-expanded', 'false');
    setMat(h.m); setSel({ f: h.f, dn: h.dn, p: h.p });
    const sh = $(`#${slug(F[h.f].c)}`); sh.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' });
    sh.classList.remove('hit'); void sh.offsetWidth; sh.classList.add('hit');
  }
  q.addEventListener('input', () => renderSug());
  q.addEventListener('focus', () => { if (q.value.trim()) renderSug(); });
  q.addEventListener('keydown', e => {
    const n = Math.min(8, HS.length), items = $$('.pl-sg');
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { if (!n) return; e.preventDefault(); hi = (hi + (e.key === 'ArrowDown' ? 1 : n - 1)) % n; items.forEach((x, i) => x.classList.toggle('on', i === hi)); items[hi].scrollIntoView({ block: 'nearest' }); }
    else if (e.key === 'Enter') { e.preventDefault(); if (HS[hi]) pick(HS[hi]); }
    else if (e.key === 'Escape') sug.hidden = true;
  });
  sug.addEventListener('mousedown', e => e.preventDefault());
  sug.addEventListener('click', e => {
    const t = e.target as HTMLElement, a = t.closest<HTMLElement>('[data-add]');
    if (a) { const h = HS[+a.dataset.add!]; addCart(h.m, h.f, h.dn, h.p!, 1); return; }
    const g = t.closest<HTMLElement>('.pl-sg'); if (g) pick(HS[+g.dataset.i!]);
  });
  q.addEventListener('blur', () => setTimeout(() => { sug.hidden = true; q.setAttribute('aria-expanded', 'false'); }, 120));
  $('.pl-clr').addEventListener('click', () => { q.value = ''; renderSug(); q.focus(); });
  document.addEventListener('keydown', e => { if (e.key === '/' && !/INPUT|TEXTAREA|SELECT/.test((document.activeElement as HTMLElement)?.tagName)) { e.preventDefault(); q.focus(); } });

  /* ---------- оглавление: подсветка текущего листа ---------- */
  const io = new IntersectionObserver(es => { for (const e of es) if (e.isIntersecting) { const f = (e.target as HTMLElement).dataset.f; $$('.pl-idx a').forEach(a => a.classList.toggle('on', a.dataset.sh === f)); } }, { rootMargin: '-40% 0px -55% 0px' });
  $$('.pl-sheet').forEach(s => io.observe(s));

  /* ---------- запрос ---------- */
  const dr = $('.pl-dr'), ls = $('.pl-dr-ls'), fo = $('.pl-dr-fo'), cnt = $$('[data-pl-n]');
  const total = () => S.cart.reduce((s, x) => s + price(x.m, FI[x.c], x.dn, x.p)![S.mode] * x.q, 0);
  const line = (x: Item, i: number) => { const f = FI[x.c], v = price(x.m, f, x.dn, x.p)!; return `${i + 1}. ${F[f].n} ${desig(f, x.dn, x.p)} МПа, ${M[x.m].n} — ${x.q} шт. × ${rub(v[S.mode])} = ${rub(v[S.mode] * x.q)}`; };
  const spec = () => `Запрос по прайс-листу ЗРА ООО «Технопром» (${S.mode ? 'розница' : 'опт'}, руб. без НДС)\n\n${S.cart.map(line).join('\n')}\n\nИтого по прайс-листу: ${rub(total())} без НДС`;
  function saveCart() { store.set('cart', S.cart); const n = S.cart.reduce((s, x) => s + x.q, 0); cnt.forEach(c => (c.textContent = String(n))); renderCartIfOpen(); }
  function addCart(m: number, f: number, dn: number, p: number, n: number) {
    const c = F[f].c, it = S.cart.find(x => x.m === m && x.c === c && x.dn === dn && x.p === p);
    if (it) it.q += n; else S.cart.push({ m, c, dn, p, q: n });
    saveCart(); toast(`${desig(f, dn, p)} · ${M[m].k}: добавлено в запрос (${n} шт.)`);
  }
  function renderCart() {
    ls.innerHTML = S.cart.length ? S.cart.map((x, i) => { const f = FI[x.c], v = price(x.m, f, x.dn, x.p)!; return `<div class="pl-it"><div><b>${esc(desig(f, x.dn, x.p))} МПа</b><small>${esc(F[f].n)}, ${esc(M[x.m].nl)}</small></div><span class="pr">${rub(v[S.mode])}</span><div class="r2"><div class="pl-qty" data-ci="${i}"><button type="button" data-cq="-1" aria-label="Меньше">−</button><input value="${x.q}" inputmode="numeric" aria-label="Количество" data-cqi><button type="button" data-cq="1" aria-label="Больше">+</button></div><span class="sum">${rub(v[S.mode] * x.q)}</span><button class="del" type="button" data-del="${i}">Убрать</button></div></div>`; }).join('')
      : `<p class="pl-em">Список пуст. Найдите позицию поиском или нажмите на цену в таблице и затем «В запрос».</p>`;
    fo.innerHTML = S.cart.length
      ? `<div class="pl-tot"><span class="pl-lbl">Итого по прайс-листу, ${S.mode ? 'розница' : 'опт'}, без НДС</span><b>${rub(total())}</b></div><div class="pl-acts"><a class="pl-st" href="mailto:${EMAIL}?subject=${encodeURIComponent('Запрос по прайс-листу ЗРА')}&body=${encodeURIComponent(spec())}"><span>Отправить на почту</span><i>@</i></a><button class="pl-st alt" type="button" data-copyspec><span>Скопировать список</span><i>⧉</i></button></div><p class="pl-note">Письмо откроется в вашей почтовой программе. Если она не открылась, скопируйте список и отправьте на ${EMAIL}. Окончательную цену и срок подтвердит менеджер.</p>`
      : `<p class="pl-note">Пришлите ТЗ или опросный лист на <b>${EMAIL}</b> — ответим в течение рабочего дня.</p>`;
  }
  function renderCartIfOpen() { if (dr.classList.contains('open')) renderCart(); }
  let back: HTMLElement | null = null;
  function openCart() { back = document.activeElement as HTMLElement; sug.hidden = true; renderCart(); dr.classList.add('open'); document.body.style.overflow = 'hidden'; $<HTMLButtonElement>('.pl-dr .pl-x').focus(); }
  function closeCart() { dr.classList.remove('open'); document.body.style.overflow = ''; back?.focus(); }
  dr.addEventListener('click', e => {
    const t = e.target as HTMLElement;
    if (t.closest('[data-close]')) return closeCart();
    const cq = t.closest<HTMLElement>('[data-cq]'); if (cq) { const i = +cq.parentElement!.dataset.ci!; S.cart[i].q = Math.max(1, S.cart[i].q + +cq.dataset.cq!); return saveCart(); }
    const d = t.closest<HTMLElement>('[data-del]'); if (d) { S.cart.splice(+d.dataset.del!, 1); return saveCart(); }
    if (t.closest('[data-copyspec]')) copy(spec(), 'Список скопирован');
  });
  dr.addEventListener('change', e => { const t = e.target as HTMLInputElement; if (t.matches('[data-cqi]')) { const i = +t.parentElement!.dataset.ci!; S.cart[i].q = Math.max(1, parseInt(t.value) || 1); saveCart(); } });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && dr.classList.contains('open')) closeCart(); });

  scrollHint($$('.pl-scroll'));

  /* ---------- старт ---------- */
  setMat(S.mat); setMode(S.mode); saveCart();
  // прямая ссылка на лист: /zra/prais-list/#list-kshf
  if (location.hash.startsWith('#list-')) $(location.hash)?.classList.add('hit');
}
