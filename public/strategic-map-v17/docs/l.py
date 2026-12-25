p='wd/world-dominion-map.html';h=open(p).read()
def rep(a,b):
    global h
    assert h.count(a)==1,a;h=h.replace(a,b)
rep("</style>","""#rot{display:none;position:fixed;inset:0;z-index:50;background:#0a1222f2;flex-direction:column;align-items:center;justify-content:center;gap:12px;text-align:center}
@media (orientation:portrait) and (pointer:coarse) and (max-width:700px){#rot:not(.off){display:flex}}
@media (orientation:landscape) and (max-height:520px){header{flex-wrap:nowrap;padding:3px;gap:4px}header b{display:none}header input,header select,header button{min-height:32px}
#panel.on{position:fixed;z-index:5;right:0;top:40px;bottom:0;width:230px;overflow:auto;align-content:flex-start;border-left-width:1px}#tools{grid-template-columns:1fr 1fr}#tools button{min-height:34px}main button{min-height:34px}}</style>""")
rep("index();if(EN)",r"""const T0=D.t.map(t=>[t[0],t[2],t[3]]);let cs_;
function cities_(){const e=S.sim?.cityEdit||{},k=JSON.stringify(e);if(k===cs_)return;cs_=k;D.t.forEach((t,i)=>{const n=e[i];t[0]=n===''?NaN:T0[i][0];t[2]=n||T0[i][1];t[3]=n||T0[i][2]})}
add('تعديل مدينة أصلية',()=>{arm='v8'});add('إغلاق اللوحة',()=>{sel=null;show();paint()});
const rot=document.createElement('div');rot.id='rot';document.body.append(rot);rot.append('أدر الهاتف إلى الوضع الأفقي');
for(const[t,f]of[['ملء الشاشة أفقياً',async()=>{try{await document.documentElement.requestFullscreen();await screen.orientation.lock('landscape')}catch(e){}}],['متابعة عمودياً',()=>rot.className='off']]){const b=document.createElement('button');b.textContent=t;b.onclick=f;rot.append(b)}
index();if(EN)""")
rep("function place(x,y){const k=arm;arm=null;if(k==='cedit')","""function place(x,y){const k=arm;arm=null;if(k==='v8'){const i=D.t.findIndex(t=>Math.hypot(t[0]-x,Y(t[1])-y)*v.k<15);if(i<0)return;const n=ask('اسم المدينة (فارغ = إخفاء)',D.t[i][2]);if(n!=null){edit(s=>(s.cityEdit||={})[i]=n);cities_()}}
else if(k==='cedit')""")
rep("function overlay(){","function overlay(){cities_();")
open(p,'w').write(h)
