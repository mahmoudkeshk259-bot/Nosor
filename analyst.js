/* analyst.js v1 — مبدّل المنصات (هنجرستيشن | كيمارت) + صفحة «المحلل».
   إضافة فقط: لا يغيّر أي دالة أو بيانات قائمة. يُحمَّل بعد pro-extras.js.
   - هنجرستيشن: يقرأ من تقارير الأداء المستوردة (db.imports/db.snaps) كما هي. لا أرقام من عندنا.
   - كيمارت: بيانات منفصلة تمامًا داخل db.cfg.km (تتزامن مع Firestore مع باقي الإعدادات)، تُستورد من شيت Excel بالرفع.
   - الرسائل: تُجهَّز وتُراجَع وتُرسل بزر واتساب، لا إرسال تلقائي. */
(function(){
const PK='nosor_plat';
const PL=(typeof KMF!=='undefined'&&KMF)?'km':'hs';
const KM=()=>{db.cfg=db.cfg||{};const k=db.cfg.km=db.cfg.km||{};k.batches=k.batches||[];k.phones=k.phones||{};k.lang=k.lang||{};return k};
const X=s=>typeof esc==='function'?esc(s):String(s==null?'':s);
const nrm=s=>String(s==null?'':s).toLowerCase().replace(/[\u064B-\u065F]/g,'').replace(/[^a-z0-9\u0600-\u06FF ]+/g,' ').replace(/\s+/g,' ').trim();
const tok=s=>nrm(s).split(' ').filter(Boolean).sort().join(' ');
const N=v=>{if(v==null||v==='')return null;if(typeof v==='number')return isFinite(v)?v:null;const n=Number(String(v).replace(/[\u0660-\u0669]/g,d=>d.charCodeAt(0)-1632).replace(',','.').replace('%','').trim());return isFinite(n)&&String(v).trim()!==''?n:null};
const med=a=>{if(!a.length)return null;const s=a.slice().sort((x,y)=>x-y),m=s.length>>1;return s.length%2?s[m]:(s[m-1]+s[m])/2};
const r1=v=>Math.round(v*10)/10;
const pc=v=>v==null?'—':r1(v<=1?v*100:v)+'%';
const hsh=s=>{let h=5381;for(let i=0;i<s.length;i++)h=((h<<5)+h+s.charCodeAt(i))|0;return String(h)};
const AS={sel:{a:'',b:''},tab:'an',hsw:0,pend:null};
window.__AN=AS;

/* ---------- كيمارت: أعمدة الشيت (كما هي في ملف Keemart Performance) ---------- */
const HD={vendor:'vendor',courier:'courier',store:'store',push:'push-to-delivery orders',deliv:'orders delivered',late:'vendor-delivery late orders',major:'vendor major delayed orders',ontime:'vendor on_time delivery rate',majorRate:'vendor major delay rate',premark:'vendor pre-marked as delivered orders',premarkRate:'vendor pre-mark as delivered rate',neg:'vendor-delivery negative feedback orders',negRate:'vendor-delivery negative feedback rate',pos:'vendor-delivery positive feedback orders',validTime:'total valid order time',r30:'30-min delivery rate',r20:'20-min delivery rate',r15:'15-min delivery rate'};
const HK={};Object.keys(HD).forEach(k=>HK[nrm(HD[k])]=k);
function readKM(wb){const out=[];wb.SheetNames.forEach(sn=>{const A=XLSX.utils.sheet_to_json(wb.Sheets[sn],{header:1,defval:null,raw:true});
 let hi=-1;for(let i=0;i<Math.min(A.length,5);i++){const ks=(A[i]||[]).map(h=>HK[nrm(h)]||null);if(ks.includes('courier')&&ks.includes('deliv')){hi=i;break}}
 if(hi<0)return;const ks=A[hi].map(h=>HK[nrm(h)]||null),rows=[];
 A.slice(hi+1).forEach(r=>{if(!r||!r.some(c=>c!=null&&String(c).trim()!==''))return;const o={};ks.forEach((k,i)=>{if(!k)return;const v=r[i];o[k]=(k==='vendor'||k==='courier'||k==='store')?(v==null?'':String(v).trim()):N(v)});if(o.courier)rows.push(o)});
 if(rows.length)out.push({sheet:sn,rows})});return out}
function kmPick(f){if(!f)return;if(typeof XLSX==='undefined')return toast('تعذر تحميل مكتبة Excel');const fr=new FileReader();fr.onerror=()=>toast('تعذر قراءة الملف');
 fr.onload=e=>{try{const wb=XLSX.read(new Uint8Array(e.target.result),{type:'array',raw:true}),L=readKM(wb);
  if(!L.length){AS.pend=null;kmDraw();return toast('لم أجد ورقة بأعمدة Courier و Orders delivered')}
  AS.pend={file:f.name,L:L.map(x=>({...x,on:true,name:x.sheet,fp:hsh(JSON.stringify(x.rows))}))};kmDraw()}catch(x){toast('ملف غير صالح')}};fr.readAsArrayBuffer(f)}
function kmSkipName(i,v){AS.pend.L[i].name=v}
function kmTog(i,v){AS.pend.L[i].on=v}
function kmConfirm(){const P=AS.pend;if(!P)return;const K=KM();let n=0,dup=0;
 P.L.forEach(x=>{if(!x.on)return;if(K.batches.some(b=>b.fp===x.fp)){dup++;return}
  K.batches.push({id:uid(),name:(x.name||x.sheet).trim(),sheet:x.sheet,file:P.file,fp:x.fp,at:new Date().toISOString(),rows:x.rows});n++});
 AS.pend=null;save();toast(n?('تم استيراد '+n+' دفعة'+(dup?(' — '+dup+' مكررة تم تجاهلها'):'')):'لا جديد: الدفعات دي مستوردة قبل كده');render()}
function kmDel(id){ask('حذف هذه الدفعة من كيمارت؟ (لا يؤثر على هنجرستيشن)',()=>{const K=KM();K.batches=K.batches.filter(b=>b.id!==id);save();render()},'حذف')}
function kmRename(id){const b=KM().batches.find(x=>x.id===id);if(!b)return;const v=prompt('اسم الدفعة',b.name);if(v&&v.trim()){b.name=v.trim();save();render()}}

/* ---------- تحليل كيمارت ---------- */
function kmData(){const K=KM(),B=K.batches;if(!B.length)return null;
 const a=B.find(x=>x.id===AS.sel.a)||B[Math.max(0,B.length-2)],b=B.find(x=>x.id===AS.sel.b)||B[B.length-1];return{B,a:B.length>1?a:null,b}}
function kmStats(bt){const R=bt.rows,del=R.reduce((p,x)=>p+(x.deliv||0),0),w=R.filter(x=>x.ontime!=null&&x.deliv);const tw=w.reduce((p,x)=>p+x.deliv,0);
 return{n:R.length,del,push:R.reduce((p,x)=>p+(x.push||0),0),late:R.reduce((p,x)=>p+(x.late||0),0),neg:R.reduce((p,x)=>p+(x.neg||0),0),ot:tw?w.reduce((p,x)=>p+x.ontime*x.deliv,0)/tw:null,med:med(R.filter(x=>x.ontime!=null).map(x=>x.ontime))}}
function kmByName(bt){const m={};bt.rows.forEach(x=>{const k=tok(x.courier);(m[k]=m[k]||[]).push(x)});return m}
const KMT={ar:'{الاسم}، عامل إيه؟ نسبة التزامك بالوقت {الريت}، وده أقل من وسيط الفريق ({الوسيط}). إيه اللي مخلي الأداء مش أحسن حاجة؟ هل عندك أي مشكلة؟',en:'Hi {الاسم}, how are you? Your on-time delivery rate is {الريت}, below the team median ({الوسيط}). What is keeping your performance from being its best? Any problem?'};
function kmMsg(key,lg){const d=KM().cur;const t=lg==='en'?KMT.en:KMT.ar;return t.replace(/\{([^}]+)\}/g,(m,k)=>({الاسم:(d.name||'').split(' ')[0],الريت:d.rate,الوسيط:d.med})[k]||'')}
function kmMsgOpen(key){const K=KM(),D=kmData();if(!D)return;const x=kmByName(D.b)[key];if(!x)return;const row=x[0],S=kmStats(D.b);
 K.cur={key,name:row.courier,rate:pc(row.ontime),med:pc(S.med)};const lg=K.lang[key]||'ar';
 modal(`<h3>${X(row.courier)} <span class="m">كيمارت</span></h3><div class="m">${X(D.b.name)}: ${row.deliv==null?'—':row.deliv} طلب مسلّم · التزام بالوقت ${pc(row.ontime)}</div><label>اللغة / Language</label><select id="kml" onchange="__ANf.kmLang('${key}',this.value)"><option value="ar" ${lg==='ar'?'selected':''}>عربي</option><option value="en" ${lg==='en'?'selected':''}>English</option></select><label>الرسالة (قابلة للتعديل)</label><textarea id="kmt" rows="6" dir="${lg==='en'?'ltr':'rtl'}" style="width:100%">${X(kmMsg(key,lg))}</textarea><label>رقم واتساب للمندوب (مع كود الدولة، الشيت مفيهوش أرقام)</label><input id="kmp" value="${X(K.phones[key]||'')}" placeholder="9665XXXXXXXX" inputmode="numeric"><div class="row" style="margin-top:8px"><button class="p" onclick="__ANf.kmSend('${key}')">💬 فتح واتساب</button><button onclick="__ANf.kmCopy()">نسخ</button><button onclick="closeM()">إغلاق</button></div><div class="m">الرسالة بتتراجع وبتتبعت من عندك، مفيش إرسال تلقائي.</div>`)}
function kmLang(key,v){KM().lang[key]=v;save();const t=$('#kmt');t.dir=v==='en'?'ltr':'rtl';t.value=kmMsg(key,v)}
function kmCopy(){const v=$('#kmt').value;try{navigator.clipboard.writeText(v).then(()=>toast('تم النسخ'))}catch(e){$('#kmt').select()}}
function kmSend(key){const p=String($('#kmp').value||'').replace(/[\u0660-\u0669]/g,d=>d.charCodeAt(0)-1632).replace(/\D/g,'');if(!p)return toast('اكتب رقم واتساب المندوب');const K=KM();K.phones[key]=p;save();window.open('https://wa.me/'+p+'?text='+encodeURIComponent($('#kmt').value),'_blank','noopener')}

function kmBatchSel(D){const o=(id)=>D.B.map(b=>`<option value="${b.id}" ${b.id===id?'selected':''}>${X(b.name)}</option>`).join('');
 return `<div class="row"><div><label>الدفعة الحالية</label><select onchange="__AN.sel.b=this.value;render()">${o(D.b.id)}</select></div>${D.a?`<div><label>مقارنة بدفعة</label><select onchange="__AN.sel.a=this.value;render()">${o(D.a.id)}</select></div>`:''}</div>`}
function kmView(){const K=KM(),D=kmData();
 const tabs=`<div class="row"><button class="${AS.tab==='an'?'p':''}" onclick="__AN.tab='an';render()">تحليل شيت كيمارت</button><button class="${AS.tab==='rp'?'p':''}" onclick="__AN.tab='rp';render()">تحليل تقارير الأداء المستوردة</button><button class="${AS.tab==='dt'?'p':''}" onclick="__AN.tab='dt';render()">استيراد شيت كيمارت</button></div>`;
 if(AS.tab==='rp')return tabs+inScope(hsView);
 if(AS.tab==='dt'||!D)return tabs+kmData_();
 const S=kmStats(D.b),A=D.a&&D.a.id!==D.b.id?kmStats(D.a):null,mA=A?kmByName(D.a):null;
 const del=(v,u)=>A&&A[u]!=null&&v!=null?`<div class="m">${X(D.a.name)}: ${u==='ot'?pc(A[u]):A[u]}</div>`:'';
 const kp=(l,v,s)=>`<div class="c"><div class="m">${l}</div><div class="k">${v}</div>${s||''}</div>`;
 const rows=D.b.rows.map(x=>({x,k:tok(x.courier)})),cnt={};rows.forEach(r=>cnt[r.k]=(cnt[r.k]||0)+1);
 const weak=rows.filter(r=>r.x.ontime!=null&&S.med!=null&&r.x.ontime<S.med).sort((p,q)=>p.x.ontime-q.x.ontime).slice(0,10);
 const tb=weak.map(r=>{const o=mA&&mA[r.k]?mA[r.k][0]:null,ch=[];
  ch.push(`<span class="t wn">أقل من وسيط الدفعة (${pc(S.med)})</span>`);
  if(r.x.late)ch.push(`<span class="t">${r.x.late} متأخر</span>`);if(r.x.major)ch.push(`<span class="t er">${r.x.major} تأخير كبير</span>`);if(r.x.neg)ch.push(`<span class="t er">${r.x.neg} تقييم سلبي</span>`);
  if(cnt[r.k]>1)ch.push('<span class="t">اسم مكرر في الشيت</span>');if(r.x.validTime!=null&&r.x.validTime<0)ch.push('<span class="t">قيمة وقت سالبة في الشيت</span>');
  const dl=o&&o.ontime!=null?(r.x.ontime<o.ontime?'▼ ':r.x.ontime>o.ontime?'▲ ':'= ')+pc(o.ontime):(A?'غير موجود':'—');
  return `<tr><td><b>${X(r.x.courier)}</b><div class="m">${X(r.x.store)}</div></td><td>${r.x.deliv==null?'—':r.x.deliv}</td><td>${pc(r.x.ontime)}</td><td>${dl}</td><td>${ch.join(' ')}</td><td><button onclick="__ANf.kmMsgOpen('${r.k}')">رسالة</button></td></tr>`}).join('');
 const miss=D.b.rows.filter(x=>x.ontime==null).length;
 return tabs+kmBatchSel(D)
 +`<div class="c m">الأرقام كما وردت في الشيت. الشيت بدون تواريخ، فالمقارنة بين دفعتين حسب اختيارك للترتيب (مش حسب تاريخ).${miss?` ${miss} صف بدون نسبة التزام بالوقت.`:''}</div>`
 +`<div class="g">${kp('الطلبات المسلّمة',S.del,del(S.del,'del'))}${kp('عدد الكوريرز',S.n,del(S.n,'n'))}${kp('التزام بالوقت (متوسط مرجّح بالطلبات)',pc(S.ot),del(S.ot,'ot'))}${kp('طلبات متأخرة',S.late,del(S.late,'late'))}${kp('تقييمات سلبية',S.neg,del(S.neg,'neg'))}${kp('ساعات العمل','—','<div class="m">غير موجودة في الشيت</div>')}</div>`
 +`<div class="c"><b>الأقل التزامًا بالوقت في «${X(D.b.name)}»</b> <span class="m">(أقل من وسيط الدفعة، أول 10)</span><div class="w"><table><tr><th>الكورير</th><th>الطلبات</th><th>التزام بالوقت</th><th>${X(D.a?D.a.name:'دفعة أخرى')}</th><th>ملاحظات من الشيت</th><th></th></tr>${tb||'<tr><td colspan="6" class="m">لا توجد صفوف أقل من الوسيط</td></tr>'}</table></div></div>`}
function kmData_(){const K=KM(),P=AS.pend;
 const pv=P?`<div class="c"><b>${X(P.file)}</b><div class="m">تم العثور على ${P.L.length} ورقة بالأعمدة المطلوبة. اختر اللي تستورده:</div>${P.L.map((x,i)=>`<div class="row" style="align-items:center;margin-top:6px"><label style="display:flex;gap:6px;align-items:center"><input type="checkbox" ${x.on?'checked':''} onchange="__ANf.kmTog(${i},this.checked)"> ${X(x.sheet)} (${x.rows.length} صف)</label><input value="${X(x.name)}" oninput="__ANf.kmSkipName(${i},this.value)" style="max-width:200px"></div>`).join('')}<div class="row" style="margin-top:8px"><button class="p" onclick="__ANf.kmConfirm()">تأكيد الاستيراد</button><button onclick="__AN.pend=null;render()">إلغاء</button></div></div>`:'';
 const lst=K.batches.map(b=>`<div class="c"><b>${X(b.name)}</b> <span class="m">ورقة «${X(b.sheet)}» من ${X(b.file)} — ${b.rows.length} صف — ${new Date(b.at).toLocaleDateString('ar-EG')}</span><div class="row" style="margin:6px 0 0"><button onclick="__ANf.kmRename('${b.id}')">تغيير الاسم</button><button onclick="__ANf.kmExport('${b.id}')">تصدير Excel</button><button class="d" onclick="__ANf.kmDel('${b.id}')">حذف</button></div></div>`).join('')||'<div class="c m">لا توجد دفعات كيمارت مستوردة بعد.</div>';
 return `<div class="c"><b>استيراد شيت كيمارت</b><div class="m">ارفع ملف Excel (مثل Keemart Performance.xlsx). أي ورقة فيها أعمدة Courier و Orders delivered تُعرض للاختيار. البيانات هنا منفصلة تمامًا عن هنجرستيشن، وبتتحفظ جوه نسور وتتزامن وتدخل في النسخ الاحتياطي.</div><div class="row" style="margin-top:8px"><label class="up">📥 اختيار ملف<input type="file" accept=".xlsx,.xls" hidden onchange="__ANf.kmPick(this.files[0]);this.value=''"></label></div></div>${pv}${lst}`}
function kmDraw(){const a=document.getElementById('app');if(a&&PL==='km'&&view==='an')a.innerHTML=kmView()}
function kmExport(id){const b=KM().batches.find(x=>x.id===id);if(!b||typeof XLSX==='undefined')return;const ks=Object.keys(HD),ws=XLSX.utils.aoa_to_sheet([ks.map(k=>HD[k])].concat(b.rows.map(r=>ks.map(k=>r[k]==null?'':r[k]))));const wb=XLSX.utils.book_new();XLSX.utils.book_append_sheet(wb,ws,b.name.slice(0,30));const o=XLSX.write(wb,{bookType:'xlsx',type:'array'});if(typeof saveFile==='function')saveFile('keemart-'+b.name+'.xlsx',new Blob([o],{type:'application/octet-stream'}))}

/* ---------- تحليل هنجرستيشن (من التقارير المستوردة فقط) ---------- */
function hsView(){
 if(!db.imports.length)return '<div class="c">لا توجد تقارير أداء مستوردة. استورد تقرير من «تقارير الأداء» وسيظهر التحليل هنا.</div>';
 const w=weekWin(AS.hsw),pw=weekWin(AS.hsw+1);if(!w)return '';
 const P=winAgg(w),Q=pw&&pw.ims.length?winAgg(pw):null;
 const sum=(Z,f)=>Z?Object.values(Z).reduce((p,o)=>p+f(o),0):null;
 const T={o:sum(P,o=>o.o),h:sum(P,o=>o.h)},U=Q?{o:sum(Q,o=>o.o),h:sum(Q,o=>o.h)}:null;
 const oph=T.h>0?r1(T.o/T.h):null,oph0=U&&U.h>0?r1(U.o/U.h):null;
 const ars=Object.values(P).map(o=>avgA(o.ar)).filter(v=>v!=null),arAll=ars.length?avgA(ars):null;
 const dl=(a,b)=>a!=null&&b!=null&&b!==0?`<div class="m">${a>=b?'+':''}${r1((a-b)/b*100)}% عن الأسبوع قبله (${r1(b)})</div>`:'<div class="m">لا بيانات الأسبوع قبله للمقارنة</div>';
 const kp=(l,v,s)=>`<div class="c"><div class="m">${l}</div><div class="k">${v}</div>${s||''}</div>`;
 /* مجموعات المقارنة: نفس المدينة ونفس نوع المركبة */
 const rows=Object.keys(P).map(k=>{const r=rBy(k),o=P[k];return{k,r,o,oph:o.h>0?o.o/o.h:null,ar:avgA(o.ar),g:r?(String(r.city||'—')+'|'+String(r.vtype||'—')):null}}).filter(x=>x.r&&x.r.status!=='مؤرشف'&&x.r.status!=='موقوف');
 const grp={};rows.forEach(x=>{if(x.oph!=null)(grp[x.g]=grp[x.g]||[]).push(x)});
 const gm={};Object.keys(grp).forEach(g=>{gm[g]={n:grp[g].length,m:med(grp[g].map(x=>x.oph)),am:med(grp[g].map(x=>x.ar).filter(v=>v!=null)),lm:med(grp[g].map(x=>x.o.h>0?x.o.lh/x.o.h:0))}});
 const weak=rows.filter(x=>x.oph!=null&&gm[x.g]&&gm[x.g].n>=3&&x.oph<gm[x.g].m*0.8).sort((p,q)=>p.oph/gm[p.g].m-q.oph/gm[q.g].m);
 const small=Object.keys(gm).filter(g=>gm[g].n<3).length;
 const C=waMonth&&typeof waMonth==='function'?waMonth():null;
 const tr=weak.slice(0,15).map(x=>{const g=gm[x.g],ch=[`<span class="t wn">أقل من وسيط مجموعته بـ${Math.round((1-x.oph/g.m)*100)}%</span>`];
  if(x.ar!=null&&g.am!=null&&x.ar<g.am)ch.push(`<span class="t">قبول ${rateDispW(x.ar)} أقل من وسيط المجموعة ${rateDispW(g.am)}</span>`);
  if(x.o.h>0&&g.lm!=null&&x.o.lh/x.o.h>g.lm&&x.o.lh>0)ch.push(`<span class="t">ساعات مهدرة ${r1(x.o.lh)}</span>`);
  if(x.o.ns>0)ch.push(`<span class="t er">${x.o.ns} No Show</span>`);
  const t=tgt(x.r);if(C&&t){const o=C.out[String(x.r.riderId)],c=o?o.o:0;if(c<t)ch.push(`<span class="t">متبقي ${t-c} على التارجت</span>`)}
  return `<tr><td><b>${X(x.r.nameAr)}</b><div class="m">${X(x.r.riderId)} · ${X(x.r.city||'—')} · ${X(x.r.vtype||'—')}</div></td><td>${r1(x.o.o)}</td><td>${r1(x.o.h)}</td><td>${r1(x.oph)}</td><td>${ch.join(' ')}</td><td><button onclick="__ANf.hsMsg('${x.r.id}')">رسالة</button></td></tr>`}).join('');
 const nav=`<div class="row"><button onclick="__AN.hsw++;render()">◀ أسبوع أقدم</button>${AS.hsw?`<button onclick="__AN.hsw--;render()">أسبوع أحدث ▶</button>`:''}</div>`;
 return nav+`<div class="c"><b>الأسبوع من ${w.from} إلى ${w.to}</b><div class="m">تغطية التقارير: ${w.covered.length} من 7 أيام${w.missing.length?' — ناقص: '+w.missing.join('، ')+'. الأرقام من الأيام الموجودة بس.':'.'}</div></div>`
 +`<div class="g">${kp('الطلبات المكتملة',r1(T.o),dl(T.o,U&&U.o))}${kp('ساعات العمل الفعلية',r1(T.h),dl(T.h,U&&U.h))}${kp('طلب لكل ساعة',oph==null?'—':oph,dl(oph,oph0))}${kp('متوسط Acceptance Rate',arAll==null?'—':rateDispW(arAll),'<div class="m">متوسط قيم المناديب كما وردت</div>')}</div>`
 +`<div class="c"><b>مناديب محتاجين متابعة</b><div class="m">المعيار: طلب/ساعة أقل من 80% من وسيط مجموعته (نفس المدينة ونفس نوع المركبة، 3 مناديب على الأقل). الموقوف والمؤرشف مستبعدين. الملاحظات تتحسب من أعمدة التقرير نفسها.${small?` ${small} مجموعة أقل من 3 مناديب ولم تُقارن.`:''}</div><div class="w"><table><tr><th>المندوب</th><th>الطلبات</th><th>الساعات</th><th>طلب/ساعة</th><th>ملاحظات</th><th></th></tr>${tr||'<tr><td colspan="6" class="m">لا يوجد مندوب أقل من المعيار في هذا الأسبوع</td></tr>'}</table></div></div>`
 +`<div class="row"><button onclick="typeof exportWeekly==='function'&&exportWeekly()">📤 تصدير التحليل الأسبوعي Excel</button></div>`}
function hsMsg(id){const r=db.riders.find(x=>x.id===id);if(!r)return;if(!r.wa)return toast('لا يوجد رقم واتساب لهذا المندوب — أضفه من بياناته'),riderForm(id);
 waShow({k:'pace',s:'w',r,why:'من صفحة المحلل: طلب/ساعة أقل من مجموعته'},0)}

/* ---------- الربط بالواجهة ---------- */
function setPlat(p){if((p==='km')===(PL==='km'))return;const go2=()=>{try{localStorage.setItem(PK,p)}catch(e){}location.reload()};
 try{if(typeof SH!=='undefined'&&SH.on&&typeof shPush==='function'){shPush().catch(()=>{}).then(go2);return}}catch(e){}go2()}
function bar(){return `<div class="row" id="plb" style="margin-bottom:4px"><button class="${PL==='hs'?'p':''}" onclick="__ANf.setPlat('hs')">🟠 هنجرستيشن</button><button class="${PL==='km'?'p':''}" onclick="__ANf.setPlat('km')">🟢 كيمارت</button></div>`}
const oNav=window.nav,oRender=window.render;
window.nav=function(){oNav();const n=document.getElementById('nav');if(!n)return;
 const ic=(typeof SVGS!=='undefined'&&SVGS.trend)?SVGS.trend:'';const b=`<button class="${view==='an'?'on':''}" onclick="this.parentNode.classList.remove('open');__AN.tab='an';go('an')"><i class="ni">${ic}</i><span class="nl">المحلل</span></button>`;
 const t=Array.from(n.querySelectorAll('button')).find(x=>/go\('ops'\)/.test(x.getAttribute('onclick')||''));
 if(t)t.insertAdjacentHTML('afterend',b);else n.insertAdjacentHTML('beforeend',b)};
window.render=function(){
 if(view==='an'){nav();const r=document.getElementById('reg');if(r)r.innerHTML=bar()+inScope(regBar);document.getElementById('app').innerHTML=PL==='km'?kmView():inScope(hsView);return}
 oRender();const r=document.getElementById('reg');if(r)r.insertAdjacentHTML('afterbegin',bar())};
window.__ANf={setPlat,kmPick,kmTog,kmSkipName,kmConfirm,kmDel,kmRename,kmMsgOpen,kmLang,kmCopy,kmSend,kmExport,hsMsg};
try{if(PL==='km'){document.title='كيمارت — نسور';const h=document.querySelector('header .ht b');if(h&&h.textContent.indexOf('كيمارت')<0)h.textContent=h.textContent+' — كيمارت'}if(document.getElementById('lg').style.display==='none')render()}catch(e){}
})();
