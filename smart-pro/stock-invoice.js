// ABF SMART PRO stock-linked invoice workflow. Loaded after the main app script.
function abfNewId(){return (window.crypto&&crypto.randomUUID)?crypto.randomUUID():'abf-'+Date.now()+'-'+Math.random().toString(16).slice(2)}
if(typeof data!=='undefined'&&Array.isArray(data.products))data.products.forEach(p=>{if(!p.id)p.id=abfNewId()});
function openStockInvoice(){
 const f=document.getElementById('stockInvoiceForm');if(!f)return;
 f.reset();f.elements.date.value=new Date().toISOString().slice(0,10);
 if(typeof nextInvoiceNo==='function')f.elements.invoiceNo.value=nextInvoiceNo();
 const sel=f.elements.productId;
 sel.innerHTML='<option value="">Select product</option>'+data.products.map(p=>'<option value="'+String(p.id)+'">'+String(p.name).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]))+' — OMR '+Number(p.price||0).toFixed(3)+' · Qty '+Number(p.qty||0)+'</option>').join('');
 f.elements.unitPrice.value='';f.elements.total.value='';
 document.getElementById('stockInvoiceModal').classList.add('open');
}
function closeStockInvoice(){document.getElementById('stockInvoiceModal').classList.remove('open')}
function abfStockInvoiceRecalc(){
 const f=document.getElementById('stockInvoiceForm'),p=data.products.find(x=>x.id===f.elements.productId.value);
 if(p&&!f.elements.unitPrice.dataset.manual)f.elements.unitPrice.value=Number(p.price||0).toFixed(3);
 const total=Number(f.elements.quantity.value||0)*Number(f.elements.unitPrice.value||0);
 f.elements.total.value=total.toFixed(3);
}
document.getElementById('stockInvoiceForm').addEventListener('change',e=>{
 const f=e.currentTarget;if(e.target.name==='productId'){f.elements.unitPrice.dataset.manual='';const p=data.products.find(x=>x.id===f.elements.productId.value);if(p)f.elements.unitPrice.value=Number(p.price||0).toFixed(3)}
 abfStockInvoiceRecalc();
});
document.getElementById('stockInvoiceForm').addEventListener('input',e=>{
 if(e.target.name==='unitPrice')e.target.dataset.manual='1';
 if(['quantity','unitPrice'].includes(e.target.name))abfStockInvoiceRecalc();
});
document.getElementById('stockInvoiceForm').addEventListener('submit',async e=>{
 e.preventDefault();const f=e.currentTarget,o=Object.fromEntries(new FormData(f).entries());
 const p=data.products.find(x=>x.id===o.productId),q=Number(o.quantity),unit=Number(o.unitPrice),total=Number((q*unit).toFixed(3));
 if(!p||!Number.isFinite(q)||q<=0||Number(p.qty||0)<q){alert('Product not found or insufficient stock. Available: '+(p?p.qty:0));return}
 o.invoiceNo=String(o.invoiceNo||'').trim()||(typeof nextInvoiceNo==='function'?nextInvoiceNo():'ABF-'+Date.now());
 let cloudInvoiceId=null;
 if(data.sales.some(x=>String(x.invoiceNo||'').toLowerCase()===o.invoiceNo.toLowerCase())){alert('Invoice number already exists.');return}
 if(typeof sbSession!=='undefined'&&sbSession){
  try{
   await abfSyncProductsToCloud();
   const token=await sbFreshToken(),c=sbConfig();
   const r=await fetch(c.url+'/rest/v1/rpc/abf_create_invoice_with_stock',{method:'POST',headers:{'Content-Type':'application/json','apikey':c.key,'Authorization':'Bearer '+token},body:JSON.stringify({p_invoice:{invoiceNo:o.invoiceNo,date:o.date,customer:o.customer,phone:o.phone,vehicle:o.vehicle,description:p.name,payment:o.payment,total:total},p_items:[{productId:p.cloudId||p.id,productName:p.name,sku:p.sku||'',quantity:q,unitPrice:unit,lineTotal:total}]})});
   if(!r.ok)throw new Error((await r.text()).slice(0,220));
   cloudInvoiceId=await r.json();
  }catch(err){alert('Cloud invoice failed; stock was not changed. '+err.message);return}
 }
 p.qty=Number(p.qty)-q;data.stockMovements=data.stockMovements||[];
 data.stockMovements.push({id:abfNewId(),productId:p.id,type:'sale',quantityDelta:-q,reference:o.invoiceNo,date:o.date,cloudSyncPending:!cloudInvoiceId});
 const savedSale={date:o.date,invoiceNo:o.invoiceNo,customer:o.customer,phone:o.phone,vehicle:o.vehicle,description:p.name+' × '+q,payment:o.payment,total:total,productId:p.id,productQty:q,status:'posted',items:[{productId:p.id,productName:p.name,sku:p.sku||'',quantity:q,unitPrice:unit,lineTotal:total}]};
 if(cloudInvoiceId)savedSale.cloudInvoiceId=cloudInvoiceId;
 data.sales.push(savedSale);
 closeStockInvoice();render();alert('Invoice saved. Stock deducted: '+q+' × '+p.name);
});
async function abfSyncProductsToCloud(){
 if(typeof sbSession==='undefined'||!sbSession||!data.products.length)return;
 const c=sbConfig(),token=await sbFreshToken();
 const rows=data.products.map(p=>({id:(p.id=p.id||abfNewId()),owner_id:sbSession.user.id,name:p.name,brand:p.brand||'',category:p.category||'',sku:p.sku||'',unit_cost:Number(p.cost||0),selling_price:Number(p.price||0),quantity:Number(p.qty||0)}));
 const r=await fetch(c.url+'/rest/v1/abf_products?on_conflict=id',{method:'POST',headers:{'Content-Type':'application/json','apikey':c.key,'Authorization':'Bearer '+token,'Prefer':'resolution=merge-duplicates,return=minimal'},body:JSON.stringify(rows)});
 if(!r.ok)throw new Error('Product cloud sync failed: '+(await r.text()).slice(0,180));
}
async function abfSyncAllRecordsToCloud(){
 if(typeof sbSession==='undefined'||!sbSession)return;
 await abfSyncProductsToCloud();
 const c=sbConfig(),token=await sbFreshToken();
 const headers={'Content-Type':'application/json','apikey':c.key,'Authorization':'Bearer '+token,'Prefer':'resolution=merge-duplicates,return=minimal'};
 async function upsert(table,rows,conflict){if(!rows.length)return;const r=await fetch(c.url+'/rest/v1/'+table+'?on_conflict='+conflict,{method:'POST',headers,body:JSON.stringify(rows)});if(!r.ok)throw new Error(table+' sync failed: '+(await r.text()).slice(0,160))}
 const owner=sbSession.user.id;
 const customers=(data.customers||[]).map(x=>({id:(x.id=x.id||abfNewId()),owner_id:owner,name:x.name||'',phone:x.phone||'',vehicle:x.vehicle||'',language:x.language||'English',notes:x.notes||''}));
 const expenses=(data.expenses||[]).map(x=>({id:(x.id=x.id||abfNewId()),owner_id:owner,expense_date:x.date||x.expense_date||new Date().toISOString().slice(0,10),category:x.category||'Other',description:x.description||'',payment_method:x.payment||x.payment_method||'Cash',amount:Number(x.amount||0)}));
 const appointments=(data.appointments||[]).map(x=>({id:(x.id=x.id||abfNewId()),owner_id:owner,booking_date:x.date,booking_time:x.time||'',customer_name:x.customer||'',phone:x.phone||'',vehicle:x.vehicle||'',service:x.service||'',status:x.status||'Requested'}));
 const invoices=(data.sales||[]).filter(x=>!x.productId).map(x=>({owner_id:owner,invoice_no:x.invoiceNo||('ABF-'+abfNewId().slice(0,8)),invoice_date:x.date||new Date().toISOString().slice(0,10),customer_name:x.customer||'Walk-in customer',phone:x.phone||'',vehicle:x.vehicle||'',description:x.description||'',payment_method:x.payment||'Cash',total:Number(x.total||0),currency:'OMR'}));
 const movements=(data.stockMovements||[]).filter(x=>data.products.some(p=>p.id===x.productId)).map(x=>({id:x.id||abfNewId(),owner_id:owner,product_id:x.productId,movement_type:x.type||'adjustment',quantity_delta:Number(x.quantityDelta||0),reference_type:'invoice',notes:x.reference||''}));
 await upsert('abf_customers',customers,'id');
 await upsert('abf_expenses',expenses,'id');
 await upsert('abf_appointments',appointments,'id');
 await upsert('abf_invoices',invoices,'owner_id,invoice_no');
 await upsert('abf_stock_movements',movements,'id');
}
if(typeof save==='function'){
 const abfPreviousSave=save;
 save=()=>{abfPreviousSave();if(window.sbSession){clearTimeout(window.__abfProductSyncTimer);window.__abfProductSyncTimer=setTimeout(()=>abfSyncAllRecordsToCloud().catch(e=>{if(typeof sbMsg==='function')sbMsg(e.message)}),2600)}};
}
