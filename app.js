'use strict';
const app = document.getElementById('app');
const icons = {
  heart: `<svg aria-hidden="true" focusable="false" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M12 21s-7-4.35-7-10a4 4 0 0 1 7-2.4A4 4 0 0 1 19 11c0 5.65-7 10-7 10Z"/><path d="M9 12h2l1-2 1.5 4L15 12h2"/></svg>`,
  calendar: `<svg aria-hidden="true" focusable="false" width="25" height="25" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="4" y="5" width="16" height="15" rx="2"/><path d="M8 3v4M16 3v4M4 10h16M12 13v4M10 15h4"/></svg>`,
  clipboard: `<svg aria-hidden="true" focusable="false" width="25" height="25" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="5" y="5" width="14" height="16" rx="2"/><path d="M9 5V3h6v2M8 11h8M8 15h8"/></svg>`,
  flask: `<svg aria-hidden="true" focusable="false" width="25" height="25" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M9 3h6M10 3v6l-5 9a2 2 0 0 0 1.8 3h10.4A2 2 0 0 0 19 18l-5-9V3"/><path d="M8 15h8"/></svg>`,
  help: `<svg aria-hidden="true" focusable="false" width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="12" cy="12" r="9"/><path d="M9.7 9a2.5 2.5 0 1 1 3.5 2.3c-.8.4-1.2.9-1.2 1.7v.5M12 17h.01"/></svg>`,
  back: `<svg aria-hidden="true" focusable="false" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="m15 18-6-6 6-6"/></svg>`,
  check: `<svg aria-hidden="true" focusable="false" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3"><path d="m5 12 4 4L19 6"/></svg>`
};

const doctors = {
  'Clínica geral': 'Dr. Arnaldo Silva',
  'Cardiologia': 'Dra. Helena Costa',
  'Geriatria': 'Dra. Beatriz Lima',
  'Oftalmologia': 'Dr. Paulo Mendes'
};
const dateOffset = (days) => {
  const d = new Date(); d.setDate(d.getDate() + days);
  return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
};
const formatDate = (date) => new Intl.DateTimeFormat('pt-BR', {day:'numeric', month:'long', year:'numeric'}).format(new Date(date+'T12:00:00'));
const slots = [
  {date:dateOffset(2), times:['09:00','10:00','11:00']},
  {date:dateOffset(3), times:['14:00','15:00']}
];
const read = (key, fallback) => { try { return JSON.parse(localStorage.getItem(key)) ?? fallback; } catch { return fallback; } };
const write = (key, value) => { try { localStorage.setItem(key, JSON.stringify(value)); } catch {} };
const initialAppointments = [{id:1, specialty:'Cardiologia', doctor:doctors.Cardiologia, date:dateOffset(10), time:'10:30'}];
const savedAppointments = read('bem-cuidar-appointments-v2', initialAppointments);
const state = {screen:'home', specialty:'', selectedSlot:'', appointments:Array.isArray(savedAppointments)?savedAppointments:initialAppointments, confirmed:null, returnFromHelp:'home'};
const settings = read('bem-cuidar-access-v2', {});
let scale = Number.isFinite(settings?.scale) ? Math.max(100, Math.min(200, settings.scale)) : 100;
let contrast = settings?.contrast === true;
const escape = (value) => String(value).replace(/[&<>"']/g, c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
// Região de status (role="status"): o aviso é limpo depois de 6 s e a cada troca de tela,
// para o leitor de tela nunca repetir um aviso antigo (ex.: ao fechar um diálogo modal).
let statusTimer, statusClearTimer;
function clearStatus() {
  clearTimeout(statusTimer); clearTimeout(statusClearTimer);
  document.getElementById('status').textContent='';
}
function announce(message) {
  clearStatus();
  statusTimer=setTimeout(()=>{
    document.getElementById('status').textContent=message;
    statusClearTimer=setTimeout(clearStatus,6000);
  },50);
}
function applySettings(notify=false) {
  document.documentElement.style.fontSize=scale+'%';
  document.documentElement.classList.toggle('high-contrast',contrast);
  document.getElementById('contrast').setAttribute('aria-pressed',String(contrast));
  document.getElementById('font-level').textContent=`Tamanho da fonte: ${scale}%`;
  document.getElementById('font-down').setAttribute('aria-disabled',String(scale===100));
  document.getElementById('font-up').setAttribute('aria-disabled',String(scale===200));
  write('bem-cuidar-access-v2',{scale,contrast});
  if(notify) announce(`Fonte ${scale} por cento. Alto contraste ${contrast?'ativado':'desativado'}.`);
}
document.getElementById('font-down').addEventListener('click',()=>{scale=Math.max(100,scale-25);applySettings(true);});
document.getElementById('font-up').addEventListener('click',()=>{scale=Math.min(200,scale+25);applySettings(true);});
document.getElementById('contrast').addEventListener('click',()=>{contrast=!contrast;applySettings(true);});
document.getElementById('reset').addEventListener('click',()=>{scale=100;contrast=false;applySettings(true);});
function go(screen) {
  if(screen==='help' && state.screen!=='help') state.returnFromHelp=state.screen;
  clearStatus(); state.screen=screen; render(); window.scrollTo(0,0);
  app.querySelector('h1')?.focus({preventScroll:true});
}
function heading(title, back='home', srExtra='') {
  const extra=srExtra?`<span class="sr-only"> — ${srExtra}</span>`:'';
  return `<div class="topbar"><button class="back-btn" type="button" data-nav="${back}">${icons.back}<span>Voltar</span></button><h1 tabindex="-1">${title}${extra}</h1></div>`;
}
function flowHead(step, text, back) {
  return `${heading('Agendar consulta',back,`etapa ${step} de 3: ${text.toLowerCase()}`)}<div class="flow-head"><p class="step-label" id="step-description">Etapa ${step} de 3 — ${text}</p><ol class="progress" aria-label="Progresso do agendamento">${['Especialidade','Data e horário','Revisão'].map((label,i)=>`<li ${i+1===step?'aria-current="step"':''} class="${i+1<=step?'on':''} ${i+1===step?'current':''}"><span class="sr-only">${label}${i+1<step?' — concluída':''}</span></li>`).join('')}</ol></div>`;
}
function menu(icon,color,title,sub,target) {
  return `<button class="menu-card" type="button" data-nav="${target}"><span class="menu-icon ${color}">${icon}</span><span class="menu-copy"><span class="menu-title">${title}</span><span class="menu-sub">${sub}</span></span><span class="chevron" aria-hidden="true">›</span></button>`;
}
function renderHome() {
  return `<div class="home-hero"><p class="hello">Olá, Maria</p><h1 tabindex="-1">Como podemos ajudar?</h1></div><div class="content"><p class="section-label">Escolha uma opção</p>
    ${menu(icons.calendar,'green','Agendar consulta','Escolha a especialidade e o horário','schedule-intro')}
    ${menu(icons.clipboard,'blue','Minhas consultas','Veja seus próximos horários','appointments')}
    ${menu(icons.flask,'yellow','Exames','Consulte pedidos e resultados','exams')}
    ${menu(icons.help,'purple','Ajuda','Encontre orientações','help')}
  </div>`;
}
function renderIntro() {
  return `${heading('Agendar consulta')}<div class="center-screen"><figure class="intro-photo"><img src="assets/recepcao-consultorio.jpg" alt="Uma senhora de cabelos grisalhos, sorrindo, mostra um formulário à recepcionista de um consultório médico" width="960" height="640"><figcaption>Atendimento na recepção de um consultório — imagem ilustrativa.</figcaption></figure><p>Vamos encontrar um bom horário para você. O agendamento tem três etapas.</p><button class="primary-btn" type="button" data-start>Começar agendamento</button></div>`;
}
// Grupo de opções (rádio) com mensagem de erro própria.
// role="radiogroup" + aria-required informam ao leitor de tela que a escolha é obrigatória.
// Cada opção aponta para a mensagem de erro (aria-describedby): o leitor a lê ao focar a opção.
function radioGroup(id, legend, inner) {
  return `<fieldset id="${id}" role="radiogroup" aria-required="true"><legend>${legend}</legend>${inner}<p id="${id}-error" class="field-error"></p></fieldset>`;
}
function renderStep1() {
  const options=`<div class="option-list">${Object.keys(doctors).map((c,i)=>`<label class="choice"><input type="radio" name="specialty" value="${escape(c)}" id="specialty-${i}" aria-describedby="specialty-group-error" ${state.specialty===c?'checked':''}><span>${c}</span></label>`).join('')}</div>`;
  return `${flowHead(1,'Escolha a especialidade','schedule-intro')}<form id="specialty-form" class="content" novalidate>${radioGroup('specialty-group','Qual especialidade você precisa?',options)}<div class="bottom-action"><button class="primary-btn" type="submit">Continuar</button></div></form>`;
}
function renderStep2() {
  const times=slots.map(({date,times})=>`<div class="date-title">${formatDate(date)}</div><div class="time-row">${times.map(t=>{const value=date+'|'+t;return `<label class="time-choice"><input type="radio" name="slot" value="${value}" aria-describedby="slot-group-error" ${state.selectedSlot===value?'checked':''}><span>${t}<span class="sr-only"> — ${formatDate(date)}</span></span></label>`;}).join('')}</div>`).join('');
  return `${flowHead(2,'Escolha data e horário','step1')}<form id="slot-form" class="content" novalidate><div class="slot-layout"><div><div class="summary-soft"><span class="small">Especialidade escolhida</span><br><strong>${escape(state.specialty)}</strong></div><div class="doctor-card"><strong>${escape(doctors[state.specialty])}</strong><div class="sub">Especialidade: ${escape(state.specialty)}</div></div></div>${radioGroup('slot-group','Escolha um horário disponível',times)}</div><div class="bottom-action"><button class="primary-btn" type="submit">Continuar</button></div></form>`;
}
function selectedAppointment() {
  const [date,time]=state.selectedSlot.split('|');
  return {specialty:state.specialty,doctor:doctors[state.specialty],date,time};
}
function reviewCard(a) {
  const rows=[['Especialidade',a.specialty],['Médico',a.doctor],['Data',formatDate(a.date)],['Horário',a.time]];
  if(a.phone) rows.push(['Lembrete por SMS',a.phone]);
  return `<dl class="review-card">${rows.map(([label,value])=>`<div class="review-row"><dt class="label">${label}</dt><dd><strong>${escape(value)}</strong></dd></div>`).join('')}</dl>`;
}
// Máscara de celular brasileiro: (16) 99123-4567
const phoneDigits=(v)=>v.replace(/\D/g,'').slice(0,11);
function maskPhone(value) {
  const d=phoneDigits(value);
  if(d.length===0) return '';
  if(d.length<=2) return `(${d}`;
  if(d.length<=7) return `(${d.slice(0,2)}) ${d.slice(2)}`;
  return `(${d.slice(0,2)}) ${d.slice(2,7)}-${d.slice(7)}`;
}
function renderStep3() {
  return `${flowHead(3,'Revise os dados','step2')}<form id="review-form" class="content" novalidate><h2 class="review-title">Confira sua consulta</h2>${reviewCard(selectedAppointment())}
    <div class="field"><label for="phone">Celular para lembrete por SMS <span class="optional">(opcional)</span></label>
    <p id="phone-hint" class="field-hint">Enviaremos um lembrete um dia antes da consulta. Digite o DDD e o número.</p>
    <input id="phone" name="phone" type="tel" inputmode="numeric" autocomplete="tel-national" placeholder="(16) 99123-4567" maxlength="15" value="${escape(state.phone||'')}" aria-describedby="phone-hint phone-error">
    <p id="phone-error" class="field-error"></p></div>
    <div id="review-error" role="alert"></div><div class="stack"><button class="primary-btn" type="submit">Confirmar consulta</button><button class="secondary-btn" type="button" data-nav="step1">Voltar e alterar</button></div></form>`;
}
// Mostra ou limpa o erro de um campo/grupo e mantém aria-invalid coerente.
function setFieldError(field, message) {
  const error=document.getElementById(`${field.id}-error`);
  // Num grupo de rádio, o estado inválido vai para o grupo e para cada opção.
  const targets=field.tagName==='FIELDSET'?[field,...field.querySelectorAll('input')]:[field];
  targets.forEach(t=>{if(message)t.setAttribute('aria-invalid','true');else t.removeAttribute('aria-invalid');});
  if(error) error.textContent=message;
}
function requireChoice(form, groupId, name, message) {
  const group=form.querySelector(`#${groupId}`);
  if(form.querySelector(`input[name="${name}"]:checked`)) { setFieldError(group,''); return true; }
  setFieldError(group,message);
  form.querySelector(`input[name="${name}"]`).focus();
  announce(message);
  return false;
}
function confirmAppointment(form) {
  const phoneInput=form.querySelector('#phone');
  const digits=phoneDigits(phoneInput.value);
  if(digits.length>0 && digits.length!==11) {
    const message='Número de telefone incompleto. Digite o DDD e os 9 dígitos do celular, por exemplo (16) 99123-4567, ou deixe o campo em branco.';
    setFieldError(phoneInput,message); phoneInput.focus(); announce(message); return;
  }
  setFieldError(phoneInput,'');
  state.phone=digits.length?maskPhone(digits):'';
  const a={...selectedAppointment(),phone:state.phone};
  if(state.appointments.some(b=>b.specialty===a.specialty && b.date===a.date && b.time===a.time)) {
    document.getElementById('review-error').textContent='Você já tem essa consulta agendada. Escolha outro horário ou veja suas consultas.'; return;
  }
  state.confirmed={...a,id:Date.now()}; state.appointments.unshift(state.confirmed); write('bem-cuidar-appointments-v2',state.appointments); go('confirmed');
}
function renderConfirmed() {
  return `<div class="content"><div class="success-box"><h1 tabindex="-1">Consulta confirmada!</h1><p>Está tudo certo. Esperamos por você.</p></div>${reviewCard(state.confirmed)}<div class="stack"><button class="primary-btn" type="button" data-nav="appointments">Ver minhas consultas</button><button class="secondary-btn" type="button" data-nav="home">Voltar ao início</button></div></div>`;
}
function renderAppointments() {
  const appointments=[...state.appointments].sort((a,b)=>(a.date+a.time).localeCompare(b.date+b.time));
  return `${heading('Minhas consultas')}<div class="content"><h2 class="subheading">Próximas consultas</h2>${appointments.map(a=>`<article class="appointment-card"><h3>${escape(a.specialty)}</h3><p class="doctor">${escape(a.doctor)}</p><div class="appt-meta"><div><span>Data</span><strong>${formatDate(a.date)}</strong></div><div><span>Horário</span><strong>${escape(a.time)}</strong></div></div><button class="danger-btn" type="button" data-cancel="${a.id}" aria-label="Cancelar consulta de ${escape(a.specialty)}, ${formatDate(a.date)}, ${escape(a.time)}">Cancelar consulta</button></article>`).join('') || '<p>Nenhuma consulta agendada.</p>'}<button class="secondary-btn" type="button" data-nav="schedule-intro">Agendar consulta</button></div>`;
}
const dialog=document.getElementById('cancel-dialog'); let cancelId=null; let opener=null;
function askCancel(id,button) {
  const a=state.appointments.find(a=>a.id===id); if(!a)return;
  cancelId=id; opener=button;
  document.getElementById('cancel-description').textContent=`Deseja cancelar a consulta de ${a.specialty} em ${formatDate(a.date)}, às ${a.time}?`;
  dialog.showModal(); document.getElementById('keep-appointment').focus();
}
document.getElementById('keep-appointment').addEventListener('click',()=>dialog.close());
dialog.addEventListener('close',()=>{if(opener?.isConnected)opener.focus();opener=null;cancelId=null;});
document.getElementById('confirm-cancel').addEventListener('click',()=>{
  if(cancelId===null)return;
  state.appointments=state.appointments.filter(a=>a.id!==cancelId); write('bem-cuidar-appointments-v2',state.appointments);
  // O foco vai para a confirmação: todo leitor de tela lê o elemento focado, sem depender de região viva.
  dialog.close(); go('appointments'); app.querySelector('.content').insertAdjacentHTML('afterbegin','<h2 class="notice" id="cancel-notice" tabindex="-1">Consulta cancelada.</h2>');
  document.getElementById('cancel-notice').focus();
});
function renderExams() {
  return `${heading('Exames')}<div class="center-screen"><div class="big-icon">${icons.flask}</div><h2>Meus exames</h2><p>Nenhum pedido ou resultado disponível neste protótipo.</p><button class="primary-btn" type="button" data-nav="home">Voltar ao início</button></div>`;
}
function renderHelp() {
  return `${heading('Ajuda',state.returnFromHelp)}<div class="content"><h2>Como usar o Bem Cuidar</h2><details class="faq"><summary>Como agendar uma consulta?</summary><p>Na tela inicial, escolha Agendar consulta. Selecione a especialidade, o horário e confira os dados antes de confirmar.</p></details><details class="faq"><summary>Como cancelar uma consulta?</summary><p>Abra Minhas consultas, escolha a consulta e selecione Cancelar consulta. Confirme apenas se tiver certeza.</p></details><details class="faq"><summary>Como aumentar as letras?</summary><p>Abra Acessibilidade no cabeçalho e use o botão A+. Você também pode ativar o alto contraste.</p></details><p>Este é um protótipo acadêmico e não realiza atendimentos reais.</p><button class="primary-btn" type="button" data-nav="${state.returnFromHelp}">Voltar à tela anterior</button></div>`;
}
function render() {
  const screens={home:renderHome,'schedule-intro':renderIntro,step1:renderStep1,step2:renderStep2,step3:renderStep3,confirmed:renderConfirmed,appointments:renderAppointments,exams:renderExams,help:renderHelp};
  app.innerHTML=screens[state.screen]();
  app.dataset.screen=state.screen; // usado pelo CSS do desktop (coluna estreita ou larga)
  const title=app.querySelector('h1')?.textContent || 'Bem Cuidar'; document.title=`${title} — Bem Cuidar`;
  document.querySelectorAll('footer [data-nav]').forEach(b=>{if(b.dataset.nav===state.screen)b.setAttribute('aria-current','page');else b.removeAttribute('aria-current');});
}
document.addEventListener('click',e=>{
  const btn=e.target.closest('button'); if(!btn)return;
  if(btn.dataset.nav)go(btn.dataset.nav);
  else if(btn.hasAttribute('data-start')){state.specialty='';state.selectedSlot='';state.phone='';go('step1');}
  else if(btn.hasAttribute('data-cancel'))askCancel(Number(btn.dataset.cancel),btn);
});
app.addEventListener('change',e=>{
  if(e.target.name==='specialty'){if(state.specialty!==e.target.value)state.selectedSlot='';state.specialty=e.target.value;setFieldError(document.getElementById('specialty-group'),'');}
  if(e.target.name==='slot'){state.selectedSlot=e.target.value;setFieldError(document.getElementById('slot-group'),'');}
});
app.addEventListener('input',e=>{
  if(e.target.id!=='phone')return;
  e.target.value=maskPhone(e.target.value);
  state.phone=e.target.value;
  if(e.target.getAttribute('aria-invalid')==='true' && [0,11].includes(phoneDigits(e.target.value).length)) setFieldError(e.target,'');
});
app.addEventListener('submit',e=>{
  e.preventDefault();
  const form=e.target;
  if(form.id==='specialty-form' && requireChoice(form,'specialty-group','specialty','Escolha uma especialidade para continuar.'))go('step2');
  if(form.id==='slot-form' && requireChoice(form,'slot-group','slot','Escolha um horário para continuar.'))go('step3');
  if(form.id==='review-form')confirmAppointment(form);
});
// Painel de Acessibilidade: Esc fecha e devolve o foco ao botão. No desktop ele abre como menu
// suspenso, então também fecha ao clicar fora ou quando o foco sai dele (nunca cobre o elemento focado).
const accessPanel=document.querySelector('.access-panel');
const isDesktop=window.matchMedia('(min-width: 720px)');
accessPanel.addEventListener('keydown',e=>{
  if(e.key==='Escape' && accessPanel.open){accessPanel.open=false;accessPanel.querySelector('summary').focus();}
});
accessPanel.addEventListener('focusout',e=>{
  if(isDesktop.matches && accessPanel.open && e.relatedTarget && !accessPanel.contains(e.relatedTarget)) accessPanel.open=false;
});
document.addEventListener('click',e=>{
  if(isDesktop.matches && accessPanel.open && !accessPanel.contains(e.target)) accessPanel.open=false;
});
applySettings(); render();
