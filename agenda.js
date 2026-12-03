"use strict";
function currentActor(){return state.profile?.nome||""}
function isAdmin(){return state.role==="admin"}
function applyRole(){
  document.body.classList.toggle("collaborator",!isAdmin());
  $("profileLabel").textContent=`${currentActor()} · ${isAdmin()?"Administrador":"Agenda e clientes"}`;
}
let clientReturnTo="",appointmentDeleteId="",clientDeleteId="";
function initWorkspace(){
  installIcons();initClientTools();initSaleWorkflow();initFinanceTools();initCommunicationTools();
  $("newClientFromAppointment").onclick=()=>openClient("","appointment");
  $("newClientFromSale").onclick=()=>openClient("","sale");
  $("saleClient").onchange=syncSaleClient;
  $("deleteClientBtn").onclick=()=>confirmClientDeletion($("clientId").value);
  $("confirmClientDelete").onclick=deleteClient;
  $("clientDeleteDialog").addEventListener("close",()=>{clientDeleteId=""});
  $("clientDialog").addEventListener("close",()=>{clientReturnTo=""});
  for(const id of ["saleStyles","appointmentStyles"])$(id).innerHTML=Store.styles.map(s=>`<label class="style-chip"><input type="checkbox" value="${esc(s)}"><span>${esc(s)}</span></label>`).join("");
  $("agendaDate").value=isoToday();
  $("newAppointment").onclick=()=>openAppointment();$("newClient").onclick=()=>openClient();
  $("appointmentForm").onsubmit=saveAppointment;$("clientForm").onsubmit=saveClient;
  document.querySelectorAll("[data-close]").forEach(b=>b.onclick=()=>$(b.dataset.close).close());
  for(const id of ["agendaDate","agendaStatus"])$(id).onchange=renderAgenda;
  $("agendaLayout").onchange=()=>{const layout=$("agendaLayout").value;if(layout!=="list")$("agendaView").value=layout==="week-grid"?"week":"month";renderAgenda()};
  $("agendaView").onchange=()=>{if($("agendaLayout").value!=="list")$("agendaLayout").value=$("agendaView").value==="week"?"week-grid":$("agendaView").value==="month"?"month-grid":"list";renderAgenda()};
  clearInterval(initWorkspace.reminderClock);initWorkspace.reminderClock=setInterval(()=>{if(!document.hidden){renderUpcomingReminders();renderFollowups();renderFinanceExtras()}},60000);
  document.onvisibilitychange=()=>{if(!document.hidden){renderUpcomingReminders();renderFollowups();renderFinanceExtras()}};
  $("agendaSearch").oninput=renderAgenda;$("clientSearch").oninput=renderClients;
  $("previousDate").onclick=()=>moveAgenda(-1);$("nextDate").onclick=()=>moveAgenda(1);
  $("todayAgenda").onclick=()=>{$("agendaDate").value=isoToday();renderAgenda()};
  $("appointmentDepositPaid").onchange=syncDepositField;
  $("confirmAppointmentDelete").onclick=deleteAppointment;
  $("appointmentDeleteDialog").addEventListener("close",()=>{appointmentDeleteId=""});
  $("agendaList").onclick=e=>{const day=e.target.closest("[data-calendar-day]");if(day){$("agendaDate").value=day.dataset.calendarDay;$("agendaLayout").value="list";$("agendaView").value="day";renderAgenda();return}const menu=e.target.closest("[data-whatsapp-menu]");if(menu){openWhatsappMenu(menu.dataset.whatsappMenu);return}const deposit=e.target.closest("[data-deposit-reminder]");if(deposit){openAppointmentMessage(deposit.dataset.depositReminder,"deposit");return}const sale=e.target.closest("[data-appointment-sale]");if(sale){startAppointmentSale(sale.dataset.appointmentSale);return}const complete=e.target.closest("[data-complete-appointment]");if(complete){completeAppointment(complete.dataset.completeAppointment,complete);return}const message=e.target.closest("[data-client-message]");if(message)openAppointmentMessage(message.dataset.clientMessage);const b=e.target.closest("[data-appointment]"),del=e.target.closest("[data-delete-appointment]");if(b)openAppointment(b.dataset.appointment);if(del)confirmAppointmentDeletion(del.dataset.deleteAppointment)};
  $("agendaList").onchange=async e=>{
    if(e.target.matches("[data-deposit-paid]")){await toggleAppointmentDeposit(e.target);return}
    if(!e.target.matches("[data-art-ready]"))return;const input=e.target,pronta=input.checked;input.disabled=true;
    try{await Store.setArtReady(input.dataset.artReady,pronta);renderAgenda();toast(pronta?"Arte marcada como pronta.":"Arte marcada como pendente.")}
    catch(err){input.checked=!pronta;toast(err.message,"error")}finally{input.disabled=false}
  };
  $("clientList").onclick=e=>{const edit=e.target.closest("[data-client-appointment]");if(edit){openClientAppointment(edit.dataset.clientAppointment);return}const detail=e.target.closest("[data-client-details]");if(detail){showClientHistory(detail.dataset.clientDetails);return}const b=e.target.closest("button");if(!b)return;if(b.dataset.client)openClient(b.dataset.client);if(b.dataset.history)showClientHistory(b.dataset.history);if(b.dataset.book)openAppointment("",b.dataset.book);if(b.dataset.birthday)openBirthday(b.dataset.birthday)};
  $("printAgenda").onclick=()=>window.print();
  $("appointmentClient").onchange=syncAppointmentClient;
}
function readStyles(id){return [...$(id).querySelectorAll("input:checked")].map(e=>e.value)}
function setStyles(id,styles){$(id)?.querySelectorAll("input").forEach(e=>e.checked=styles.includes(e.value))}
function renderWorkspace(){renderAgenda();renderClients();renderSaleClients();renderUpcomingReminders();renderFollowups();renderFinanceExtras();applyFinancePrivacy()}
function styleTags(styles){return (styles?.length?styles:["Não informado"]).map(s=>`<span class="tag">${esc(s)}</span>`).join("")}
function renderStyleStats(rows){
  const showRevenue=$("showStyleRevenue").checked;$("styleRevenueNote").hidden=!showRevenue;
  const stats=new Map();for(const row of rows)for(const style of row.estilos?.length?row.estilos:["Não informado"]){const s=stats.get(style)||{count:0,revenue:0};s.count++;if(!NON_REVENUE_PAYMENTS.has(row.forma_pagamento))s.revenue+=safeNumber(row.valor);stats.set(style,s)}
  const max=Math.max(1,...[...stats.values()].map(s=>s.count));
  $("stylesChart").innerHTML=stats.size?[...stats].sort((a,b)=>b[1].count-a[1].count).map(([style,s])=>`<div class="style-stat"><div><strong>${esc(style)}</strong><small>${s.count} ${s.count===1?"atendimento":"atendimentos"}${showRevenue?` · ${money(s.revenue)}`:""}</small></div><div class="bar-track"><div class="bar-fill" style="width:${s.count/max*100}%"></div></div></div>`).join(""):'<p class="empty">Sem atendimentos neste período.</p>';
}
function agendaRange(){
  const base=new Date(($("agendaDate").value||isoToday())+"T12:00:00");const start=new Date(base),end=new Date(base);const view=$("agendaView").value;
  if(view==="all")return {start:"0000-01-01",end:"9999-12-31",label:"Todos os agendamentos"};
  if(view==="week"){start.setDate(base.getDate()-((base.getDay()+6)%7));end.setTime(start.getTime());end.setDate(start.getDate()+6)}
  if(view==="month"){start.setDate(1);end.setMonth(end.getMonth()+1,0)}
  return {start:Store.date(start),end:Store.date(end),label:view==="day"?formatDate(Store.date(start)):`${formatDate(Store.date(start))} a ${formatDate(Store.date(end))}`};
}
function moveAgenda(sign){
  const d=new Date(($("agendaDate").value||isoToday())+"T12:00:00");const view=$("agendaView").value;
  if(view==="month"){d.setDate(1);d.setMonth(d.getMonth()+sign)}else d.setDate(d.getDate()+sign*(view==="week"?7:1));
  $("agendaDate").value=Store.date(d);renderAgenda();
}
function endTime(a){const [h,m]=a.hora.split(":").map(Number),total=h*60+m+a.duracao;return `${String(Math.floor(total/60)%24).padStart(2,"0")}:${String(total%60).padStart(2,"0")}${total>=1440?" (+1 dia)":""}`}
function appointmentDateLine(a){
 const weekday=new Date(a.data+"T12:00:00").toLocaleDateString("pt-BR",{weekday:"long"});
 const day=weekday.charAt(0).toUpperCase()+weekday.slice(1);
 return `${day} - ${formatDate(a.data)} - ${formatTime(a.hora).replace(/^0(?=\d:)/,"")}`;
}
function appointmentCard(a,clients){
  const c=clients.find(c=>c.id===a.cliente_id);return `<article class="appointment-card"><div class="appointment-time"><time class="appointment-date" datetime="${esc(a.data)}T${esc(formatTime(a.hora))}" title="Até ${esc(endTime(a))} · ${duration(a.duracao)}">${esc(appointmentDateLine(a))}</time></div><div class="appointment-main"><div class="appointment-heading"><h3>${esc(c?.nome||"Cliente")}</h3><span class="badge status-${Store.statuses.indexOf(a.status)}">${esc(a.status)}</span></div><div class="client-meta">${cityBadge(a.cidade)}${c?.whatsapp?whatsappContact(c):""}</div><div class="tags">${styleTags(a.estilos)}</div>${a.observacoes?`<p class="appointment-note">${esc(a.observacoes)}</p>`:""}<div class="appointment-checks"><label class="art-ready-control compact"><input type="checkbox" data-art-ready="${esc(a.id)}" ${a.arte_pronta?"checked":""}><span>Arte pronta</span></label><label class="art-ready-control compact"><input type="checkbox" data-deposit-paid="${esc(a.id)}" ${a.sinal_pago?"checked":""}><span>Sinal pago${a.sinal_pago?` <span class="deposit-status paid">${money(a.sinal_valor)}</span>`:""}</span></label></div></div><div class="appointment-actions">${["Agendado","Confirmado"].includes(a.status)?`<button type="button" class="icon-btn compact-action complete-action" data-complete-appointment="${esc(a.id)}" aria-label="Concluir atendimento" title="Concluir atendimento">${actionIcon("check")}</button>`:""}${appointmentWhatsappButton(a)}${a.status==="Concluído"&&isAdmin()?`<button class="btn primary" data-appointment-sale="${esc(a.id)}">${Store.load().vendas.some(s=>s.agendamento_id===a.id)?"Ver venda":"Lançar venda"}</button>`:""}<button class="icon-btn compact-action" data-appointment="${esc(a.id)}" aria-label="Editar ou remarcar atendimento" title="Editar ou remarcar">${actionIcon("edit")}</button><button class="icon-btn compact-action danger" data-delete-appointment="${esc(a.id)}" aria-label="Excluir agendamento" title="Excluir">${actionIcon("trash")}</button></div></article>`;
}
function renderAgenda(){
  const d=Store.load(),range=agendaRange(),status=$("agendaStatus").value,q=$("agendaSearch").value.toLowerCase().trim();
  const period=d.agendamentos.filter(a=>a.data>=range.start&&a.data<=range.end);
  const rows=period.filter(a=>{const c=d.clientes.find(c=>c.id===a.cliente_id);return(status==="all"||a.status===status)&&[c?.nome,c?.whatsapp,a.cidade,...a.estilos].join(" ").toLowerCase().includes(q)}).sort((a,b)=>(a.data+a.hora).localeCompare(b.data+b.hora));
  const active=period.filter(a=>["Agendado","Confirmado"].includes(a.status));
  $("agendaMetrics").innerHTML=[["Agendamentos",period.length],["A confirmar",period.filter(a=>a.status==="Agendado").length],["Confirmados",period.filter(a=>a.status==="Confirmado").length],["Tempo reservado",duration(active.reduce((n,a)=>n+a.duracao,0))]].map(([label,value])=>`<div class="panel agenda-metric"><small>${label}</small><strong>${value}</strong></div>`).join("");
  $("agendaPeriod").textContent=range.label+` · ${rows.length} resultado(s)`;
  const layout=$("agendaLayout").value;$("agendaList").classList.toggle("calendar-mode",layout!=="list");
  if(layout!=="list"){
    const bounds=calendarBounds($("agendaDate").value||isoToday(),layout);
    const gridRows=d.agendamentos.filter(a=>{
      const c=d.clientes.find(c=>c.id===a.cliente_id);
      return a.data<=bounds.end&&appointmentEndDate(a)>=bounds.start&&(status==="all"||a.status===status)&&[c?.nome,c?.whatsapp,a.cidade,...a.estilos].join(" ").toLowerCase().includes(q);
    });
    $("agendaList").innerHTML=layout==="week-grid"?weeklyCalendar(gridRows,d.clientes,bounds):monthlyCalendar(gridRows,d.clientes,bounds);
    if(layout==="week-grid")$("agendaList").querySelector(".week-scroll").scrollTop=7*48;
    return;
  }
  const days=[...new Set(rows.map(a=>a.data))];
  $("agendaList").innerHTML=days.length?days.map(day=>`<section class="agenda-day"><h3 class="day-label">${new Date(day+"T12:00:00").toLocaleDateString("pt-BR",{weekday:"long",day:"numeric",month:"long"})}</h3>${rows.filter(a=>a.data===day).map(a=>appointmentCard(a,d.clientes)).join("")}</section>`).join(""):'<div class="panel empty"><h3>Agenda livre por aqui.</h3><p>Nenhum atendimento encontrado para este período e filtros.</p></div>';
}
function openAppointment(id="",clientId=""){
  const d=Store.load();
  const a=d.agendamentos.find(a=>a.id===id);$("appointmentForm").reset();$("appointmentError").hidden=true;$("appointmentId").value=a?.id||"";
  $("appointmentTitle").textContent=a?"Editar agendamento":"Novo agendamento";
  resetClientPicker("appointment",a?.cliente_id||clientId);
  $("appointmentClient").value=a?.cliente_id||clientId;$("appointmentDate").value=a?.data||$("agendaDate").value||isoToday();$("appointmentTime").value=a?.hora||"09:00";
  $("appointmentDuration").value=a?.duracao||60;$("appointmentCity").value=Store.cities.includes(a?.cidade)?a.cidade:"Jacobina";
  $("appointmentTotal").value=a?.valor_total??"";$("appointmentStatus").value=a?.status||"Agendado";$("appointmentNotes").value=a?.observacoes||"";setStyles("appointmentStyles",a?.estilos||[]);$("appointmentArtReady").checked=a?.arte_pronta===true;$("appointmentDepositPaid").checked=a?.sinal_pago===true;$("appointmentDepositValue").value=a?.sinal_pago?a.sinal_valor:"";syncDepositField();syncAppointmentClient(false);$("appointmentTime").value=formatTime(a?.hora||"09:00");$("appointmentDialog").showModal();
}
async function saveAppointment(e){
  e.preventDefault();const form=e.currentTarget,id=$("appointmentId").value;
  const a={id:id||Store.uid(),cliente_id:$("appointmentClient").value,data:$("appointmentDate").value,hora:$("appointmentTime").value,duracao:Number($("appointmentDuration").value),cidade:$("appointmentCity").value.trim(),valor_total:$("appointmentTotal").value===""?null:Number($("appointmentTotal").value),status:$("appointmentStatus").value,estilos:readStyles("appointmentStyles"),observacoes:$("appointmentNotes").value.trim(),arte_pronta:$("appointmentArtReady").checked,sinal_pago:$("appointmentDepositPaid").checked,sinal_valor:$("appointmentDepositPaid").checked?Number($("appointmentDepositValue").value):0,criado_por:currentActor()};
  try{
    if(!a.cliente_id)throw new Error("Selecione um cliente cadastrado.");
    if(a.sinal_pago&&(!Number.isFinite(a.sinal_valor)||a.sinal_valor<=0))throw new Error("Informe o valor do sinal pago.");
    if(!a.estilos.length)throw new Error("Selecione pelo menos um estilo.");if(!Store.cities.includes(a.cidade))throw new Error("Selecione a cidade do atendimento.");
    if(a.valor_total!==null&&(!Number.isFinite(a.valor_total)||a.valor_total<0||a.sinal_pago&&a.sinal_valor>a.valor_total))throw new Error("Confira o valor combinado e o sinal.");
    $("appointmentId").value=a.id;setBusy(form,true);
    if(a.sinal_pago&&a.status==="Agendado")a.status="Confirmado";
    await Store.saveAppointment(a);
    $("appointmentDialog").close();renderWorkspace();toast(id?"Agendamento atualizado.":"Cliente agendado.");if(!id)openAppointmentMessage(a.id,"confirmation");
  }catch(err){$("appointmentError").textContent=err.message;$("appointmentError").hidden=false}finally{setBusy(form,false)}
}
function syncDepositField(){
  const paid=$("appointmentDepositPaid").checked;$("appointmentDepositValue").disabled=!paid;$("appointmentDepositValue").required=paid;
}
function confirmAppointmentDeletion(id){
  const d=Store.load(),a=d.agendamentos.find(a=>a.id===id);if(!a)return;
  appointmentDeleteId=id;const c=d.clientes.find(c=>c.id===a.cliente_id);
  $("appointmentDeleteSummary").textContent=`${c?.nome||"Cliente"} · ${formatDate(a.data)} às ${formatTime(a.hora)}${a.sinal_pago?` · Sinal pago: ${money(a.sinal_valor)}`:""}`;
  $("appointmentDeleteError").hidden=true;$("appointmentDeleteDialog").showModal();
}
async function deleteAppointment(){
  if(!appointmentDeleteId)return;const id=appointmentDeleteId,button=$("confirmAppointmentDelete");button.disabled=true;$("appointmentDeleteError").hidden=true;
  try{await Store.deleteAppointment(id);$("appointmentDeleteDialog").close();renderWorkspace();toast("Agendamento excluído.")}
  catch(err){$("appointmentDeleteError").textContent=err.message;$("appointmentDeleteError").hidden=false}finally{button.disabled=false}
}
function fillClientSelect(id,selected=""){
  const prefix=id==="saleClient"?"sale":"appointment";
  updateClientPicker(prefix,selected);
}
function renderSaleClients(selected){
  if(selected!==undefined)resetClientPicker("sale",selected);
  else updateClientPicker("sale",$("saleClient").value);
  updateSaleClientInfo();syncSaleAppointment();
}
function updateSaleClientInfo(){
  const d=Store.load(),c=d.clientes.find(c=>c.id===$("saleClient").value),stats=c?Store.clientStats(d,c.id):null;
  $("saleClientInfo").textContent=c?`${c.genero||"Não informado"} · ${stats.count} atendimento(s) registrado(s)`:"Selecione um cliente ou cadastre um novo.";
}
function syncSaleClient(){
  const c=Store.load().clientes.find(c=>c.id===$("saleClient").value);
  $("saleGender").value=c?.genero||"Não informado";
  updateSaleClientInfo();syncSaleAppointment();
}
function syncAppointmentClient(){
  const d=Store.load(),c=d.clientes.find(c=>c.id===$("appointmentClient").value);
  $("appointmentClientInfo").textContent=c?`${c.genero||"Não informado"} · ${Store.clientStats(d,c.id).count} atendimento(s) registrado(s)`:"Cadastre um novo cliente sem sair do agendamento.";
  // A cidade do cliente é residência; o local do atendimento é escolhido à parte.
}
function renderClients(){
  const d=Store.load(),q=normalizeClientText($("clientSearch").value),filter=$("clientBirthdayFilter").value;
  refreshClientCityFilter();
  const gender=$("clientGenderFilter").value;
  const city=$("clientCityFilter").value,month=filter==="current"?new Date().getMonth()+1:Number(filter);
  const rows=d.clientes.filter(c=>(city==="all"||clientCityKey(c)===city)&&(gender==="all"||(c.genero||"Não informado")===gender)&&normalizeClientText([c.nome,c.whatsapp,c.cidade].join(" ")).includes(q)&&(filter==="all"||birthMonth(c)===month))
    .sort((a,b)=>filter==="all"?a.nome.localeCompare(b.nome):String(a.data_nascimento).slice(8).localeCompare(String(b.data_nascimento).slice(8))||a.nome.localeCompare(b.nome));
  $("clientResultCount").textContent=`${rows.length} ${rows.length===1?"cliente":"clientes"}`;
  $("clientList").innerHTML=rows.map(c=>`<article class="panel client-card client-card-compact"><button type="button" class="client-name-button" data-client-details="${esc(c.id)}" aria-label="Abrir cadastro de ${esc(c.nome)}"><h3>${esc(c.nome)}</h3></button><div class="client-meta">${genderBadge(c.genero)}${cityBadge(c.cidade)}</div>${whatsappContact(c)}${clientNextAppointment(c.id,d)}</article>`).join("")||'<div class="panel empty">Nenhum cliente encontrado.</div>';
}

function openClient(id="",returnTo=""){
  clientReturnTo=returnTo;
  const c=Store.load().clientes.find(c=>c.id===id);$("clientForm").reset();$("clientError").hidden=true;$("clientId").value=c?.id||"";$("clientName").value=c?.nome||"";$("clientGender").value=c?.genero||"";$("clientPhone").value=formatWhatsapp(c?.whatsapp||"");$("clientBirthDate").value=c?.data_nascimento||"";$("clientBirthDate").max=isoToday();$("clientCity").value=c?.cidade||"";$("clientSource").value=c?.origem==="Histórico de vendas"?"Cliente":c?.origem||"";$("deleteClientBtn").hidden=!c||!isAdmin();$("clientTitle").textContent=c?"Editar cliente":"Novo cliente";$("clientDialog").showModal();
}
function confirmClientDeletion(id){
  const c=Store.load().clientes.find(c=>c.id===id);if(!c||!isAdmin())return;
  clientDeleteId=id;$("clientDeleteName").textContent=c.nome;$("clientDeleteError").hidden=true;$("clientDeleteDialog").showModal();
}
async function deleteClient(){
  if(!clientDeleteId||!isAdmin())return;const id=clientDeleteId,button=$("confirmClientDelete");button.disabled=true;$("clientDeleteError").hidden=true;
  try{
    await Store.deleteClient(id);$("clientDeleteDialog").close();$("clientDialog").close();$("clientHistoryDialog").close();renderWorkspace();toast("Cliente excluído.");
  }catch(err){$("clientDeleteError").textContent=/controle_excluir_cliente|schema cache|PGRST202/i.test(err.message)?"Ative a exclusão de clientes executando a atualização V11.3 no Supabase.":err.message;$("clientDeleteError").hidden=false}finally{button.disabled=false}
}
async function saveClient(e){
  e.preventDefault();const form=e.currentTarget,id=$("clientId").value,c={id:id||Store.uid(),nome:$("clientName").value.trim(),genero:$("clientGender").value,whatsapp:$("clientPhone").value.trim(),cidade:$("clientCity").value.trim(),origem:$("clientSource").value,data_nascimento:$("clientBirthDate").value||null};
  try{
    if(isInvalidCity(c.cidade))throw new Error("Confira a cidade do cadastro. Gênero deve ser escolhido no campo próprio.");
    if(c.data_nascimento&&(c.data_nascimento>isoToday()||c.data_nascimento<"1900-01-01"))throw new Error("Confira a data de nascimento.");if(!c.nome)throw new Error("Informe o nome do cliente.");if(!Store.genders.includes(c.genero))throw new Error("Selecione o gênero.");if(c.whatsapp&&!/^[+()\s\d-]{8,25}$/.test(c.whatsapp))throw new Error("Confira o número de WhatsApp.");
    $("clientId").value=c.id;setBusy(form,true);await Store.saveClient(c);
    const returnTo=clientReturnTo;clientReturnTo="";$("clientDialog").close();renderWorkspace();
    if(returnTo==="appointment"){resetClientPicker("appointment",c.id);syncAppointmentClient()}
    if(returnTo==="sale"){renderSaleClients(c.id);syncSaleClient()}
    toast("Cliente salvo.");
  }catch(err){$("clientError").textContent=err.message;$("clientError").hidden=false}finally{setBusy(form,false)}
}
function clientHistoryEntries(sales,appointments,includeSales){
  if(!includeSales)return appointments.map(appointment=>({appointment}));
  const used=new Set(),entries=[],unlinked=sales.filter(s=>!s.agendamento_id);
  const legacyMatch=(s,a)=>!used.has(a.id)&&a.status==="Concluído"&&a.cliente_id===s.cliente_id&&a.data===s.data_atendimento&&a.cidade===s.cidade&&!sales.some(x=>x.agendamento_id===a.id);
  for(const sale of sales){
    let appointment=sale.agendamento_id?appointments.find(a=>a.id===sale.agendamento_id&&!used.has(a.id)):null;
    if(!sale.agendamento_id){
      const matches=appointments.filter(a=>legacyMatch(sale,a));
      if(matches.length===1&&unlinked.filter(s=>s.cliente_id===sale.cliente_id&&s.data_atendimento===sale.data_atendimento&&s.cidade===sale.cidade).length===1)appointment=matches[0];
    }
    if(appointment)used.add(appointment.id);
    entries.push({sale,appointment});
  }
  for(const appointment of appointments)if(!used.has(appointment.id))entries.push({appointment});
  return entries.sort((a,b)=>((b.sale?.data_atendimento||b.appointment.data)+(b.appointment?.hora||"")).localeCompare((a.sale?.data_atendimento||a.appointment.data)+(a.appointment?.hora||"")));
}
function openClientAppointment(id){
 if($("clientHistoryDialog").open)$("clientHistoryDialog").close();
 openAppointment(id);
}
function clientNextAppointment(id,d){
 const a=d.agendamentos.filter(a=>a.cliente_id===id&&["Agendado","Confirmado"].includes(a.status)&&a.data>=isoToday()).sort((a,b)=>(a.data+a.hora).localeCompare(b.data+b.hora))[0];
 return a?`<button type="button" class="client-next-appointment" data-client-appointment="${esc(a.id)}" aria-label="Editar agendamento de ${formatDate(a.data)} às ${esc(formatTime(a.hora))}">${formatDate(a.data)} · ${esc(formatTime(a.hora))} · ${esc(a.cidade)} ${actionIcon("edit")}</button>`:"";
}
function showClientHistory(id){
  const d=Store.load(),c=d.clientes.find(c=>c.id===id),stats=Store.clientStats(d,id);$("clientHistoryTitle").textContent=`${c?.nome||"Cliente"}`;
  $("clientDetails").innerHTML=c?`<div class="client-meta">${genderBadge(c.genero)}${cityBadge(c.cidade)}</div>${whatsappContact(c)}<p class="muted">Origem: ${esc(c.origem||"Não informada")}</p>${c.data_nascimento?`<p>Aniversário: ${formatBirthday(c.data_nascimento)}</p>`:""}<div class="client-actions"><button class="btn ghost" data-client="${esc(id)}">Editar cadastro</button><button class="btn primary" data-book="${esc(id)}">Agendar</button>${canSendBirthday(c)?`<button class="btn ghost" data-birthday="${esc(id)}">Aniversário</button>`:""}</div>`:"";
  $("clientLoyaltySummary").innerHTML=clientFinancialSummary(d,id)+`<div class="loyalty-summary"><strong>${stats.count}</strong><span>atendimento(s) registrado(s) em vendas${stats.first?`<small>Primeiro: ${formatDate(stats.first)} · Último: ${formatDate(stats.last)}</small>`:""}</span></div>`;
  const rows=d.agendamentos.filter(a=>a.cliente_id===id).sort((a,b)=>(b.data+b.hora).localeCompare(a.data+a.hora));
  const sales=d.vendas.filter(s=>s.cliente_id===id).sort((a,b)=>b.data_atendimento.localeCompare(a.data_atendimento));
  const history=clientHistoryEntries(sales,rows,isAdmin());
  $("clientHistory").innerHTML='<h4>Histórico</h4>'+(history.map(({sale:s,appointment:a})=>s?`<div class="history-item"><strong>${formatDate(s.data_atendimento)}${a?` · ${esc(formatTime(a.hora))}`:""}</strong><span>Sessão realizada · ${esc(s.cidade)} · ${duration(s.duracao_minutos)}</span><div class="tags">${styleTags(s.estilos)}</div><small class="muted">${money(s.valor)} · ${esc(salePaymentDescription(s))}</small>${a?`<button type="button" class="text-btn" data-client-appointment="${esc(a.id)}">Editar agendamento</button>`:""}</div>`:`<button type="button" class="history-item history-appointment" data-client-appointment="${esc(a.id)}" aria-label="Editar agendamento de ${formatDate(a.data)} às ${esc(formatTime(a.hora))}"><strong>${formatDate(a.data)} · ${esc(formatTime(a.hora))}</strong><span>${esc(a.status)} · ${esc(a.cidade)}</span><div class="tags">${styleTags(a.estilos)}</div></button>`).join("")||'<p class="empty">Nenhum atendimento registrado.</p>');
  $("clientHistoryDialog").showModal();applyFinancePrivacy();
}

function calendarDay(date,offset){const d=new Date(date+"T12:00:00");d.setDate(d.getDate()+offset);return Store.date(d)}
function calendarBounds(date,layout){
 const d=new Date(date+"T12:00:00");if(layout==="month-grid")d.setDate(1);
 d.setDate(d.getDate()-((d.getDay()+6)%7));const start=Store.date(d);
 return {start,end:calendarDay(start,layout==="month-grid"?41:6),month:date.slice(0,7)};
}
function appointmentEndDate(a){const d=new Date(a.data+"T"+formatTime(a.hora)+":00");d.setMinutes(d.getMinutes()+Number(a.duracao));return Store.date(d)}
function calendarSegments(rows,day){
 return rows.map(a=>{const [h,m]=formatTime(a.hora).split(":").map(Number),start=(Date.parse(a.data+"T12:00:00")-Date.parse(day+"T12:00:00"))/86400000*1440+h*60+m;
 return {a,start:Math.max(0,start),end:Math.min(1440,start+Number(a.duracao))}}).filter(x=>x.end>x.start).sort((a,b)=>a.start-b.start||a.end-b.end);
}
function calendarEventClass(a){const city=normalizeClientText(a.cidade);return `cal-${["jacobina","umburanas","ourolandia"].includes(city)?city:"other"} ${["Cancelado","Não compareceu"].includes(a.status)?"cal-inactive":""}`}
function weeklyCalendar(rows,clients,bounds){
 const days=Array.from({length:7},(_,i)=>calendarDay(bounds.start,i));
 const heading=day=>new Date(day+"T12:00:00").toLocaleDateString("pt-BR",{weekday:"short",day:"numeric",month:"numeric"});
 return `<div class="calendar-legend"><span>Jacobina</span><span>Umburanas</span><span>Ourolândia</span></div><div class="week-scroll" tabindex="0" aria-label="Grade semanal de horários"><div class="week-grid"><div class="week-corner">Horário</div>${days.map(day=>`<button class="week-heading ${day===isoToday()?"cal-today":""}" data-calendar-day="${day}">${heading(day)}</button>`).join("")}<div class="week-hours">${Array.from({length:24},(_,h)=>`<span style="top:${h*48}px">${String(h).padStart(2,"0")}:00</span>`).join("")}</div>${days.map(day=>{
 const segments=calendarSegments(rows,day);let group=[],until=-1;
 const finish=()=>{const lanes=[];for(const event of group){let lane=lanes.findIndex(end=>end<=event.start);if(lane<0)lane=lanes.length;lanes[lane]=event.end;event.lane=lane}for(const event of group)event.lanes=lanes.length;group=[]};
 for(const event of segments){if(event.start>=until){finish();until=-1}group.push(event);until=Math.max(until,event.end)}finish();
 return `<div class="week-day ${day===isoToday()?"cal-today-column":""}">${segments.map(({a,start,end,lane,lanes})=>{const c=clients.find(c=>c.id===a.cliente_id),name=c?.nome||"Cliente",label=`${name}, ${formatDate(day)}, ${formatTime(a.hora)} até ${endTime(a)}, ${a.cidade}, ${a.status}`;
 return `<button class="week-event ${calendarEventClass(a)}" data-appointment="${esc(a.id)}" aria-label="${esc(label)}" title="${esc(label)}" style="top:${start/60*48}px;height:${Math.max(22,(end-start)/60*48-2)}px;left:calc(${lane/lanes*100}% + 2px);width:calc(${100/lanes}% - 4px)"><strong>${esc(name)}</strong><span>${formatDate(day).slice(0,5)} · ${esc(formatTime(a.hora))}</span><span>${esc(a.cidade)}</span></button>`}).join("")}</div>`}).join("")}</div></div>`;
}
function monthlyCalendar(rows,clients,bounds){
 return `<div class="calendar-legend"><span>Jacobina</span><span>Umburanas</span><span>Ourolândia</span></div><div class="month-scroll" tabindex="0" aria-label="Grade mensal de agendamentos"><div class="month-grid">${["Seg","Ter","Qua","Qui","Sex","Sáb","Dom"].map(day=>`<div class="month-heading">${day}</div>`).join("")}${Array.from({length:42},(_,i)=>{const day=calendarDay(bounds.start,i),segments=calendarSegments(rows,day);
 return `<section class="month-day ${day.slice(0,7)!==bounds.month?"outside-month":""}"><button class="month-date ${day===isoToday()?"cal-today":""}" data-calendar-day="${day}" aria-label="Ver agendamentos de ${formatDate(day)}">${Number(day.slice(8))}</button>${segments.map(({a})=>{const name=clients.find(c=>c.id===a.cliente_id)?.nome||"Cliente",label=`${formatDate(day)}, ${formatTime(a.hora)} ${name}, ${a.cidade}, ${a.status}`;return `<button class="month-event ${calendarEventClass(a)}" data-appointment="${esc(a.id)}" title="${esc(label)}" aria-label="${esc(label)}"><b>${a.data===day?esc(formatTime(a.hora)):"Continuação"}</b> ${esc(name)}<small>${formatDate(day).slice(0,5)} · ${esc(a.cidade)}</small></button>`}).join("")}</section>`}).join("")}</div></div>`;
}
