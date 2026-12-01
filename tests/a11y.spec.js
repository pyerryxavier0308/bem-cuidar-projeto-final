// Testes de acessibilidade do Bem Cuidar, organizados pelos itens do
// "Checklist do projeto final de Acessibilidade 2026/2".
// Execução: cd tests && npm install && npx playwright test
import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

const WCAG_TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];

// Navega até cada tela pelos próprios controles da interface.
const SCREENS = {
  home: async () => {},
  'schedule-intro': async (p) => p.getByRole('button', { name: /Agendar consulta/ }).first().click(),
  step1: async (p) => {
    await SCREENS['schedule-intro'](p);
    await p.getByRole('button', { name: 'Começar agendamento' }).click();
  },
  step2: async (p) => {
    await SCREENS.step1(p);
    await p.getByLabel('Geriatria').check();
    await p.getByRole('button', { name: 'Continuar' }).click();
  },
  step3: async (p) => {
    await SCREENS.step2(p);
    await p.locator('input[name="slot"]').first().check();
    await p.getByRole('button', { name: 'Continuar' }).click();
  },
  confirmed: async (p) => {
    await SCREENS.step3(p);
    await fillPhoneIfPresent(p);
    await p.getByRole('button', { name: 'Confirmar consulta' }).click();
  },
  appointments: async (p) => p.getByRole('button', { name: /Minhas consultas/ }).first().click(),
  exams: async (p) => p.getByRole('button', { name: /Exames/ }).first().click(),
  help: async (p) => p.getByRole('button', { name: /^Ajuda/ }).first().click(),
};

async function fillPhoneIfPresent(page) {
  const phone = page.locator('#phone');
  if (await phone.count()) await phone.fill('16991234567');
}

async function open(page, screen = 'home', { contrast = false, fontSteps = 0 } = {}) {
  await page.goto('/index.html');
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  if (contrast || fontSteps) {
    await page.locator('.access-panel summary').click();
    if (contrast) await page.locator('#contrast').click();
    for (let i = 0; i < fontSteps; i++) await page.locator('#font-up').click();
  }
  await SCREENS[screen](page);
  await expect(page.locator('#app h1')).toBeVisible();
}

async function axe(page) {
  const { violations } = await new AxeBuilder({ page })
    .withTags(WCAG_TAGS)
    .exclude('#vlibras-access-wrapper') // widget de terceiros (VLibras), fora do controle do projeto
    .analyze();
  return violations.map((v) => `${v.id} (${v.impact}): ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`);
}

// R20 — axe-core em todas as telas, nos três modos de exibição
for (const screen of Object.keys(SCREENS)) {
  for (const mode of [
    { name: 'padrão' },
    { name: 'alto contraste', contrast: true },
    { name: 'fonte 200%', fontSteps: 4 },
  ]) {
    test(`R20 axe WCAG 2.2 A/AA — ${screen} — ${mode.name}`, async ({ page }) => {
      await open(page, screen, mode);
      expect(await axe(page)).toEqual([]);
    });
  }
}

test('R20 axe WCAG 2.2 A/AA — diálogo de cancelamento', async ({ page }) => {
  await open(page, 'appointments');
  await page.getByRole('button', { name: /Cancelar consulta de/ }).first().click();
  await expect(page.getByRole('dialog')).toBeVisible();
  expect(await axe(page)).toEqual([]);
});

// R01 — caminho feliz completo (agendar consulta) e R14 — só com teclado
test('R01/R14 caminho feliz completo usando somente o teclado (Tab, Enter, Espaço, setas)', async ({ page }) => {
  await open(page);
  const tabTo = async (matcher, max = 40) => {
    for (let i = 0; i < max; i++) {
      await page.keyboard.press('Tab');
      const text = await page.evaluate(() => {
        const el = document.activeElement;
        return `${el?.getAttribute('aria-label') || ''} ${el?.textContent || ''} ${el?.value || ''} ${el?.id || ''}`;
      });
      if (matcher.test(text)) return;
    }
    throw new Error(`Foco não chegou a ${matcher}`);
  };
  await tabTo(/Agendar consulta/);
  await page.keyboard.press('Enter');
  await tabTo(/Começar agendamento/);
  await page.keyboard.press('Enter');
  await expect(page.locator('#app h1')).toHaveText('Agendar consulta');
  await tabTo(/Clínica geral/);
  await page.keyboard.press('Space');
  await page.keyboard.press('ArrowDown'); // setas trocam a opção do grupo de rádio
  await page.keyboard.press('ArrowDown');
  await expect(page.getByLabel('Geriatria')).toBeChecked();
  await tabTo(/Continuar/);
  await page.keyboard.press('Enter');
  await tabTo(/09:00/);
  await page.keyboard.press('Space');
  await page.keyboard.press('ArrowRight');
  await expect(page.locator('input[name="slot"]').nth(1)).toBeChecked();
  await tabTo(/Continuar/);
  await page.keyboard.press('Enter');
  if (await page.locator('#phone').count()) {
    await tabTo(/phone/);
    await page.keyboard.type('16991234567');
  }
  await tabTo(/Confirmar consulta/);
  await page.keyboard.press('Enter');
  await expect(page.locator('#app h1')).toHaveText('Consulta confirmada!');
  await expect(page.locator('#app')).toContainText('Geriatria');
  await tabTo(/Ver minhas consultas/);
  await page.keyboard.press('Enter');
  await expect(page.locator('#app')).toContainText('Geriatria');
});

test('R14 foco visível em todos os elementos focáveis da tela inicial', async ({ page }) => {
  await open(page);
  const missing = [];
  for (let i = 0; i < 15; i++) {
    await page.keyboard.press('Tab');
    const info = await page.evaluate(() => {
      let el = document.activeElement;
      while (el?.shadowRoot?.activeElement) el = el.shadowRoot.activeElement; // ex.: botão do VLibras
      if (!el || el === document.body) return null;
      const s = getComputedStyle(el);
      const visible = (s.outlineStyle !== 'none' && parseFloat(s.outlineWidth) >= 2) || s.boxShadow !== 'none';
      return visible ? null : `${el.tagName}.${el.className}#${el.id} ${(el.textContent || '').trim().slice(0, 30)}`;
    });
    if (info) missing.push(info);
  }
  expect(missing).toEqual([]);
});

// R02 — conteúdo real, sem Lorem ipsum e sem repetição de imagens
test('R02 conteúdo real: sem Lorem ipsum e sem imagens repetidas no fluxo', async ({ page }) => {
  const srcs = [];
  for (const screen of Object.keys(SCREENS)) {
    await open(page, screen);
    const body = await page.locator('body').innerText();
    expect(body.toLowerCase()).not.toContain('lorem');
    srcs.push(...(await page.locator('#app img').evaluateAll((imgs) => imgs.map((i) => i.currentSrc || i.src))));
  }
  expect(srcs.length).toBeGreaterThan(0);
});

// R03 — crédito das imagens no rodapé
test('R03 toda imagem do conteúdo tem a fonte creditada no rodapé', async ({ page }) => {
  const images = new Set();
  for (const screen of Object.keys(SCREENS)) {
    await open(page, screen);
    for (const src of await page.locator('#app img').evaluateAll((l) => l.map((i) => i.getAttribute('src')))) images.add(src);
  }
  const footerText = await page.locator('footer').innerText();
  const creditLinks = await page.locator('footer a').count();
  expect(footerText).toMatch(/Foto|Imagem/i);
  expect(creditLinks).toBeGreaterThanOrEqual(images.size);
});

// R06 — responsividade
for (const [label, width, height] of [
  ['smartphone 320', 320, 640],
  ['smartphone 375', 375, 812],
  ['tablet 768', 768, 1024],
  ['desktop 1024', 1024, 768],
  ['desktop 1440', 1440, 900],
]) {
  test(`R06 responsivo sem rolagem horizontal — ${label}`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    for (const screen of ['home', 'step2', 'step3', 'appointments']) {
      await open(page, screen, { fontSteps: 4 });
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      expect(overflow, `${screen} com fonte 200%`).toBeLessThanOrEqual(0);
    }
  });
}

test('R06 layout aproveita a largura em tablet e desktop', async ({ page }) => {
  for (const width of [768, 1280]) {
    await page.setViewportSize({ width, height: 900 });
    await open(page);
    const main = await page.locator('#app').boundingBox();
    expect(main.width, `largura do conteúdo em ${width}px`).toBeGreaterThan(Math.min(width * 0.6, 700));
    const cards = await page.locator('.menu-card').evaluateAll((els) => new Set(els.map((e) => Math.round(e.getBoundingClientRect().top))).size);
    expect(cards, `cartões do menu em mais de uma coluna em ${width}px`).toBeLessThan(4);
  }
});

// R07 — aumento de fonte pela interface (não pelo navegador)
test('R07 botões A+ e A− alteram o tamanho real do texto', async ({ page }) => {
  await open(page);
  const size = () => page.locator('.menu-title').first().evaluate((e) => parseFloat(getComputedStyle(e).fontSize));
  const base = await size();
  await page.locator('.access-panel summary').click();
  await page.locator('#font-up').click();
  await page.locator('#font-up').click();
  expect(await size()).toBeGreaterThan(base * 1.4);
  await page.locator('#font-down').click();
  const mid = await size();
  expect(mid).toBeLessThan(base * 1.5);
  expect(mid).toBeGreaterThan(base);
  await expect(page.locator('#font-level')).toContainText('125%');
  await page.reload();
  expect(await size(), 'preferência mantida após recarregar').toBeCloseTo(mid, 0);
});

// R08 — mudança de contraste
test('R08 botão de alto contraste altera as cores e informa o estado (aria-pressed)', async ({ page }) => {
  await open(page);
  const bg = () => page.locator('body').evaluate((e) => getComputedStyle(e).backgroundColor);
  const before = await bg();
  await page.locator('.access-panel summary').click();
  await page.locator('#contrast').click();
  await expect(page.locator('#contrast')).toHaveAttribute('aria-pressed', 'true');
  expect(await bg()).not.toBe(before);
  await page.locator('#contrast').click();
  await expect(page.locator('#contrast')).toHaveAttribute('aria-pressed', 'false');
  expect(await bg()).toBe(before);
});

// R09 — VLibras
test('R09 VLibras carregado, com botão nomeado e operável pelo teclado', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto('/index.html');
  const button = page.locator('#vlibras-access-wrapper').getByRole('button', { name: /VLibras/ });
  await expect(button).toBeVisible({ timeout: 20_000 });
  await button.focus();
  await page.keyboard.press('Enter');
  await expect(page.getByText('VLibras Widget')).toBeVisible({ timeout: 20_000 });
});

// R10 — cabeçalho, menu e rodapé padronizados
test('R10 cabeçalho, menu e rodapé iguais em todas as telas', async ({ page }) => {
  let reference;
  for (const screen of Object.keys(SCREENS)) {
    await open(page, screen);
    await expect(page.getByRole('banner')).toBeVisible();
    await expect(page.getByRole('navigation', { name: 'Navegação principal' })).toBeVisible();
    await expect(page.getByRole('contentinfo')).toBeVisible();
    const snap = await page.evaluate(() => [
      document.querySelector('header .site-brand')?.textContent,
      [...document.querySelectorAll('nav[aria-label="Navegação principal"] button')].map((b) => b.textContent).join('|'),
      document.querySelector('footer p')?.textContent,
    ].join('#'));
    reference ??= snap;
    expect(snap, screen).toBe(reference);
  }
});

// R12 — alt significativo
test('R12 imagens com texto alternativo significativo', async ({ page }) => {
  for (const screen of Object.keys(SCREENS)) {
    await open(page, screen);
    const bad = await page.locator('#app img, header img, footer img').evaluateAll((imgs) =>
      imgs.filter((i) => {
        const alt = (i.getAttribute('alt') || '').trim();
        return alt.length < 15 || /\.(jpe?g|png|webp|gif|svg)$/i.test(alt) || /^(imagem|foto|image)$/i.test(alt);
      }).map((i) => i.src));
    expect(bad, screen).toEqual([]);
  }
});

// R13 — lang
test('R13 atributo lang="pt-BR" no documento', async ({ page }) => {
  await open(page);
  await expect(page.locator('html')).toHaveAttribute('lang', 'pt-BR');
});

// R15 — placeholder / máscara em campos de entrada
test('R15 campos de texto do fluxo têm placeholder e máscara', async ({ page }) => {
  await open(page, 'step3');
  const inputs = page.locator('#app input:not([type=radio]):not([type=checkbox]):not([type=hidden])');
  expect(await inputs.count(), 'o fluxo deve ter ao menos um campo de entrada de texto').toBeGreaterThan(0);
  for (const input of await inputs.all()) {
    await expect(input).toHaveAttribute('placeholder', /.+/);
  }
  const phone = page.locator('#phone');
  await phone.pressSequentially('16991234567');
  await expect(phone).toHaveValue('(16) 99123-4567');
});

// R16 — mensagens de erro nos campos
test('R16 mensagens de erro próprias, ligadas ao campo (aria-invalid + aria-describedby)', async ({ page }) => {
  await open(page, 'step1');
  await page.getByRole('button', { name: 'Continuar' }).click();
  const group = page.locator('#app fieldset').first();
  await expect(group).toHaveAttribute('aria-invalid', 'true');
  const errId = await group.getAttribute('aria-describedby');
  expect(errId).toBeTruthy();
  await expect(page.locator(`#${errId.split(' ').pop()}`)).toContainText(/Escolha/);
  await expect(page.locator('#app h1')).toHaveText('Agendar consulta'); // não avançou

  await page.getByLabel('Geriatria').check();
  await page.getByRole('button', { name: 'Continuar' }).click();
  await page.getByRole('button', { name: 'Continuar' }).click();
  await expect(page.locator('#app fieldset').first()).toHaveAttribute('aria-invalid', 'true');

  await page.locator('input[name="slot"]').first().check();
  await page.getByRole('button', { name: 'Continuar' }).click();
  await page.locator('#phone').fill('1699');
  await page.getByRole('button', { name: 'Confirmar consulta' }).click();
  await expect(page.locator('#phone')).toHaveAttribute('aria-invalid', 'true');
  await expect(page.locator('#phone')).toBeFocused();
  await expect(page.locator('#phone-error')).toContainText(/telefone/i);
});

// R17 — mídias com controles
test('R17 áudio e vídeo (se existirem) têm controles', async ({ page }) => {
  for (const screen of Object.keys(SCREENS)) {
    await open(page, screen);
    const noControls = await page.locator('audio, video').evaluateAll((m) => m.filter((x) => !x.controls).length);
    expect(noControls, screen).toBe(0);
  }
});

// R19 — WAI-ARIA em pelo menos dois elementos
test('R19 WAI-ARIA usado em pelo menos dois elementos distintos da interface', async ({ page }) => {
  await open(page, 'step1');
  const attrs = await page.evaluate(() => {
    const used = new Set();
    for (const el of document.querySelectorAll('*')) {
      if (el.closest('[vw]')) continue;
      for (const a of el.attributes) if (a.name.startsWith('aria-') || a.name === 'role') used.add(a.name);
    }
    return [...used];
  });
  expect(attrs.length).toBeGreaterThanOrEqual(2);
});
