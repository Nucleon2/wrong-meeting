import * as T from 'three'

/** A small brass marker turning over the things worth reading, so a stranger knows where to walk. */
export class Glints {
  readonly group=new T.Group()
  private map:T.Texture
  private marks:{at:T.Vector3,sprite:T.Sprite,phase:number}[]=[]
  constructor(){
    const c=document.createElement('canvas');c.width=c.height=128
    const g=c.getContext('2d')!
    const halo=g.createRadialGradient(64,64,6,64,64,62)
    halo.addColorStop(0,'rgba(255,196,104,.5)');halo.addColorStop(1,'rgba(255,170,70,0)')
    g.fillStyle=halo;g.fillRect(0,0,128,128)
    // a cut brass diamond: four facets, dark edge so it also reads on white paper
    const tip:[number,number][]=[[64,24],[90,64],[64,104],[38,64]], tone=['#ffe7b0','#d9972f','#a8661c','#ffcf74']
    for(let i=0;i<4;i++){
      const p=tip[i],q=tip[(i+1)%4]
      g.fillStyle=tone[i];g.beginPath();g.moveTo(64,64);g.lineTo(...p);g.lineTo(...q);g.closePath();g.fill()
    }
    g.strokeStyle='#4a2a0c';g.lineWidth=4;g.lineJoin='round'
    g.beginPath();tip.forEach((p,i)=>i?g.lineTo(...p):g.moveTo(...p));g.closePath();g.stroke()
    this.map=new T.CanvasTexture(c);this.map.colorSpace=T.SRGBColorSpace
  }
  set(points:T.Vector3[]){
    for(const m of this.marks){m.sprite.removeFromParent();m.sprite.material.dispose()}
    this.marks=points.map((at,i)=>{
      const sprite=new T.Sprite(new T.SpriteMaterial({map:this.map,color:new T.Color(1.7,1.55,1.35),transparent:true,depthWrite:false,depthTest:false,opacity:0}))
      sprite.renderOrder=8;this.group.add(sprite)
      return {at,sprite,phase:i*1.13}
    })
  }
  update(clock:number,camera:T.Camera){
    const eye=camera.position
    for(const {at,sprite,phase} of this.marks){
      const away=at.distanceTo(eye), beat=.5+.5*Math.sin((clock+phase)*2.4)
      sprite.position.copy(at).lerp(eye,Math.min(.4,.2/away))
      sprite.position.y+=.04*beat
      sprite.material.opacity=T.MathUtils.smoothstep(away,1.5,2.6)
      const size=(.1+.062*away)*(.92+.08*beat)
      sprite.scale.set(size*(.55+.45*Math.abs(Math.cos(clock*1.1+phase))),size,1)
    }
  }
}
