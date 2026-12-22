import * as T from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import type {HotspotId} from '../contracts'

type XYZ = [number,number,number]
export const spots: Record<HotspotId,XYZ> = {
  whiteboard:[-4.6,1.5,.16], printer:[7.18,1,1.85], calendar:[-2,1.58,.16],
  stickynote:[-3.45,1.04,5.21], fridge:[6.68,1.49,10.03], bin:[6.1,.55,1.46],
  phone:[-2.1,1.04,13.6], directory:[3.65,1.65,16.83], deskphoto:[3.16,1.08,3.62],
  trophy:[-4.55,1.31,15.36], coffee:[5.29,1.23,10.02], watercooler:[7.46,1.28,7.15],
}
export const seats: Record<string,XYZ> = {
  marjorie:[0,0,-7.75], anika:[-1.45,0,-5.7], dale:[1.45,0,-5.7], colin:[1.45,0,-3.7],
}
export function anchorDefaults() {
  const group = new T.Group()
  function add(name:string, pos:XYZ, yaw=0) {
    const a=new T.Object3D(); a.name=name; a.userData.fallback=true; a.position.set(...pos); a.rotation.y=yaw; group.add(a)
  }
  for(const [id,p] of Object.entries(seats)) add('seat.'+id,[p[0],.485,p[2]],-Math.sign(p[0])*Math.PI/2)
  for(const [id,p] of Object.entries(spots)) add('hotspot.'+id,p,p[2]>10 && id!=='phone' && id!=='trophy'? Math.PI : id==='watercooler' || id==='trophy'?-Math.sign(p[0])*Math.PI/2:0)
  add('player.seat',[0,1.28,-1.35]); add('spawn.lift',[0,1.6,18.42])
  add('light.projector',[1.9,2.95,-3.2]); add('light.screen',[-2.95,1.75,-7.9],.384)
  add('cam.title',[.26,1.08,-1.88],Math.PI)
  add('cam.lobby',[.6,1.6,16.3],Math.PI); add('cam.office',[0,1.6,10.42],Math.PI)
  add('cam.door',[0,1.6,2.4],Math.PI)
  const views:Record<string,[XYZ,XYZ,number]>={
    hero:[[-.62,1.62,-.12],[0,1.2,-5.2],44],
    player:[[0,1.28,-1.35],[0,1.23,-7],50],
    table:[[.62,1.06,-2.55],[-.12,.74,-4.92],38],
    seat:[[2.9,1.5,-1.3],[0,1.3,-4.6],48],
    side:[[-3.4,1.55,-1],[.6,1.42,-4.4],50],
    right:[[-1.2,1.5,-5.6],[1.45,1.31,-5.7],45],
    lift:[[0,1.56,18.62],[0,1.67,17],54],
    kitchen:[[4.55,1.6,7.35],[6,1.24,10.18],56],
    axis:[[0,1.5,11.6],[0,1.4,-6],46],
    harlow:[[-2.6,1.58,7.25],[-3.63,1.04,5.1],45],
    printer:[[5.7,1.5,2.6],[7.18,1.02,1.45],50],
    back:[[0,1.55,11.9],[0,1.55,17],52],
    lobby2:[[-1.6,1.6,16.6],[2.4,1.4,11.4],52],
    windows:[[.4,1.6,6.6],[-7.9,1.4,4.2],56],
  }
  for(const [name,[eye,target,fov]] of Object.entries(views)){
    const a=new T.PerspectiveCamera(fov)
    a.position.set(...eye);a.lookAt(...target);a.name='cam.'+name;a.userData.fallback=true
    group.add(a)
  }
  return group
}
export function canvasMap(w:number,h:number,draw:(c:CanvasRenderingContext2D)=>void) {
  const canvas=document.createElement('canvas'); canvas.width=w; canvas.height=h; draw(canvas.getContext('2d')!)
  const t=new T.CanvasTexture(canvas); t.colorSpace=T.SRGBColorSpace; t.anisotropy=4; return t
}
export function random(seed:number) {
  return ()=> (seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296
}
function veneer() {
  const rand=random(28)
  return canvasMap(512,1024,c=>{
    c.fillStyle='#75412a'; c.fillRect(0,0,512,1024)
    for(let i=0;i<5000;i++) {
      const x=rand()*570-25, y=rand()*1500-500
      c.strokeStyle=rand()<.48?'rgba(255,193,106,.115)':'rgba(49,14,4,.22)'
      c.lineWidth=rand()*1.6; c.beginPath()
      for(let j=y;j<y+370;j+=10) c.lineTo(x+5*Math.sin(j/107+x/50)+12*Math.sin(j/184+x/27)+rand(),j)
      c.stroke()
    }
    for(let x=64;x<512;x+=64) {c.fillStyle='rgba(30,9,3,.32)'; c.fillRect(x,0,1,1024)}
  })
}
export function greybox(zone:'office'|'boardroom') {
  const root=new T.Group(), rand=random(48)
  root.name='greybox.'+zone
  const mat=(color:string,name='',metalness=0,roughness=.72,map:T.Texture|null=null)=>{
    const m=new T.MeshStandardMaterial({color,name,metalness,roughness,map})
    m.userData.grey=true; return m
  }
  const grain=veneer(), wood=mat('#eee1d7','walnut',0,.48,grain), oak=mat('#42261d'),
    brass=mat('#e5b56a','brass',.55,.28), cream=mat('#f3e8cc'), green=mat('#214337'), ink=mat('#19201f'),
    stone=mat('#968677','floor.polished'), felt=mat('#465550'), light=mat('#ffdfac','emit.lamp'),
    blue=mat('#93adb5'), glass=mat('#7890aa','glass.window'), ribbed=mat('#9baca7','glass.ribbed'),
    leather=mat('#542c23'), paper=mat('#eee8d7'), plant=mat('#518448')
  const groups=new Map<T.Material,T.BufferGeometry[]>()
  let parent:T.Group=root
  function piece(m:T.Material,g:T.BufferGeometry,x:number,y:number,z:number,ry=0,rz=0) {
    g.rotateZ(rz); g.rotateY(ry); g.translate(x,y,z)
    if(parent!==root){parent.add(new T.Mesh(g,m)); return}
    if(!groups.has(m)) groups.set(m,[])
    groups.get(m)!.push(g.index?g.toNonIndexed():g)
  }
  function box(m:T.Material,x:number,y:number,z:number,w:number,h:number,d:number,r=.015,ry=0) {
    piece(m,r>0?new RoundedBoxGeometry(w,h,d,1,r):new T.BoxGeometry(w,h,d),x,y,z,ry)
  }
  function cyl(m:T.Material,x:number,y:number,z:number,r:number,h:number,b=r,tilt=0,ry=0) {
    piece(m,new T.CylinderGeometry(r,b,h,20),x,y,z,ry,tilt)
  }
  function col(x:number,z:number,w:number,d:number) {
    const a=new T.Mesh(new T.BoxGeometry(w,2,d),ink); a.name='col.'+root.children.length
    a.position.set(x,1,z); a.visible=false; root.add(a)
  }
  function wall(m:T.Material,x:number,z:number,w:number,d:number,h=3) {
    box(m,x,h/2,z,w,h,d,0); col(x,z,w,d)
    box(oak,x,.065,z,w+.038,.13,d+.038,.008)
    box(brass,x,.14,z,w+.04,.014,d+.04,.003)
  }
  function sign(text:string,x:number,y:number,z:number,w:number,h:number,ry=0,bg='#14352a') {
    const map=canvasMap(1024,Math.round(1024*h/w),c=>{
      const H=c.canvas.height; c.fillStyle=bg; c.fillRect(0,0,1024,H); c.fillStyle='#f4d394'
      c.textAlign='center'; c.textBaseline='middle'; c.font=Math.min(H*.6,1450/text.length)+'px Georgia,serif'
      c.fillText(text,512,H*.52)
    })
    piece(mat('#ffffff','sign',0,.6,map),new T.PlaneGeometry(w,h),x,y,z,ry)
  }
  function doors(lift:boolean) {
    const width=lift?.65:.9
    for(const s of [-1,1]){
      parent=new T.Group(); parent.name=(lift?'lift.door.':'door.')+(s<0?'L':'R')
      parent.position.set(s*width/2,0,lift?17:0); root.add(parent)
      box(lift?brass:ribbed,0,1.23,0,width,2.46,.064)
      for(const i of [-1,1]) box(lift?oak:wood,i*(width/2-.032),1.23,0,.061,2.46,.085)
      if(!lift) {
        for(const y of [.14,2.35]) box(wood,0,y,0,width,.22,.085)
        for(const i of [-1,1]) cyl(brass,-s*.32,1.2,i*.088,.023,.52)
      }else{
        box(wood,0,1.19,0,.55,2.27,.078,.011)
        for(const i of [-1,1]){
          box(brass,.225*i,1.185,0,.011,2.127,.091,.004)
          box(brass,0,1.185+1.058*i,0,.464,.011,.091,.004)
        }
        for(let j=-2;j<=2;j++)box(brass,.061*j,1.31,0,.012,1.15-Math.abs(j)*.18,.091,.003)
      }
      parent=root
    }
  }
  function foliage(x:number,z:number) {
    col(x,z,.62,.62); cyl(cream,x,.31,z,.34,.62,.23); cyl(oak,x,.62,z,.316,.02)
    for(let j=0;j<18;j++){
      const a=j*2.4, r=.38*rand(),h=.45+rand()*.9
      piece(plant,new T.SphereGeometry(1,8,6).scale(.12,h*.52,.055),x+Math.cos(a)*r,h/2+.63,z-Math.sin(a)*r,a,-r*1.7)
    }
  }
  function chair(x:number,z:number,ry:number) {
    const dx=Math.sin(ry),dz=Math.cos(ry)
    cyl(ink,x,.08,z,.31,.06); cyl(brass,x,.27,z,.052,.4)
    box(green,x,.48,z,.68,.16,.65,.08,ry)
    box(green,x-.306*dx,.85,z-.306*dz,.67,.88,.148,.074,ry)
    box(oak,x-.393*dx,.86,z-.393*dz,.59,.7,.06,.03,ry)
    for(const i of [-1,1]){
      const X=x+i*.328*dz,Z=z-i*.328*dx
      box(brass,X,.568,Z,.034,.23,.22,.012,ry); box(leather,X,.699,Z,.089,.073,.5,.035,ry)
    }
    col(x,z,.67,.69)
  }
  function pendant(x:number,y:number,z:number,r:number) {
    cyl(brass,x,y+.3,z,.014,.6); cyl(brass,x,y+.075,z,r*.45,.18,r)
    cyl(light,x,y-.036,z,r*.96,.048); cyl(oak,x,y,z,r*1.02,.036)
    const a=new T.Object3D(); a.name='light.'+zone+'.'+root.children.length; a.position.set(x,y-.1,z);root.add(a)
  }
  function cup(x:number,y:number,z:number) {
    cyl(cream,x,y+.059,z,.054,.118,.042); cyl(oak,x,y+.119,z,.045,.002)
    piece(cream,new T.TorusGeometry(.033,.009,6,12),x+.049,y+.066,z)
  }
  if(zone==='boardroom'){
    box(felt,0,-.05,-4.5,9,.1,9,0); box(green,0,3.25,-4.5,9,.1,9,0)
    wall(wood,-4.55,-4.5,.1,9,3.2); wall(stone,4.55,-4.5,.1,9,3.2)
    wall(glass,0,-9,9,.04,3.2)
    for(let i=-4;i<=4;i++){
      box(ink,i*1.06,1.6,-8.94,.052,3.2,.1); box(brass,i*1.06,1.6,-8.88,.014,3.2,.02)
      box(green,-4.469,1.37,i-4.5,.073,2.02,.942,.036)
      box(brass,4.485,1.6,i-4.49,.03,3.2,.02)
    }
    for(const s of [-1,1]){
      box(oak,4.37*s,3.1,-4.5,.29,.23,9);box(light,4.25*s,2.978,-4.5,.043,.016,9)
      box(oak,0,s>0?2.98:.26,-8.92,9,.11,.19)
      wall(ribbed,s*2.7,0,3.6,.075,3.2)
      for(let j=1;j<=5;j++) box(wood,s*(.92+.87*(j-1)),1.6,0,.084,3.2,.14)
    }
    box(wood,0,2.83,0,1.8,.74,.11); doors(false)
    for(const z of [-2.7,-4.75,-6.8]) pendant(0,2.78,z,.42)
    box(mat('#fff6e9','top.table',0,.29,grain),0,.711,-4.6,1.7,.098,5,.049)
    box(brass,0,.662,-4.6,1.686,.026,4.98,.012)
    box(oak,0,.619,-4.6,1.637,.083,4.94,.04);col(0,-4.6,1.71,5)
    for(const z of [-3.18,-6.02]){
      box(wood,0,.31,z,1.03,.62,.42,.085); box(brass,0,.06,z,1.13,.08,.48)
    }
    for(const [x,,z] of Object.values(seats)){
      const a=-Math.sign(x)*Math.PI/2
      chair(x,z,a)
      const X=x+.926*Math.sin(a), Z=z+.926*Math.cos(a)
      box(green,X,.766,Z,.67,.012,.39,.006,a)
      box(paper,X,.777,Z,.227,.009,.29,.004,a+.08)
      box(brass,X+.17*Math.cos(a),.787,Z-.17*Math.sin(a),.014,.015,.177,.007,a+.18)
      cup(X-.26*Math.cos(a),.768,Z+.26*Math.sin(a))
    }
    box(green,0,.767,-2.4,.83,.014,.47);cup(.546,.76,-2.58)
    box(cream,-.14,.78,-2.38,.37,.02,.29,.01,.09)
    const a=.384
    box(ink,-2.95,1.75,-7.9,3.29,1.91,.064,.03,a)
    piece(mat('#ffffff','screen.slide'),new T.PlaneGeometry(3.2,1.8),-2.934,1.75,-7.86,a)
    col(-2.95,-7.9,3,.98)
    cyl(brass,1.9,3.08,-3.2,.04,.28)
    box(ink,1.9,2.95,-3.2,.5,.17,.4,.046,.80)
    box(wood,4.18,.52,-5,.61,1.04,4,.04); col(4.18,-5,.65,4)
    for(let i=0;i<5;i++) box(brass,3.856,.82,-6.6+i*.8,.055,.04,.17)
    for(const z of [-6.3,-3.65]){
      cyl(brass,4.08,1.36,z,.024,.62); cyl(brass,4.08,1.07,z,.143,.06)
      cyl(light,4.08,1.72,z,.182,.37,.264)
    }
    box(brass,4.425,1.94,-5,.11,1.54,1.24)
    sign('V & P',4.36,1.94,-5,1.13,1.43,-Math.PI/2)
    foliage(3.83,-8.1); foliage(-3.85,-1.06)
  }else{
    box(felt,0,-.05,5.5,16,.1,11,0); box(cream,0,3.05,5.5,16,.1,11,0)
    wall(glass,-8,5.5,.04,11); wall(green,8,5.5,.12,11)
    for(let j=0;j<=10;j++) box(ink,-7.94,1.5,1.1*j,.1,3,.07)
    for(const s of [-1,1]){
      wall(green,6.25*s,0,3.5,.14); wall(wood,4.94*s,11,6.12,.14)
      wall(wood,5*s,14,.14,6,3.4); wall(stone,2.825*s,17,4.35,.14,3.4)
      wall(wood,1.1*s,18,.1,2,2.65)
      for(const z of [1.65,5.3,9]) {
        box(oak,3.24*s,2.95,z,3.6,.1,.61)
        box(light,3.24*s,2.89,z,3.41,.034,.52)
      }
      box(brass,s*1.92,1.5,11,.14,3,.24)
    }
    box(wood,0,2.81,11,3.9,.4,.21); sign('VANTAGE   &   PELL',0,2.8,11.115,2.86,.35,0,'#38241d')
    box(stone,0,-.06,14,10,.12,6,0);box(green,0,3.45,14,10,.1,6,0)
    box(green,0,3.17,11,10,.34,.12)
    for(const x of [-3.4,0,3.4]) pendant(x,2.99,14,.59)
    box(wood,0,2.887,17,1.4,.88,.17)
    box(oak,0,2.399,17.084,1.56,.408,.069)
    for(const s of [-1,1]){
      box(brass,s*.682,1.13,17.092,.064,2.26,.06)
      box(wood,s*.883,1.29,17.088,.32,2.6,.064)
      box(brass,0,2.382+s*.165,17.12,1.41,.014,.021)
      box(light,s*.896,1.81,17.13,.046,.787,.044)
      for(let i=0;i<3;i++) box(brass,.442*s,2.31+(i-1)*.031,17.134,.24-i*.044,.01,.013)
    }
    box(ink,.832,1.192,17.148,.161,.527,.041,.02)
    for(let i=0;i<5;i++)for(const s of [-1,1])piece(i===3&&s<0?light:brass,new T.SphereGeometry(.024,10,7),.832+s*.035,1.06+i*.068,17.17)
    wall(mat('#bbbbbb','mirror'),0,19,2.2,.1,2.65)
    box(oak,0,-.05,18,2.22,.1,2,0); box(wood,0,2.7,18,2.2,.1,2,0)
    box(light,0,2.625,18,1.75,.044,1.5)
    for(const s of [-1,1]) box(brass,s*.97,.897,18,.05,.069,1.94)
    doors(true)
    parent=new T.Group(); parent.name='lift.indicator'; parent.position.set(0,2.31,17.121);root.add(parent)
    box(ink,0,0,0,.52,.22,.07);parent=root
    for(const [x,z] of [[-4.5,5],[4.2,3.4]]){
      box(wood,x,.738,z,3.9,.082,1.56); col(x,z,3.9,1.56)
      for(const s of [-1,1]){
        box(oak,x+1.72*s,.36,z,.09,.72,1.41)
        for(const i of [-1,1]){
          const X=x+i*.96
          chair(X,z+s*1.16,s>0?Math.PI:0)
          box(ink,X,.95,z+s*.16,.09,.35,.081)
          box(ink,X,1.19,z+s*.2,.77,.43,.069,.03)
          box(blue,X,1.19,z+s*.24,.72,.376,.01,0)
          box(cream,X,.8,z+s*.563,.478,.032,.166)
          cup(X-.55,.779,z+s*.43)
        }
      }
    }
    box(green,-3.92,1.41,.07,4.91,1.91,.083)
    box(oak,-4.6,1.5,.07,3.07,1.54,.1); box(cream,-4.6,1.5,.131,2.96,1.43,.02)
    for(let j=0;j<8;j++) box(j%3?green:brass,-5.76+.32*j,1.42,.15,.21,.18,.012,0)
    sign('QUARTERLY REVIEW',-4.63,1.95,.152,2.12,.3)
    sign('DEC   /   22',-2,1.58,.12,.72,.68)
    box(cream,7.18,.5,1.4,1.15,1,.86,.06);box(ink,7.18,1.05,1.3,1.16,.13,.69)
    box(ink,7.18,.872,1.91,.67,.045,.33);box(paper,7.18,.907,1.91,.41,.019,.29); col(7.18,1.5,1.17,1.12)
    cyl(ink,6.1,.26,1.46,.26,.52,.2);col(6.1,1.46,.48,.48)
    box(cream,6.72,1.13,10.49,1.31,2.26,.897,.065)
    box(brass,6.26,1.28,9.998,.035,.65,.064)
    box(wood,5.23,.48,10.45,1.61,.96,.98);box(cream,5.23,.98,10.45,1.66,.068,1.01)
    box(ink,5.29,1.31,10.33,.66,.605,.572,.06);cup(5.26,1.01,9.92)
    col(5.94,10.45,3.1,1.04)
    cyl(wood,5.36,.766,7.9,.765,.078);cyl(brass,5.36,.37,7.9,.14,.74); col(5.36,7.9,1.44,1.44)
    chair(4.15,7.9,Math.PI/2)
    box(cream,7.56,.61,7.15,.61,1.22,.65);cyl(blue,7.56,1.5,7.15,.265,.56);col(7.56,7.15,.61,.65)
    box(wood,-2.8,.485,13.2,3.3,.97,1.06,.11); box(stone,-2.8,.98,13.2,3.42,.086,1.16,.043)
    sign('V A N T A G E    &    P E L L',-2.8,.54,13.745,2.44,.42)
    box(ink,-2.1,1.08,13.44,.32,.12,.25);col(-2.8,13.2,3.4,1.18)
    box(stone,-4.54,.55,15.36,.66,1.1,.66);cyl(brass,-4.54,1.33,15.36,.218,.46,.083);col(-4.54,15.36,.66,.66)
    box(green,4.18,.35,13.86,1,.61,3.23,.154);box(green,4.52,.79,13.86,.35,.85,3.26,.134);col(4.18,13.86,1.06,3.26)
    for(let i=-1;i<=1;i++) box(leather,4.03,.662,13.86+i*1.03,.79,.17,.995,.075)
    box(brass,3.65,1.65,16.89,1.7,1.85,.096)
    sign('DIRECTORY',3.65,1.65,16.831,1.56,1.71,Math.PI)
    foliage(2.48,11.7);foliage(-6.99,9.33);foliage(6.96,5.46)
  }
  for(const [m,gs] of groups) root.add(new T.Mesh(mergeGeometries(gs),m))
  return root
}
