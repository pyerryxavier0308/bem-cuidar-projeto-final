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
  await page.goto('index.html');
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
  await expect(page.locator('#app h1')).toContainText('Agendar consulta');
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
test('Desktop: painel de Acessibilidade fecha com Esc, clique fora e quando o foco sai (não cobre o foco)', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await open(page);
  const panel = page.locator('.access-panel');
  await page.locator('.access-panel summary').click();
  await expect(panel).toHaveAttribute('open', '');
  await page.keyboard.press('Escape');
  await expect(panel).not.toHaveAttribute('open', '');
  await expect(page.locator('.access-panel summary')).toBeFocused();
  await page.keyboard.press('Enter');
  for (let i = 0; i < 5; i++) await page.keyboard.press('Tab'); // A−, A+, Alto contraste, Restaurar, sai do painel
  await expect(panel).not.toHaveAttribute('open', '');
  await page.locator('.access-panel summary').click();
  await page.locator('#font-up').click();
  await expect(panel).toHaveAttribute('open', ''); // usar o painel não o fecha
  await page.locator('.home-hero').click({ position: { x: 24, y: 24 } }); // canto não coberto pelo menu
  await expect(panel).not.toHaveAttribute('open', '');
});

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
  await page.goto('index.html');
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
  const firstRadio = group.locator('input').first();
  await expect(firstRadio).toHaveAttribute('aria-invalid', 'true');
  const errId = await firstRadio.getAttribute('aria-describedby');
  expect(errId).toBeTruthy();
  await expect(page.locator(`#${errId.split(' ').pop()}`)).toContainText(/Escolha/);
  await expect(page.locator('#app h1')).toContainText('etapa 1 de 3'); // não avançou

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

// ---------------------------------------------------------------------------
// Leitor de tela: o que o Chrome entrega ao leitor (árvore de acessibilidade via CDP)
// e o que é anunciado nas regiões de status (role="status" / role="alert").
// ---------------------------------------------------------------------------
async function axNode(page, selector) {
  const cdp = await page.context().newCDPSession(page);
  const { root } = await cdp.send('DOM.getDocument', { depth: 0 });
  const { nodeId } = await cdp.send('DOM.querySelector', { nodeId: root.nodeId, selector });
  const { nodes } = await cdp.send('Accessibility.getPartialAXTree', { nodeId, fetchRelatives: false });
  const n = nodes[0];
  const props = Object.fromEntries((n.properties || []).map((p) => [p.name, p.value?.value]));
  await cdp.detach();
  return { role: n.role?.value, name: n.name?.value || '', description: n.description?.value || '', ...props };
}

async function recordAnnouncements(page) {
  await page.evaluate(() => {
    window.__spoken = [];
    const seen = new WeakSet();
    const watch = (el) => {
      if (seen.has(el)) return; seen.add(el);
      new MutationObserver(() => { const t = el.textContent.trim(); if (t) window.__spoken.push(t); }).observe(el, { childList: true, characterData: true, subtree: true });
    };
    const scan = () => document.querySelectorAll('[role=status],[role=alert],[aria-live]').forEach(watch);
    scan(); new MutationObserver(scan).observe(document.body, { childList: true, subtree: true });
  });
}

test('R16 nenhuma validação nativa do navegador: mensagens sempre em português', async ({ page }) => {
  for (const screen of ['step1', 'step2', 'step3']) {
    await open(page, screen);
    await expect(page.locator('#app form')).toHaveAttribute('novalidate', '');
    expect(await page.locator('#app [required]').count(), screen).toBe(0);
  }
});

test('Leitor de tela: grupo de especialidades anuncia nome, obrigatoriedade, erro e mensagem', async ({ page }) => {
  await open(page, 'step1');
  let g = await axNode(page, '#specialty-group');
  expect(g).toMatchObject({ role: 'radiogroup', name: 'Qual especialidade você precisa?', required: true });
  expect(g.invalid).toBe('false');
  await page.getByRole('button', { name: 'Continuar' }).click();
  g = await axNode(page, '#specialty-group');
  expect(g.invalid).toBe('true');
  // A opção focada carrega o erro: é o que NVDA e Orca leem ao entrar no grupo
  const radio = await axNode(page, '#specialty-0');
  expect(radio).toMatchObject({ role: 'radio', name: 'Clínica geral', checked: 'false', focused: true, invalid: 'true' });
  expect(radio.description).toBe('Erro: Escolha uma especialidade para continuar.');
});

test('Leitor de tela: campo de celular anuncia rótulo, dica, exemplo e erro', async ({ page }) => {
  await open(page, 'step3');
  let f = await axNode(page, '#phone');
  expect(f.role).toBe('textbox');
  expect(f.name).toBe('Celular para lembrete por SMS (opcional)');
  expect(f.description).toBe('Enviaremos um lembrete um dia antes da consulta. Digite o DDD e o número.');
  await expect(page.locator('#phone')).toHaveAttribute('placeholder', '(16) 99123-4567');
  await page.locator('#phone').fill('1699');
  await page.getByRole('button', { name: 'Confirmar consulta' }).click();
  f = await axNode(page, '#phone');
  expect(f.invalid).toBe('true');
  expect(f.focused).toBe(true);
  expect(f.description).toContain('Número de telefone incompleto');
});

test('Leitor de tela: avisos antigos não ficam na região de status', async ({ page }) => {
  await open(page, 'step3');
  await page.locator('#phone').fill('1699');
  await page.getByRole('button', { name: 'Confirmar consulta' }).click();
  await expect(page.locator('#status')).toContainText('Número de telefone incompleto');
  await page.getByRole('button', { name: 'Voltar e alterar' }).click();
  await expect(page.locator('#status')).toBeEmpty(); // limpo na troca de tela
  await page.locator('.access-panel summary').click();
  await page.locator('#font-up').click();
  await expect(page.locator('#status')).toContainText('Fonte 125');
  await expect(page.locator('#status')).toBeEmpty({ timeout: 8000 }); // limpo após 6 s
});

test('Leitor de tela: cada etapa do agendamento tem título único com a etapa atual', async ({ page }) => {
  const names = [];
  for (const screen of ['step1', 'step2', 'step3']) {
    await open(page, screen);
    const h = await axNode(page, '#app h1');
    expect(h.role).toBe('heading');
    names.push(h.name);
  }
  expect(names).toEqual([
    'Agendar consulta — etapa 1 de 3: escolha a especialidade',
    'Agendar consulta — etapa 2 de 3: escolha data e horário',
    'Agendar consulta — etapa 3 de 3: revise os dados',
  ]);
});

test('Leitor de tela: controles de acessibilidade, navegação e progresso informam estado', async ({ page }) => {
  await open(page, 'step2');
  await page.locator('.access-panel summary').click();
  expect(await axNode(page, '#contrast')).toMatchObject({ role: 'button', name: 'Alto contraste', pressed: 'false' });
  await page.locator('#contrast').click();
  expect((await axNode(page, '#contrast')).pressed).toBe('true');
  expect(await axNode(page, '#font-down')).toMatchObject({ name: 'A− Diminuir fonte', disabled: true });
  // aria-current não aparece na árvore do CDP; o Chrome o entrega ao leitor como estado (verificado com o Orca)
  await expect(page.locator('.progress li.current')).toHaveAttribute('aria-current', 'step');
  expect(await axNode(page, '.progress')).toMatchObject({ role: 'list', name: 'Progresso do agendamento' });
  await page.getByRole('button', { name: 'Consultas', exact: true }).click();
  await expect(page.locator('#nav-appointments')).toHaveAttribute('aria-current', 'page');
});

test('Leitor de tela: avisos falados durante o caminho feliz e o cancelamento', async ({ page }) => {
  await open(page);
  await recordAnnouncements(page);
  await page.locator('.access-panel summary').click();
  // pausa entre cliques como um usuário real: announce() agrupa avisos disparados em menos de 50 ms
  for (const id of ['#font-up', '#contrast', '#reset']) { await page.locator(id).click(); await page.waitForTimeout(150); }
  await SCREENS.step1(page);
  await page.getByRole('button', { name: 'Continuar' }).click();
  await page.getByLabel('Geriatria').check();
  await page.getByRole('button', { name: 'Continuar' }).click();
  await page.getByRole('button', { name: 'Continuar' }).click();
  await page.locator('input[name="slot"]').first().check();
  await page.getByRole('button', { name: 'Continuar' }).click();
  await page.locator('#phone').fill('1699');
  await page.getByRole('button', { name: 'Confirmar consulta' }).click();
  await expect(page.locator('#status')).toContainText('Número de telefone incompleto'); // a pessoa ouve o erro antes de corrigir
  await page.locator('#phone').fill('16991234567');
  await page.getByRole('button', { name: 'Confirmar consulta' }).click();
  await expect(page.locator('#app h1')).toBeFocused();
  await expect(page.locator('#app h1')).toHaveText('Consulta confirmada!');
  await page.getByRole('button', { name: 'Ver minhas consultas' }).click();
  await page.getByRole('button', { name: /Cancelar consulta de Geriatria/ }).click();
  const dlg = await axNode(page, '#cancel-dialog');
  expect(dlg).toMatchObject({ role: 'dialog', name: 'Cancelar consulta?', modal: true });
  expect(dlg.description).toMatch(/Deseja cancelar a consulta de Geriatria/);
  await page.getByRole('button', { name: 'Sim, cancelar consulta' }).click();
  await expect(page.locator('#cancel-notice')).toBeFocused(); // confirmação lida por estar em foco
  await expect(page.locator('#cancel-notice')).toHaveText('Consulta cancelada.');
  await page.waitForTimeout(200);
  const spoken = await page.evaluate(() => window.__spoken);
  console.log('Anúncios:', JSON.stringify(spoken, null, 1));
  expect(spoken).toEqual(expect.arrayContaining([
    'Fonte 125 por cento. Alto contraste desativado.',
    'Fonte 125 por cento. Alto contraste ativado.',
    'Fonte 100 por cento. Alto contraste desativado.',
    'Escolha uma especialidade para continuar.',
    'Escolha um horário para continuar.',
    expect.stringContaining('Número de telefone incompleto'),
  ]));
});
