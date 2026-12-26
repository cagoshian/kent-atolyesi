// Each face is an SVG drawing in local units. The same artwork is used in
// the catalogue, inspector, editable plan and SVG/PNG exports.
const enamel={red:'#d92329',blue:'#0951b9',dark:'#101b27',gold:'#ffe432',white:'#fff',brown:'#783d24',green:'#087755',purple:'#ad2262'};
const panels={white:'Beyaz',blue:'Mavi',brown:'Kahverengi',green:'Yeşil',gold:'Sarı',purple:'Bordo'};
const panelArrows={r:'Sağ',l:'Sol',u:'Düz',ur:'Sağ çapraz',ul:'Sol çapraz',dr:'Sağ alt',dl:'Sol alt',d:'Aşağı',none:'Oksuz'};
const plateGroups={warn:'Tehlike',junction:'Kavşak',rules:'Öncelik ve yasak',direct:'Mecburi yön',truck:'Ağır taşıt',walk:'Yaya ve bisiklet',info:'Bilgi ve çıkmaz yol',edge:'İşaretleme',extra:'Ek plakalar'};
const signBook={},signs={};
const addPlate=(group,type,name,art,keywords='',width=100,height=100)=>{
 signBook[type]={group,type,name,art,keywords,width,height};signs[type]=name
};
const artKit=(()=>{
 const {blue:B,red:R,dark:K,gold:Y,white:W}=enamel;
 const rect=(x,y,w,h,c,r=0,st='none',pen=0)=>'<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" rx="'+r+'" fill="'+c+'" stroke="'+st+'" stroke-width="'+pen+'"/>';
 const disk=(x,y,r,c,st='none',w=0)=>circle([x,y],r,c,st,w);
 const solid=(d,c=K,stroke='none',pen=0)=>'<path d="'+d+'" fill="'+c+'" stroke="'+stroke+'" stroke-width="'+pen+'" stroke-linejoin="round"/>';
 const stroke=(d,c,w,cap='round')=>path(d,c,w,'stroke-linecap="'+cap+'"');
 const tr=(s,x=0,y=0,deg=0,sx=1,sy=sx)=>'<g transform="translate('+x+' '+y+') rotate('+deg+') scale('+sx+' '+sy+')">'+s+'</g>';
 const words=(s,x,y,w,h,col=K)=>{
  const name=String(s??'').trim();if(!name)return '';
  const len=Array.from(name).reduce((n,c)=>n+(/[ .iİıIl1]/.test(c)?.35:/[MWŞĞÖÜ@]/.test(c)?.94:.69),0);
  const z=Math.min(h*1.21,w/Math.max(len,.3));
  return '<text x="'+x+'" y="'+(y+z*.35)+'" font-family="Inter,Arial,sans-serif" font-weight="700" font-size="'+z+'" text-anchor="middle" fill="'+col+'">'+esc(name)+'</text>'
 };
 const rows=(s,x,y,w,h,col=K)=>{
  let a=String(s).split('|').slice(0,4);
  return a.map((t,i)=>words(t,x,y+((i+.5)/a.length-.5)*h,w,h/a.length*.75,col)).join('')
 };
 const board=(w,h,col=B,edge=W,r=5)=>rect(-w/2,-h/2,w,h,col,r,'#152336',1.3)+rect(3-w/2,3-h/2,w-6,h-6,'none',Math.max(0,r-2),edge,2.4);
 const arrow=(a=0,c=W)=>tr(solid('M-6 36V-7H-20L0-36 20-7H6V36Z',c),0,0,a);
 const dir=(kind,c=W)=>{
  const up=solid('M-6 35V-9H-20L0-36 20-9H6V35Z',c);
  if(kind==='u')return up;
  if(['r','l','dr','dl','d','ur','ul'].includes(kind))return arrow(({r:90,l:-90,dr:135,dl:-135,d:180,ur:45,ul:-45})[kind],c);
  const corner=stroke('M-13 32V5Q-13-12 5-12H14',c,12,'butt')+solid('M7-32L35-12 7 8Z',c);
  const fork=stroke('M0 30V18Q0-4 21-4',c,11,'butt')+solid('M10-22L37-4 10 14Z',c);
  const diag=stroke('M0-32V-16Q0 -4 20 16',c,10,'butt')+solid('M5 24L33 29 27 1Z',c);
  const branch=up+stroke('M0 31V24Q0 6 21 6',c,10,'butt')+solid('M15-10L37 6 15 22Z',c);
  const mirror=s=>tr(s,0,0,0,-1,1);
  return ({turnR:corner,turnL:mirror(corner),both:fork+mirror(fork),either:diag+mirror(diag),upR:branch,upL:mirror(branch)})[kind]||''
 };
 const roundArrows=c=>[0,120,240].map(a=>tr(stroke('M-20 -17 A26 26 0 0 1 16 -21',c,8,'butt')+solid('M-7-11L-32-6 -27-31Z',c),0,0,a)).join('');
 const blue=s=>disk(0,0,49,B,W,2.4)+s;
 const ring=s=>disk(0,0,49,R,'#fff',1.4)+disk(0,0,37,W)+s;

 const hazard=s=>solid('M0-45L46 36H-46Z',W,R,8.7)+tr(s,0,10,0,.92);
 const bike=(c=K)=>disk(-25,9,14,'none',c,4)+disk(25,9,14,'none',c,4)+stroke('M-25 9L-11-13H15L0 9H-25M0 9L-14-21M-20-21H-9M25 9L12-25H22',c,4);
 const man=(c=K)=>disk(2,-27,6,c)+stroke('M-4 3L2-14 13-6 18 0M1-14L-10-12 -17 0M-4 3L-13 13 -19 24M-4 3L8 10 13 23',c,6.4)+stroke('M1-14L-4 3',c,10);
 const kids=(c=K)=>tr(man(c),-11,-4,0,.97)+tr(man(c),16,4,0,.69)+solid('M14-3L23 12H9Z',c)+stroke('M1-11L10-3',c,4);
 const zebra=()=>solid('M-30 12H-24L-32 23H-42ZM-14 12H-8L-11 23H-21ZM2 12H8L10 23H0ZM18 12H24L32 23H22Z',K);
 const pedestrian=(school=false)=>tr(zebra(),0,2,0,.79)+tr(school?kids():man(),0,-3,0,school?.78:.69);
 const routeArrow=(a,c)=>a==='none'?'':dir(a,c);
 const guideRow=(t,w,h)=>{
  const col=enamel[t.color]||W,ink=['white','gold'].includes(t.color)?K:W;
  const left=['l','ul','dl'].includes(t.arrow),n=t.arrow==='none',size=Math.min(h*.83,w*.26);
  return board(w,h,col,ink,2)+words(t.text,n?0:(left?1:-1)*size*.52,0,w-size*(n?0:1)-h*.32,h*.54,ink)+
   (n?'':tr(routeArrow(t.arrow,ink),(left?-1:1)*(w/2-size*.6-h*.065),0,0,size/75))
 };
 function slats(bg,ink,orient,H=105,w=46){
  let z=rect(-w/2,-H/2,w,H,bg,1,K,1.2);
  // Clamp stripes to the frame so there are no SVG clip-path id collisions.
  for(let y=-H/2-w;y<H/2+w;y+=32){
   const box=[[-w/2,y],[-w/2,y+16],[w/2,y+16+w*.7],[w/2,y+w*.7]];
   function clip(p,v,sign){
    const q=[];
    for(let i=0;i<p.length;i++){
     let a=p[i],b=p[(i+1)%p.length],aa=(a[1]-v)*sign>=0,bb=(b[1]-v)*sign>=0;
     if(aa)q.push(a);
     if(aa!==bb)q.push(mix(a,b,(v-a[1])/(b[1]-a[1])))
    }
    return q
   }
   const p=clip(clip(box,H/2,-1),-H/2,1);
   if(p.length>2)z+=fill(p,ink)
  }
  return tr(z,0,0,0,orient,1)
 }
 return {rect,disk,solid,stroke,tr,words,rows,board,arrow,dir,roundArrows,blue,ring,slash:()=>stroke('M-30 -30L30 30',R,10),hazard,bike,man,kids,pedestrian,guideRow,slats}
})();
function buildSignBook(){
 const {red:R,blue:B,dark:K,white:W,gold:Y}=enamel;
 const {rect,disk,solid,stroke,tr,words,rows,board,arrow,dir,roundArrows,blue,ring,slash,hazard,bike,man,kids,pedestrian,guideRow,slats}=artKit;
 const mirror=s=>tr(s,0,0,0,-1,1);
 const warn=(id,name,art,kw='')=>addPlate('warn',id,name,o=>hazard(art(o)),kw,100,89);
 const rule=(id,n,art,kw='',w=100,h=100)=>addPlate('rules',id,n,art,kw,w,h);
 const info=(id,n,art,kw='',w=100,h=100)=>addPlate('info',id,n,art,kw,w,h);
 const danger=()=>solid('M-5-27H5L3 4H-3Z')+disk(0,13,5.5,K);
 warn('danger','Diğer tehlikeler',danger,'ünlem dikkat');
 warn('downhill','Tehlikeli iniş',o=>solid('M-23 0V19H30Z')+tr(words('%'+o.grade,0,0,27,10),2,-4,23),'eğim yokuş');
 warn('uphill','Tehlikeli çıkış',o=>solid('M23 0V19H-30Z')+tr(words('%'+o.grade,0,0,27,10),-2,-4,-23),'eğim yokuş');
 for(const side of [-1,1]){
  const right=side===1,n=right?'sağa':'sola';
  warn(right?'bendR':'bendL','Tehlikeli '+n+' viraj',()=>tr(stroke('M-9 16V-2Q-9-11 1-13L13-16',K,9,'butt'),0,0,0,side,1),'kurp');
  warn(right?'bendsR':'bendsL','İlk viraj '+n,()=>tr(stroke('M-12 18V10Q-12 4-5 4H5Q12 4 10-3Q10-9 2-9H0Q-6-10-6-16V-19',K,8.2,'butt'),0,0,0,side,1),'devamlı tehlikeli art arda viraj')
 }
 warn('ringWarn','Dönel kavşak',()=>tr(roundArrows(K),0,2,0,.53),'göbek ada');
 warn('twoWay','İki yönlü trafik',()=>tr(arrow(180,K),-9,1,0,.46)+tr(arrow(0,K),9,1,0,.46),'çift yön');
 for(let [id,n,a,b] of [['narrowR','Sağdan daralan yol',0,1],['narrowL','Soldan daralan yol',1,0],['narrow','İki taraftan daralan yol',1,1]]){
  const edge=q=>stroke(q?'M15 18V8L7-7V-18':'M12 18V-18',K,5.8,'butt');
  warn(id,n,()=>mirror(edge(a))+edge(b),'daralma')
 }
 warn('bikeWarn','Bisiklet geçebilir',()=>tr(bike(),0,3,0,.57));
 warn('uneven','Kasisli yol',()=>solid('M-33 17Q-28 17-24 8Q-18-5-10 5Q0 19 10 5Q18-5 24 8Q28 17 33 17V21H-33Z'),'tümsek bozuk satıh');
 warn('humpWarn','Tek kasis',()=>solid('M-31 15Q-19 15-12 4Q0-10 12 4Q19 15 31 15V20H-31Z'),'tümsek');
 warn('pedWarn','Yaya geçidi uyarısı',()=>tr(pedestrian(),0,2,0,.77),'insan');
 warn('schoolWarn','Okul geçidi uyarısı',()=>tr(kids(),0,2,0,.72),'çocuklar');
 warn('works','Yolda çalışma',()=>disk(-3,-14,4.8,K)+stroke('M-16 16L-12 3 -5-7 2 5 11 4M-12 3L-4 9 -2 16',K,5)+stroke('M-6-4L18 15',K,2.6)+solid('M7 19L14 10 21 7 30 19Z'),'yapım bakım onarım');
 const main=()=>solid('M-5 21V-4H-13L0-23 13-4H5V21Z');
 for(let [id,n,d] of [
  ['sideRL','Önce sağdan sonra soldan','M-22 0H0M0 12H25'],['sideLR','Önce soldan sonra sağdan','M-25 12H0M0 0H22'],
  ['sideL','Soldan tali yol','M-22 5H0'],['sideR','Sağdan tali yol','M0 5H22'],['priorityCross','Ana yol ve tali yol kavşağı','M-21 5H21'],
  ['mergeL','Soldan ana yola giriş','M-22 18L0-2'],['mergeR','Sağdan ana yola giriş','M22 18L0-2']]){
  addPlate('junction',id,n,()=>hazard(main()+stroke(d,K,7,'butt')),'kavşak anayol bağlantı',100,89)
 }
 addPlate('junction','crossWarn','Kontrolsüz kavşak',()=>hazard(stroke('M-15-10L15 18M-15 18L15-10',K,9,'butt')),'eşdeğer',100,89);
 rule('stop','DUR',()=>solid('M-20-48H20L48-20V20L20 48H-20L-48 20V-20Z',R,W,4)+words('DUR',0,0,83,31,W),'stop');
 rule('yield','Yol ver',()=>solid('M-45-37H45L0 42Z',W,R,10),'öncelik',100,94);
 rule('priority','Ana yol',()=>tr(rect(-34,-34,68,68,W,2,K,2)+rect(-27,-27,54,54,Y,0,K,1),0,0,45),'anayol öncelik');
 rule('priorityEnd','Ana yol sonu',()=>signBook.priority.art()+stroke('M-22 24L22-24',K,12,'butt'),'anayol');
 rule('giveWay','Karşıdan gelene yol ver',()=>ring(tr(arrow(180,K),-13,0,0,.7)+tr(arrow(0,R),13,0,0,.72)),'öncelik');
 rule('entry','Girişi olmayan yol',()=>disk(0,0,49,R,W,2)+rect(-38,-8,76,16,W),'giriş yasak girilmez ters yön');
 rule('closed','Taşıt trafiğine kapalı yol',()=>ring(''),'giriş yasak');
 rule('limit','Hız sınırı',o=>ring(words(o.speed,0,0,65,34,K)),'azami hız 30 50 70 90 kilometre');
 rule('zone','Hız sınırı panosu',o=>board(86,132,W,K)+rect(-38,-61,76,39,Y)+rows(o.caption||'OKUL|BÖLGESİ',0,-41,69,35)+tr(signBook.limit.art(o),0,20,0,.74),'okul bölgesi yavaş azami hız 30',86,132);
 for(let [id,n,s] of [['banR','Sağa dönülmez','turnR'],['banL','Sola dönülmez','turnL'],['noU','U dönüşü yapılmaz','u']]){
  rule(id,n,()=>ring(s==='u'?stroke('M17 22V-4A17 17 0 0 0-17-4V7',K,9,'butt')+solid('M-31 3H-3L-17 23Z'):tr(dir(s,K),0,2,0,.86))+slash(),'dönüş yasak')
 }
 rule('noPark','Park etmek yasaktır',()=>disk(0,0,49,R,W,1.4)+disk(0,0,38,B)+slash(),'park yasak');
 rule('noStand','Duraklamak ve park etmek yasaktır',()=>signBook.noPark.art()+stroke('M30-30L-30 30',R,10),'durmak yasak');
 rule('endBan','Bütün yasaklama ve kısıtlamaların sonu',()=>disk(0,0,47,W,K,4)+stroke('M-33 33L33-33',K,11,'butt'),'yasak sonu');
 rule('endLimit','Hız sınırı sonu',o=>disk(0,0,47,W,K,4)+words(o.speed,0,0,70,32,'#697783')+stroke('M-33 33L33-33',K,9,'butt'));
 rule('pedZone','Yaya bölgesi',o=>board(86,136,W,K)+rows(o.caption||'YAYA|BÖLGESİ',0,-47,74,32)+tr(ring(''),0,0,0,.61)+rows(o.note||'İzinli araçlar|hariç',0,47,74,27),'araç giremez trafiğe kapalı',86,136);
 const directions=[
  ['both','Sağa ve sola','both'],['upL','İleri ve sola','upL'],['upR','İleri ve sağa','upR'],
  ['turnL','Sola','turnL'],['turnR','Sağa','turnR'],['ahead','İleri','u'],
  ['left','Soldan gidiniz','dl'],['right','Sağdan gidiniz','dr'],['either','İki yandan gidiniz','either'],
  ['leftNow','Sola mecburi yön','l'],['rightNow','Sağa mecburi yön','r']
 ];
 for(const [id,n,v] of directions){
  addPlate('direct',id,n+(directions.findIndex(a=>a[0]===id)<6?' mecburi yön':''),()=>blue(dir(v)),'yön ok dönüş');
  if(!['left','right','either'].includes(id))addPlate('truck','truck'+id,'Kamyon • '+n.toLocaleLowerCase('tr'),()=>board(77,142,W,B)+rect(-23,-57,46,45,'#f7bf1f',2,K,3)+rect(-26,-10,52,5,K)+rect(-23,-8,9,9,K)+rect(14,-8,9,9,K)+tr(blue(dir(v)),0,33,0,.6),'ağır taşıt yük tehlikeli madde zorunlu mecburi yön',77,142)
 }
 addPlate('direct','round','Ada etrafında dönünüz',()=>blue(tr(roundArrows(W),0,0,0,1.2)),'dönel kavşak göbek');
 addPlate('walk','bike','Mecburi bisiklet yolu',()=>blue(bike(W)));
 addPlate('walk','bikeEnd','Bisiklet yolu sonu',()=>blue(bike(W))+stroke('M-32 34L32-34',R,9));
 addPlate('walk','ped','Mecburi yaya yolu',()=>blue(tr(man(W),-9,1,0,1.2)+tr(man(W),19,12,0,.7)),'yetişkin çocuk');
 addPlate('walk','shared','Ortak yaya ve bisiklet yolu',()=>blue(tr(man(W),-6,-20,0,.58)+tr(man(W),10,-15,0,.42)+stroke('M-31 0H31',W,2)+tr(bike(W),0,22,0,.73)),'paylaşımlı');
 addPlate('walk','separate','Ayrılmış yaya ve bisiklet yolu',()=>blue(tr(man(W),-19,1,0,.84)+rect(-1.5,-37,3,74,W)+tr(bike(W),21,0,0,.45)));
 for(let [id,n,school] of [['crossing','Yaya geçidi',false],['school','Okul geçidi',true]]){
  for(let [suff,name,hi,rev] of [['','',false,false],['Rev',' • ters',false,true],['Hi',' • sarı çerçeve',true,false],['HiRev',' • sarı ters',true,true]]){
   addPlate('walk',id+suff,n+name,()=> (hi?rect(-50,-50,100,100,'#e1fa1f',5):'')+tr(board(98,98)+solid('M0-39L42 34H-42Z',W)+tr(pedestrian(school),0,11,0,rev?-1:1,1),0,0,0,hi?.84:1),'geçit okul çocuk floresan')
  }
 }
 info('parking','Park yeri',()=>board(98,98)+words('P',0,0,75,67,W),'otopark');
 info('halt','Durak',()=>board(98,98)+words('D',0,0,80,66,W),'otobüs dolmuş minibüs d');
 for(let [id,n,draw] of [
  ['dead','İlerisi çıkmaz yol','straight'],['deadT','Kavşaktan sonra çıkmaz yol','cross'],
  ['deadBoth','İki yanda çıkmaz yol','both'],['deadL','Solda çıkmaz yol','l'],['deadR','Sağda çıkmaz yol','r']
 ]){
  const stopBar=(x,y,vert=true)=>tr(rect(-20,-8,40,16,R,1,W,2),x,y,vert?90:0);
  info(id,n,()=>{
   let z=board(98,98)+rect(-5,-31,10,67,W);
   if(draw==='cross'||draw==='both')z+=rect(-29,-3,58,10,W);
   if(draw==='straight'||draw==='cross')return z+stopBar(0,-26,false);
   if(draw!=='r')z+=rect(-26,-3,25,10,W)+stopBar(-25,2);
   if(draw!=='l')z+=rect(1,-3,25,10,W)+stopBar(25,2);
   return z
  },'çıkmaz sokak')
 }
 const access=(uturn,o)=>{
  let road=rect(-32,-47,21,73,'#edf4ff')+rect(11,-47,21,73,'#edf4ff');
  for(let x of [-22,21])for(let y of [-43,-23,-3,17])road+=rect(x,y,2,9,B);
  const direction=uturn?stroke('M22 18V-12A22 22 0 0 0-22-12V4',K,5)+solid('M-31-1H-12L-22 16Z'):
   rect(-43,-37,86,19,W)+stroke('M21 18L33 1V-16Q33-27 18-27H-23',K,5)+solid('M-20-36V-18L-37-27Z');
  return board(98,122)+road+direction+rect(-45,31,90,2,W)+words(o.caption||(uturn?'U Dönüşü':'Sola Dönüş'),0,45,85,15,W)
 };
 info('uPlan','U dönüşü düzenlemesi',o=>access(true,o),'bölünmüş yol manevra',100,122);
 info('leftPlan','Sola dönüş düzenlemesi',o=>access(false,o),'bölünmüş yol manevra',100,122);
 info('uturn','U dönüşü yapılır',()=>board(98,98)+stroke('M27 27V-26H-20V12',W,12,'butt')+solid('M-36 6H-4L-20 32Z',W));
 info('forkBan','Soldaki kola giriş yasak',()=>board(98,109)+stroke('M0 42V16L-25-8V-28M0 16L25-8V-40',W,11,'butt')+tr(signBook.entry.art(),-25,-26,0,.36),'ayrım çatal',100,110);
 info('twoWayH','İki yönlü yol • yatay',()=>board(145,68)+tr(arrow(-90),0,-14,0,1.59,.53)+tr(arrow(90),0,14,0,1.59,.53),'çift yön',145,70);
 info('twoWayV','İki yönlü yol • düşey',()=>board(98,98)+tr(arrow(180),-19,0,0,.8,1)+tr(arrow(),19,0,0,.8,1),'çift yön');
 info('passFirst','Geçiş önceliği olan yön',()=>board(98,98)+tr(arrow(180,R),-19,0,0,.76,.89)+tr(arrow(),19,0,0,.8,1),'karşıdan gelene göre öncelik');
 info('oneUp','Tek yön • ileri',o=>board(98,98)+tr(arrow(),0,-9,0,1.04,.82)+rect(-41,21,82,20,W)+words(o.caption||'TEK YÖN',0,31,77,14),'düz tek yönlü yol');
 for(let [id,n,side] of [['oneL','sol',-1],['oneR','sağ',1]]){
  info(id,'Tek yön • '+n,o=>board(168,54)+tr(solid('M-73-11H40V-20L75 0 40 20V11H-73Z',W),0,0,0,side,1)+words(o.caption||'TEK YÖN',-side*9,0,99,15),'tek yönlü yol',168,56)
 }
 info('fuel','Akaryakıt istasyonu',o=>board(96,121)+rect(-40,-52,80,78,W)+rect(-23,-40,32,55,K,3)+rect(-18,-35,22,15,W)+stroke('M4-11H15V3Q24 13 25 2V-24L16-35',K,4)+words(o.caption||'Akaryakıt',0,42,83,13,W),'benzin',96,122);
 info('light','Trafik ışığı',()=>rect(-24,-53,48,106,'#1e3442',10,W,2)+['#ff5244','#ffcd29','#23d289'].map((c,i)=>disk(0,-32+i*32,12,c)).join(''),'sinyalizasyon',50,108);
 for(const side of [-1,1]){
  const s=side===1?'R':'L',n=side===1?'sağ':'sol';
  for(let count of [1,3]){
   const w=count===1?98:217;
   addPlate('edge','chevron'+s+count,(count===1?'Tekli':'Üçlü')+' viraj oku • '+n,()=>rect(-w/2,-44,w,88,W,1,K,1.5)+Array.from({length:count},(_,i)=>tr(solid('M-29-43H2L33 0 2 43H-29L2 0Z',R),70*(i-(count-1)/2),0,0,side,1)).join(''),'yön levhası şevron tehlikeli viraj',w,90)
  }
  for(let [c,bg,ink,t] of [['RW',W,R,'Kırmızı-beyaz'],['BW',W,K,'Siyah-beyaz'],['BY',Y,K,'Siyah-sarı']]){
   addPlate('edge','marker'+c+s,t+' • '+n,()=>slats(bg,ink,side),'engel delineatör köprü başı yaklaşım refüj şerit',48,108)
  }
 }
 addPlate('edge','markerUp','Refüj başı taraması',()=>rect(-32,-58,64,116,Y,1,K,2)+[-51,-19,13,45].map(y=>tr(solid('M-32 8L0-7 32 8V24L0 9 -32 24Z'),0,y)).join(''),'siyah sarı ada',66,134);
 addPlate('edge','barrier','Engel işareti',()=>rect(-80,-19,160,38,Y,2,K,2)+Array.from({length:6},(_,i)=>rect(-71+26*i,-19,13,38,K)).join(''),'sarı siyah yatay bariyer',162,41);
 addPlate('edge','closedPost','Kapalı yol ve engel',()=>tr(ring(''),0,-51,0,.79)+tr(signBook.barrier.art(),0,10)+tr(slats(Y,K,-1,58,24),0,58),'taşıt trafiğine kapalı sarı siyah bariyer',164,182);
 for(const [id,n,c] of [['dirWhite','Beyaz', 'white'],['dirBlue','Mavi','blue'],['dirBrown','Kahverengi','brown']]){
  info(id,'Yer yönü • '+n,o=>guideRow({text:o.caption||'Cunda',color:c,arrow:o.arrow},180,49),'yönlendirme yer adı cunda',182,51)
 }
 info('cunda','Üçlü yer yönü',o=>['blue','white','brown'].map((color,i)=>tr(guideRow({text:o.caption||'Cunda',color,arrow:o.arrow},180,48),0,(i-1)*54)).join(''),'yönlendirme yer adı cunda',182,158);
 for(const [id,n,kind] of [['extraHump','Kasis ve mesafe','hump'],['extraSeries','Kasis dizisi ve mesafe','series'],['extraDistance','Mesafe','distance'],['extraTime','Saat aralığı','time'],['extraException','İstisna','except'],['extraArrow','Yön oku','arrow'],['extraBlue','Mavi ek plaka','blue'],['extraMagenta','Bordo ek plaka','purple'],['extraNote','Açıklama levhası','text']]){
  const w=kind==='text'?168:108,h=kind==='text'?91:['hump','series'].includes(kind)?79:40;
  addPlate('extra',id,n,o=>smallPanel({kind,text:o.caption,arrow:o.arrow},w,h),'ilave bilgi park yasak alt levha',w+2,h+2)
 }
}
const panelKinds={distance:'Mesafe',time:'Saat aralığı',except:'İstisna',hump:'Kasis ve mesafe',series:'Kasis dizisi',arrow:'Ok',text:'Serbest yazı',blue:'Mavi yazı',purple:'Bordo yazı'};
const panelDefaults={distance:'200 m',time:'08.00 – 18.00',except:'Görevliler hariç',hump:'20 m',series:'50 m',arrow:'',text:'Yol boyunca|park etmek|yasaktır',blue:'100 m',purple:'Taksi'};
function smallPanel(t,w,h){
 const {board,words,rows,solid,dir,tr}=artKit,kind=t.kind;
 const c=kind==='blue'||kind==='purple'?enamel[kind]:'#fff',ink=c==='#fff'?enamel.dark:'#fff';
 const txt=t.text||panelDefaults[kind]||'';
 let a=board(w,h,c,ink,2);
 if(kind==='arrow')return a+tr(dir(t.arrow||'r',ink),0,0,0,['l','r'].includes(t.arrow)?w*.54/72:h*.70/72,h*.66/(['l','r'].includes(t.arrow)?40:72));
 if(kind==='hump'||kind==='series'){
  const n=kind==='hump'?1:3;
  a+=tr(solid('M-44 7H44V12H-44Z'),0,-h*.22);
  for(let i=0;i<n;i++)a+=tr(solid('M-28 9Q-23 9-17-2Q0-22 17-2Q23 9 28 9Z'),(i-1*(n-1)/2)*25,-h*.22,0,n===1?1:.5,.95);
  return a+words(txt,0,h*.22,w-14,h*.27)
 }
 return a+rows(txt,0,0,w-14,h-10,ink)
}
buildSignBook();
