/* Mango Trade live public crypto market module. No API key or trading permission is used. */
(()=>{
'use strict';
const $=s=>document.querySelector(s), API='https://data-api.binance.vision/api/v3', WS='wss://data-stream.binance.vision/stream?streams=';
const symbols=['BTCUSDT','ETHUSDT','BNBUSDT','SOLUSDT','XRPUSDT','ADAUSDT','DOGEUSDT','AVAXUSDT','LINKUSDT','LTCUSDT','TRXUSDT','DOTUSDT'];
const names={BTCUSDT:'Bitcoin',ETHUSDT:'Ethereum',BNBUSDT:'BNB',SOLUSDT:'Solana',XRPUSDT:'XRP',ADAUSDT:'Cardano',DOGEUSDT:'Dogecoin',AVAXUSDT:'Avalanche',LINKUSDT:'Chainlink',LTCUSDT:'Litecoin',TRXUSDT:'TRON',DOTUSDT:'Polkadot'};
const icons={BTCUSDT:'₿',ETHUSDT:'◆',BNBUSDT:'◆',SOLUSDT:'◎',XRPUSDT:'✕',ADAUSDT:'₳',DOGEUSDT:'Ð'};
let active='BTCUSDT',interval='1m',chart,candleSeries,volumeSeries,ma20Series,ma50Series,klineSocket,flowSocket,tickerSocket,retryTimer=null,flowItems=[],tickerData={},allCandles=[];
const fmt=(n,d=2)=>Number(n||0).toLocaleString('en-US',{maximumFractionDigits:d});
const priceFmt=n=>{n=Number(n);return n>=1000?fmt(n,2):n>=1?fmt(n,4):fmt(n,7)};
const pct=n=>(Number(n)>=0?'+':'')+fmt(n,2)+'%';
function setConnection(ok,msg){const el=$('#marketConnection');if(!el)return;el.classList.toggle('live',ok);el.querySelector('span').textContent=msg;$('#chartStatus').textContent=ok?'جریان زنده فعال':'اتصال قطع است'}
function initChart(){
 const host=$('#candleChart');if(!host||!window.LightweightCharts)return;
 chart=LightweightCharts.createChart(host,{width:host.clientWidth,height:host.clientHeight,layout:{background:{type:'solid',color:'#151f19'},textColor:'#91a096',fontFamily:'ui-monospace, monospace'},grid:{vertLines:{color:'#223027'},horzLines:{color:'#223027'}},rightPriceScale:{borderColor:'#344238'},timeScale:{borderColor:'#344238',timeVisible:true,secondsVisible:false},crosshair:{mode:0},localization:{priceFormatter:priceFmt}});
 candleSeries=chart.addSeries(LightweightCharts.CandlestickSeries,{upColor:'#b7f36a',downColor:'#ff6f78',borderUpColor:'#b7f36a',borderDownColor:'#ff6f78',wickUpColor:'#b7f36a',wickDownColor:'#ff6f78',priceLineVisible:true});
 volumeSeries=chart.addSeries(LightweightCharts.HistogramSeries,{priceFormat:{type:'volume'},priceScaleId:'volume',lastValueVisible:false,priceLineVisible:false});
 chart.priceScale('volume').applyOptions({scaleMargins:{top:.82,bottom:0},borderVisible:false});
 ma20Series=chart.addSeries(LightweightCharts.LineSeries,{color:'#eacb76',lineWidth:1,priceLineVisible:false,lastValueVisible:false});
 ma50Series=chart.addSeries(LightweightCharts.LineSeries,{color:'#79a9ff',lineWidth:1,priceLineVisible:false,lastValueVisible:false});
 chart.subscribeCrosshairMove(param=>{if(!param||!param.time)return;const c=param.seriesData.get(candleSeries);if(c)$('#ohlcLine').textContent='O '+priceFmt(c.open)+'　 H '+priceFmt(c.high)+'　 L '+priceFmt(c.low)+'　 C '+priceFmt(c.close)});
 new ResizeObserver(()=>{if(chart)chart.applyOptions({width:host.clientWidth,height:host.clientHeight})}).observe(host);
}
function movingAverage(data,period){return data.map((x,i)=>i<period-1?null:{time:x.time,value:data.slice(i-period+1,i+1).reduce((a,b)=>a+b.close,0)/period}).filter(Boolean)}
async function loadCandles(){
 if(!candleSeries)return;$('#chartStatus').textContent='دریافت کندل‌ها…';
 try{const r=await fetch(API+'/klines?symbol='+active+'&interval='+interval+'&limit=500');if(!r.ok)throw Error('HTTP '+r.status);const rows=await r.json();
 allCandles=rows.map(k=>({time:Math.floor(k[0]/1000),open:+k[1],high:+k[2],low:+k[3],close:+k[4],volume:+k[5]}));
 candleSeries.setData(allCandles);volumeSeries.setData(allCandles.map(c=>({time:c.time,value:c.volume,color:c.close>=c.open?'#b7f36a55':'#ff6f7855'})));
 ma20Series.setData(movingAverage(allCandles,20));ma50Series.setData(movingAverage(allCandles,50));chart.timeScale().fitContent();$('#chartStatus').textContent='۵۰۰ کندل تاریخی · جریان زنده';
 }catch(e){$('#chartStatus').textContent='خطا در دریافت داده؛ اتصال یا محدودیت منطقه‌ای را بررسی کن';console.error(e)}
}
function closeSockets(){[klineSocket,flowSocket].forEach(s=>{try{s&&s.close()}catch{}});klineSocket=flowSocket=null}
function connectKline(){
 try{klineSocket=new WebSocket('wss://data-stream.binance.vision/ws/'+active.toLowerCase()+'@kline_'+interval);
 klineSocket.onopen=()=>setConnection(true,'اتصال زنده');klineSocket.onmessage=e=>{const k=JSON.parse(e.data).k;if(!k)return;const c={time:Math.floor(k.t/1000),open:+k.o,high:+k.h,low:+k.l,close:+k.c,volume:+k.v};candleSeries.update(c);volumeSeries.update({time:c.time,value:c.volume,color:c.close>=c.open?'#b7f36a55':'#ff6f7855'});const last=allCandles[allCandles.length-1];if(last&&last.time===c.time)allCandles[allCandles.length-1]=c;else allCandles.push(c);ma20Series.setData(movingAverage(allCandles.slice(-80),20));ma50Series.setData(movingAverage(allCandles.slice(-100),50));$('#ohlcLine').textContent='O '+priceFmt(c.open)+'　 H '+priceFmt(c.high)+'　 L '+priceFmt(c.low)+'　 C '+priceFmt(c.close);updateActivePrice(c.close)};
 klineSocket.onclose=()=>{setConnection(false,'اتصال مجدد…');clearTimeout(retryTimer);retryTimer=setTimeout(connectKline,2500)};klineSocket.onerror=()=>klineSocket.close();
 }catch(e){setConnection(false,'خطای اتصال')}
}
function connectFlow(){
 flowItems=[];$('#tradeFlow').innerHTML='';
 try{flowSocket=new WebSocket('wss://data-stream.binance.vision/ws/'+active.toLowerCase()+'@aggTrade');
 flowSocket.onmessage=e=>{const t=JSON.parse(e.data);flowItems.unshift({price:+t.p,qty:+t.q,time:new Date(t.T).toLocaleTimeString('fa-IR',{hour:'2-digit',minute:'2-digit',second:'2-digit'}),buy:!t.m});flowItems=flowItems.slice(0,35);$('#tradeFlow').innerHTML=flowItems.map(x=>'<div class="flow-row"><span class="'+(x.buy?'buy':'sell')+'">'+priceFmt(x.price)+'</span><span>'+fmt(x.qty,5)+'</span><span>'+x.time+'</span></div>').join('')};
 }catch(e){console.warn(e)}
}
function updateActivePrice(price){$('#activePrice').textContent=priceFmt(price);const d=tickerData[active];if(d){$('#activeChange').textContent=pct(d.P);$('#activeChange').className=+d.P>=0?'positive':'negative'}}
async function load24h(symbol=active){
 try{const r=await fetch(API+'/ticker/24hr?symbol='+symbol);if(!r.ok)throw Error();const d=await r.json();tickerData[symbol]=d;if(symbol===active){updateActivePrice(d.lastPrice);$('#activeChange').textContent=pct(d.priceChangePercent);$('#activeChange').className=+d.priceChangePercent>=0?'positive':'negative';$('#dayHigh').textContent=priceFmt(d.highPrice);$('#dayLow').textContent=priceFmt(d.lowPrice);$('#dayVolume').textContent=fmt(d.volume,2)+' '+symbol.replace('USDT','');$('#dayChange').textContent=pct(d.priceChangePercent);$('#dayChange').className=+d.priceChangePercent>=0?'positive':'negative'}}catch(e){console.warn('24h ticker unavailable',symbol)}
}
function renderWatchlist(filter=''){
 const list=symbols.filter(s=>(s+' '+names[s]).toLowerCase().includes(filter.toLowerCase()));
 $('#watchlist').innerHTML=list.map(s=>{const d=tickerData[s],p=d?priceFmt(d.lastPrice):'—',change=d?+d.priceChangePercent:0;return '<button class="watch-row '+(s===active?'selected':'')+'" data-symbol="'+s+'"><b>'+s.replace('USDT','/USDT')+'</b><em class="'+(change>=0?'up':'down')+'">'+(d?pct(change):'—')+'</em><small>'+names[s]+'</small><small>'+p+'</small></button>'}).join('');
 document.querySelectorAll('.watch-row').forEach(b=>b.onclick=()=>selectSymbol(b.dataset.symbol));
}
function renderTicker(){$('#tickerStrip').innerHTML=symbols.slice(0,8).map(s=>{const d=tickerData[s],change=d?+d.priceChangePercent:0;return '<div class="ticker-item"><small>'+s.replace('USDT','/USDT')+'</small><em class="'+(change>=0?'up':'down')+'">'+(d?pct(change):'—')+'</em><b>'+(d?priceFmt(d.lastPrice):'—')+'</b></div>'}).join('')}
function connectTickers(){
 const streams=symbols.map(s=>s.toLowerCase()+'@ticker').join('/');
 try{tickerSocket=new WebSocket(WS+streams);tickerSocket.onmessage=e=>{const d=JSON.parse(e.data).data;if(d&&d.s){tickerData[d.s]=d;renderTicker();renderWatchlist($('#symbolSearch').value);if(d.s===active){$('#activePrice').textContent=priceFmt(d.c);$('#activeChange').textContent=pct(d.P);$('#activeChange').className=+d.P>=0?'positive':'negative'}}};tickerSocket.onclose=()=>setTimeout(connectTickers,5000);tickerSocket.onerror=()=>tickerSocket.close()}catch(e){console.warn(e)}
}
async function selectSymbol(s){
 if(!symbols.includes(s))return;active=s;closeSockets();flowItems=[];$('#activeSymbol').textContent=s.replace('USDT','/USDT');$('#coinIcon').textContent=icons[s]||s[0];$('#coinIcon').style.background=s==='BTCUSDT'?'#f7931a':s==='ETHUSDT'?'#627eea':'#26372b';
 renderWatchlist($('#symbolSearch').value);await load24h(s);await loadCandles();connectKline();connectFlow();
}
function init(){
 if(!$('#candleChart'))return;
 initChart();$('#symbolSearch').addEventListener('input',e=>renderWatchlist(e.target.value));
 document.querySelectorAll('.tf').forEach(b=>b.onclick=()=>{document.querySelectorAll('.tf').forEach(x=>x.classList.toggle('active',x===b));interval=b.dataset.interval;selectSymbol(active)});
 $('#watchlist').addEventListener('click',e=>{const b=e.target.closest('[data-symbol]');if(b)selectSymbol(b.dataset.symbol)});
 renderWatchlist();connectTickers();selectSymbol(active);symbols.forEach(s=>load24h(s));
 setInterval(()=>{if(!tickerSocket||tickerSocket.readyState!==1)symbols.forEach(s=>load24h(s).then(()=>{renderTicker();renderWatchlist($('#symbolSearch').value)}))},15000);
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();
})();