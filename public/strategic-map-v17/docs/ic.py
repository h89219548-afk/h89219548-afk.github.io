p='wd/world-dominion-map.html';h=open(p).read()
def rep(a,b):
    global h
    assert h.count(a)==1,a;h=h.replace(a,b)
rep("function real(){","""const IC={port:['M12 7v14M5 13c0 5 3 8 7 8s7-3 7-8M8 11h8M2 15l3-3 3 3M16 15l3-3 3 3M14.5 4.5a2.5 2.5 0 1 1-5 0a2.5 2.5 0 1 1 5 0','#1778b8'],
air:['M12 2c1 0 1.7 1 1.7 2.5V9l8 5v2l-8-2.5V18l2.5 2v1.5L12 20.5l-4.2 1V20l2.5-2v-4.5L2.3 16v-2l8-5V4.5C10.3 3 11 2 12 2z','#b23a7a',1],
rail:['M7 2L5 22M17 2l2 20M6 6h12M6 11h12M5 16h14','#555f70'],road:['M8 2L3 22M16 2l5 20M12 3v3M12 10v4M12 18v3','#9a6a10'],
oil:['M12 2S5 11 5 15a7 7 0 0 0 14 0c0-4-7-13-7-13z','#222',1],gas:['M12 2c2 5 7 7 7 13a7 7 0 0 1-14 0c0-3 2-5 3-6c0 3 1 4 2 4c2-3 0-7 2-11z','#c0551b',1],
coal:['M3 19l3-10 7-4 8 6-2 9z','#4a3b30',1],elec:['M13 2L4 14h6l-1 8 9-12h-6z','#9a8200',1]};
function icon(c,k,X,Yy,s=20){const[d,col,f]=IC[k];c.save();c.translate(X,Yy);c.beginPath();c.arc(0,0,s/2+1,0,7);c.fillStyle=col;c.fill();c.lineWidth=1;c.strokeStyle='#fff';c.stroke();c.scale(s/32,s/32);c.translate(-12,-12);const P_=new Path2D(d);if(f){c.fillStyle='#fff';c.fill(P_)}else{c.lineWidth=2.4;c.lineCap='round';c.stroke(P_)}c.restore()}
function real(){""")
a=h[h.index("g.strokeStyle=n==='road'?'#f2b84a'"):h.index("for(const c of LY[n].values())")]
h=h.replace(a,"")
rep("if(c.r<=max&&b[2]*k+x>0&&b[0]*k+x<w&&b[3]*k+y>0&&b[1]*k+y<h)g.stroke(c.p)}","""if(c.r<=max&&b[2]*k+x>0&&b[0]*k+x<w&&b[3]*k+y>0&&b[1]*k+y<h){const S_=(col,wd,dash=[])=>{g.strokeStyle=col;g.lineWidth=wd/k;g.setLineDash(dash.map(q=>q/k));g.stroke(c.p)};if(n==='road'){S_('#3a2a08',3.4);S_('#ffcc55',1.6)}else{S_('#1b2130',2.4);S_('#e8ecf4',6,[1.5,5]);S_('#e8ecf4',1.2)}}}""")
a=h[h.index("for(const n of['port','air'])if(on[n])"):h.index("const lb=document.createElement('div')")]
h=h.replace(a,"""const used=[];for(const n of['port','air'])if(on[n])for(const[lo,la,r,name]of NE[n]){if(z<8&&r>(z<3?4:6))continue;const X=lo*k+x,Yy=Y(la)*k+y;if(X<0||X>w||Yy<0||Yy>h||used.some(u=>Math.abs(u[0]-X)<16&&Math.abs(u[1]-Yy)<16))continue;used.push([X,Yy]);icon(g,n,X,Yy);if(z>12){g.font='10px system-ui';g.fillStyle='#fff';g.fillText(name,X,Yy-13)}}}
""")
rep("b.textContent=t;b.style.minHeight='32px';","b.textContent=t;b.style.minHeight='32px';const c_=document.createElement('canvas');c_.width=c_.height=22;c_.style.cssText='width:22px;height:22px;vertical-align:middle;margin-inline-start:4px';icon(c_.getContext('2d'),k,11,11,20);b.append(c_);")
rep("g.fillStyle='#171c28';g.fillRect(X-9,Yy-9,18,18);g.fillStyle='#f2d48a';g.font='13px system-ui';g.fillText(K[m.k][1],X,Yy+4)","icon(g,m.k,X,Yy)")
open(p,'w').write(h)
