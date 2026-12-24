// ===== 8비트 스프라이트 (모두 코드로 그림, 원본 캐릭터) =====
const BATTER=[
"............oooooo",
"..........oohhhhhhoo",
".........ohhhgghhhhho",
"........ohhhgghhhhhhho",
"........ohhhhhhhhhhhhho",
".......ohhhhhhhhhhhhhhhooo",
".......ohhhhhhhhhhhhhhhhhhho",
".......ohhhhhhhhhhhooooooooo",
".......orhhhhhhhhhosssssso",
".......orrhhhhhhhoossesso",
".......orrhhhhhhosssskkso",
"........orhhhhhhossssssso",
"........orrhhhhossssssoo",
".........oooooooossssso",
"............oddsssso",
"...........ooddssoo",
".........ooouuuuuuuooo",
"........ouuuuuuuuuuuuuo",
".......ouuuuuuuuuuuuuuuo",
".......ouvuuuuuuuuuuuuuo",
".......ouvuuuuuuuuuuuuuo",
".......ouvuuuuuuuaauuuuo",
".......ouvuuuuuuuaauuuuo",
".......ouvvuuuuuuaauuuo",
"........ouvuuuuuuaauuuo",
"........ouvuuuuuuaauuuo",
"........ouvvuuuuuaauuuo",
"........ouvvuuuuuaauuuo",
"........obbbbbbbbbbbbbo",
"........obbbbbbbbbbbbbo",
"........oppppppppppppppo",
".......oppqppppppppppppo",
".......opqqpppppppppppppo",
"......opqqppppppoppppppppo",
"......opqqpppppo.opppppppo",
".....opqqpppppo...oppppppo",
".....opqqppppo.....oppppppo",
"....opqqppppo.......opppppo",
"....opqqpppo........oppppppo",
"...opqqpppo..........opppppo",
"...opqqppo...........oppppppo",
"...opqppo.............opppppo",
"..opqqppo.............oppppo",
"..occcco..............occcco",
"..occcco..............occcco",
"..ocwcco..............ocwcco",
"..occcco..............occcco",
"..occcco..............occcco",
"..occcco..............occcco",
".oxxxxxo..............oxxxxxo",
"oxxxxxxxo.............oxxxxxxo",
"oxxxxxxxxo............oxxxxxxxo",
"oooooooooo............ooooooooo"];
const PITCHER=[ // 정면, 프레임별 팔/다리 변형은 코드
"....ooooo....",
"...ommmmmo...",
"..ommmmmmmo..",
"..ooooooooo..",
"...osesseo...",
"...osssssо...",
"....osso.....",
"..oogggggoo..",
".ogggggggggo.",
".ogggrrrgggo.",
".ogggggggggo.",
"..ogggggggo..",
"..obbbbbbbo..",
"..oqqqoqqqo..",
"..oqqo.oqqo..",
"..oqqo.oqqo..",
"..occo.occo..",
".oxxxo.oxxxo.",
".ooooo.ooooo."];
const SKIN={s:'#f2c39b',d:'#c98a64',e:'#20142a',k:'#14141c'};
const NAVY='#1c2552',NAVY2='#3a4a8a';
const PLAYERS={
 A:{name:'레이',hair:'#ffe14a',hair2:'#fff6a8',accent:'#ffc21a',aura:'zap'},
 B:{name:'타이탄',hair:'#1a1210',hair2:'#3a2a20',accent:'#ff5a2a',aura:'fire',big:3,skin:{s:'#9a6440',d:'#6a4028'}},
 C:{name:'아쿠아',hair:'#2a8cff',hair2:'#8ad0ff',accent:'#2ec8ff',aura:'water'},
 D:{name:'리프',hair:'#3aaa2a',hair2:'#9ae070',accent:'#7ad83a',aura:'leaf'},
 E:{name:'노바',hair:'#dfe6ff',hair2:'#ffffff',accent:'#b07aff',aura:'star'}};
const UNI={u:'#f4f6fb',v:'#b9c2d8',p:'#eef1f8',q:'#aeb8cf',b:NAVY,x:'#1a1a22',w:'#ffffff',o:'#0c0c14',h:NAVY,g:NAVY2};
function makeBatterCanvas(id){
 const P=PLAYERS[id],big=P.big||0;
 let rows=BATTER.map(r=>r.padEnd(34,'.'));
 if(big){ // 타이탄: 몸통을 가로로 넓힘 (어깨/몸통/엉덩이 열 복제)
  rows=rows.map((r,y)=>y>=16?r.slice(0,13)+r.slice(13,13+big)+r.slice(13):r+'...'.slice(0,big));
 }
 const w=rows[0].length+2,h=rows.length;
 const c=document.createElement('canvas');c.width=w;c.height=h;const x=c.getContext('2d');
 const pal=Object.assign({},UNI,SKIN,P.skin||{},{r:P.hair,a:'#1c2552',c:NAVY,w:P.accent});
 rows.forEach((r,y)=>{[...r].forEach((ch,xx)=>{if(ch==='.'||!pal[ch]&&ch!=='о')return;x.fillStyle=pal[ch]||pal.o;x.fillRect(xx,y,1,1)})});
 const px=(xx,yy,col)=>{x.fillStyle=col;x.fillRect(xx,yy,1,1)};
 rows.forEach((r,y)=>{[...r].forEach((ch,xx)=>{if((ch==='u'||ch==='p')&&xx%3===0)px(xx,y,'#c4cce4')})});
 const rect=(xx,yy,ww,hh,col)=>{x.fillStyle=col;x.fillRect(xx,yy,ww,hh)};
 // 선수별 특징
 if(id==='A'){ // 뾰족뾰족 노란 머리 + 헬멧 번개 마크
  [[6,8],[5,9],[4,10],[6,10],[5,11],[3,11],[6,12],[4,12],[5,13],[7,13]].forEach(([a,b])=>px(a,b,P.hair));
  [[5,8],[4,9],[3,10],[2,11],[3,12],[4,13]].forEach(([a,b])=>px(a,b,'#0c0c14'));
  [[13,2],[12,3],[13,3],[12,4],[11,5],[12,5],[13,5],[12,6],[11,7]].forEach(([a,b])=>px(a,b,'#ffd23a'));
  [[14,2],[14,3],[13,4],[14,5],[13,6]].forEach(([a,b])=>px(a,b,'#ff9a00'));
  [[3,7],[2,8],[4,8],[1,9],[3,9],[2,10],[5,7],[1,12],[2,13],[3,14],[6,14]].forEach(([a,b])=>px(a,b,P.hair));[[2,7],[1,8],[0,9],[1,10],[0,12],[1,13],[2,14],[5,15]].forEach(([a,b])=>px(a,b,'#0c0c14'));
 }
 if(id==='B'){ // 짧은 적갈색 머리 + 구레나룻, 굵은 눈썹, 불꽃 마크
  rect(18,12,5,1,P.hair);rect(17,13,6,1,P.hair);px(23,12,P.hair);px(17,11,P.hair);px(17,10,P.hair);
  rect(20,9,3,1,'#0c0806');
  [[13,3],[12,4],[13,4],[14,4],[12,5],[13,5],[14,5],[13,6]].forEach(([a,b])=>px(a,b,'#ffd23a'));
  [[13,4],[13,5]].forEach(([a,b])=>px(a,b,'#ff6a2a'));
 }
 if(id==='C'){ // 헬멧 뒤로 흘러내리는 파란 포니테일 + 볼터치
  const tail=[[6,7],[5,8],[4,9],[4,10],[3,11],[3,12],[3,13],[4,14],[4,15],[5,16],[5,17],[6,18],[6,19]];
  tail.forEach(([a,b],i)=>{px(a-1,b,'#0c0c14');px(a,b,P.hair);px(a+1,b,i%3?P.hair:'#9ad8ff');px(a+2,b,'#0c0c14')});
  px(7,20,'#0c0c14');px(6,20,P.hair);
  px(22,11,'#ff8aa8');px(21,9,'#20142a');
  [[12,3],[13,4],[12,5],[14,5]].forEach(([a,b])=>px(a,b,'#8ad0ff'));
 }
 if(id==='D'){ // 삐죽삐죽 초록 머리 + 주근깨 + 잎사귀 스티커
  [[6,8],[5,8],[5,9],[6,10],[4,10],[5,11],[6,12],[5,12],[7,13],[6,13],[8,13],[9,14]].forEach(([a,b])=>px(a,b,P.hair));
  [[4,8],[4,9],[3,10],[4,11],[4,12],[5,13]].forEach(([a,b])=>px(a,b,'#0c0c14'));
  px(19,11,'#b8704a');px(21,11,'#b8704a');px(20,12,'#b8704a');
  [[13,3],[12,4],[13,4],[14,4],[13,5],[12,6]].forEach(([a,b])=>px(a,b,'#e8ffd0'));
 }
 if(id==='E'){ // 은빛 머리(뒤로 넘김) + 금색 별 페인트 + 헬멧 별
  [[6,8],[5,9],[5,10],[4,11],[5,11],[5,12],[6,12],[6,13],[7,13],[8,13],[7,14]].forEach(([a,b])=>px(a,b,P.hair));
  [[4,9],[4,10],[3,11],[4,12],[5,13],[6,14]].forEach(([a,b])=>px(a,b,'#0c0c14'));
  px(20,12,'#ffd23a');px(19,12,'#ffd23a');px(20,13,'#ffd23a');px(21,12,'#ffd23a');px(20,11,'#ffd23a');
  [[13,2],[12,3],[13,3],[14,3],[11,4],[12,4],[13,4],[14,4],[15,4],[12,5],[14,5]].forEach(([a,b])=>px(a,b,'#ffd23a'));
 }
 return {c,w,h,big};
}
function makePitcherCanvas(){
 const pal={o:'#0c0c14','о':'#0c0c14',m:'#c8202a',s:'#e8b088',e:'#20142a',g:'#6a6f86',r:'#c8202a',b:'#20243a',q:'#5a5f76',c:'#c8202a',x:'#1a1a22'};
 const c=document.createElement('canvas');c.width=13;c.height=19;const x=c.getContext('2d');
 PITCHER.forEach((r,y)=>[...r].forEach((ch,xx)=>{if(pal[ch]){x.fillStyle=pal[ch];x.fillRect(xx,y,1,1)}}));
 return c;
}
