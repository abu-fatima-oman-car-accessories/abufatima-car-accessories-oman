/* ABF SMART PRO billing + inventory repair layer. Loaded after stock-invoice.js. */
(function(){
'use strict';
var Core=window.ABFRepairCore;
if(!Core)throw new Error('ABF repair calculation core did not load.');
function byId(id){return document.getElementById(id);}
function h(value){return String(value==null?'':value).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];});}
function uuid(){return window.crypto&&crypto.randomUUID?crypto.randomUUID():'abf-'+Date.now()+'-'+Math.random().toString(16).slice(2);}
function isUuid(value){return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(String(value||''));}
function money3(value){return Core.round3(value).toFixed(3);}
function ensureProductIds(){(data.products||[]).forEach(function(p){if(!p.id)p.id=uuid();});}
ensureProductIds();

/* Never replace cloud stock with a browser's cached quantity. Insert missing catalogue rows only;
   all subsequent quantity changes must pass through a transactional database function. */
async function safeSyncProductsToCloud(){
 if(typeof sbSession==='undefined'||!sbSession)return;
 ensureProductIds();
 var c=sbConfig(),token=await sbFreshToken(),owner=sbSession.user.id;
 var listUrl=c.url+'/rest/v1/abf_products?select=id,sku';
 var listResponse=await fetch(listUrl,{headers:{apikey:c.key,Authorization:'Bearer '+token}});
 if(!listResponse.ok)throw new Error('Could not read cloud product catalogue: '+(await listResponse.text()).slice(0,180));
 var existing=await listResponse.json();
 var bySku={};
 existing.forEach(function(row){var key=String(row.sku||'').trim().toLowerCase();if(key)bySku[key]=row.id;});
 var rows=[],newLocalProductIds=[],stagedSkus={};
 data.products.forEach(function(p){
   var sku=String(p.sku||'').trim().toLowerCase();
   if(sku&&stagedSkus[sku]&&stagedSkus[sku]!==String(p.id))throw new Error('Duplicate SKU in local inventory: '+p.sku);
   if(sku)stagedSkus[sku]=String(p.id);
   if(!p.cloudId){
     var match=existing.find(function(row){return String(row.id)===String(p.id);});
     if(!match&&sku)match=existing.find(function(row){return String(row.sku||'').trim().toLowerCase()===sku;});
     p.cloudId=match?match.id:(isUuid(p.id)?p.id:uuid());
   }
   var already=existing.some(function(row){return String(row.id)===String(p.cloudId);})||(sku&&bySku[sku]);
   if(!already){rows.push({id:p.cloudId,owner_id:owner,name:p.name,brand:p.brand||'',category:p.category||'',sku:p.sku||'',unit_cost:Number(p.cost||0),selling_price:Number(p.price||0),quantity:Number(p.qty||0)});newLocalProductIds.push(String(p.id));}
 });
 if(rows.length){
   var r=await fetch(c.url+'/rest/v1/abf_products?on_conflict=id',{method:'POST',headers:{'Content-Type':'application/json',apikey:c.key,Authorization:'Bearer '+token,Prefer:'resolution=ignore-duplicates,return=minimal'},body:JSON.stringify(rows)});
   if(!r.ok)throw new Error('Could not add new products to cloud: '+(await r.text()).slice(0,180));
   (data.stockMovements||[]).forEach(function(m){if(newLocalProductIds.indexOf(String(m.productId))>=0)m.cloudSyncPending=false;});
   localStorage.setItem('abf-smart-pro-v1',JSON.stringify(data));
 }
}
window.abfSyncProductsToCloud=safeSyncProductsToCloud;

/* Background sync excludes invoices, products, and stock movements. Those are transactional records,
   not last-write-wins snapshots. */
window.abfSyncAllRecordsToCloud=async function(){
 if(typeof sbSession==='undefined'||!sbSession)return;
 var c=sbConfig(),token=await sbFreshToken(),owner=sbSession.user.id;
 await safeSyncProductsToCloud();
 var headers={'Content-Type':'application/json',apikey:c.key,Authorization:'Bearer '+token,Prefer:'resolution=merge-duplicates,return=minimal'};
 async function upsert(table,rows){
   if(!rows.length)return;
   var r=await fetch(c.url+'/rest/v1/'+table+'?on_conflict=id',{method:'POST',headers:headers,body:JSON.stringify(rows)});
   if(!r.ok)throw new Error(table+' sync failed: '+(await r.text()).slice(0,180));
 }
 var customers=(data.customers||[]).map(function(x){return {id:(x.id=x.id||uuid()),owner_id:owner,name:x.name||'',phone:x.phone||'',vehicle:x.vehicle||'',language:x.language||'English',notes:x.notes||''};});
 var expenses=(data.expenses||[]).map(function(x){return {id:(x.id=x.id||uuid()),owner_id:owner,expense_date:x.date||x.expense_date||new Date().toISOString().slice(0,10),category:x.category||'Other',description:x.description||'',payment_method:x.payment||x.payment_method||'Cash',amount:Number(x.amount||0)};});
 var appointments=(data.appointments||[]).map(function(x){return {id:(x.id=x.id||uuid()),owner_id:owner,booking_date:x.date,booking_time:x.time||'',customer_name:x.customer||'',phone:x.phone||'',vehicle:x.vehicle||'',service:x.service||'',status:x.status||'Requested'};});
 await upsert('abf_customers',customers);
 await upsert('abf_expenses',expenses);
 await upsert('abf_appointments',appointments);
 for(var movement of (data.stockMovements||[])){
   if(!movement.cloudSyncPending)continue;
   var product=(data.products||[]).find(function(p){return String(p.id)===String(movement.productId);});
   if(!product)throw new Error('Pending stock movement refers to a missing local product.');
   if(!product.cloudId)throw new Error('Cloud product ID is missing for '+product.name+'.');
   var movementId=movement.cloudMovementId||(isUuid(movement.id)?movement.id:uuid());
   var movementResponse=await fetch(c.url+'/rest/v1/rpc/abf_record_stock_movement',{method:'POST',headers:headers,body:JSON.stringify({p_movement_id:movementId,p_product_id:product.cloudId,p_movement_type:movement.type||'adjustment',p_quantity_delta:Number(movement.quantityDelta||0),p_reference:movement.reference||'',p_notes:'Synced from ABF SMART PRO'})});
   if(!movementResponse.ok)throw new Error('Stock movement sync failed: '+(await movementResponse.text()).slice(0,180));
   movement.cloudMovementId=movementId;movement.cloudSyncPending=false;
   localStorage.setItem('abf-smart-pro-v1',JSON.stringify(data));
 }
};

/* Replace the old single-total sale form with a multi-line invoice. */
var repairModal=document.createElement('div');
repairModal.id='abfRepairInvoiceModal';
repairModal.className='modal';
repairModal.innerHTML='<div class="dialog"><div class="dialoghead"><h2>New invoice</h2><button class="btn" type="button" id="abfCloseInvoice">✕</button></div><form id="abfRepairInvoiceForm"><div class="formgrid"><div><label class="small">Date</label><input class="field" name="date" type="date" required></div><div><label class="small">Invoice number</label><input class="field" name="invoiceNo" required></div><div><label class="small">Customer name</label><input class="field" name="customer" required></div><div><label class="small">Phone / WhatsApp</label><input class="field" name="phone"></div><div><label class="small">Vehicle number / model</label><input class="field" name="vehicle"></div><div><label class="small">Payment</label><select class="field" name="payment"><option>Cash</option><option>Bank</option><option>Phone transfer</option></select></div></div><div style="display:flex;justify-content:space-between;align-items:center;margin:16px 0 8px"><b>Invoice items</b><button class="btn" type="button" id="abfAddInvoiceLine">＋ Add line</button></div><div id="abfInvoiceLines"></div><div class="notice" style="margin-top:12px">Product lines deduct stock automatically. Service / custom lines do not change inventory.</div><div class="rowitem" style="margin-top:12px"><b>Invoice total</b><b id="abfInvoiceTotal">OMR 0.000</b></div><div class="formactions"><button class="btn" type="button" id="abfCancelInvoice">Cancel</button><button class="btn gold" type="submit">Save invoice</button></div></form></div>';
document.body.appendChild(repairModal);
var invoiceForm=byId('abfRepairInvoiceForm'),lineHost=byId('abfInvoiceLines');
function productOptions(){
 var options=[{id:'__service__',name:'Service / custom item'}].concat(data.products||[]);
 return options;
}
function addLine(){
 var row=document.createElement('div');row.className='panel abf-invoice-line';row.style.marginBottom='9px';row.style.padding='12px';
 var top=document.createElement('div');top.className='toolbar';
 var select=document.createElement('select');select.className='field';select.style.flex='1';select.name='productId';
 productOptions().forEach(function(p){var op=document.createElement('option');op.value=p.id;op.textContent=p.id==='__service__'?p.name:(p.name+' · OMR '+money3(p.price||0)+' · Stock '+Number(p.qty||0));select.appendChild(op);});
 var remove=document.createElement('button');remove.type='button';remove.className='btn';remove.textContent='Remove';remove.addEventListener('click',function(){row.remove();if(!lineHost.children.length)addLine();recalc();});
 top.appendChild(select);top.appendChild(remove);
 var fields=document.createElement('div');fields.className='formgrid';
 var label=document.createElement('input');label.className='field';label.placeholder='Service / item description';label.name='itemName';label.required=true;
 var qty=document.createElement('input');qty.className='field';qty.type='number';qty.min='0.001';qty.step='0.001';qty.value='1';qty.name='quantity';qty.required=true;
 var price=document.createElement('input');price.className='field';price.type='number';price.min='0';price.step='0.001';price.value='0.000';price.name='unitPrice';price.required=true;
 var amount=document.createElement('div');amount.className='field';amount.textContent='Line total: OMR 0.000';amount.setAttribute('aria-live','polite');
 fields.appendChild(label);fields.appendChild(qty);fields.appendChild(price);fields.appendChild(amount);
 row.appendChild(top);row.appendChild(fields);lineHost.appendChild(row);
 function selectChanged(){
   var p=(data.products||[]).find(function(x){return String(x.id)===select.value;});
   if(p){label.value=p.name;label.readOnly=true;price.value=money3(p.price||0);qty.max=String(Number(p.qty||0));}
   else{label.readOnly=false;label.value='';price.value='0.000';qty.removeAttribute('max');}
   recalc();
 }
 select.addEventListener('change',selectChanged);
 [label,qty,price].forEach(function(el){el.addEventListener('input',recalc);});
 selectChanged();
}
function readLines(){
 return Array.from(lineHost.querySelectorAll('.abf-invoice-line')).map(function(row){
   var productId=row.querySelector('[name="productId"]').value;
   var name=row.querySelector('[name="itemName"]').value.trim();
   var quantity=Number(row.querySelector('[name="quantity"]').value);
   var unitPrice=Number(row.querySelector('[name="unitPrice"]').value);
   var product=(data.products||[]).find(function(p){return String(p.id)===productId;});
   return {productId:product?product.id:null,productName:product?product.name:name,quantity:quantity,unitPrice:unitPrice,lineTotal:Core.lineTotal(quantity,unitPrice),sku:product?(product.sku||''):''};
 });
}
function recalc(){
 try{
   var items=readLines(),total=Core.calculate(items);
   byId('abfInvoiceTotal').textContent='OMR '+money3(total);
   Array.from(lineHost.querySelectorAll('.abf-invoice-line')).forEach(function(row,i){var item=items[i];row.querySelector('[aria-live]').textContent='Line total: OMR '+money3(item.lineTotal);});
 }catch(e){byId('abfInvoiceTotal').textContent='Check line values';}
}
function closeRepairInvoice(){repairModal.classList.remove('open');}
byId('abfCloseInvoice').addEventListener('click',closeRepairInvoice);
byId('abfCancelInvoice').addEventListener('click',closeRepairInvoice);
byId('abfAddInvoiceLine').addEventListener('click',addLine);
var originalOpenModal=window.openModal;
window.openModal=function(type,editIndex){
 if(type==='sale'){
   if(editIndex!==undefined&&editIndex!==null){alert('Posted invoices cannot be edited. Use Void & return, then create a corrected invoice.');return;}
   invoiceForm.reset();lineHost.innerHTML='';invoiceForm.elements.date.value=new Date().toISOString().slice(0,10);
   invoiceForm.elements.invoiceNo.value=typeof nextInvoiceNo==='function'?nextInvoiceNo():'ABF-'+Date.now();
   addLine();repairModal.classList.add('open');return;
 }
 return originalOpenModal.apply(this,arguments);
};
window.editSale=function(){alert('Posted invoices are locked to protect billing and inventory history. Use Void & return, then create a corrected invoice.');};
window.deleteSale=function(){alert('Invoices cannot be deleted. Use Void & return to preserve the audit trail and restore stock.');};

async function createInvoice(payload,items){
 var invoiceNo=String(payload.invoiceNo||'').trim();
 if(!invoiceNo)throw new Error('Invoice number is required.');
 if((data.sales||[]).some(function(s){return String(s.invoiceNo||'').trim().toLowerCase()===invoiceNo.toLowerCase();}))throw new Error('This invoice number already exists.');
 var result=Core.validate(items,data.products||[]);
 var remoteItems=items.map(function(item){
   var product=item.productId&&(data.products||[]).find(function(p){return String(p.id)===String(item.productId);});
   return {productId:product?(product.cloudId||product.id):null,productName:item.productName,sku:item.sku||'',quantity:item.quantity,unitPrice:item.unitPrice,lineTotal:item.lineTotal};
 });
 var cloudInvoiceId=null;
 if(typeof sbSession!=='undefined'&&sbSession){
   await safeSyncProductsToCloud();
   var c=sbConfig(),token=await sbFreshToken();
   var response=await fetch(c.url+'/rest/v1/rpc/abf_create_invoice_with_stock',{method:'POST',headers:{'Content-Type':'application/json',apikey:c.key,Authorization:'Bearer '+token},body:JSON.stringify({p_invoice:{invoiceNo:invoiceNo,date:payload.date,customer:payload.customer,phone:payload.phone,vehicle:payload.vehicle,description:items.map(function(x){return x.productName+' × '+x.quantity;}).join(', '),payment:payload.payment,total:result.total},p_items:remoteItems})});
   if(!response.ok)throw new Error('Cloud invoice rejected; local stock was not changed. '+(await response.text()).slice(0,240));
   cloudInvoiceId=await response.json();
 }
 Object.keys(result.required).forEach(function(id){
   var p=data.products.find(function(x){return String(x.id)===String(id);});
   p.qty=Core.round3(Number(p.qty)-result.required[id]);
 });
 data.stockMovements=data.stockMovements||[];
 items.forEach(function(item){
   if(item.productId)data.stockMovements.push({id:uuid(),productId:item.productId,type:'sale',quantityDelta:-item.quantity,reference:invoiceNo,date:payload.date,cloudSyncPending:!cloudInvoiceId});
 });
 var sale={id:uuid(),date:payload.date,invoiceNo:invoiceNo,customer:payload.customer,phone:payload.phone,vehicle:payload.vehicle,description:items.map(function(x){return x.productName+' × '+x.quantity;}).join(', '),payment:payload.payment,total:result.total,items:items.map(function(x){return {productId:x.productId,productName:x.productName,sku:x.sku||'',quantity:x.quantity,unitPrice:x.unitPrice,lineTotal:x.lineTotal};}),status:'posted'};
 if(cloudInvoiceId)sale.cloudInvoiceId=cloudInvoiceId;
 data.sales.push(sale);
 closeRepairInvoice();render();
}
invoiceForm.addEventListener('submit',async function(event){
 event.preventDefault();
 var submit=invoiceForm.querySelector('[type="submit"]');
 if(submit.disabled)return;
 submit.disabled=true;submit.textContent='Saving…';
 try{
   var payload=Object.fromEntries(new FormData(invoiceForm).entries());
   var items=readLines();
   if(items.some(function(item){return !String(item.productName||'').trim();}))throw new Error('Enter a description for each service or custom item.');
   var checked=Core.validate(items,data.products||[]);
   if(!Number.isFinite(checked.total)||checked.total<0)throw new Error('Invoice total is invalid.');
   await createInvoice(payload,items);
 }catch(error){alert(error.message||'Invoice could not be saved.');}
 finally{submit.disabled=false;submit.textContent='Save invoice';}
});

/* Void is an auditable accounting action, not a delete. Cloud reversal completes before local records change. */
window.voidSale=async function(index){
 var sale=data.sales[index];if(!sale||sale.status==='voided')return;
 var cloudReturned=false;
 var pendingOfflineSale=(data.stockMovements||[]).some(function(m){return m.reference===sale.invoiceNo&&m.type==='sale'&&m.cloudSyncPending;});
 if(!confirm('Void invoice '+(sale.invoiceNo||'')+'? This preserves the invoice and returns its sold stock.'))return;
 try{
   if(typeof sbSession!=='undefined'&&sbSession&&(sale.cloudInvoiceId||sale.cloudSynced||sale.productId)){
     var c=sbConfig(),token=await sbFreshToken();
     var response=await fetch(c.url+'/rest/v1/rpc/abf_void_invoice_with_stock',{method:'POST',headers:{'Content-Type':'application/json',apikey:c.key,Authorization:'Bearer '+token},body:JSON.stringify({p_invoice_no:sale.invoiceNo})});
     if(!response.ok){var cloudError=await response.text();if(cloudError.indexOf('Invoice not found')<0)throw new Error('Cloud return failed; local records were not changed. '+cloudError.slice(0,220));}else{cloudReturned=true;}
   }
   var lines=sale.items||((sale.productId&&sale.productQty)?[{productId:sale.productId,quantity:sale.productQty}]:[]);
   data.stockMovements=data.stockMovements||[];
   lines.forEach(function(line){
     if(!line.productId)return;
     var product=data.products.find(function(p){return String(p.id)===String(line.productId);});
     if(product)product.qty=Core.round3(Number(product.qty||0)+Number(line.quantity||0));
     data.stockMovements.push({id:uuid(),productId:line.productId,type:'return',quantityDelta:Number(line.quantity||0),reference:sale.invoiceNo,date:new Date().toISOString().slice(0,10),cloudSyncPending:!cloudReturned&&pendingOfflineSale});
   });
   sale.status='voided';sale.voidedAt=new Date().toISOString();
   render();
 }catch(error){alert(error.message||'Invoice could not be voided.');}
};

var originalRender=window.render;
window.render=function(){
 originalRender();
 var active=(data.sales||[]).filter(function(s){return s.status!=='voided';});
 var total=active.reduce(function(sum,s){return sum+Number(s.total||0);},0);
 if(byId('mSales'))byId('mSales').textContent='OMR '+money3(total);
 if(byId('rSales'))byId('rSales').textContent=money3(total);
 if(byId('rCount'))byId('rCount').textContent=active.length;
 if(byId('netTotal'))byId('netTotal').textContent='OMR '+money3(total-(data.expenses||[]).reduce(function(sum,x){return sum+Number(x.amount||0);},0));
 var rows=byId('saleRows');
 if(rows){
   rows.innerHTML=(data.sales||[]).map(function(s,i){
     var status=s.status==='voided'?' <span class="tag">Voided</span>':'';
     var actions='<button class="btn" type="button" data-print="'+i+'">Print</button>';
     if(s.status!=='voided')actions+=' <button class="btn" type="button" data-void="'+i+'">Void &amp; return</button>';
     return '<tr><td>'+h(s.date)+'</td><td>'+h(s.customer)+'</td><td>'+h(s.description)+status+'</td><td>'+h(s.payment)+'</td><td>'+('OMR '+money3(s.total))+'</td><td>'+actions+'</td></tr>';
   }).reverse().join('')||'<tr><td colspan="6" class="empty">No records yet</td></tr>';
   rows.querySelectorAll('[data-print]').forEach(function(button){button.addEventListener('click',function(){printInvoice(Number(button.dataset.print));});});
   rows.querySelectorAll('[data-void]').forEach(function(button){button.addEventListener('click',function(){voidSale(Number(button.dataset.void));});});
 }
};
})();
