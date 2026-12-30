// Trusted, offline desktop adapter. Rendering is the approved v5 markup and CSS.
let host=window.ROUTEX_HOST_INITIAL;
window.addEventListener('error',event=>{window.ROUTEX_UI_ERROR=event.message;});
state.autoswitchOpen=false;
let autoswitchForm='';
const pending=new Map();let requestId=0;
function rpc(command,args={}){return new Promise((resolve,reject)=>{const id=++requestId;pending.set(id,{resolve,reject});window.chrome.webview.postMessage({id,command,args});});}
function hostCall(command,args={}){return rpc(command,args).catch(error=>{toast(error.message);throw error;});}
const desktopSettingMap={routingRowSpacing:'RoutingRowSpacing',killSwitch:'KillSwitch',backupEnabled:'BackupEnabled',backupConfig:'BackupTunnel',config:'PrimaryTunnel',server:'ActiveServer',autoConnect:'AutoConnect',dns:'DnsViaTunnel',failover:'FailoverSec',recover:'RecoverSec',retry:'RetryPrimaryMin',ru:'BypassRu',ipv4:'TunBlockIpv6',stack:'TunStack',autoMonitor:'AutoStartMonitor',probeVpnWhenDisconnected:'ProbeVpnWhenDisconnected',speedOn:'SpeedOn',widgetPing:'WidgetPing',widgetSpeed:'WidgetSpeed',widgetSplit:'WidgetSplit',sidePing:'SidePing',sideSpeed:'SideSpeed',speedChart:'SpeedChart',minTray:'MinimizeToTray',closeTray:'CloseToTray',widget:'ShowWidget',widgetTop:'WidgetTopMost',widgetOpacity:'WidgetOpacity',notifications:'Notify',autorun:'Autorun',startMin:'StartMinimized',systemProxy:'SysProxy',blockAds:'BlockAds',allowLan:'AllowLan',socksPort:'SocksPort',httpPort:'HttpPort',testUrl:'TestUrl',speedUrl:'SpeedUrl',speedSec:'SpeedSec',wireSock:'WiresockPath',wireLog:'WiresockLogLevel',wireAdapter:'WiresockAdapter',zapretDir:'ZapretDir',gameTcp:'GameTcp',gameUdp:'GameUdp',excludedRefresh:'ExclRefreshSec',hybridMode:'HybridMode',curlPath:'CurlPath',vpnProxy:'VpnProxy',directAdapter:'DirectInterface',probeUrl:'ProbeUrl',directProbeUrl:'DirectProbeUrl',pollTimeout:'TimeoutSec',downAfter:'DownAfterFails',mtuHost:'PingHost',pingCount:'PingCount',testDown:'DownloadMB',testUp:'UploadMB',streams:'Streams',goodMs:'GoodMs',warnMs:'WarnMs',dnsDomains:'DnsDomains',testSites:'Sites',logDir:'LogDir',logToFile:'LogToFile',logProbes:'LogProbes',pollRate:'PollRate',ipNewOnly:'IpNewOnly',logEach:'LogPolls',asEnabled:'AsEnabled',asInterval:'AsInterval',asTimeout:'AsTimeout',asFails:'AsFails',asLatency:'AsMaxLatency',asSlowCount:'AsSlowCount',asPreTest:'AsPreTest',asBgTest:'AsBgTestMin',asReturn:'AsReturnPreferred',asReturnMin:'AsReturnMin',asCooldown:'AsCooldown',asMaxHour:'AsMaxPerHour',asSkip:'AsSkipFailedMin',asDpi:'AsDpiFallback',subTun:'TunMode',subStartup:'XrayAutoConnect',updateNotify:'UpdNotify',notifyDelayOn:'AppNotifyDelayOn',notifyDelay:'AppNotifyDelayMin',checkUpdates:'CheckUpdates',trackZapret:'UpdZapret',trackXray:'UpdXray',uiLocked:'UiLocked',showAppIcons:'ShowAppIcons',bgDim:'BgDim',cardOpacity:'CardOpacity',characterWindow:'CharWindow',characterWidget:'CharWidget',charSize:'CharInsideSize',charOpacity:'CharOpacity',tgAddress:'TgHost',tgPort:'TgPort',tgSecret:'TgSecret',tgFakeTls:'TgFakeTls',tgProxyProtocol:'TgProxyProto',tgCf:'TgCf',tgH2:'TgH2',tgCustomCf:'TgCfUserOn',tgCfDomains:'TgCfUser',tgWorkerOn:'TgWorkerOn',tgWorkerDomains:'TgWorker',tgNoTls:'TgNoSecure',tgBuffer:'TgBufKb',tgPool:'TgPool',tgTestDc:'TgTestDc',tgVerbose:'TgVerbose'};
const themes=['dark','light','classic','chisa','kurumi'];
function absorb(snapshot){host=snapshot;const s=snapshot.settings;for(const [key,field]of Object.entries(desktopSettingMap))if(s[field]!==undefined)state[key]=s[field];Object.assign(state,{vpn:snapshot.active,busy:snapshot.busy,dpi:snapshot.dpi,monitoring:snapshot.monitoring,source:snapshot.source,theme:themes[s.Theme]||'dark',config:s.PrimaryTunnel,server:s.ActiveServer,backupConfig:s.BackupTunnel,selectedDpi:state.selectedDpi||s.DpiStrategy,activeDpi:s.DpiStrategy,visible:{vpn:s.SideVpn,direct:s.SideDirect,download:s.SideDownload,upload:s.SideUpload},dpiDomains:snapshot.dpiDomains,dpiNoTouch:snapshot.dpiExclude});
 state.mode=['auto','vpn','dpi'][s.Mode]||'auto';state.accent='#'+s.Accent.split(',').map(n=>Number(n).toString(16).padStart(2,'0')).join('');state.runTests=snapshot.testRunning;state.testProgress=snapshot.testProgress*100;state.errorsOnly=snapshot.logging.errorsOnly;state.routesOnly=snapshot.logging.routesOnly;
 state.asPool=['all','group','favorites'][s.AsPool];state.asStrategy=['fastest','next','random'][s.AsStrategy];state.probeFamily=['IPv4','IPv6','Auto'][s.ProbeIpFamily];state.directMethod=s.DirectMode===1?'powershell':'curl';state.gameFilter=['off','both','tcp','udp'][s.GameFilter];state.charPlacement=s.CharFrame?'frame':'inside';state.charAnchor=['bottom-left','bottom-right','top-right','top-left','center'][Math.max(0,s.CharInsideAnchor)];state.logRetention=['1 hour','1 day','1 week','1 month'][s.LogRetention];state.notifyEvery=['Immediately','Day','Week','Month'][s.AppNotifyEvery];state.coreUpdateEvery=['At startup','Every 6 hours','Every 12 hours','Daily','Weekly'][s.UpdEvery];state.fontScale=s.UiZoom||1;state.font=s.UiFont||'Segoe UI';
 try{state.customPalette={...palettes.dark,...JSON.parse(s.UiPalette||'{}')};}catch{state.customPalette={...palettes.dark};}if(s.UiCustomTheme)state.theme='custom';
 for(const [key,factor,field]of [['Buttons',1,'FontBtn'],['Large',20/11,'FontLarge'],['Medium',11/9,'FontMed'],['Small',9/8,'FontSmall']]){state['font'+key]=s[field+'Family'];state['fontSize'+key]=s[field+'Size']*factor;}
 configs=snapshot.configs;servers=snapshot.servers;dpiProfiles=snapshot.profiles;lists=snapshot.lists;eventLog=snapshot.logs;
 if(!configs.some(c=>c.id===state.selectedConfig))state.selectedConfig=configs[0]?.id;
 if(!dpiProfiles.some(c=>c.id===state.selectedDpi))state.selectedDpi=dpiProfiles[0]?.id;
 if(!servers.some(c=>c.id===state.selectedServer))state.selectedServer=servers[0]?.id;
 state.tg=!!(snapshot.tg.on??snapshot.tg.running);state.language=s.Lang;state.background=snapshot.artwork.background;state.backgroundOpacity=(100-s.BgDim)/100;state.charEdit=snapshot.artwork.editor;
 if(['chisa','kurumi'].includes(state.theme)){characters[state.theme]=snapshot.artwork.slots.map((slot,i)=>{state['charHost'+i]=slot.host;return slot.src?(characters[state.theme][i]?.src===slot.src?characters[state.theme][i]:{src:slot.src,size:140}):null;});charInside[state.theme]=snapshot.artwork.inside?{src:snapshot.artwork.inside}:null;}
}
absorb(host);
values=function(){return {vpn:host.channels.vpn.value+(host.channels.vpn.value==='—'?'':' '+host.channels.vpn.unit),direct:host.channels.direct.value+(host.channels.direct.value==='—'?'':' '+host.channels.direct.unit),download:host.currentSpeed?.download||'—',upload:host.currentSpeed?.upload||'—'};};
const desktopRender=render;
render=function(reset=false){desktopRender(reset);const title=app.querySelector('.r-chrome-brand span');if(title)title.textContent='RouteX';const demo=app.querySelector('.r-demo-tag');if(demo)demo.textContent=host.version;app.querySelectorAll('.r-sidebar-status').forEach(e=>e.lastChild.textContent=(host.active?'VPN connected':'VPN disconnected'));};
const previewWidgetRenderer=renderWidget;renderWidget=function(){if(host.uiPreview){previewWidgetRenderer();return;}app.querySelectorAll('.r-widget').forEach(e=>e.hidden=true);};
const localNavigate=navigate;navigate=function(page,tab){localNavigate(page,tab);hostCall('navigate',{name:page}).catch(()=>{});};
let applyingSnapshot=false,pointerHeld=false,queuedSnapshot=null,queuedStructureChange=false,snapshotTimer,structuralSnapshot='',paletteEditUntil=0;
const structureFields=new Set(['settings','active','busy','dpi','monitoring','source','configs','servers','lists','profiles','dpiDomains','dpiExclude','testRunning','tests','sites','siteRunning','siteStatus','logging','cores','artwork','updates']);
const measurementFields=new Set(['channels','chart','speed','currentSpeed','routeDetail','routeDetail2','monitorInfo','routeStatus','engine','engineShort']);
let queuedMeasurementsOnly=true;
document.addEventListener('pointerdown',()=>pointerHeld=true,true);
function releasePointer(){pointerHeld=false;clearTimeout(snapshotTimer);snapshotTimer=setTimeout(flushSnapshot,60);}
document.addEventListener('pointerup',releasePointer,true);document.addEventListener('pointercancel',releasePointer,true);
// Bookkeeping fields are not structure. The old list named fields that do not exist (WindowX…), so every window move,
// resize or widget drag (WinX / WinY / WinW / WinH / WidgetX…) re-rendered the whole page: menus closed, scroll jumped.
// Per-server traffic totals change every 10 s while connected; they only matter on the Subscriptions page.
function snapshotStructure(s){const settings={...s.settings};for(const key of ['LastPage','WinX','WinY','WinW','WinH','WidgetX','WidgetY','Widget2X','Widget2Y','LastUpdCheck','SideWidth'])delete settings[key];const serverRows=state.page==='subscriptions'?s.servers:s.servers.map(x=>({...x,total:''}));return JSON.stringify([settings,s.active,s.busy,s.dpi,s.monitoring,s.source,s.configs,serverRows,s.lists,s.profiles,s.dpiDomains,s.dpiExclude,s.testRunning,s.tests,s.sites,s.siteRunning,s.siteStatus,s.logging,s.cores,s.artwork]);}
function refreshMeasurements(){const v=values();for(const[key,value]of Object.entries(v))app.querySelectorAll(`[data-metric-value="${key}"],[data-widget-value="${key}"],[data-stat="${key}"]`).forEach(e=>e.textContent=value);
 if(state.page==='monitor'){app.querySelectorAll('.r-probe-card').forEach((card,i)=>{const template=document.createElement('template');template.innerHTML=monitorCard(i===1);card.replaceWith(template.content.firstElementChild);});for(const[selector,speed]of [['[data-chart]',false],['[data-speed-chart]',true]]){const target=app.querySelector(selector);if(target)updateWave(target,speed);}}
 app.querySelectorAll('[data-route-detail]').forEach(e=>e.textContent=host[e.dataset.routeDetail]||'');
}
function flushSnapshot(){if(!queuedSnapshot||pointerHeld||!window.routexStartupSettled)return;const focused=document.activeElement;
 if(app.querySelector('dialog[open],.r-options:not([hidden]),.r-entry-menu')||focused&&app.contains(focused)&&(focused.tagName==='TEXTAREA'||focused.tagName==='INPUT'&&!['checkbox','radio'].includes(focused.type))){clearTimeout(snapshotTimer);snapshotTimer=setTimeout(flushSnapshot,250);return;}
 const snapshot=queuedSnapshot;queuedSnapshot=null;
 if(queuedMeasurementsOnly){host=snapshot;refreshMeasurements();return;}
 queuedMeasurementsOnly=true;
 let changed=false;
 if(queuedStructureChange){const signature=snapshotStructure(snapshot);changed=signature!==structuralSnapshot;structuralSnapshot=signature;queuedStructureChange=false;}
 applyingSnapshot=true;absorb(snapshot);if(changed&&Date.now()<paletteEditUntil&&state.page==='settings'&&state.settingsTab==='appearance'){applyTheme();app.querySelectorAll('[data-theme-pick]').forEach(e=>e.setAttribute('aria-pressed',String(e.dataset.themePick===state.theme)));}else if(changed){const openDetails=[...app.querySelectorAll('details[open]')].map(e=>e.className);render();app.querySelectorAll('details').forEach(e=>{if(openDetails.includes(e.className))e.open=true;});}else refreshMeasurements();applyingSnapshot=false;
}
structuralSnapshot=snapshotStructure(host);
// Log page: new lines are not "structure", so the list was redrawn only when something else changed on the page
// ("Today (live)" stood still). Only the list is refreshed, and only when it differs; the scroll position is kept.
const refreshWithoutLog=refreshMeasurements;let shownLog='';
refreshMeasurements=function(){refreshWithoutLog();if(state.page!=='logs')return;const box=app.querySelector('.r-log');if(!box)return;
 const last=eventLog[eventLog.length-1],first=eventLog[0],signature=eventLog.length+'|'+(first?first.time+first.text:'')+'|'+(last?last.time+last.text:'');if(signature===shownLog)return;shownLog=signature;
 const template=document.createElement('template');template.innerHTML=renderers.logs();const fresh=template.content.querySelector('.r-log');if(!fresh||fresh.innerHTML===box.innerHTML)return;
 const atEnd=box.scrollTop+box.clientHeight>=box.scrollHeight-6,top=box.scrollTop;box.innerHTML=fresh.innerHTML;box.scrollTop=atEnd?box.scrollHeight:top;};
app.addEventListener('focusout',()=>{clearTimeout(snapshotTimer);snapshotTimer=setTimeout(flushSnapshot,80);});
window.chrome.webview.addEventListener('message',event=>{const data=event.data;if(data.kind==='reply'){const promise=pending.get(data.id);if(!promise)return;pending.delete(data.id);data.error?promise.reject(new Error(data.error)):promise.resolve(data.value);return;}if(data.kind==='snapshot-patch'){
 if(!queuedSnapshot)queuedSnapshot={...host};
 Object.assign(queuedSnapshot,data.value);
 const fields=Object.keys(data.value);
 queuedStructureChange=queuedStructureChange||fields.some(key=>structureFields.has(key));
 queuedMeasurementsOnly=queuedMeasurementsOnly&&fields.every(key=>measurementFields.has(key));
 clearTimeout(snapshotTimer);snapshotTimer=setTimeout(flushSnapshot,60);
}});
function saveDesktopSetting(key,value){return hostCall('setting',{name:key,value});}
const v5Perform=perform;
perform=function(action){const [name,id]=action.split(':');if(name==='about'){openModal('RouteX '+host.version,'<p>xray · TUN · DPI</p><p>Icons: Lucide (ISC). Interface: Microsoft WebView2.</p>',()=>{},'Close');return;}if(name==='open-autoswitch'){openModal('Server autoswitch',autoswitchForm,()=>{},'Done');return;}if(name==='server-actions'||name==='about'){v5Perform(action);return;}if(name==='mini-menu'){state.miniOpen=!state.miniOpen;renderSidebar();icons();return;}if(name==='close-dialog'){app.querySelector('dialog').close();return;}if(name==='monitor-settings'){navigate('settings','window');return;}if(name==='open-monitor'){navigate('monitor');return;}if(name==='dpi-tab'){state.dpiTab=id;render();return;}if(name==='select-dpi'){state.selectedDpi=id;render();return;}if(name==='server-columns'){state.serverColumns=state.serverColumns==='all'?'compact':'all';render();return;}
 if(name==='add-list'){openAppPicker(id);return;}
 if(name==='remove-list'){hostCall('listRemove',{name:id,value:state.selected}).catch(()=>{});return;}
 if(name==='copy-list'){copy(lists[id].filter(i=>!i.builtin).map(i=>i.id).join('\n'));return;}
 if(name==='config-protocol'){hostCall('config',{name:state.selectedConfig,field:'protocol',value:id});return;}
 if(name==='primary-config'||name==='backup-config'){saveDesktopSetting(name==='primary-config'?'config':'backupConfig',state.selectedConfig);return;}
 if(name==='connect-row'){state.selectedServer=id;hostCall('action',{name:'connect-selected',id});return;}
 if(name==='monitor-period'){state.monitorPeriod=id;render();}if(name==='run-test')state.testKind=id;
 if(name==='export-theme'){hostCall('action',{name,palette:state.theme==='custom'?state.customPalette:palettes[state.theme],accent:state.accent});return;}
 if(name==='dpi-site-add'||name==='dpi-site-paste'){const key=id==='domains'?'dpiDomains':'dpiNoTouch';openModal(name==='dpi-site-paste'?'Paste list':'Add domains / IP / CIDR',field('Entries','<textarea name="entries" rows="5" required autofocus></textarea>'),d=>hostCall('action',{name:'dpi-sites',id:key,text:state[key]+'\n'+d.entries}));return;}
 if(name==='dpi-site-clear'){hostCall('action',{name:'dpi-sites',id:id==='domains'?'dpiDomains':'dpiNoTouch',text:''});return;}
 if(name==='dpi-command'){hostCall('action',{name,selectedDpi:state.selectedDpi}).then(command=>openModal('winws.exe command',field('Read-only preview',`<textarea rows="12" readonly>${esc(command)}</textarea>`),()=>{},'Close'));return;}
 if(name==='new-link-tunnel'||name==='fill-config-link'){openModal(name==='new-link-tunnel'?'New tunnel from link':'From link',field('Link',`<textarea name="link" rows="4" required autofocus>${esc(app.querySelector('#cfg-link')?.value||'')}</textarea>`),d=>{hostCall('action',{name:'config-from-link',link:d.link,selectedConfig:name==='fill-config-link'?state.selectedConfig:''}).then(result=>{if(result?.selectedConfig)state.selectedConfig=result.selectedConfig;});});return;}
 if(name==='edit-sites'){openModal('Sites to check',field('One address per line',`<textarea name="text" rows="12">${esc(host.settings.Sites)}</textarea>`),d=>{hostCall('action',{name:'sites-save',text:d.text});});return;}
 hostCall('action',{name,id,selectedServer:state.selectedServer,selectedConfig:state.selectedConfig,selectedDpi:state.selectedDpi,period:state.monitorPeriod,vpn:state.testVpn!==false,direct:state.testDirect!==false}).then(result=>{if(result?.selectedConfig)state.selectedConfig=result.selectedConfig;if(result?.selectedDpi)state.selectedDpi=result.selectedDpi;}).catch(()=>{});
};
app.addEventListener('click',e=>{const power=e.target.closest('[data-power]');if(power){e.stopImmediatePropagation();if(state.busy)return;const connect=source=>hostCall('power',{name:power.dataset.power,selectedServer:state.selectedServer,source}).catch(()=>{});if(power.dataset.power==='vpn'&&!host.active&&host.settings.HybridMode&&state.mode!=='dpi'&&configs.length&&servers.length){openModal('Connection source',field('Use for this connection',`<select name="source"><option value="configs" ${state.page==='routing'?'selected':''}>Primary config</option><option value="subscriptions" ${state.page==='subscriptions'?'selected':''}>Subscriptions</option></select>`),data=>connect(data.source),'Connect');}else connect('');return;}
 const theme=e.target.closest('[data-theme-pick]');if(theme){e.stopImmediatePropagation();state.theme=theme.dataset.themePick;render();saveDesktopSetting('theme',state.theme).catch(()=>{});return;}
 const accent=e.target.closest('[data-accent]');if(accent){e.stopImmediatePropagation();saveDesktopSetting('accent',accent.dataset.accent).catch(()=>{});return;}
 const toggle=e.target.closest('[data-toggle]');if(toggle){e.stopImmediatePropagation();saveDesktopSetting(toggle.dataset.toggle,!state[toggle.dataset.toggle]).catch(()=>{});return;}
 const option=e.target.closest('[data-option]');if(option){const key=option.dataset.select;
 if(key==='zFile'){e.stopImmediatePropagation();state.zFile=option.dataset.option;zTexts[state.zFile]='';closeMenus();hostCall('action',{name:'dpi-read-list',id:state.zFile}).then(text=>{zTexts[state.zFile]=text;render();});return;}
 if(key.startsWith('cfg.')){e.stopImmediatePropagation();hostCall('config',{name:state.selectedConfig,field:key.slice(4),value:option.dataset.option});return;}
 if(desktopSettingMap[key]||key.startsWith('charHost')||['mode','source','stack','logRetention','asPool','asStrategy','directMethod','probeFamily','gameFilter','charPlacement','charAnchor','fontButtons','fontLarge','fontMedium','fontSmall','language','logDay','notifyEvery','coreUpdateEvery','fontScale','font'].includes(key)){e.stopImmediatePropagation();state[key]=key==='fontScale'?Number(option.dataset.option):option.dataset.option;const label=option.closest('.r-combo').querySelector('[data-combo-trigger]>span');if(label)label.textContent=option.querySelector('span').textContent;closeMenus();saveDesktopSetting(key,option.dataset.option).catch(()=>{});return;}}
},true);
app.addEventListener('change',e=>{if(applyingSnapshot)return;const input=e.target;let key=input.dataset.check||input.dataset.setting;if(/^test(Vpn|Direct)$/.test(key)){e.stopImmediatePropagation();state[key]=input.checked;render();return;}if(key){e.stopImmediatePropagation();let value=input.type==='checkbox'?input.checked:input.type==='number'||input.type==='range'?Number(input.value):input.value;saveDesktopSetting(key,value).catch(()=>{});}if(input.dataset.cfgField){e.stopImmediatePropagation();hostCall('config',{name:state.selectedConfig,field:input.dataset.cfgField,value:input.type==='checkbox'?input.checked:input.value}).catch(()=>{});}},true);
app.addEventListener('drop',e=>{const column=e.target.closest('[data-list]');if(!column||!dragged)return;e.preventDefault();e.stopImmediatePropagation();hostCall('listMove',{name:column.dataset.list,from:dragged.list,value:dragged.id}).catch(()=>{});dragged=null;},true);
// Actual measured samples; absent samples remain gaps, never synthetic values.
// Latency scale follows the bulk of the samples (90th percentile x 1.5, as the classic chart), rounded to a
// stable step: one slow probe no longer rescales the whole graph and makes every other point look like it jumped.
function latencyScale(valid){if(!valid.length)return 150;const sorted=[...valid].sort((a,b)=>a-b),top=sorted[sorted.length-1]*1.15;
 const raw=Math.max(150,sorted.length<10?top:Math.min(top,sorted[Math.floor(sorted.length*.9)]*1.5)),step=raw<=200?20:raw<=600?40:raw<=2000?200:1000;return Math.ceil(raw/step)*step;} // multiples of 20/40/200: whole numbers on every grid line
// The chart shifts left by one sample per poll. Morphing old point i into new point i animated every point
// towards its neighbour's value, so a flat line looked like it was jumping up and down: redraw instead.
updateWave=function(target,speed){target.innerHTML=chart(speed);};
chart=function(speed=false){
 const channels=speed?[host.speed.down,host.speed.up]:[host.chart.vpn,host.chart.direct];
 const width=Math.max(280,Math.round(app.querySelector('[data-chart]')?.clientWidth||app.querySelector('.rx-main').clientWidth-96)),height=235,left=38,bottom=210,plotWidth=width-left-12;
 const windowMs=speed?0:host.chart.windowSeconds*1000;
 const now=Date.now(),start=now-windowMs;
 const times=windowMs?[host.chart.timeVpn,host.chart.timeDirect]:null;
 const valid=channels.flatMap((values,channel)=>values.filter((value,i)=>Number.isFinite(value)&&value>=0&&(!times||times[channel][i]>=start)));
 const blips=[];
 const max=speed?Math.max(1,...valid)*1.2:latencyScale(valid);
 function paths(values,channel){
   const parts=[];
   let points=[];
   for(let i=0;i<values.length;i++){
     const timestamp=times?.[channel][i];
     if(times&&(!Number.isFinite(timestamp)||timestamp<start))continue;
     const progress=times?Math.min(1,(timestamp-start)/windowMs):i/Math.max(1,values.length-1);
     const x=(left+plotWidth*progress).toFixed(1),value=values[i];
     // A failed probe marks the time of the failure. A confirmed outage breaks the line.
     if(value===-1){blips.push([x,channel]);continue;}
     if(!Number.isFinite(value)){if(points.length)parts.push(points.join(' '));points=[];continue;}
     points.push(x+','+(bottom-Math.min(value,max)/max*196).toFixed(1));
   }
   if(points.length)parts.push(points.join(' '));
   return parts;
 }

 return `<svg class="r-chart" viewBox="0 0 ${width} ${height}" preserveAspectRatio="none"><g>${[0,.25,.5,.75,1].map(n=>`<line class="grid" x1="${left}" x2="${width-10}" y1="${bottom-n*196}" y2="${bottom-n*196}"/><text x="2" y="${bottom-n*196+4}">${Math.round(max*n)}</text>`).join('')}${channels.map((samples,i)=>paths(samples,i).map(points=>`<polyline class="${i?'direct':'vpn'}" points="${points}" vector-effect="non-scaling-stroke"/>`).join('')).join('')}${speed?'':blips.map(([x,i])=>`<line x1="${x}" x2="${x}" y1="${bottom-(i?2:8)}" y2="${bottom+(i?4:-2)}" stroke="var(--rx-yellow,#e5b84d)" stroke-width="2" vector-effect="non-scaling-stroke"><title>${i?'Direct':'VPN'}: one probe failed</title></line>`).join('')}${!speed&&host.chart.status?`<text x="${width/2}" y="115" text-anchor="middle">${esc(host.chart.status)}</text>`:''}</g></svg>`;};
monitorCard=function(direct=false){const c=host.channels[direct?'direct':'vpn'];return `<section class="r-panel r-probe-card"><div class="r-panelhead"><h3>${direct?'Direct (no VPN)':'VPN'}</h3>${badge(c.badge||['OFF','WAIT','GOOD','FAIR','SLOW','DOWN'][c.level],c.level===2?'good':'')}</div><small class="r-muted">${esc(c.sub)}</small><div class="r-probe-number"><i class="rx-state-dot" style="background:${c.level===2?'var(--rx-green)':'var(--rx-muted)'}"></i><strong>${esc(c.value)} ${esc(c.unit)}</strong></div><p>${esc(c.line1)}</p><small class="r-muted">${esc(c.line2)}</small><p class="r-small">${esc(c.line3)}</p><div class="r-probe-traffic"><span class="r-muted">Total traffic</span><span class="r-probe-traffic-values"><span aria-label="Downloaded">↓ ${esc(c.trafficDown||'0 B')}</span><span aria-label="Uploaded">↑ ${esc(c.trafficUp||'0 B')}</span></span></div></section>`;};
function realTable(rows){return rows.map(row=>`<tr>${row.map(cell=>`<td>${esc(cell)}</td>`).join('')}</tr>`).join('');}
const testsLayout=testsPage;
const subscriptionLayout=subscriptions;
subscriptions=function(){
 const template=document.createElement('template');template.innerHTML=subscriptionLayout();const root=template.content;
 const options=root.querySelector('.r-autoswitch-settings');if(options){const form=options.querySelector('.r-panel');form.querySelector('h3')?.remove();autoswitchForm=form.innerHTML;options.remove();}
 root.querySelector('.r-subs-status [data-combo="source"]')?.remove();
 const actions=root.querySelector('[data-action="server-actions"]');if(actions){const holder=document.createElement('span');holder.innerHTML=button('Autoswitch · '+(state.asEnabled?'On':'Off'),'open-autoswitch','repeat-2');actions.before(holder.firstElementChild);}
 const search=root.querySelector('[data-server-search]'),controls=root.querySelector('.r-subs-tabsrow>.r-toolbar');if(search&&controls){search.type='text';search.replaceWith(controls);root.querySelector('.r-subs-tabsrow').append(search);}
 const speed=root.querySelector('[data-action="speed-servers"]');if(speed)speed.innerHTML=ico('gauge')+'<span>Speed</span>';
 const latency=root.querySelector('[data-action="test-servers"]');if(latency)latency.innerHTML=ico('activity')+'<span>Latency</span>';
 if(state.serverColumns!=='all'){const head=root.querySelector('thead tr'),total=document.createElement('th');total.textContent='Total ↓';head.insertBefore(total,head.lastElementChild);root.querySelectorAll('tbody tr[data-server-row]').forEach(row=>{const cell=document.createElement('td');cell.textContent=servers.find(s=>s.id===row.dataset.serverRow)?.total||'0 B';row.insertBefore(cell,row.lastElementChild);});}
 const selected=servers.find(s=>s.id===host.settings.ActiveServer);const subtitle=root.querySelector('.r-subs-heading small');if(subtitle)subtitle.textContent=(selected?.name||'No server selected')+' · xray'+(state.subTun?' · TUN':'');
 return template.innerHTML;
};renderers.subscriptions=subscriptions;
const previousWindowSettings=windowSettings;
windowSettings=function(){const template=document.createElement('template');template.innerHTML=previousWindowSettings();template.content.querySelectorAll('[data-check="sidePing"],[data-check="sideSpeed"]').forEach(e=>e.closest('.r-setting')?.remove());template.content.querySelectorAll('[data-check^="visible."]').forEach(e=>e.disabled=false);return template.innerHTML;};
metricEnabled=function(key,widget=false){const speed=key==='download'||key==='upload';return speed?state.speedOn&&(!widget||state.widgetSpeed):state.monitoring&&(!widget||state.widgetPing);};
testsPage=function(){const template=document.createElement('template');template.innerHTML=testsLayout();template.content.querySelector('tbody').innerHTML=realTable(host.tests);const status=template.content.querySelector('.r-toolbar .r-muted');if(status)status.textContent=host.progress;return template.innerHTML;};renderers.tests=testsPage;
const sitesLayout=sitesPage;
sitesPage=function(){const template=document.createElement('template');template.innerHTML=sitesLayout();const root=template.content;
 root.querySelector('tbody').innerHTML=realTable(host.sites);
 root.querySelector('.r-preview-note').textContent=host.siteStatus;
 root.querySelector('[data-action=check-sites]').disabled=host.testRunning;
 root.querySelector('[data-action=stop-site-check]').disabled=!host.siteRunning;
 return template.innerHTML;};renderers.sites=sitesPage;
const logsLayout=logsPage;
logsPage=function(){const template=document.createElement('template');template.innerHTML=logsLayout();const comboElement=template.content.querySelector('[data-combo="logDay"]');if(comboElement)comboElement.outerHTML=combo('logDay',host.logging.days.map(d=>[d.id,d.name]),state.logDay);return template.innerHTML;};renderers.logs=logsPage;
const tgLayout=tgPage;
tgPage=function(){const template=document.createElement('template');template.innerHTML=tgLayout();const status=template.content.querySelector('.rx-state strong');if(status)status.textContent=host.tg.state;/* the switch shows whether TG Proxy is turned on; the dot and the line under it show whether it actually runs */const dot=template.content.querySelector('.rx-state-dot');if(dot)dot.style.background=host.tg.running?'var(--rx-green)':host.tg.on&&host.tg.error?'var(--rx-red,#e5484d)':host.tg.on?'var(--rx-yellow,#e5b84d)':'var(--rx-muted)';if(host.tg.on&&!host.tg.running&&host.tg.error){const st=template.content.querySelector('.rx-state');if(st){const why=document.createElement('small');why.className='r-muted';why.style.cssText='display:block;margin-top:4px;overflow-wrap:anywhere';why.textContent=host.tg.error;st.append(why);}}const address=template.content.querySelector('.r-panel>p');if(address)address.textContent=host.tg.address;const values=template.content.querySelectorAll('.r-stats p');if(values[0])values[0].textContent=host.tg.connections;if(values[1])values[1].textContent=`WS ${host.tg.ws} · CF ${host.tg.cf}`;if(values[2])values[2].textContent=host.tg.sent+' / '+host.tg.received;return template.innerHTML;};renderers.tg=tgPage;
let saveEditorTimer;
app.addEventListener('input',e=>{const el=e.target;if(el.hasAttribute('data-dpi-args')){clearTimeout(saveEditorTimer);saveEditorTimer=setTimeout(()=>hostCall('dpi',{name:state.selectedDpi,value:el.value}).catch(()=>{}),650);}if(el.hasAttribute('data-z-text')){clearTimeout(saveEditorTimer);saveEditorTimer=setTimeout(()=>hostCall('action',{name:'dpi-write-list',id:state.zFile,text:el.value}).catch(()=>{}),650);}if(el.dataset.dpiList){clearTimeout(saveEditorTimer);saveEditorTimer=setTimeout(()=>hostCall('action',{name:'dpi-sites',id:el.dataset.dpiList,text:el.value}).catch(()=>{}),650);}},true);
app.addEventListener('change',e=>{if(e.target.hasAttribute('data-dpi-name'))hostCall('action',{name:'dpi-rename',selectedDpi:state.selectedDpi,text:e.target.value}).then(result=>{if(result?.selectedDpi)state.selectedDpi=result.selectedDpi;});if(e.target.dataset.color)saveDesktopSetting('accent',e.target.value);if(e.target.dataset.palette)saveDesktopSetting('palette.'+e.target.dataset.palette,e.target.value);});
copy=function(text){hostCall('clipboard',{value:text}).then(()=>toast('Copied')).catch(()=>{});};
const dataCombo=combo;
combo=function(key,list,value,disabled=false,label=''){if(key==='logRetention')list=options(['1 hour','1 day','1 week','1 month']);if(key==='language')list=host.languages.map(l=>[l.id,l.name]);if(['fontButtons','fontLarge','fontMedium','fontSmall','font'].includes(key)){list=options(host.fonts);if(!list.some(x=>x[0]===value))list.push([value,value]);}if(key==='directAdapter')list=[['auto','Auto'],...host.adapters.map(a=>[a.id,a.name])];return dataCombo(key,list,value,disabled,label);};
const nativeCharacterLayout=renderCharacters;
renderCharacters=function(){if(!host.artwork.preview&&host.settings.CharFrame){app.querySelector('.r-character-layer').innerHTML='';return;}nativeCharacterLayout();};
const functionalRender=render;
const connectionLayout=routing;
routing=function(){const template=document.createElement('template');template.innerHTML=connectionLayout();const engine=template.content.querySelector('.rx-connection-sub');if(engine){const info=document.createElement('div');info.className='r-connection-details';info.innerHTML=`<small class="r-muted" data-route-detail="routeDetail">${esc(host.routeDetail||'')}</small><small class="r-muted" data-route-detail="routeDetail2">${esc(host.routeDetail2||'')}</small>`;engine.after(info);}return template.innerHTML;};renderers.routing=routing;
const desktopStyles=document.createElement('style');desktopStyles.textContent='.r-connection-details{display:grid;gap:6px;margin:0 0 20px;line-height:1.5;overflow-wrap:anywhere}.r-subs-toolbar{flex-wrap:wrap}.r-subs-toolbar>.r-toolbar{margin-left:auto;flex-wrap:wrap}.r-subs-tabsrow>.r-search{margin-left:auto}.r-subs-table td:last-child{white-space:nowrap}';document.head.append(desktopStyles);
render=function(reset=false){functionalRender(reset);
 if(state.page==='routing'){const title=app.querySelector('.rx-state strong');if(title)title.textContent=host.routeStatus;const engine=app.querySelector('.rx-connection-sub');if(engine)engine.textContent=host.engine;}
 if(state.page==='subscriptions'){const title=app.querySelector('.r-subs-heading h3');if(title)title.textContent=host.subscriptionState;const dot=app.querySelector('.r-subs-dot');if(dot)dot.style.background=host.subscriptionActive?'var(--rx-green)':'var(--rx-muted)';const core=app.querySelector('.r-core-label');if(core){core.textContent='xray · sing-box';if(!host.cores.xray)core.insertAdjacentHTML('beforeend',button('Install xray','install-core:xray','download'));if(!host.cores.singbox)core.insertAdjacentHTML('beforeend',button('Install sing-box','install-core:singbox','download'));}app.querySelectorAll('.r-delay').forEach(e=>{if(e.textContent.includes('—'))e.textContent='—';});}
 if(state.page==='monitor'){const footer=app.querySelector('.r-maincontent>.r-small.r-muted');if(footer)footer.textContent=host.monitorInfo;}
 app.querySelectorAll('.r-small,.r-preview-note,.r-badge').forEach(e=>{if(e.textContent==='Auto-saved in demo memory')e.textContent='Saved automatically';if(e.textContent==='PNG, JPG or WebP. The image stays in this prototype session.')e.textContent='PNG, JPG or WebP.';});
 if(host.settings.Lang!=='en'){const walker=document.createTreeWalker(app,NodeFilter.SHOW_TEXT);const nodes=[];while(walker.nextNode())nodes.push(walker.currentNode);for(const node of nodes){if(node.parentElement?.closest('script,style,textarea,[data-server-row],[data-config-row],[data-entry],.r-logrow'))continue;const original=node.textContent.trim(),translated=host.labels[original];if(translated&&translated!==original)node.textContent=node.textContent.replace(original,translated);}}
 icons();
};
// Updates: every row has its own action (before, all five buttons sent the same "check-update",
// so "Update zapret / xray / sing-box" never installed anything and "Check RouteX updates" was silent).
const updateSettingsBase=updateSettings;
updateSettings=function(){const template=document.createElement('template');template.innerHTML=updateSettingsBase();
 template.content.querySelectorAll('[data-action="check-update"]').forEach(b=>b.closest('.r-setting')?.remove());
 const u=host.updates||{},row=(label,status,action,text,icon,kind='')=>`<div class="r-setting"><div><strong>${esc(label)}</strong>${status?`<small data-update-status>${esc(status)}</small>`:''}</div>${button(text,action,icon,kind)}</div>`;
 const rows=row('RouteX',u.app||('v'+host.version),'check-update:app',u.available?(u.text||'Update RouteX'):'Check RouteX updates',u.available?'download':'refresh-cw',u.available?'primary':'')
  +row('zapret',u.zapret,'check-update:zapret','Update zapret','download')
  +row('xray',u.xray,'check-update:xray','Update xray','download')
  +row('sing-box (TUN)',u.singbox,'check-update:singbox','Update sing-box','download')   +row('mihomo (AmneziaWG)',u.mihomo||'','check-update:mihomo','Update mihomo','download')
  +row('Components','','check-update:check','Check updates','refresh-cw');
 const heading=template.content.querySelector('h3');if(heading)heading.insertAdjacentHTML('afterend',rows);else template.content.firstElementChild?.insertAdjacentHTML('afterbegin',rows);
 return template.innerHTML;};
// New RouteX version: a button at the top of the sidebar, as in 3.x.
function addUpdateButton(){const side=app.querySelector('.rx-sidebar');if(!side)return;side.querySelector('.r-app-update')?.remove();
 if(!host.updates?.available)return;const brand=side.querySelector('.rx-brand');const html=`<button type="button" class="r-button primary r-app-update" data-action="check-update:app" style="margin:0 12px 10px">${ico('download')}<span>${esc(host.updates.text||'Update RouteX')}</span></button>`;if(brand)brand.insertAdjacentHTML('afterend',html);else side.insertAdjacentHTML('afterbegin',html);}
const renderBeforeUpdateButton=render;render=function(reset=false){renderBeforeUpdateButton(reset);addUpdateButton();};
const renderSidebarBeforeUpdateButton=renderSidebar;renderSidebar=function(){renderSidebarBeforeUpdateButton();addUpdateButton();};
// Update availability and component versions are part of the structure: a change re-renders the page.
const structureBeforeUpdates=snapshotStructure;snapshotStructure=function(s){return structureBeforeUpdates(s)+JSON.stringify(s.updates||null);};
structuralSnapshot=snapshotStructure(host);
// Accessibility: form controls in settings rows take their name from the row title (screen readers read
// "Kill switch, checkbox" instead of just "checkbox"); textareas, summaries and custom focus targets get
// the same visible focus ring as buttons.
function labelControls(root=app){for(const e of root.querySelectorAll('input:not([type=hidden]),textarea,select,button')){
 if(e.getAttribute('aria-label')||e.getAttribute('aria-labelledby')||e.closest('label')?.textContent.trim()||e.id&&document.querySelector(`label[for="${CSS.escape(e.id)}"]`))continue;
 if(e.tagName==='BUTTON'&&e.textContent.trim())continue;
 const row=[e.closest('.r-setting'),e.closest('.r-field'),e.closest('.r-check'),e.parentElement?.closest('div')].find(r=>r&&r.querySelector('strong,span:not(:empty),label')?.textContent.trim());const title=row?.querySelector('strong,span,label')?.textContent.trim()||e.placeholder||e.title||e.dataset.check||e.dataset.setting||e.dataset.action||'';
 if(title)e.setAttribute('aria-label',title);}}
new MutationObserver(()=>labelControls()).observe(app,{childList:true,subtree:true});labelControls();
const a11yStyle=document.createElement('style');a11yStyle.textContent='#routex-routing-concept .rx-window textarea:focus-visible,#routex-routing-concept .rx-window summary:focus-visible,#routex-routing-concept .rx-window [tabindex]:focus-visible{outline:2px solid var(--rx-accent);outline-offset:3px}';document.head.append(a11yStyle);
// Custom application icon in the sidebar / brand (the snapshot carries it as a data URI).
const absorbBeforeIcon=absorb;absorb=function(snapshot){absorbBeforeIcon(snapshot);state.appIcon=snapshot.artwork?.icon||'';};
state.appIcon=host.artwork?.icon||'';
function applyAppIcon(){app.querySelectorAll('.rx-brand img,.r-chrome-brand img').forEach(img=>{const src=state.appIcon||logo;if(img.getAttribute('src')!==src)img.src=src;});}
const renderBeforeIcon=render;render=function(reset=false){renderBeforeIcon(reset);applyAppIcon();};
const renderSidebarBeforeIcon=renderSidebar;renderSidebar=function(){renderSidebarBeforeIcon();applyAppIcon();};
// Accent everywhere: the VPN series (Monitor chart, legend, sidebar dot) follows the chosen accent unless a
// custom palette sets its own VPN colour; input fields carry a faint accent tint (buttons and cards keep the theme colours).
// The sidebar VPN dot is green: a red accent made it look like an error.
const applyThemeBeforeAccent=applyTheme;applyTheme=function(){applyThemeBeforeAccent();if(state.theme!=='custom'&&state.accent)app.style.setProperty('--rx-vpn',state.accent);};
const accentStyle=document.createElement('style');accentStyle.textContent=`
#routex-routing-concept .rx-window .r-combo-trigger,#routex-routing-concept .rx-window input:not([type=checkbox]):not([type=radio]):not([type=range]),#routex-routing-concept .rx-window textarea{background:color-mix(in srgb,var(--rx-accent) 6%,var(--rx-field));border-color:color-mix(in srgb,var(--rx-accent) 16%,var(--rx-line))}
#routex-routing-concept .r-minirow[data-metric="vpn"] .r-marker{background:var(--rx-green)}`;
document.head.append(accentStyle);
render();
// Routing and Subscriptions: the page header, connection card and toolbars stay in place; only the
// Include / Strict / Exclude lists and the server table scroll (the whole page used to scroll).
const listScrollStyle=document.createElement('style');listScrollStyle.textContent=`
#routex-routing-concept .rx-main.rx-fixed-page{display:flex;flex-direction:column;overflow-y:auto}
#routex-routing-concept .rx-fixed-page>.r-page{flex:1 1 auto;min-height:0;display:flex;flex-direction:column}
#routex-routing-concept .rx-fixed-page .r-maincontent{flex:1 1 auto;min-height:0;display:flex;flex-direction:column}
#routex-routing-concept .rx-fixed-page .rx-top,#routex-routing-concept .rx-fixed-page .r-maincontent>*{flex:none}
#routex-routing-concept .rx-fixed-page .rx-rules{flex:1 1 auto;min-height:220px;display:flex;flex-direction:column}
#routex-routing-concept .rx-fixed-page .rx-columns{flex:1 1 auto;min-height:0;grid-template-rows:minmax(0,1fr)}
#routex-routing-concept .rx-fixed-page .rx-column{min-height:0;display:flex;flex-direction:column}
#routex-routing-concept .rx-fixed-page .rx-colhead{flex:none}
#routex-routing-concept .rx-fixed-page .rx-entries{flex:1 1 auto;min-height:0;overflow-y:auto;overscroll-behavior:contain;align-content:start;grid-auto-rows:max-content}
#routex-routing-concept .rx-fixed-page .r-subs-tablewrap{flex:1 1 auto;min-height:200px;overflow:auto;overscroll-behavior:contain}
#routex-routing-concept .rx-fixed-page .r-subs-table thead th{position:sticky;top:0;z-index:1;background:var(--rx-panel)}`;
document.head.append(listScrollStyle);
function markListScrollPage(){const main=app.querySelector('.rx-main');if(main)main.classList.toggle('rx-fixed-page',state.page==='routing'||state.page==='subscriptions');}
const renderBeforeListScroll=render;render=function(reset=false){renderBeforeListScroll(reset);markListScrollPage();};
const navigateBeforeListScroll=navigate;navigate=function(page,tab){navigateBeforeListScroll(page,tab);markListScrollPage();};
markListScrollPage();
// "+" in the Routing lists works as in the old interface: recently added apps first, then the running
// processes (icons, TCP count, search, "with connections only"), multi-select, double-click adds, manual entry.
const appPickerStyle=document.createElement('style');
appPickerStyle.textContent=`#routex-routing-concept .r-pick-tools{display:flex;gap:12px;align-items:center}
#routex-routing-concept .r-pick-tools input[type=search]{flex:1;min-width:0;font:inherit;font-size:calc(12px * var(--rx-font-scale,1));background:var(--rx-field);border:1px solid var(--rx-line);border-radius:6px;color:var(--rx-text);padding:9px 11px}
#routex-routing-concept .r-pick-tools label{display:flex;gap:6px;align-items:center;color:var(--rx-muted);font-size:calc(11px * var(--rx-font-scale,1));white-space:nowrap;cursor:pointer}
#routex-routing-concept .r-pick-list{height:min(320px,40dvh);overflow:auto;border:1px solid var(--rx-line);border-radius:6px;background:var(--rx-field);padding:4px}
#routex-routing-concept .r-pick-row{display:flex;align-items:center;gap:8px;padding:6px 8px;border-radius:5px;cursor:pointer;user-select:none;min-width:0;font-size:calc(12px * var(--rx-font-scale,1));color:var(--rx-text)}
#routex-routing-concept .r-pick-row:hover{background:var(--rx-hover)}
#routex-routing-concept .r-pick-row[aria-selected=true]{background:color-mix(in srgb,var(--rx-accent) 24%,transparent)}
#routex-routing-concept .r-pick-row>span:nth-child(2){flex:1;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
#routex-routing-concept .r-pick-row img{width:18px;height:18px;object-fit:contain;flex:none}
#routex-routing-concept .r-pick-row .r-pick-ico{width:18px;height:18px;display:flex;align-items:center;justify-content:center;border-radius:5px;background:var(--rx-soft);color:var(--rx-muted);flex:none}
#routex-routing-concept .r-pick-row .r-pick-ico svg{width:11px;height:11px}
#routex-routing-concept .r-pick-row small{color:var(--rx-muted);font-size:calc(11px * var(--rx-font-scale,1));white-space:nowrap}
#routex-routing-concept .r-pick-row small.r-pick-recent{color:var(--rx-accent)}
#routex-routing-concept .r-pick-empty{color:var(--rx-muted);font-size:calc(11px * var(--rx-font-scale,1));padding:10px 8px}`;
document.head.append(appPickerStyle);
let appPickerToken=0;
function openAppPicker(list){
 const L=text=>(host.labels&&host.labels[text])||text,token=++appPickerToken,chosen=new Set();let data=null;
 const body=`<div class="r-pick-tools"><input type="search" data-pick-search placeholder="${esc(L('Search'))}" autocomplete="off" autofocus><label><input type="checkbox" data-pick-net> ${esc(L('With connections only'))}</label></div><div class="r-pick-list" data-pick-list><div class="r-pick-empty">${esc(L('Loading…'))}</div></div>`+field(L('Manual: process name (Discord.exe), path, domain or IP'),'<textarea name="entry" rows="2"></textarea>');
 const submit=d=>{const manual=(d&&d.entry||'').trim(),value=[...chosen].concat(manual?[manual]:[]).join('\n');if(!value)return false;hostCall('listAdd',{name:list,value});};
 openModal('Add entry',body,submit,L('Add'));
 const dialog=app.querySelector('dialog'),box=dialog.querySelector('[data-pick-list]'),search=dialog.querySelector('[data-pick-search]'),net=dialog.querySelector('[data-pick-net]');
 const row=(item,recent)=>{const tail=recent?L('recent'):(item.count>1?'×'+item.count+'  ':'')+(item.conns>0?item.conns+' TCP':'');return `<div class="r-pick-row" data-pick="${esc(item.name)}" aria-selected="${chosen.has(item.name)}" title="${esc(item.path||item.name)}">${item.icon?`<img src="${item.icon}" alt="">`:`<span class="r-pick-ico">${ico(/\.exe$/i.test(item.name)||item.name.includes('\\')?'app-window':'globe')}</span>`}<span>${esc(item.name)}</span>${tail?`<small${recent?' class="r-pick-recent"':''}>${esc(tail)}</small>`:''}</div>`;};
 const draw=()=>{if(!data)return;const q=search.value.trim().toLowerCase(),match=item=>!q||item.name.toLowerCase().includes(q)||(item.path||'').toLowerCase().includes(q);
  const recent=data.recent.filter(match),running=data.running.filter(item=>match(item)&&(!net.checked||item.conns>0));
  box.innerHTML=recent.length||running.length?recent.map(item=>row(item,true)).join('')+running.map(item=>row(item,false)).join(''):`<div class="r-pick-empty">${esc(L('No entries.'))}</div>`;icons();};
 search.addEventListener('input',draw);net.addEventListener('change',draw);
 box.addEventListener('click',e=>{const item=e.target.closest('[data-pick]');if(!item)return;const name=item.dataset.pick;if(chosen.has(name))chosen.delete(name);else chosen.add(name);item.setAttribute('aria-selected',String(chosen.has(name)));});
 box.addEventListener('dblclick',e=>{const item=e.target.closest('[data-pick]');if(!item)return;chosen.add(item.dataset.pick);dialog.querySelector('form').requestSubmit();});
 search.focus();
 rpc('appPicker',{name:list}).then(result=>{if(token!==appPickerToken||!dialog.open)return;data={recent:(result&&result.recent)||[],running:(result&&result.running)||[]};draw();}).catch(error=>{if(token!==appPickerToken||!dialog.open)return;data={recent:[],running:[]};draw();toast(error.message);});
}
