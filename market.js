/* Mango Trade — live spot terminal with candle-pattern recognition.
   Public Binance market data only. No account keys, trading permissions or order execution. */
(()=>{
'use strict';
const $=s=>document.querySelector(s), API='https://data-api.binance.vision/api/v3', WS='wss://data-stream.binance.vision/stream?streams=';
const fallbackSymbols=['BTCUSDT','ETHUSDT','BNBUSDT','SOLUSDT','XRPUSDT','ADAUSDT','DOGEUSDT','AVAXUSDT','LINKUSDT','LTCUSDT','TRXUSDT','DOTUSDT'];
let symbols=[...fallbackSymbols],allSymbols=[...fallbackSymbols],names={},active='BTCUSDT',interval='1m',chart,candleSeries,volumeSeries,ma20Series,ma50Series,patternMarkers=null,klineSocket,flowSocket,tickerSocket,retryTimer=null,flowItems=[],tickerData={},allCandles=[],patternResults=[],indicatorState={patterns:true,sma20:true,sma50:true,volume:true},marketLoadToken=0,scanResults=[],scanBusy=false,scanInterval=null;
const icons={BTCUSDT:'₿',ETHUSDT:'◆',BNBUSDT:'◆',SOLUSDT:'◎',XRPUSDT:'✕',ADAUSDT:'₳',DOGEUSDT:'Ð'};
const fmt=(n,d=2)=>Number(n||0).toLocaleString('en-US',{maximumFractionDigits:d});
const priceFmt=n=>{n=Number(n);return !Number.isFinite(n)?'—':n>=1000?fmt(n,2):n>=1?fmt(n,4):n>=.01?fmt(n,6):fmt(n,8)};
const pct=n=>(Number(n)>=0?'+':'')+fmt(n,2)+'%';
const label=s=>s.replace(/USDT$/,'/USDT');
function setConnection(ok,msg){const el=$('#marketConnection');if(!el)return;el.classList.toggle('live',ok);el.querySelector('span').textContent=msg;$('#chartStatus').textContent=ok?'جریان زنده فعال':'اتصال قطع است'}
function initChart(){
 const host=$('#candleChart');if(!host||!window.LightweightCharts)return;
 chart=LightweightCharts.createChart(host,{width:host.clientWidth,height:host.clientHeight,layout:{background:{type:'solid',color:'#151f19'},textColor:'#91a096',fontFamily:'ui-monospace, monospace'},grid:{vertLines:{color:'#223027'},horzLines:{color:'#223027'}},rightPriceScale:{borderColor:'#344238'},timeScale:{borderColor:'#344238',timeVisible:true,secondsVisible:false},crosshair:{mode:0},localization:{priceFormatter:priceFmt}});
 candleSeries=chart.addSeries(LightweightCharts.CandlestickSeries,{upColor:'#b7f36a',downColor:'#ff6f78',borderUpColor:'#b7f36a',borderDownColor:'#ff6f78',wickUpColor:'#b7f36a',wickDownColor:'#ff6f78',priceLineVisible:true});
 volumeSeries=chart.addSeries(LightweightCharts.HistogramSeries,{priceFormat:{type:'volume'},priceScaleId:'volume',lastValueVisible:false,priceLineVisible:false});
 chart.priceScale('volume').applyOptions({scaleMargins:{top:.82,bottom:0},borderVisible:false});
 ma20Series=chart.addSeries(LightweightCharts.LineSeries,{color:'#eacb76',lineWidth:2,priceLineVisible:false,lastValueVisible:false});
 ma50Series=chart.addSeries(LightweightCharts.LineSeries,{color:'#79a9ff',lineWidth:2,priceLineVisible:false,lastValueVisible:false});
 if(LightweightCharts.createSeriesMarkers)patternMarkers=LightweightCharts.createSeriesMarkers(candleSeries,[]);
 chart.subscribeCrosshairMove(param=>{if(!param||!param.time)return;const c=param.seriesData.get(candleSeries);if(c)$('#ohlcLine').textContent='O '+priceFmt(c.open)+'　 H '+priceFmt(c.high)+'　 L '+priceFmt(c.low)+'　 C '+priceFmt(c.close)});
 new ResizeObserver(()=>{if(chart)chart.applyOptions({width:host.clientWidth,height:host.clientHeight})}).observe(host);
}
function movingAverage(data,period){return data.map((x,i)=>i<period-1?null:{time:x.time,value:data.slice(i-period+1,i+1).reduce((a,b)=>a+b.close,0)/period}).filter(Boolean)}
const body=c=>Math.abs(c.close-c.open),range=c=>Math.max(c.high-c.low,1e-12),upper=c=>c.high-Math.max(c.open,c.close),lower=c=>Math.min(c.open,c.close)-c.low,bull=c=>c.close>c.open,bear=c=>c.close<c.open;
function detectPatterns(a){
 const out=[],add=(i,key,title,dir,desc)=>out.push({time:a[i].time,title,dir,desc,key});
 for(let i=2;i<a.length;i++){
  const p=a[i-1],c=a[i],q=a[i-2],b=body(c),r=range(c),small=b/r<.12;
  if(small)add(i,'doji','دوجی (Doji)','neutral','بدنه بسیار کوچک؛ بلاتکلیفی بازار، نه سیگنال قطعی.');
  if(lower(c)>=Math.max(b*2.2,r*.48)&&upper(c)<=r*.18&&Math.max(c.open,c.close)>=c.low+r*.62&&bear(p))add(i,'hammer','چکش (Hammer)','bull','سایه پایینی بلند پس از فشار فروش؛ احتمال برگشت صعودی با تأیید بعدی.');
  if(upper(c)>=Math.max(b*2.2,r*.48)&&lower(c)<=r*.18&&Math.min(c.open,c.close)<=c.low+r*.38&&bear(p))add(i,'invhammer','چکش معکوس (Inverted Hammer)','bull','سایه بالایی بلند پس از افت؛ نیازمند تأیید کندل بعدی.');
  if(upper(c)>=Math.max(b*2.2,r*.48)&&lower(c)<=r*.18&&Math.max(c.open,c.close)>=c.low+r*.62&&bull(p))add(i,'shooting','ستاره ثاقب (Shooting Star)','bear','رد قیمت‌های بالاتر پس از رشد؛ احتمال فشار فروش.');
  if(bull(c)&&bear(p)&&c.open<=p.close&&c.close>=p.open)add(i,'bulleng','پوشای صعودی (Bullish Engulfing)','bull','بدنه صعودی، بدنه نزولی قبلی را پوشانده است.');
  if(bear(c)&&bull(p)&&c.open>=p.close&&c.close<=p.open)add(i,'beareng','پوشای نزولی (Bearish Engulfing)','bear','بدنه نزولی، بدنه صعودی قبلی را پوشانده است.');
  if(bear(q)&&body(p)<body(q)*.55&&bull(c)&&c.close>(q.open+q.close)/2)add(i,'morning','ستاره صبحگاهی (Morning Star)','bull','الگوی سه‌کندلی احتمالی برگشت صعودی.');
  if(bull(q)&&body(p)<body(q)*.55&&bear(c)&&c.close<(q.open+q.close)/2)add(i,'evening','ستاره شامگاهی (Evening Star)','bear','الگوی سه‌کندلی احتمالی برگشت نزولی.');
  if(bear(p)&&bull(c)&&c.open<p.low&&c.close>(p.open+p.close)/2&&c.close<p.open)add(i,'piercing','خط نفوذی (Piercing Line)','bull','بسته‌شدن کندل صعودی بیش از نیمه بدنه قبلی.');
  if(bull(p)&&bear(c)&&c.open>p.high&&c.close<(p.open+p.close)/2&&c.close>p.open)add(i,'darkcloud','ابر سیاه (Dark Cloud Cover)','bear','نفوذ فروشندگان به بیش از نیمه بدنه صعودی قبلی.');
  if(i>=2){const x=a[i-2],y=a[i-1];if(bull(x)&&bull(y)&&bull(c)&&y.close>x.close&&c.close>y.close&&y.open>=Math.min(x.open,x.close)&&y.open<=Math.max(x.open,x.close)&&c.open>=Math.min(y.open,y.close)&&c.open<=Math.max(y.open,y.close))add(i,'soldiers','سه سرباز سفید (Three White Soldiers)','bull','سه کندل صعودی پیاپی با بسته‌شدن‌های بالاتر؛ مراقب ورود دیرهنگام باش.');
   if(bear(x)&&bear(y)&&bear(c)&&y.close<x.close&&c.close<y.close&&y.open>=Math.min(x.open,x.close)&&y.open<=Math.max(x.open,x.close)&&c.open>=Math.min(y.open,y.close)&&c.open<=Math.max(y.open,y.close))add(i,'crows','سه کلاغ سیاه (Three Black Crows)','bear','سه کندل نزولی پیاپی با بسته‌شدن‌های پایین‌تر.');}
 }
 return out;
}
function renderPatterns(){
 const recent=patternResults.slice(-18).reverse(),host=$('#patternList');$('#patternCount').textContent=patternResults.length+' الگو در '+Math.max(0,allCandles.length-1)+' کندل بسته‌شده';
 host.innerHTML=recent.length?recent.map(p=>'<div class="pattern-item '+(p.dir==='bull'?'bull':p.dir==='bear'?'bear':'neutral')+'"><b>'+p.title+'</b><small>'+new Date(p.time*1000).toLocaleString('fa-IR',{month:'short',day:'2-digit',hour:'2-digit',minute:'2-digit'})+'</small><em>'+p.desc+'</em></div>').join(''):'<div class="pattern-empty">در کندل‌های دریافت‌شده الگوی شناخته‌شده‌ای پیدا نشد؛ این طبیعی است.</div>';
 if(patternMarkers)patternMarkers.setMarkers(indicatorState.patterns?patternResults.map(p=>({time:p.time,position:p.dir==='bear'?'aboveBar':'belowBar',color:p.dir==='bull'?'#9de85a':p.dir==='bear'?'#ff707d':'#eacb76',shape:p.dir==='bear'?'arrowDown':'arrowUp',text:p.key==='doji'?'Doji':p.key==='hammer'?'Hammer':p.key==='invhammer'?'Inv.H':p.key==='shooting'?'Star':p.key==='bulleng'?'Bull Engulf':p.key==='beareng'?'Bear Engulf':p.key==='morning'?'Morning':p.key==='evening'?'Evening':p.key==='soldiers'?'3 Soldiers':p.key==='crows'?'3 Crows':p.key==='piercing'?'Piercing':p.key==='darkcloud'?'Dark Cloud':p.title})):[]);
}
function updateIndicators(){if(!chart)return;ma20Series.applyOptions({visible:indicatorState.sma20});ma50Series.applyOptions({visible:indicatorState.sma50});volumeSeries.applyOptions({visible:indicatorState.volume});renderPatterns()}
async function fetchFast(url,ms=9000){const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),ms);try{return await fetch(url,{signal:controller.signal,cache:'no-store'})}finally{clearTimeout(timer)}}
async function loadCandles(){
 if(!candleSeries)return;$('#chartStatus').textContent='دریافت سریع کندل‌ها…';const token=++marketLoadToken;
 const bases=[API,'https://api1.binance.com/api/v3','https://api2.binance.com/api/v3'];let rows=null,lastError=null;
 for(const base of bases){try{const r=await fetchFast(base+'/klines?symbol='+active+'&interval='+interval+'&limit=220',8500);if(!r.ok)throw Error('HTTP '+r.status);rows=await r.json();if(Array.isArray(rows)&&rows.length)break;throw Error('empty candles')}catch(e){lastError=e}}
 if(token!==marketLoadToken)return;
 if(!rows){$('#chartStatus').textContent='دریافت کندل ناموفق بود؛ اتصال شبکه یا محدودیت منطقه‌ای را بررسی کن';$('#startupClock').textContent='اتصال به منبع داده برقرار نشد';console.warn(lastError);return}
 allCandles=rows.map(k=>({time:Math.floor(k[0]/1000),open:+k[1],high:+k[2],low:+k[3],close:+k[4],volume:+k[5]}));
 candleSeries.setData(allCandles);volumeSeries.setData(allCandles.map(c=>({time:c.time,value:c.volume,color:c.close>=c.open?'#27d6a0aa':'#ff637d99'})));
 ma20Series.setData(movingAverage(allCandles,20));ma50Series.setData(movingAverage(allCandles,50));
 patternResults=detectPatterns(allCandles.slice(0,-1));renderPatterns();updateIndicators();chart.timeScale().fitContent();$('#chartStatus').textContent=allCandles.length+' کندل تاریخی · جریان زنده';$('#startupClock').textContent='نمودار آماده است · '+allCandles.length+' کندل بارگذاری شد';
}
function closeSockets(){clearTimeout(retryTimer);retryTimer=null;[klineSocket,flowSocket].forEach(s=>{try{s&&s.close()}catch{}});klineSocket=flowSocket=null}
function connectKline(){
 try{const socket=new WebSocket('wss://data-stream.binance.vision/ws/'+active.toLowerCase()+'@kline_'+interval);klineSocket=socket;
 socket.onopen=()=>{if(klineSocket===socket)setConnection(true,'اتصال زنده')};socket.onmessage=e=>{if(klineSocket!==socket)return;const k=JSON.parse(e.data).k;if(!k)return;const c={time:Math.floor(k.t/1000),open:+k.o,high:+k.h,low:+k.l,close:+k.c,volume:+k.v};candleSeries.update(c);volumeSeries.update({time:c.time,value:c.volume,color:c.close>=c.open?'#b7f36a66':'#ff6f7866'});const last=allCandles[allCandles.length-1];if(last&&last.time===c.time)allCandles[allCandles.length-1]=c;else allCandles.push(c);ma20Series.update({time:c.time,value:allCandles.slice(-20).reduce((v,x)=>v+x.close,0)/Math.min(20,allCandles.length)});ma50Series.update({time:c.time,value:allCandles.slice(-50).reduce((v,x)=>v+x.close,0)/Math.min(50,allCandles.length)});$('#ohlcLine').textContent='O '+priceFmt(c.open)+'　 H '+priceFmt(c.high)+'　 L '+priceFmt(c.low)+'　 C '+priceFmt(c.close);updateActivePrice(c.close);if(k.x){patternResults=detectPatterns(allCandles);renderPatterns()}};
 socket.onclose=()=>{if(klineSocket!==socket)return;setConnection(false,'اتصال مجدد…');clearTimeout(retryTimer);retryTimer=setTimeout(connectKline,2500)};socket.onerror=()=>{if(socket.readyState!==WebSocket.CLOSING)socket.close()};
 }catch(e){setConnection(false,'خطای اتصال')}
}
function connectFlow(){flowItems=[];$('#tradeFlow').innerHTML='';try{const socket=new WebSocket('wss://data-stream.binance.vision/ws/'+active.toLowerCase()+'@aggTrade');flowSocket=socket;socket.onmessage=e=>{if(flowSocket!==socket)return;const t=JSON.parse(e.data);flowItems.unshift({price:+t.p,qty:+t.q,time:new Date(t.T).toLocaleTimeString('fa-IR',{hour:'2-digit',minute:'2-digit',second:'2-digit'}),buy:!t.m});flowItems=flowItems.slice(0,35);$('#tradeFlow').innerHTML=flowItems.map(x=>'<div class="flow-row"><span class="'+(x.buy?'buy':'sell')+'">'+priceFmt(x.price)+'</span><span>'+fmt(x.qty,5)+'</span><span>'+x.time+'</span></div>').join('')}}catch(e){console.warn(e)}}
function updateActivePrice(price){$('#activePrice').textContent=priceFmt(price);const d=tickerData[active];if(d){$('#activeChange').textContent=pct(d.priceChangePercent??d.P);$('#activeChange').className=+(d.priceChangePercent??d.P)>=0?'positive':'negative'}}
async function load24h(symbol=active){try{const r=await fetchFast(API+'/ticker/24hr?symbol='+symbol,6500);if(!r.ok)throw Error();const d=await r.json();tickerData[symbol]=d;if(symbol===active){updateActivePrice(d.lastPrice);$('#activeChange').textContent=pct(d.priceChangePercent);$('#activeChange').className=+d.priceChangePercent>=0?'positive':'negative';$('#dayHigh').textContent=priceFmt(d.highPrice);$('#dayLow').textContent=priceFmt(d.lowPrice);$('#dayVolume').textContent=fmt(d.volume,2)+' '+symbol.replace('USDT','');$('#dayChange').textContent=pct(d.priceChangePercent);$('#dayChange').className=+d.priceChangePercent>=0?'positive':'negative'}}catch(e){console.warn('24h ticker unavailable',symbol)}}
function renderWatchlist(filter=''){
 const query=filter.trim().toUpperCase(),sort=$('#watchSort')?.value||'volume';let source=query?allSymbols.filter(s=>s.includes(query)||(names[s]||'').toUpperCase().includes(query)):[...symbols];
 source.sort((a,b)=>sort==='symbol'?a.localeCompare(b):sort==='change'?(+(tickerData[b]?.priceChangePercent||0)- +(tickerData[a]?.priceChangePercent||0)):sort==='changeDown'?(+(tickerData[a]?.priceChangePercent||0)- +(tickerData[b]?.priceChangePercent||0)):(+(tickerData[b]?.quoteVolume||0)- +(tickerData[a]?.quoteVolume||0)));
 const list=source.slice(0,60);
 $('#marketCount').textContent=query?list.length+' نتیجه از '+allSymbols.length+' جفت‌ارز':'نمایش '+symbols.length+' جفت‌ارز پرحجم از '+allSymbols.length+' نماد USDT';
 $('#watchlist').innerHTML=list.map(s=>{const d=tickerData[s],change=d?+(d.priceChangePercent??d.P):0,price=d?priceFmt(d.lastPrice??d.c):'—',vol=d?fmt((+(d.quoteVolume||0)),0):'—';return '<button class="watch-row '+(s===active?'selected':'')+'" data-symbol="'+s+'"><b>'+label(s)+'</b><em class="watch-change '+(change>=0?'up':'down')+'">'+(d?pct(change):'—')+'</em><small>'+(names[s]||s.replace('USDT',''))+'</small><small class="watch-price">'+price+'</small><small class="watch-volume">حجم '+vol+' USDT</small></button>'}).join('')||'<div class="empty-state">نمادی با این جست‌وجو پیدا نشد.</div>';
}
function updateWatchRow(symbol){
 const row=$('#watchlist')?.querySelector('[data-symbol="'+symbol+'"]');if(!row)return;
 const d=tickerData[symbol];if(!d)return;
 const change=+(d.priceChangePercent??d.P),em=row.querySelector('.watch-change'),price=row.querySelector('.watch-price'),volume=row.querySelector('.watch-volume');
 if(em){em.textContent=pct(change);em.className='watch-change '+(change>=0?'up':'down')}
 if(price)price.textContent=priceFmt(d.lastPrice??d.c);
 if(volume)volume.textContent='حجم '+fmt(+(d.quoteVolume||0),0)+' USDT';
}
function renderTicker(){const list=symbols.slice(0,10);$('#tickerStrip').innerHTML=list.map(s=>{const d=tickerData[s],change=d?+(d.priceChangePercent??d.P):0;return '<div class="ticker-item"><small>'+label(s)+'</small><em class="'+(change>=0?'up':'down')+'">'+(d?pct(change):'—')+'</em><b>'+(d?priceFmt(d.lastPrice??d.c):'—')+'</b></div>'}).join('')}
function connectTickers(){if(tickerSocket)try{tickerSocket.close()}catch{}const streams=symbols.slice(0,80).map(s=>s.toLowerCase()+'@ticker').join('/');try{const socket=new WebSocket(WS+streams);tickerSocket=socket;socket.onmessage=e=>{if(tickerSocket!==socket)return;const d=JSON.parse(e.data).data;if(d&&d.s){tickerData[d.s]=d;renderTicker();if(!$('#symbolSearch').value)updateWatchRow(d.s);if(d.s===active){$('#activePrice').textContent=priceFmt(d.c);$('#activeChange').textContent=pct(d.P);$('#activeChange').className=+d.P>=0?'positive':'negative'}}};socket.onclose=()=>{if(tickerSocket===socket)setTimeout(connectTickers,5000)};socket.onerror=()=>{if(socket.readyState!==WebSocket.CLOSING)socket.close()}}catch(e){console.warn(e)}}
async function loadMarkets(){
 try{$('#marketCount').textContent='در حال دریافت فهرست بازار…';const er=await fetchFast(API+'/exchangeInfo',8500);if(!er.ok)throw Error('market list unavailable');const info=await er.json();const available=info.symbols.filter(s=>s.status==='TRADING'&&s.quoteAsset==='USDT'&&s.isSpotTradingAllowed!==false).map(s=>{names[s.symbol]=s.baseAsset;return s.symbol});if(!available.length)throw Error('empty symbols');allSymbols=available;symbols=available.slice(0,100);renderWatchlist($('#symbolSearch').value);renderTicker();connectTickers();fetchFast(API+'/ticker/24hr',6500).then(r=>r.ok?r.json():[]).then(ticks=>{if(Array.isArray(ticks)){ticks.forEach(d=>tickerData[d.symbol]=d);symbols=available.sort((a,b)=>(+(tickerData[b]?.quoteVolume||0))-(+(tickerData[a]?.quoteVolume||0))).slice(0,100);renderWatchlist($('#symbolSearch').value);renderTicker()}}).catch(()=>{});return true
 }catch(e){console.warn('Full market list unavailable; using starter list',e);symbols=[...fallbackSymbols];allSymbols=[...fallbackSymbols];renderWatchlist($('#symbolSearch')?.value||'');renderTicker();connectTickers();$('#marketCount').textContent='فهرست جایگزین بازار · جست‌وجوی محدود';return false}
}
async function selectSymbol(s){if(!allSymbols.includes(s))return;active=s;closeSockets();flowItems=[];$('#activeSymbol').textContent=label(s);$('#coinIcon').textContent=icons[s]||s.replace('USDT','').slice(0,2);$('#coinIcon').style.background=s==='BTCUSDT'?'#f7931a':s==='ETHUSDT'?'#627eea':'linear-gradient(135deg,#15c7a2,#6578ff)';$('#instrumentMeta').textContent='BINANCE SPOT · USDT · '+(names[s]||s.replace('USDT',''));renderWatchlist($('#symbolSearch').value);connectKline();connectFlow();load24h(s);loadCandles()}

const patternNames={soldiers:'سه سرباز سفید',crows:'سه کلاغ سیاه',morning:'ستاره صبحگاهی',evening:'ستاره شامگاهی',hammer:'چکش',invhammer:'چکش معکوس',shooting:'ستاره ثاقب',bulleng:'پوشای صعودی',beareng:'پوشای نزولی',doji:'دوجی',piercing:'خط نفوذی',darkcloud:'ابر سیاه'};
function scanFilter(){return $('#scanPattern')?.value||'all'}
function renderScanner(){
 const key=scanFilter(),sort=$('#scanSort')?.value||'recent';
 let rows=scanResults.filter(x=>key==='all'||x.pattern.key===key);
 rows.sort((a,b)=>sort==='volume'?(b.volume-a.volume):sort==='change'?(b.change-a.change):sort==='changeDown'?(a.change-b.change):sort==='symbol'?a.symbol.localeCompare(b.symbol):b.pattern.time-a.pattern.time);
 $('#scanResultCount').textContent=rows.length+' نتیجه از '+scanResults.length+' تشخیص';
 $('#scanResults').innerHTML=rows.length?rows.map(x=>'<button class="scan-result '+(x.pattern.dir==='bull'?'bull':x.pattern.dir==='bear'?'bear':'neutral')+'" data-scan-symbol="'+x.symbol+'"><span class="scan-symbol"><b>'+label(x.symbol)+'</b><small>'+patternNames[x.pattern.key]+'</small></span><span class="scan-direction">'+(x.pattern.dir==='bull'?'صعودی':x.pattern.dir==='bear'?'نزولی':'خنثی')+'</span><span class="scan-stats"><b class="'+(x.change>=0?'positive':'negative')+'">'+pct(x.change)+'</b><small>حجم '+fmt(x.volume,0)+'</small></span><span class="scan-time">'+new Date(x.pattern.time*1000).toLocaleString('fa-IR',{month:'short',day:'2-digit',hour:'2-digit',minute:'2-digit'})+'</span><span class="scan-open">نمایش نمودار ←</span></button>').join(''):'<div class="scanner-empty">در بازارهای بررسی‌شده، این الگو پیدا نشد. تایم‌فریم دیگری را امتحان کن.</div>';
}
async function runPatternScan(){
 if(scanBusy)return;scanBusy=true;const button=$('#scanPatterns'),status=$('#scanStatus'),bar=$('#scanBar'),progress=$('#scanProgress');
 button.disabled=true;button.textContent='در حال اسکن…';scanResults=[];renderScanner();
 const limit=Number($('#scanLimit').value)||60,targets=(symbols.length?symbols:allSymbols).slice(0,limit),tf=interval;
 let done=0,found=0,failed=0;status.textContent='آماده‌سازی '+targets.length+' بازار در تایم‌فریم '+tf;
 const results=[];
 const worker=async symbol=>{
  try{const r=await fetchFast(API+'/klines?symbol='+symbol+'&interval='+tf+'&limit=90',9000);if(!r.ok)throw Error('HTTP '+r.status);const rows=await r.json();if(!Array.isArray(rows)||rows.length<4)throw Error('No candles');
   const candles=rows.map(k=>({time:Math.floor(k[0]/1000),open:+k[1],high:+k[2],low:+k[3],close:+k[4],volume:+k[5]}));
   const patterns=detectPatterns(candles.slice(0,-1));
   for(const p of patterns){results.push({symbol,pattern:p,volume:+(tickerData[symbol]?.quoteVolume||0),change:+(tickerData[symbol]?.priceChangePercent||0)});found++}
  }catch(e){failed++ /* one unavailable symbol should not stop the scan */}
  finally{done++;const pc=Math.round(done/targets.length*100);bar.style.width=pc+'%';progress.textContent=pc.toLocaleString('fa-IR')+'٪';status.textContent='بررسی '+done+' از '+targets.length+' بازار · '+found+' الگو';}
 };
 let cursor=0;const workers=Array.from({length:6},async()=>{while(cursor<targets.length){const symbol=targets[cursor++];await worker(symbol)}});
 try{await Promise.all(workers);if(tf!==interval){status.textContent='تایم‌فریم هنگام اسکن تغییر کرد؛ نتایج مربوط به '+tf+' هستند'}else status.textContent='اسکن تمام شد · '+(done-failed)+' بازار موفق · '+failed+' خطا';scanResults=results;scanInterval=tf;renderScanner()}
 finally{scanBusy=false;button.disabled=false;button.textContent='↻ اسکن دوباره'}
}

function init(){
 if(!$('#candleChart'))return;
 const started=Date.now(),clock=$('#startupClock');let clockTimer=setInterval(()=>{const left=Math.max(0,60-Math.floor((Date.now()-started)/1000));if(clock&&left>0&&!clock.textContent.includes('آماده است'))clock.textContent='آماده‌سازی نمودار · '+left+' ثانیه باقی‌مانده';if(left===0){clearInterval(clockTimer);if(clock&&!clock.textContent.includes('آماده است'))clock.textContent='مهلت اتصال تمام شد؛ دوباره تلاش کن'}},1000);
 initChart();if(!chart){$('#chartStatus').textContent='کتابخانه نمودار بارگذاری نشد؛ صفحه را تازه‌سازی کن';clock.textContent='کتابخانه نمودار در دسترس نیست';clearInterval(clockTimer);return}
 $('#symbolSearch').addEventListener('input',e=>renderWatchlist(e.target.value));
 $('#watchSort').addEventListener('change',()=>renderWatchlist($('#symbolSearch').value));
 $('#scanPatterns').addEventListener('click',runPatternScan);
 $('#scanPattern').addEventListener('change',()=>{document.querySelectorAll('.scan-chip').forEach(b=>b.classList.toggle('active',b.dataset.pattern===scanFilter()));if(scanInterval!==interval)runPatternScan();else renderScanner()});
 $('#scanSort').addEventListener('change',renderScanner);
 $('#scanLimit').addEventListener('change',()=>{if(scanInterval!==null)runPatternScan()});
 $('#scannerChips').addEventListener('click',e=>{const b=e.target.closest('[data-pattern]');if(!b)return;$('#scanPattern').value=b.dataset.pattern;document.querySelectorAll('.scan-chip').forEach(x=>x.classList.toggle('active',x===b));if(scanInterval!==interval)runPatternScan();else renderScanner()});
 $('#scanResults').addEventListener('click',e=>{const b=e.target.closest('[data-scan-symbol]');if(b){selectSymbol(b.dataset.scanSymbol);window.scrollTo({top:0,behavior:'smooth'})}});

 document.querySelectorAll('.tf').forEach(b=>b.onclick=()=>{document.querySelectorAll('.tf').forEach(x=>x.classList.toggle('active',x===b));interval=b.dataset.interval;scanResults=[];scanInterval=null;$('#scanStatus').textContent='تایم‌فریم تغییر کرد؛ برای دریافت نتایج تازه اسکن را اجرا کن';renderScanner();selectSymbol(active)});
 $('#watchlist').addEventListener('click',e=>{const b=e.target.closest('[data-symbol]');if(b)selectSymbol(b.dataset.symbol)});
 $('#indicatorToolbar').addEventListener('click',e=>{const b=e.target.closest('[data-indicator]');if(!b)return;const key=b.dataset.indicator;indicatorState[key]=!indicatorState[key];b.classList.toggle('active',indicatorState[key]);updateIndicators()});
 $('#fitChart').onclick=()=>chart.timeScale().fitContent();
 renderWatchlist();selectSymbol(active);loadMarkets();
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();
})();