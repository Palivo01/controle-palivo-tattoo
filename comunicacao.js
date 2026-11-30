"use strict";
let whatsappMenuAppointment="";
function actionIcon(name){
 const paths={eye:'<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/>',eyeOff:'<path d="m3 3 18 18M10 5.2c.65-.13 1.3-.2 2-.2 6.5 0 10 7 10 7a17 17 0 0 1-3.1 3.8M6.3 6.3A22 22 0 0 0 2 12s3.5 7 10 7c2.1 0 4-.7 5.6-1.8M9.9 9.9a3 3 0 0 0 4.2 4.2"/>',refresh:'<path d="M20 7v5h-5M4 17v-5h5M5.1 7a8 8 0 0 1 13.8-1L20 8M4 16l1.1 2a8 8 0 0 0 13.8-1"/>',pin:'<path d="M20 10c0 6-8 12-8 12S4 16 4 10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="2.5"/>',wallet:'<rect x="3" y="5" width="18" height="15" rx="3"/><path d="M3 8h18m-5 4h5v5h-5a2.5 2.5 0 0 1 0-5Z"/>',edit:'<path d="m15 4 5 5M4 20l5-1L21 7l-5-5L4 14l-1 7Z"/>',trash:'<path d="M3 6h18M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7m4-7v7"/>',check:'<path d="m4 12 5 5L20 6"/>',download:'<path d="M12 3v12m-5-5 5 5 5-5M4 17v4h16v-4"/>'};
 return `<svg class="ui-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths[name]||paths.check}</svg>`;
}
function appointmentWhatsappButton(a){return `<button type="button" class="whatsapp-action-icon" data-whatsapp-menu="${esc(a.id)}" aria-label="Opções de WhatsApp do agendamento" title="WhatsApp">${whatsappIcon()}</button>`}
function openWhatsappMenu(id){
 const a=Store.load().agendamentos.find(a=>a.id===id);if(!a)return;
 whatsappMenuAppointment=id;$("whatsappMenuTitle").textContent=Store.load().clientes.find(c=>c.id===a.cliente_id)?.nome||"WhatsApp";
 const active=["Agendado","Confirmado"].includes(a.status);
 $("whatsappMenuOptions").innerHTML=(active?`<button type="button" class="btn ghost" data-message-kind="confirmation">Confirmar agendamento</button><button type="button" class="btn ghost" data-message-kind="appointment">Lembrar horário</button>${!a.sinal_pago?'<button type="button" class="btn ghost" data-message-kind="deposit">Lembrar sinal</button>':""}`:"")+'<button type="button" class="btn whatsapp-btn" data-message-kind="chat">'+whatsappIcon()+' Falar no WhatsApp</button>';
 $("whatsappMenuDialog").showModal();
}
function appointmentLocation(a){
 return Store.load().locais_estudio?.[a.cidade] || DEFAULT_STUDIO_LOCATIONS[a.cidade] || "Localização a confirmar com o estúdio.";
}
function whatsappGreeting(name){
 const clean=String(name||"Cliente").replace(/[*_~`\r\n]/g,"").trim()||"Cliente";
 return `Olá, *${clean}!* Aqui é do Palivo Tattoo Studio!`;
}
function appointmentVenue(city){return city==="Ourolândia"?"Clínica Mãe":"Palivo Tattoo Studio"}
function appointmentConfirmation(a,c){
 const hasTotal=a.valor_total!==null&&a.valor_total!==undefined&&a.valor_total!==""&&Number.isFinite(Number(a.valor_total))&&Number(a.valor_total)>0;
 const total=hasTotal?Number(a.valor_total):0,expected=hasTotal?Math.round(total*50)/100:null;
 const paid=a.sinal_pago?Math.max(0,Number(a.sinal_valor)||0):0;
 const signal=a.sinal_pago?`*Sinal:* pago (${money(paid)})`:`*Sinal:* pendente${expected===null?"":` (${money(expected)})`}`;
 const balance=a.sinal_pago&&hasTotal?`\n*Restante na sessão:* ${money(Math.max(0,total-paid))}`:"";
 return `${whatsappGreeting(c.nome)}

\u269C\uFE0F_Sua tattoo está agendada!_\u269C\uFE0F

\uD83D\uDDD3\uFE0F *Data:* ${formatDate(a.data)}
\uD83D\uDD5C *Horário:* ${formatTime(a.hora)}
\uD83D\uDCCD *Cidade:* ${a.cidade}
\uD83D\uDCB5 *Valor combinado:* ${hasTotal?money(total):"a combinar"}

${signal}${balance}

Para confirmar o agendamento é cobrado um *sinal* correspondente a *50% do valor da tatuagem*, que será abatido do valor total no dia do procedimento.

- O sinal não é devolvido. Caso aconteça algum imprevisto e precise remarcar, avise com antecedência mínima de *48 horas* do horário marcado. A remarcação fica sujeita à disponibilidade da agenda.

- Sem a remarcação com *48 horas de antecedência*, o cliente perde o direito à remarcação e ao abatimento do sinal.

- Horários _pré-agendados_ sem pagamento de sinal não garantem a reserva e podem ser disponibilizados para outro cliente.

Se precisar ajustar algum detalhe, me avise por aqui. Estou te esperando!`;
}
function initCommunicationTools(){
 $("refreshData").innerHTML=actionIcon("refresh");
 $("whatsappMenuOptions").onclick=e=>{
  const b=e.target.closest("[data-message-kind]");if(!b)return;const id=whatsappMenuAppointment,a=Store.load().agendamentos.find(a=>a.id===id);if(!a)return;
  $("whatsappMenuDialog").close();const kind=b.dataset.messageKind;
  if(kind==="chat"){
   try{const c=Store.load().clientes.find(c=>c.id===a.cliente_id);launchClientWhatsapp(a.cliente_id,whatsappGreeting(c.nome))}catch(err){toast(err.message,"error")}
  }else openAppointmentMessage(id,kind);
 };
}
