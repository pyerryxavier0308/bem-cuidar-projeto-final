// Auditoria de contraste do Bem Cuidar (WCAG 1.4.3, 1.4.6 e 1.4.11).
// Percorre todas as telas nos modos padrão e alto contraste e mede:
//  - texto: cor do texto x fundo efetivo (mínimo 4,5:1, ou 3:1 para texto grande)
//  - não textual: ícones, bordas de controles, indicador de foco e barra de progresso (mínimo 3:1)
//  - foto: faixa de luminância, contraste RMS e contraste da borda da foto com a página
// Também gera prints com simulação de daltonismo e visão borrada (CDP).
// Uso: node audit/contrast-audit.mjs <pasta-de-saída>   (com o servidor da suíte rodando na porta 8765)
import { chromium } from '@playwright/test';
import { writeFileSync, mkdirSync } from 'node:fs';

const OUT = process.argv[2] || 'results/contrast';
mkdirSync(OUT, { recursive: true });
const BASE = 'http://127.0.0.1:8765/index.html';

const go = {
  home: async () => {},
  intro: async (p) => p.getByRole('button', { name: /Agendar consulta/ }).first().click(),
  step1: async (p) => { await go.intro(p); await p.getByRole('button', { name: 'Começar agendamento' }).click(); },
  step1error: async (p) => { await go.step1(p); await p.getByRole('button', { name: 'Continuar' }).click(); },
  step2: async (p) => { await go.step1(p); await p.getByLabel('Geriatria').check(); await p.getByRole('button', { name: 'Continuar' }).click(); },
  step3error: async (p) => {
    await go.step2(p); await p.locator('input[name=slot]').first().check(); await p.getByRole('button', { name: 'Continuar' }).click();
    await p.locator('#phone').pressSequentially('1699'); await p.getByRole('button', { name: 'Confirmar consulta' }).click();
  },
  confirmed: async (p) => {
    await go.step2(p); await p.locator('input[name=slot]').first().check(); await p.getByRole('button', { name: 'Continuar' }).click();
    await p.getByRole('button', { name: 'Confirmar consulta' }).click();
  },
  appointments: async (p) => p.getByRole('button', { name: /Minhas consultas/ }).first().click(),
  help: async (p) => p.getByRole('button', { name: /^Ajuda/ }).first().click(),
};

// Executado na página: coleta pares de cor com fundo efetivo resolvido pelos ancestrais.
const collect = () => {
  const parse = (c) => { const m = c.match(/[\d.]+/g); if (!m) return null; const [r, g, b, a = 1] = m.map(Number); return { r, g, b, a }; };
  const blend = (top, under) => ({ r: top.r * top.a + under.r * (1 - top.a), g: top.g * top.a + under.g * (1 - top.a), b: top.b * top.a + under.b * (1 - top.a), a: 1 });
  const bgOf = (el) => {
    const stack = [];
    for (let e = el; e; e = e.parentElement) { const c = parse(getComputedStyle(e).backgroundColor); if (c && c.a > 0) { stack.push(c); if (c.a >= 1) break; } }
    let color = { r: 255, g: 255, b: 255, a: 1 };
    const htmlBg = parse(getComputedStyle(document.body).backgroundColor); if (htmlBg && htmlBg.a >= 1) color = htmlBg;
    for (const c of stack.reverse()) color = blend(c, color);
    return color;
  };
  const hex = (c) => '#' + [c.r, c.g, c.b].map((v) => Math.round(v).toString(16).padStart(2, '0')).join('').toUpperCase();
  const visible = (el) => { const r = el.getBoundingClientRect(); const s = getComputedStyle(el); return r.width > 0 && r.height > 0 && s.visibility !== 'hidden' && s.display !== 'none' && !el.closest('.sr-only,#vlibras-access-wrapper'); };
  const label = (el) => (el.id ? '#' + el.id : '') + (el.className && typeof el.className === 'string' ? '.' + el.className.trim().split(/\s+/).join('.') : '') || el.tagName.toLowerCase();
  const text = [], nontext = [];
  // Texto: cada elemento com nó de texto próprio
  for (const el of document.querySelectorAll('body *')) {
    if (!visible(el) || ['SCRIPT', 'STYLE', 'svg', 'path'].includes(el.tagName)) continue;
    const own = [...el.childNodes].filter((n) => n.nodeType === 3 && n.textContent.trim()).map((n) => n.textContent.trim()).join(' ');
    if (!own && !(el.tagName === 'INPUT' && (el.value || el.placeholder))) continue;
    const s = getComputedStyle(el);
    const size = parseFloat(s.fontSize), bold = Number(s.fontWeight) >= 700;
    text.push({ el: el.tagName.toLowerCase() + label(el), sample: (own || el.value || el.placeholder).slice(0, 40), fg: hex(parse(s.color)), bg: hex(bgOf(el)), large: size >= 24 || (bold && size >= 18.66), size });
    if (el.tagName === 'INPUT' && el.placeholder && !el.value) {
      text.push({ el: 'input::placeholder', sample: el.placeholder, fg: hex(parse(getComputedStyle(el, '::placeholder').color)), bg: hex(bgOf(el)), large: false, size });
    }
  }
  // Não textual: ícones SVG (traço), bordas de controles e cartões, barra de progresso
  for (const icon of document.querySelectorAll('#app svg')) {
    if (!visible(icon)) continue;
    const s = getComputedStyle(icon); const host = icon.parentElement;
    nontext.push({ kind: 'ícone', el: label(host), fg: hex(parse(s.color)), bg: hex(bgOf(host)) });
  }
  for (const el of document.querySelectorAll('button, input, summary, .choice, .time-choice, .menu-card, .progress li, .access-panel, .field input')) {
    if (!visible(el)) continue;
    const s = getComputedStyle(el); const bw = parseFloat(s.borderTopWidth);
    const outside = bgOf(el.parentElement); const inside = bgOf(el);
    const border = bw > 0 && s.borderTopStyle !== 'none' ? parse(s.borderTopColor) : null;
    // O controle é identificável se a borda OU o preenchimento contrastar 3:1 com o entorno
    nontext.push({ kind: 'limite do controle', el: el.tagName.toLowerCase() + label(el), fg: border ? hex(border) : hex(inside), bg: hex(outside), fill: hex(inside) });
  }
  return { text, nontext };
};

const lum = (h) => { const [r, g, b] = [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m); return (x + 0.05) / (y + 0.05); };

const browser = await chromium.launch({ channel: 'chrome' });
const report = { text: new Map(), nontext: new Map() };
for (const mode of ['padrão', 'alto contraste']) {
  for (const [w, h] of [[390, 844], [1280, 900]]) {
    for (const [screen, nav] of Object.entries(go)) {
      const ctx = await browser.newContext({ viewport: { width: w, height: h } });
      const page = await ctx.newPage();
      await page.goto(BASE);
      if (mode === 'alto contraste') { await page.locator('.access-panel summary').click(); await page.locator('#contrast').click(); }
      await nav(page);
      await page.locator('.access-panel summary').click(); // abre o painel para medir os botões de acessibilidade
      const { text, nontext } = await page.evaluate(collect);
      for (const t of text) {
        const r = ratio(t.fg, t.bg); const key = `${mode}|${t.fg}|${t.bg}|${t.large}`;
        const prev = report.text.get(key);
        if (!prev) report.text.set(key, { mode, fg: t.fg, bg: t.bg, large: t.large, ratio: +r.toFixed(2), min: t.large ? 3 : 4.5, examples: new Set([t.sample]), screens: new Set([screen]) });
        else { prev.examples.add(t.sample); prev.screens.add(screen); }
      }
      for (const n of nontext) {
        const r = Math.max(ratio(n.fg, n.bg), n.fill ? ratio(n.fill, n.bg) : 0); const key = `${mode}|${n.kind}|${n.fg}|${n.bg}|${n.fill || ''}`;
        const prev = report.nontext.get(key);
        if (!prev) report.nontext.set(key, { mode, kind: n.kind, fg: n.fg, bg: n.bg, fill: n.fill, ratio: +r.toFixed(2), min: 3, examples: new Set([n.el]), screens: new Set([screen]) });
        else { prev.examples.add(n.el); prev.screens.add(screen); }
      }
      await ctx.close();
    }
  }
}

// Foco visível: contorno #17212B (padrão) / #FFEC00 (alto contraste) contra os fundos onde aparece
const focus = [
  { mode: 'padrão', fg: '#17212B', bg: '#FFFFFF' }, { mode: 'padrão', fg: '#17212B', bg: '#DFF8EF' },
  { mode: 'alto contraste', fg: '#FFEC00', bg: '#000000' },
].map((f) => ({ ...f, kind: 'indicador de foco', ratio: +ratio(f.fg, f.bg).toFixed(2), min: 3 }));

// Foto: estatísticas de luminância lidas pelo canvas
const ctx = await browser.newContext(); const page = await ctx.newPage();
await page.goto('http://127.0.0.1:8765/assets/recepcao-consultorio.jpg');
const photo = await page.evaluate(async () => {
  const img = document.querySelector('img'); await img.decode();
  const c = document.createElement('canvas'); c.width = img.naturalWidth; c.height = img.naturalHeight;
  const g = c.getContext('2d'); g.drawImage(img, 0, 0); const d = g.getImageData(0, 0, c.width, c.height).data;
  const lin = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
  const L = []; let edge = [];
  for (let y = 0; y < c.height; y++) for (let x = 0; x < c.width; x++) {
    const i = (y * c.width + x) * 4; const l = 0.2126 * lin(d[i]) + 0.7152 * lin(d[i + 1]) + 0.0722 * lin(d[i + 2]);
    L.push(l); if (x < 4 || y < 4 || x >= c.width - 4 || y >= c.height - 4) edge.push(l);
  }
  const sorted = [...L].sort((a, b) => a - b); const q = (p) => sorted[Math.floor(p * (sorted.length - 1))];
  const mean = L.reduce((a, b) => a + b, 0) / L.length; const rms = Math.sqrt(L.reduce((a, b) => a + (b - mean) ** 2, 0) / L.length);
  const edgeMean = edge.reduce((a, b) => a + b, 0) / edge.length;
  const clippedDark = L.filter((l) => l < 0.002).length / L.length, clippedLight = L.filter((l) => l > 0.98).length / L.length;
  return { width: c.width, height: c.height, p5: q(0.05), p50: q(0.5), p95: q(0.95), rms, edgeMean, clippedDark, clippedLight };
});
photo.rangeRatio = +((photo.p95 + 0.05) / (photo.p5 + 0.05)).toFixed(2);
photo.edgeVsWhite = +((1.05) / (photo.edgeMean + 0.05)).toFixed(2);
photo.edgeVsBlack = +((photo.edgeMean + 0.05) / 0.05).toFixed(2);
await ctx.close();

// Simulações de deficiência visual (Chrome DevTools: Emulation.setEmulatedVisionDeficiency)
for (const vision of ['deuteranopia', 'protanopia', 'tritanopia', 'achromatopsia', 'blurredVision']) {
  for (const [screen, nav] of [['home', go.home], ['step1error', go.step1error], ['step3error', go.step3error]]) {
    const c2 = await browser.newContext({ viewport: { width: 390, height: 844 } }); const p = await c2.newPage();
    const cdp = await c2.newCDPSession(p); await cdp.send('Emulation.setEmulatedVisionDeficiency', { type: vision });
    await p.goto(BASE); await nav(p); await p.waitForTimeout(200);
    await p.screenshot({ path: `${OUT}/${vision}-${screen}.png` });
    await c2.close();
  }
}
await browser.close();

const plain = (m) => [...m.values()].map((v) => ({ ...v, examples: [...v.examples].slice(0, 4), screens: [...v.screens] })).sort((a, b) => a.ratio - b.ratio);
const result = { text: plain(report.text), nontext: plain(report.nontext), focus, photo };
writeFileSync(`${OUT}/contrast.json`, JSON.stringify(result, null, 2));
const fails = [...result.text, ...result.nontext, ...focus].filter((r) => r.ratio < r.min);
console.log(`Pares de texto: ${result.text.length} | não textuais: ${result.nontext.length + focus.length} | abaixo do mínimo: ${fails.length}`);
for (const f of fails) console.log('FALHA', f.mode, f.kind || 'texto', f.fg, 'sobre', f.bg, f.ratio, '<', f.min, [...(f.examples || [])].join(' / '));
console.log('Menor texto:', result.text[0]); console.log('Menor não textual:', result.nontext[0]);
console.log('Foto:', photo);
