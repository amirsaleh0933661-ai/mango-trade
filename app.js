const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)];
const KEY='mango_trade_journal_v1';
let trades=load();
const livePrices={};
const quoteAPI='https://data-api.binance.vision/api/v3';
function load(){try{return JSON.parse(localStorage.getItem(KEY)||'[]')}catch{return []}}
function save(){try{localStorage.setItem(KEY,JSON.stringify(trades));render();if(typeof refreshMarketComparison==='function')refreshMarketComparison()}catch(e){showToast('ذخیره‌سازی مرورگر در دسترس نیست؛ فضای ذخیره‌سازی را بررسی کن')}}
const fmt=n=>Number(n||0).toLocaleString('fa-IR',{maximumFractionDigits:2});
const money=n=>(n<0?'−':'')+fmt(Math.abs(n));
const dateNow=()=>new Date().toLocaleDateString('fa-IR',{year:'numeric',month:'long',day:'numeric'});
function pnl(t){if(t.status==='open'||t.exit===null||t.exit===undefined)return null;const gross=(t.side==='Long'?t.exit-t.entry:t.entry-t.exit)*t.quantity;return gross-(t.fee||0)}
function rr(t){if(!t.stop||!t.target||!t.entry)return null;const risk=Math.abs(t.entry-t.stop),reward=Math.abs(t.target-t.entry);return risk?reward/risk:null}
function showToast(s){const el=$('#toast');el.textContent=s;el.classList.add('show');setTimeout(()=>el.classList.remove('show'),2300)}
function markPnl(t){const q=livePrices[String(t.symbol).replace('/','').toUpperCase()];if(!q||t.status!=='open')return null;return (t.side==='Long'?q-t.entry:t.entry-q)*t.quantity-(t.fee||0)}
function tableHTML(list,compact=false){if(!list.length)return '<div class="empty-state">هنوز معامله‌ای ثبت نشده است. اولین معامله‌ات را ثبت کن.</div>';return '<div class="table-wrap"><table><thead><tr><th>دارایی</th><th>جهت</th><th>ورود / خروج</th><th>حجم</th><th>سود و زیان</th><th>وضعیت</th>'+(compact?'':'<th>تاریخ</th><th>عملیات</th>')+'</tr></thead><tbody>'+list.map(t=>{const realized=pnl(t),marked=markPnl(t),p=realized===null?marked:realized,st=t.status==='open'?(marked===null?'باز':'باز · لحظه‌ای'):p>=0?'سودده':'زیان‌ده';return '<tr><td class="symbol">'+esc(t.symbol)+'<span class="subtext">'+esc(t.market)+'</span></td><td>'+t.side+'</td><td>'+fmt(t.entry)+' / '+(t.exit==null?'—':fmt(t.exit))+'</td><td>'+fmt(t.quantity)+'</td><td class="'+(p===null?'':p>=0?'positive':'negative')+'">'+(p===null?'—':(p>0?'+':'')+money(p))+'</td><td><span class="status '+(t.status==='open'?'open':p<0?'loss':'')+'">'+st+'</span></td>'+(compact?'':'<td>'+esc(t.date)+'</td><td><button class="text-btn delete-trade" data-id="'+t.id+'">حذف</button></td>')+'</tr>'}).join('')+'</tbody></table></div>'}
function esc(s){return String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))}
function closed(){return trades.filter(t=>pnl(t)!==null)}
function render(){const done=closed(),wins=done.filter(t=>pnl(t)>0),losses=done.filter(t=>pnl(t)<0),net=done.reduce((a,t)=>a+pnl(t),0),gw=wins.reduce((a,t)=>a+pnl(t),0),gl=Math.abs(losses.reduce((a,t)=>a+pnl(t),0));$('#netPnl').textContent=(net>0?'+':'')+money(net);$('#netPnl').className=net<0?'negative':'positive';$('#pnlHint').textContent=done.length?done.length+' معامله بسته‌شده':'پس از ثبت معاملات محاسبه می‌شود';$('#tradeCount').textContent=fmt(trades.length);$('#winRate').textContent=fmt(done.length?wins.length/done.length*100:0)+'٪';$('#winHint').textContent=done.length?fmt(wins.length)+' برد از '+fmt(done.length)+' معامله':'هنوز داده‌ای ثبت نشده';const rrs=done.map(rr).filter(x=>x!==null);$('#avgRR').textContent=rrs.length?fmt(rrs.reduce((a,b)=>a+b,0)/rrs.length):'—';$('#grossWins').textContent=money(gw);$('#grossLosses').textContent=money(gl);$('#avgWin').textContent=money(wins.length?gw/wins.length:0);$('#avgLoss').textContent=money(losses.length?-gl/losses.length:0);$('#profitFactor').textContent=gl?fmt(gw/gl):gw?'∞':'—';$('#expectancy').textContent=done.length?money(net/done.length):'—';$('#bestTrade').textContent=done.length?money(Math.max(...done.map(pnl))):'—';$('#worstTrade').textContent=done.length?money(Math.min(...done.map(pnl))):'—';$('#recentTable').innerHTML=tableHTML([...trades].slice(-5).reverse(),true);filterJournal();drawChart(done)}
function filterJournal(){if(!$('#journalTable'))return;const q=($('#searchTrades')?.value||'').toLowerCase(),f=$('#filterResult')?.value||'all';const list=[...trades].reverse().filter(t=>t.symbol.toLowerCase().includes(q)||t.market.toLowerCase().includes(q)).filter(t=>f==='all'||(f==='open'?t.status==='open':f==='win'?pnl(t)>0:pnl(t)<0));$('#journalTable').innerHTML=tableHTML(list);$$('.delete-trade').forEach(b=>b.onclick=()=>{if(confirm('این معامله حذف شود؟')){trades=trades.filter(t=>t.id!==b.dataset.id);save();showToast('معامله حذف شد')}})}
function drawChart(done){const host=$('#performanceChart');if(!done.length){host.innerHTML='<div class="empty-chart">برای نمایش نمودار، معامله ثبت کن.</div>';return}let sum=0;const vals=done.map(t=>sum+=pnl(t));const w=600,h=160,pad=8,min=Math.min(0,...vals),max=Math.max(0,...vals),range=max-min||1;const pts=vals.map((v,i)=>[pad+i*(w-2*pad)/Math.max(1,vals.length-1),h-pad-(v-min)/range*(h-2*pad)]);const line=pts.map(p=>p.join(',')).join(' '),zero=h-pad-(0-min)/range*(h-2*pad);host.innerHTML='<svg class="chart-svg" viewBox="0 0 '+w+' '+h+'" preserveAspectRatio="none"><line x1="0" y1="'+zero+'" x2="'+w+'" y2="'+zero+'" stroke="#526255" stroke-dasharray="4 5"/><polyline points="'+line+'" fill="none" stroke="#b7f36a" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>'+pts.map(p=>'<circle cx="'+p[0]+'" cy="'+p[1]+'" r="3" fill="#b7f36a"/>').join('')+'</svg>'}
function openModal(){const active=$('#activeSymbol')?.textContent?.replace('/','').trim();if(active&&$('#tradeSymbolInput').value==='')$('#tradeSymbolInput').value=active;$('#tradeModal').classList.add('show');if($('#tradeSymbolInput').value)fetchTradeQuote(false)}function closeModal(){$('#tradeModal').classList.remove('show')}document.addEventListener('keydown',e=>{if(e.key==='Escape')closeModal()});
$('#addTradeTop').onclick=openModal;$('#addTrade').onclick=openModal;$('#closeModal').onclick=closeModal;$('#cancelModal').onclick=closeModal;$('#tradeModal').onclick=e=>{if(e.target.id==='tradeModal')closeModal()};

async function fetchTradeQuote(force=true){
 const input=$('#tradeSymbolInput'),status=$('#tradeQuoteStatus'),priceEl=$('#tradeQuotePrice');
 const symbol=(input.value||'').trim().toUpperCase().replace('/','');
 if(!symbol){status.textContent='ابتدا نماد را وارد کن.';return}
 const market=$('#tradeForm').elements.namedItem('market').value;
 if(market!=='Crypto'){status.textContent='قیمت خودکار فعلاً فقط برای رمزارزهای Binance Spot فعال است.';return}
 status.textContent='در حال دریافت قیمت از Binance Spot…';
 try{
  let response;
  for(const base of [quoteAPI,'https://api1.binance.com/api/v3','https://api2.binance.com/api/v3']){
   try{response=await fetch(base+'/ticker/price?symbol='+encodeURIComponent(symbol),{cache:'no-store'});if(response.ok)break}catch{}
  }
  if(!response||!response.ok)throw Error('نماد در بازار نقدی Binance پیدا نشد یا اتصال برقرار نیست');
  const data=await response.json(),price=Number(data.price);
  if(!Number.isFinite(price)||price<=0)throw Error('قیمت دریافتی معتبر نیست');
  livePrices[symbol]=price;
  const entry=$('#tradeForm').elements.namedItem('entry');
  if(force||!entry.value)entry.value=String(price);
  priceEl.textContent='قیمت زنده: '+price.toLocaleString('en-US',{maximumFractionDigits:8});
  status.textContent='✓ قیمت عمومی Binance دریافت شد · '+new Date().toLocaleTimeString('fa-IR');
 }catch(e){status.textContent='⚠ '+e.message;priceEl.textContent='قیمت زنده: —'}
}
$('#fetchTradeQuote').onclick=()=>fetchTradeQuote(true);
$('#tradeSymbolInput').addEventListener('change',()=>fetchTradeQuote(false));
$('#tradeForm').elements.namedItem('market').addEventListener('change',e=>{if(e.target.value!=='Crypto')$('#tradeQuoteStatus').textContent='قیمت خودکار فقط برای رمزارزهای Binance Spot در دسترس است.'});

$('#tradeForm').onsubmit=e=>{e.preventDefault();const d=Object.fromEntries(new FormData(e.target));const entry=Number(d.entry),exit=d.exit===''?null:Number(d.exit),quantity=Number(d.quantity),fee=Number(d.fee||0);if(entry<=0||quantity<=0||fee<0||(exit!==null&&exit<0)){showToast('مقادیر قیمت و حجم را بررسی کن');return}if(d.status==='closed'&&exit===null){showToast('برای معامله بسته‌شده قیمت خروج لازم است');return}trades.push({id:crypto.randomUUID?crypto.randomUUID():String(Date.now()),symbol:d.symbol.trim().toUpperCase(),market:d.market,side:d.side,status:d.status,entry,exit,quantity,fee,stop:d.stop?Number(d.stop):null,target:d.target?Number(d.target):null,notes:d.notes,date:dateNow(),createdAt:Date.now()});save();e.target.reset();closeModal();showToast('معامله با موفقیت ثبت شد')};
$('#searchTrades').oninput=filterJournal;$('#filterResult').onchange=filterJournal;
function calc(){
 const balance=+$('#balance').value,riskPct=+$('#riskPct').value,entry=+$('#entry').value,stop=+$('#stop').value,target=+$('#target').value,fees=+$('#fees').value,dir=$('#direction').value;
 const dist=Math.abs(entry-stop),reward=Math.abs(target-entry),feeRate=fees/100;
 const valid=[balance,riskPct,entry,stop,target,fees].every(Number.isFinite)&&balance>0&&riskPct>0&&riskPct<=100&&entry>0&&stop>0&&target>0&&fees>=0&&dist>0&&reward>0;
 const risk=valid?balance*riskPct/100:0,riskPerUnit=dist+entry*feeRate+stop*feeRate,size=valid&&riskPerUnit>0?risk/riskPerUnit:0;
 const loss=size*(dist+entry*feeRate+stop*feeRate),netReward=reward-entry*feeRate-target*feeRate,profit=size*netReward,correct=dir==='long'?stop<entry&&target>entry:stop>entry&&target<entry;
 $('#riskAmount').textContent=fmt(risk);$('#positionSize').textContent=fmt(size);$('#stopDistance').textContent=fmt(entry?dist/entry*100:0)+'٪';
 $('#potentialProfit').textContent=fmt(profit);$('#potentialProfit').className=profit>=0?'positive':'negative';$('#potentialLoss').textContent=fmt(loss);$('#potentialLoss').className='negative';
 $('#riskReward').textContent=valid&&riskPerUnit>0&&netReward>0?fmt(netReward/riskPerUnit):'—';
 const warn=$('#calcWarning');
 if(!valid){warn.textContent='⚠️ موجودی، قیمت‌ها و کارمزد باید معتبر باشند؛ ریسک باید بین صفر و ۱۰۰٪ و فاصله ورود تا حد ضرر/هدف غیرصفر باشد.';warn.classList.add('warn')}
 else if(!correct){warn.textContent='⚠️ جهت حد ضرر یا هدف با جهت معامله هم‌خوانی ندارد.';warn.classList.add('warn')}
 else if(netReward<=0){warn.textContent='⚠️ کارمزد تخمینی از سود هدف بیشتر است؛ نسبت سود به ریسک قابل قبول نیست.';warn.classList.add('warn')}
 else{warn.textContent='✓ کارمزد تخمینی ورود و خروج در حجم و سود/زیان لحاظ شد؛ لغزش و هزینه‌های واقعی ممکن است متفاوت باشند.';warn.classList.remove('warn')}
}
$$('.calc-input').forEach(el=>el.addEventListener('input',calc));
$('#exportCsv').onclick=()=>{if(!trades.length){showToast('معامله‌ای برای خروجی وجود ندارد');return}const rows=[['symbol','market','side','status','entry','exit','quantity','fee','pnl','date','notes'],...trades.map(t=>[t.symbol,t.market,t.side,t.status,t.entry,t.exit??'',t.quantity,t.fee,pnl(t)??'',t.date,t.notes||''])];const csv='\ufeff'+rows.map(r=>r.map(v=>'"'+String(v).replace(/"/g,'""')+'"').join(',')).join('\n');const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([csv],{type:'text/csv;charset=utf-8'}));a.download='mango-trade-journal.csv';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)};
const titles={ 'trade-laws':'تجارت و قوانین',guides:'راهنمای ساده',market:'ترمینال بازار',overview:'نمای کلی',journal:'ژورنال معاملات',calculator:'ماشین‌حساب ریسک',analytics:'تحلیل عملکرد'};
function go(view){$$('.view').forEach(v=>v.classList.toggle('active',v.id==='view-'+view));$$('.nav-link').forEach(b=>b.classList.toggle('active',b.dataset.view===view));$$('.mobile-dock [data-goto]').forEach(b=>b.classList.toggle('active',b.dataset.goto===view));$('#pageTitle').textContent=titles[view];$('#sidebar').classList.remove('open');window.scrollTo({top:0,behavior:'smooth'})}
$$('.nav-link').forEach(b=>b.onclick=()=>go(b.dataset.view));$$('[data-goto]').forEach(b=>b.onclick=()=>go(b.dataset.goto));$('#menuBtn').onclick=()=>$('#sidebar').classList.toggle('open');
const layoutKey='mango_trade_layout_v1';
function setLayout(mode){document.body.dataset.layout=mode;$$('.layout-btn').forEach(b=>b.classList.toggle('active',b.dataset.layout===mode));try{localStorage.setItem(layoutKey,mode)}catch{}}
let savedLayout='';try{savedLayout=localStorage.getItem(layoutKey)||''}catch{}
setLayout(savedLayout||((window.matchMedia&&window.matchMedia('(max-width: 700px)').matches)?'mobile':'desktop'));
$$('.layout-btn').forEach(b=>b.addEventListener('click',()=>setLayout(b.dataset.layout)));

async function refreshMarketComparison(){
 const host=$('#marketCompareTable'),summary=$('#compareSummary');
 const list=trades.slice(-12).reverse();
 if(!list.length){host.innerHTML='<div class="empty-state">هنوز معامله‌ای برای مقایسه ثبت نشده است.</div>';summary.innerHTML='<div><small>قابل مقایسه</small><b>۰</b></div><div><small>میانگین بازده معامله</small><b>—</b></div><div><small>حرکت جهت‌دار بازار</small><b>—</b></div><div><small>عملکرد نسبی</small><b>—</b></div>';return}
 host.innerHTML='<div class="empty-state">در حال دریافت قیمت زنده '+list.length+' معامله…</div>';
 const unique=[...new Set(list.filter(t=>t.market==='Crypto').map(t=>t.symbol.replace('/','').toUpperCase()))];
 let cursor=0;const workers=Array.from({length:4},async()=>{while(cursor<unique.length){const symbol=unique[cursor++];try{let r;for(const base of [quoteAPI,'https://api1.binance.com/api/v3','https://api2.binance.com/api/v3']){try{r=await fetch(base+'/ticker/price?symbol='+encodeURIComponent(symbol),{cache:'no-store'});if(r.ok)break}catch{}}if(r&&r.ok){const d=await r.json();livePrices[symbol]=Number(d.price)}}catch{}}});
 await Promise.all(workers);
 const rows=list.map(t=>{const symbol=t.symbol.replace('/','').toUpperCase(),current=livePrices[symbol],entry=Number(t.entry),qty=Number(t.quantity),closed=pnl(t),marked=markPnl(t),tradePct=closed!==null?closed/(entry*qty||1)*100:current?marked/(entry*qty||1)*100:null,raw=current?((current-entry)/entry*100):null,marketPct=raw===null?null:(t.side==='Long'?raw:-raw),alpha=marketPct===null||tradePct===null?null:tradePct-marketPct;return {...t,symbol,current,tradePct,marketPct,alpha}});
 const valid=rows.filter(x=>Number.isFinite(x.tradePct)&&Number.isFinite(x.marketPct));
 const avg=k=>valid.length?valid.reduce((s,x)=>s+x[k],0)/valid.length:null;
 const avT=avg('tradePct'),avM=avg('marketPct'),avA=avg('alpha');
 const val=(v)=>v===null?'—':(v>0?'+':'')+fmt(v)+'٪';
 summary.innerHTML='<div><small>قابل مقایسه</small><b>'+valid.length+'</b></div><div><small>میانگین بازده معامله</small><b class="'+(avT>=0?'positive':'negative')+'">'+val(avT)+'</b></div><div><small>حرکت جهت‌دار بازار</small><b class="'+(avM>=0?'positive':'negative')+'">'+val(avM)+'</b></div><div><small>عملکرد نسبی</small><b class="'+(avA>=0?'positive':'negative')+'">'+val(avA)+'</b></div>';
 host.innerHTML='<div class="table-wrap"><table><thead><tr><th>دارایی</th><th>جهت</th><th>قیمت ورود</th><th>قیمت فعلی</th><th>بازده معامله</th><th>حرکت جهت‌دار بازار</th><th>اختلاف عملکرد</th></tr></thead><tbody>'+rows.map(x=>'<tr><td class="symbol">'+esc(x.symbol)+'<span class="subtext">'+esc(x.date)+'</span></td><td>'+x.side+'</td><td>'+fmt(x.entry)+'</td><td>'+(x.current?Number(x.current).toLocaleString('en-US',{maximumFractionDigits:8}):'—')+'</td><td class="'+(x.tradePct>=0?'positive':'negative')+'">'+val(x.tradePct)+'</td><td class="'+(x.marketPct>=0?'positive':'negative')+'">'+val(x.marketPct)+'</td><td class="'+(x.alpha>=0?'positive':'negative')+'">'+val(x.alpha)+'</td></tr>').join('')+'</tbody></table></div>';
 render();
}
$('#refreshCompare').onclick=refreshMarketComparison;

$('#today').textContent=dateNow();calc();render();refreshMarketComparison();setInterval(()=>{if(trades.length)refreshMarketComparison()},60000);