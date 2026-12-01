// Mede o contraste real (pixels) do anel dos botões de rádio nativos e de outros controles desenhados pelo navegador.
import { chromium } from '@playwright/test';
const browser = await chromium.launch({ channel: 'chrome' });
const out = [];
for (const mode of ['padrão', 'alto contraste']) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
  const p = await ctx.newPage();
  await p.goto('http://127.0.0.1:8765/index.html');
  if (mode === 'alto contraste') { await p.locator('.access-panel summary').click(); await p.locator('#contrast').click(); await p.locator('.access-panel summary').click(); }
  await p.getByRole('button', { name: /Agendar consulta/ }).first().click();
  await p.getByRole('button', { name: 'Começar agendamento' }).click();
  await p.getByLabel('Cardiologia').check();
  for (const [state, sel] of [['desmarcado', '#specialty-0'], ['marcado', '#specialty-1']]) {
    const box = await p.locator(sel).boundingBox();
    const png = await p.screenshot({ clip: { x: box.x - 3, y: box.y - 3, width: box.width + 6, height: box.height + 6 } });
    const r = await p.evaluate(async (b64) => {
      const img = new Image(); img.src = 'data:image/png;base64,' + b64; await img.decode();
      const c = document.createElement('canvas'); c.width = img.width; c.height = img.height; const g = c.getContext('2d'); g.drawImage(img, 0, 0);
      const d = g.getImageData(0, 0, c.width, c.height).data;
      const lin = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
      const L = (i) => 0.2126 * lin(d[i]) + 0.7152 * lin(d[i + 1]) + 0.0722 * lin(d[i + 2]);
      const bg = L(0); let ext = bg, extHex = '';
      for (let i = 0; i < d.length; i += 4) { const l = L(i); if (Math.abs(l - bg) > Math.abs(ext - bg)) { ext = l; extHex = '#' + [d[i], d[i + 1], d[i + 2]].map((v) => v.toString(16).padStart(2, '0')).join('').toUpperCase(); } }
      const bgHex = '#' + [d[0], d[1], d[2]].map((v) => v.toString(16).padStart(2, '0')).join('').toUpperCase();
      return { bg: bgHex, ring: extHex, ratio: +((Math.max(bg, ext) + 0.05) / (Math.min(bg, ext) + 0.05)).toFixed(2) };
    }, png.toString('base64'));
    out.push({ mode, state, ...r });
  }
  await ctx.close();
}
await browser.close();
console.table(out);
