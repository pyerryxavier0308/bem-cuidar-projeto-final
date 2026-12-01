// Percorre o caminho feliz com o Orca (leitor de tela real) ativo.
// O Orca roda à parte com --debug-file; o que ele fala fica no log como "SPEECH OUTPUT".
// Os horários de cada passo são gravados aqui e cruzados com o log por transcript.py.
// Execute via orca-isolated.sh, nunca direto na sessão gráfica do usuário.
import { chromium } from '@playwright/test';
import { writeFileSync } from 'node:fs';
const marks = [];
const mark = (label) => { marks.push({ t: Date.now(), label }); console.log(`[${new Date().toISOString().slice(11, 23)}] PASSO: ${label}`); };
const pause = (ms = 1500) => new Promise((r) => setTimeout(r, ms));
const browser = await chromium.launch({
  channel: 'chrome', headless: false,
  args: ['--force-renderer-accessibility', '--lang=pt-BR', '--window-size=900,900', '--disable-features=Translate', '--no-first-run', '--start-maximized'],
  env: { ...process.env, ACCESSIBILITY_ENABLED: '1', GNOME_ACCESSIBILITY: '1' },
});
const ctx = await browser.newContext({ locale: 'pt-BR', viewport: null });
const p = await ctx.newPage();
await p.goto('http://127.0.0.1:8765/index.html');
await p.evaluate(() => localStorage.clear()); await p.reload();
await p.bringToFront(); await pause(3000);
const key = async (k, label) => { mark(label || k); await p.keyboard.press(k); await pause(); };
const tabTo = async (re, label) => { for (let i = 0; i < 30; i++) { await p.keyboard.press('Tab'); await pause(400); const t = await p.evaluate(() => { const e = document.activeElement; return `${e.getAttribute('aria-label') || ''} ${e.textContent || ''} ${e.id} ${e.value || ''}`; }); if (re.test(t)) { mark(label); await pause(1500); return; } } throw new Error('não achou ' + re); };
await tabTo(/Acessibilidade/, 'Tab até Acessibilidade'); await key('Enter', 'Enter abre o painel');
await tabTo(/A\+/, 'Tab até A+'); await key('Enter', 'Enter em A+ (aviso de fonte)');
await tabTo(/Alto contraste/, 'Tab até Alto contraste'); await key('Space', 'Espaço liga o alto contraste');
await key('Space', 'Espaço desliga o alto contraste');
await tabTo(/Agendar consulta/, 'Tab até Agendar consulta'); await key('Enter', 'Enter: tela de introdução');
await tabTo(/Começar agendamento/, 'Tab até Começar'); await key('Enter', 'Enter: etapa 1');
await tabTo(/Continuar/, 'Tab até Continuar sem escolher'); await key('Enter', 'Enter: erro da etapa 1');
await key('ArrowDown', 'Seta para baixo: Cardiologia'); await key('ArrowDown', 'Seta para baixo: Geriatria');
await tabTo(/Continuar/, 'Tab até Continuar'); await key('Enter', 'Enter: etapa 2');
await tabTo(/Continuar/, 'Tab até Continuar sem horário'); await key('Enter', 'Enter: erro da etapa 2');
await key('ArrowRight', 'Seta para a direita: 10:00');
await tabTo(/Continuar/, 'Tab até Continuar'); await key('Enter', 'Enter: etapa 3');
await tabTo(/phone/, 'Tab até o campo Celular'); mark('Digita 1699'); await p.keyboard.type('1699', { delay: 120 }); await pause();
await tabTo(/Confirmar consulta/, 'Tab até Confirmar'); await key('Enter', 'Enter: erro do telefone');
mark('Digita o resto do número'); await p.keyboard.type('1234567', { delay: 120 }); await pause();
await tabTo(/Confirmar consulta/, 'Tab até Confirmar'); await key('Enter', 'Enter: consulta confirmada');
await tabTo(/Ver minhas consultas/, 'Tab até Ver minhas consultas'); await key('Enter', 'Enter: Minhas consultas');
await tabTo(/Cancelar consulta de Geriatria/, 'Tab até Cancelar consulta'); await key('Enter', 'Enter: abre o diálogo');
await key('Escape', 'Esc fecha o diálogo');
await key('Enter', 'Enter abre o diálogo de novo'); await key('Tab', 'Tab até Sim, cancelar'); await key('Enter', 'Enter: consulta cancelada');
await pause(5000);
await browser.close();
writeFileSync(process.argv[2], JSON.stringify(marks));
