(function(root){
  function round3(value){
    var n=Number(value);
    if(!Number.isFinite(n)) throw new Error('Enter a valid number.');
    return Math.round((n+Number.EPSILON)*1000)/1000;
  }
  function lineTotal(quantity,unitPrice){
    var q=round3(quantity),p=round3(unitPrice);
    if(q<=0) throw new Error('Quantity must be greater than zero.');
    if(p<0) throw new Error('Unit price cannot be negative.');
    var qMilli=Math.round(q*1000),pMilli=Math.round(p*1000);
    return Math.round(qMilli*pMilli/1000)/1000;
  }
  function calculate(items){
    if(!Array.isArray(items)||items.length<1||items.length>100) throw new Error('An invoice must contain between 1 and 100 lines.');
    return round3(items.reduce(function(sum,item){return sum+lineTotal(item.quantity,item.unitPrice);},0));
  }
  function validate(items,products){
    var total=calculate(items),required={};
    items.forEach(function(item){
      var expected=lineTotal(item.quantity,item.unitPrice);
      if(item.lineTotal!==undefined&&round3(item.lineTotal)!==expected) throw new Error('An invoice line total does not match quantity × unit price.');
      if(item.productId){
        required[item.productId]=(required[item.productId]||0)+round3(item.quantity);
      }
    });
    Object.keys(required).forEach(function(id){
      var product=(products||[]).find(function(p){return String(p.id)===String(id);});
      if(!product) throw new Error('A selected inventory product no longer exists.');
      if(round3(product.qty||0)<required[id]) throw new Error('Insufficient stock for '+product.name+'. Available: '+round3(product.qty||0));
    });
    return {total:total,required:required};
  }
  var api={round3:round3,lineTotal:lineTotal,calculate:calculate,validate:validate};
  root.ABFRepairCore=api;
  if(typeof module!=='undefined'&&module.exports) module.exports=api;
})(typeof globalThis!=='undefined'?globalThis:this);
