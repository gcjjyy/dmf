// CPU renderer for browsers where WebGL2 cannot start. It consumes the same
// scene transforms as the GPU path, including the IK rig and diagnostic volumes.
import { Matrix3, Matrix4, Vector3 } from 'three'

const TAU = 2 * Math.PI
const vec = (x, y, z) => new Vector3(x, y, z)
const key = vec(3.4, 6, 2).normalize()
const rim = vec(-2, 3, -4).normalize()
const toGround = new Matrix4().set(
  1, -3.4 / 6, 0, 0, 0, 0, 0, 0, 0, -2 / 6, 1, 0, 0, 0, 0, 1
)
const gamma = Uint8Array.from({ length: 4096 }, (_, i) => {
  const n = i / 4095
  return Math.round(255 * (n < .00313 ? 12.92 * n : 1.055 * n ** (1 / 2.4) - .055))
})
const channel = value => gamma[Math.min(4095, Math.round(4095 * value))]

export function fallback(canvas, transparent=false) {
  const ctx = canvas.getContext('2d', { alpha: transparent })
  const bg = document.createElement('canvas'), floor = bg.getContext('2d')
  const fg = document.createElement('canvas'), model = fg.getContext('2d')
  const vp = new Matrix4(), lastView = new Matrix4(), mvp = new Matrix4()
  const shadow = new Matrix4(), normal = vec()
  const worldNormal = new Matrix3()
  let width, height, ratio, image, depth, pixels

  function setSize(w, h) {
    // Bound CPU cost even on high-DPI displays. All controls stay in CSS pixels.
    ratio = Math.min(1.6, Math.sqrt(1140000 / (w * h)))
    width = bg.width = fg.width = canvas.width = Math.max(1, Math.round(w * ratio))
    height = bg.height = fg.height = canvas.height = Math.max(1, Math.round(h * ratio))
    image = model.createImageData(width, height)
    pixels = new Uint32Array(image.data.buffer)
    depth = new Float32Array(width * height)
    lastView.identity()
  }

  // Project to pixel coordinates and retain normalized depth for visibility.
  const project = (out, x, y, z, m = vp.elements) => {
    const w = m[3]*x + m[7]*y + m[11]*z + m[15]
    out.x = (1 + (m[0]*x + m[4]*y + m[8]*z + m[12]) / w) * width / 2
    out.y = (1 - (m[1]*x + m[5]*y + m[9]*z + m[13]) / w) * height / 2
    out.z = w > .035 ? (m[2]*x + m[6]*y + m[10]*z + m[14]) / w : 2
    return out
  }
  const ground = (x, z) => project({}, x, 0, z)
  function line(c, a, b) {
    if (a.z > 1 || b.z > 1) return
    c.moveTo(a.x, a.y)
    c.lineTo(b.x, b.y)
  }

  function drawFloor() {
    const origin = ground(0, 0)
    const bgLight = floor.createRadialGradient(origin.x,origin.y,0,origin.x,origin.y,.62*height)
    bgLight.addColorStop(0, '#f6f8fa')
    bgLight.addColorStop(1, '#eaecf0')
    floor.fillStyle = bgLight
    floor.fillRect(0, 0, width, height)
    floor.lineWidth = ratio
    floor.strokeStyle = '#6c7686'
    // Draw segments in fading bands and cache until the camera moves.
    for (let band = 0; band < 7; band++) {
      floor.globalAlpha = .175 * (1 - band / 7)
      floor.beginPath()
      for (let i = -13; i <= 13; i++) {
        for (let j = -13; j < 13; j++) {
          const x = i * .5, z = j * .5
          if (Math.floor(Math.hypot(x, z + .25)) !== band) continue
          line(floor, ground(x,z), ground(x,z+.5))
          line(floor, ground(z,x), ground(z+.5,x))
        }
      }
      floor.stroke()
    }
    floor.globalAlpha = 1
    floor.strokeStyle = '#a7b0bb'
    const mark = (angle, r) => ground(r * Math.sin(angle), r * Math.cos(angle))
    floor.beginPath()
    for (let i = 0; i < 120; i++) line(floor, mark(TAU*i/120,.735),mark(TAU*i/120,.759))
    floor.stroke()
    for (const major of [false, true]) {
      floor.strokeStyle = major ? '#fa441f' : '#a7b0bb'
      floor.lineWidth = ratio * (major ? 3.1 : 1.5)
      floor.beginPath()
      for (let i = 0; i < 360; i++) {
        if ((i % 90 < 3 || i % 90 >= 87) === major)
          line(floor,mark(i*TAU/360,.77),mark((i+1)*TAU/360,.77))
      }
      floor.stroke()
    }
    lastView.copy(vp)
  }

  // Cache the soft contact profile. Recomputing a large gradient every frame
  // is particularly expensive in browsers with software compositing.
  const spot = document.createElement('canvas')
  spot.width = spot.height = 128
  const ink = spot.getContext('2d')
  const grad = ink.createRadialGradient(64,64,0,64,64,64)
  for (let i = 0; i <= 8; i++) {
    const alpha = i === 8 ? 0 : Math.exp(-4.75 * (i/8)**2)
    grad.addColorStop(i/8, 'rgba(20,28,41,' + alpha + ')')
  }
  ink.fillStyle = grad
  ink.fillRect(0,0,128,128)

  function contact(mesh) {
    const { width: w, height: h } = mesh.geometry.parameters
    const m = mvp.multiplyMatrices(vp, mesh.matrixWorld).elements
    const p = project({},0,0,0,m), u = project({},w/2,0,0,m), v = project({},0,h/2,0,m)
    if (p.z > 1 || u.z > 1 || v.z > 1) return
    ctx.save()
    ctx.setTransform(u.x-p.x,u.y-p.y,v.x-p.x,v.y-p.y,p.x,p.y)
    ctx.globalAlpha = w > 1 ? .24 : .58
    ctx.drawImage(spot,-1,-1,2,2)
    ctx.restore()
  }

  // Depth-test triangles rather than sorting them. This preserves facial details,
  // clothing panels and partially overlapping limbs at any camera angle.
  const a = {}, b = {}, c = {}
  function raster(mesh, cast) {
    const { position, normal: normals, color } = mesh.geometry.attributes
    const v = position.array, col = color.array
    const m = mvp.multiplyMatrices(cast ? shadow : vp, mesh.matrixWorld).elements
    // An opponent can be reflected along X in the duel scene. The reflection
    // also reverses triangle winding, so compensate when facing the light.
    const mirrored = mesh.matrixWorld.determinant()<0
    if(mirrored)worldNormal.getNormalMatrix(mesh.matrixWorld)
    for (let i = 0; i < v.length; i += 9) {
      project(a,v[i],v[i+1],v[i+2],m)
      project(b,v[i+3],v[i+4],v[i+5],m)
      project(c,v[i+6],v[i+7],v[i+8],m)
      if (a.z > 1 || b.z > 1 || c.z > 1) continue
      const dx1=b.x-a.x, dy1=b.y-a.y, dx2=c.x-a.x, dy2=c.y-a.y
      const area=dx1*dy2-dy1*dx2
      if (Math.abs(area)<.001 || (cast && area>0)) continue
      const x0=Math.max(0,Math.floor(Math.min(a.x,b.x,c.x)))
      const x1=Math.min(width,Math.ceil(Math.max(a.x,b.x,c.x)))
      const y0=Math.max(0,Math.floor(Math.min(a.y,b.y,c.y)))
      const y1=Math.min(height,Math.ceil(Math.max(a.y,b.y,c.y)))
      if (x0>=x1 || y0>=y1) continue
      let rgba=0x29352219
      if (!cast) {
        normal.fromBufferAttribute(normals,i/3)
        if(mirrored)normal.applyNormalMatrix(worldNormal).negate()
        else normal.applyQuaternion(mesh.quaternion)
        const sign = area < 0 ? 1 : -1
        const sun = .802 * Math.max(0,sign*normal.dot(key))
        const fill = .828 * Math.max(0,sign*normal.dot(rim))
        const sky = sign*normal.y
        const r = channel(col[i] * (.544 + sun + .754*fill))
        const g = channel(col[i+1] * (.472 + .052*sky + .904*sun + .855*fill))
        const blue = channel(col[i+2] * (.463 + .081*sky + .791*sun + fill))
        rgba=0xff000000 | blue<<16 | g<<8 | r
      }
      // Scan-convert each row. A tilted leg's triangles are long and thin,
      // so testing every pixel of their bounding rectangle is costly.
      let top=a, mid=b, bottom=c
      if(top.y>mid.y) [top,mid]=[mid,top]
      if(mid.y>bottom.y) [mid,bottom]=[bottom,mid]
      if(top.y>mid.y) [top,mid]=[mid,top]
      const dx=(bottom.x-top.x)/(bottom.y-top.y)
      const up=(mid.x-top.x)/(mid.y-top.y)
      const down=(bottom.x-mid.x)/(bottom.y-mid.y)
      const dzx=((b.z-a.z)*dy2-(c.z-a.z)*dy1)/area
      const dzy=((c.z-a.z)*dx1-(b.z-a.z)*dx2)/area
      for (let y=y0; y<y1; y++) {
        const yc=y+.5
        if (yc<top.y || yc>=bottom.y) continue
        const s=top.x+(yc-top.y)*dx
        const t=yc<mid.y ? top.x+(yc-top.y)*up : mid.x+(yc-mid.y)*down
        const from=Math.max(x0,Math.ceil(Math.min(s,t)-.5))
        const to=Math.min(x1,Math.ceil(Math.max(s,t)-.5))
        const first=y*width+from,last=y*width+to
        if (cast) {
          for (let n=first; n<last; n++) pixels[n]=rgba
        } else {
          let z=a.z+(from+.5-a.x)*dzx+(yc-a.y)*dzy
          for (let n=first; n<last; n++,z+=dzx) {
            if (z<depth[n]) { depth[n]=z; pixels[n]=rgba }
          }
        }
      }
    }
  }

  function overlay(obj) {
    const m = mvp.multiplyMatrices(vp,obj.matrixWorld).elements
    const p = (x,y,z) => project({},x,y,z,m)
    const geometry = obj.geometry, material = obj.material
    const positions = geometry.attributes.position
    const vertex = i => p(positions.getX(i),positions.getY(i),positions.getZ(i))
    ctx.strokeStyle=ctx.fillStyle=material.color.getStyle()
    ctx.globalAlpha=material.opacity
    ctx.lineWidth=ratio
    ctx.beginPath()
    if (obj.isLineSegments) {
      for (let i=0;i<positions.count;i+=2) line(ctx,vertex(i),vertex(i+1))
      ctx.stroke()
    } else if (geometry.type==='BoxGeometry') {
      const index=geometry.index.array
      for(let i=0;i<index.length;i+=3){
        const a=vertex(index[i]),b=vertex(index[i+1]),c=vertex(index[i+2])
        if (a.z>1||b.z>1||c.z>1) continue
        if ((b.x-a.x)*(c.y-a.y) < (b.y-a.y)*(c.x-a.x)) {
          ctx.moveTo(a.x,a.y);ctx.lineTo(b.x,b.y);ctx.lineTo(c.x,c.y);ctx.closePath()
        }
      }
      ctx.fill()
    } else if (geometry.type==='TorusGeometry') {
      const r=geometry.parameters.radius
      const ring=t=>p(r*Math.cos(t),r*Math.sin(t),0)
      for(let i=0;i<48;i++) line(ctx,ring(TAU*i/48),ring(TAU*(i+1)/48))
      ctx.lineWidth=ratio*1.6
      ctx.stroke()
    } else if (geometry.type==='SphereGeometry') {
      const center=p(0,0,0)
      if(center.z<1){
        ctx.arc(center.x,center.y,ratio*4.9,0,TAU)
        ctx.fill()
      }
    } else if (geometry.type==='CylinderGeometry') {
      line(ctx,p(0,-.5,0),p(0,.5,0))
      ctx.lineWidth=ratio*3
      ctx.stroke()
    }
    ctx.globalAlpha=1
  }

  function render(scene,camera) {
    scene.updateMatrixWorld()
    camera.updateMatrixWorld()
    vp.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse)
    if (scene.background?.isColor) {
      ctx.fillStyle=scene.background.getStyle()
      ctx.fillRect(0,0,width,height)
    } else if (transparent) ctx.clearRect(0,0,width,height)
    else {
      if (!vp.equals(lastView)) drawFloor()
      ctx.drawImage(bg,0,0)
    }
    const body=[], overlays=[]
    scene.traverseVisible(obj=>{
      if(obj.isMesh && obj.geometry.attributes.color) body.push(obj)
      else if(obj.isMesh && obj.material.isShaderMaterial && obj.material.transparent) contact(obj)
      else if(obj.isLineSegments || obj.material?.isMeshBasicMaterial) overlays.push(obj)
    })
    shadow.multiplyMatrices(vp,toGround)
    pixels.fill(0)
    depth.fill(2)
    if (!transparent && !camera.isOrthographicCamera) for (const mesh of body) raster(mesh,true)
    for (const mesh of body) raster(mesh,false)
    model.putImageData(image,0,0)
    ctx.drawImage(fg,0,0)
    overlays.sort((a,b)=>a.renderOrder-b.renderOrder).forEach(overlay)
  }
  return { setSize, render }
}


