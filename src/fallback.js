// CPU renderer for browsers where WebGL2 cannot start. It consumes the same
// scene transforms as the GPU path, including the IK rig and diagnostic volumes.
import { Matrix4, Vector3 } from 'three'

const TAU = 2 * Math.PI
// Direction and colour of a light. The motion viewer has two of its own, the
// arena passes the lights of its scene.
const lamp = (x, y, z, r, g, b) => {
  const l = Math.hypot(x, y, z)
  return { x: x/l, y: y/l, z: z/l, r, g, b }
}
const dark = lamp(0, 1, 0, 0, 0, 0)
const studio = {
  lamps: [lamp(3.4, 6, 2, .802, .725, .6344), lamp(-2, 3, -4, .6243, .7079, .828), dark],
  // Light from everywhere, and how much more of it comes from above.
  air: [.544, .472, .463, 0, .052, .081]
}
// What the graphics card makes of the lights of a scene.
function lights(scene) {
  const lamps = [], air = [0, 0, 0, 0, 0, 0]
  scene.traverse(o => {
    const k = o.intensity / Math.PI
    if (o.isDirectionalLight) lamps.push(lamp(...o.position, o.color.r * k, o.color.g * k, o.color.b * k))
    if (o.isHemisphereLight) ['r', 'g', 'b'].forEach((c, i) => {
      air[i] += (o.color[c] + o.groundColor[c]) / 2 * k
      air[i+3] += (o.color[c] - o.groundColor[c]) / 2 * k
    })
  })
  // A bare scene, as the tool for the portraits uses it, is lit like a studio.
  if (!lamps.length && !air.some(Boolean)) return studio
  while (lamps.length < 3) lamps.push(dark)
  return { lamps, air }
}
const toGround = new Matrix4().set(
  1, -3.4 / 6, 0, 0, 0, 0, 0, 0, 0, -2 / 6, 1, 0, 0, 0, 0, 1
)
const gamma = Uint8Array.from({ length: 4096 }, (_, i) => {
  const n = i / 4095
  return Math.round(255 * (n < .00313 ? 12.92 * n : 1.055 * n ** (1 / 2.4) - .055))
})
const channel = value => gamma[Math.min(4095, 4095 * value + .5) | 0]

// Limbs, gloves and hats are closed solids, whose inner sides nobody can ever
// see: half of all triangles. Only capes, straps and the like have two sides.
// A surface is closed if each edge is shared by two triangles running along it
// in opposite directions.
const known = new WeakMap()
function closed(geometry) {
  if (known.has(geometry)) return known.get(geometry)
  const v = geometry.attributes.position.array, count = v.length / 3
  const ids = new Map(), at = new Uint16Array(count), root = []
  const find = i => { while (root[i] !== i) i = root[i] = root[root[i]]; return i }
  for (let i = 0; i < count; i++) {
    // Tenths of a millimetre, 16 bits each.
    const [x, y, z] = [0, 1, 2].map(j => Math.round(v[3*i+j] * 1e4) + 32768)
    const place = (x * 65536 + y) * 65536 + z
    if (!ids.has(place)) root.push(ids.size), ids.set(place, ids.size)
    at[i] = ids.get(place)
    if (i % 3) root[find(at[i])] = find(at[i-1])
  }
  const edges = new Map(), open = new Set()
  for (let i = 0; i < count; i++) {
    const a = at[i], b = at[i % 3 === 2 ? i-2 : i+1]
    // One count for both directions, up for one and down for the other.
    const edge = a < b ? a * 65536 + b : b * 65536 + a
    if (a !== b) edges.set(edge, (edges.get(edge) || 0) + (a < b ? 1 : -1))
  }
  for (const [edge, sum] of edges) if (sum) open.add(find(edge % 65536))
  const flags = Uint8Array.from({ length: count / 3 }, (_, i) => open.has(find(at[i*3])) ? 0 : 1)
  known.set(geometry, flags)
  return flags
}

// Without a floor of its own the picture is transparent, lit by the scene and
// only as large as its content: `extent` is the part that is not empty.
export function fallback(canvas, transparent=false) {
  // All of this is written by the processor. In main memory it is not lost
  // either when the graphics process restarts.
  const plain = { willReadFrequently: true }
  const ctx = canvas.getContext('2d', transparent ? plain : { alpha: false })
  const bg = document.createElement('canvas'), floor = bg.getContext('2d', plain)
  const fg = document.createElement('canvas'), model = fg.getContext('2d', plain)
  const vp = new Matrix4(), lastView = new Matrix4(), mvp = new Matrix4()
  const shadow = new Matrix4()
  let width, height, ratio, image, depth, pixels, light = studio
  // Left, top, right and bottom of what has been drawn.
  const nothing = () => [width, height, 0, 0]
  let extent = [0, 0, 0, 0]

  // The third argument is that of WebGLRenderer, which this one stands in for.
  function setSize(w, h, style, share=1) {
    // Bound CPU cost even on high-DPI displays. All controls stay in CSS pixels.
    ratio = share * Math.min(1.6, Math.sqrt(1140000 / (w * h)))
    width = canvas.width = Math.max(1, Math.round(w * ratio))
    height = canvas.height = Math.max(1, Math.round(h * ratio))
    if (!transparent) {
      bg.width = fg.width = width
      bg.height = fg.height = height
    }
    image = model.createImageData(width, height)
    pixels = new Uint32Array(image.data.buffer)
    depth = new Float32Array(width * height).fill(2)
    extent = nothing()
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
  const ink = spot.getContext('2d', plain)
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
  // Two fighters have fifteen thousand triangles, most of them a few pixels
  // large, so everything that can be done once per part is.
  function raster(mesh, cast) {
    const { position, normal, color } = mesh.geometry.attributes
    const v = position.array, n = normal.array, col = color.array, count = v.length
    const solid = closed(mesh.geometry)
    const m = mvp.multiplyMatrices(cast ? shadow : vp, mesh.matrixWorld).elements
    const m0=m[0],m1=m[1],m2=m[2],m3=m[3],m4=m[4],m5=m[5],m6=m[6],m7=m[7]
    const m8=m[8],m9=m[9],m10=m[10],m11=m[11],m12=m[12],m13=m[13],m14=m[14],m15=m[15]
    // Turn the lights into the space of the part instead of every normal into
    // the space of the scene. An opponent can be reflected along X, which also
    // reverses the winding of the triangles.
    const e = mesh.matrixWorld.elements, flip = mesh.matrixWorld.determinant() < 0 ? -1 : 1
    const turn = ({ x, y, z, r, g, b }) => ({ r, g, b,
      x: x*e[0]+y*e[1]+z*e[2], y: x*e[4]+y*e[5]+z*e[6], z: x*e[8]+y*e[9]+z*e[10] })
    const [p, q, s] = light.lamps.map(turn), [air0, air1, air2, up0, up1, up2] = light.air
    const upX = e[1], upY = e[5], upZ = e[9]
    const halfW = width / 2, halfH = height / 2
    let [left, top, right, bottom] = extent

    for (let i = 0; i < count; i += 9) {
      let x=v[i], y=v[i+1], z=v[i+2], w=m3*x+m7*y+m11*z+m15
      if (w <= .035) continue
      const ax=(1+(m0*x+m4*y+m8*z+m12)/w)*halfW, ay=(1-(m1*x+m5*y+m9*z+m13)/w)*halfH, az=(m2*x+m6*y+m10*z+m14)/w
      x=v[i+3]; y=v[i+4]; z=v[i+5]; w=m3*x+m7*y+m11*z+m15
      if (w <= .035) continue
      const bx=(1+(m0*x+m4*y+m8*z+m12)/w)*halfW, by=(1-(m1*x+m5*y+m9*z+m13)/w)*halfH, bz=(m2*x+m6*y+m10*z+m14)/w
      x=v[i+6]; y=v[i+7]; z=v[i+8]; w=m3*x+m7*y+m11*z+m15
      if (w <= .035) continue
      const cx=(1+(m0*x+m4*y+m8*z+m12)/w)*halfW, cy=(1-(m1*x+m5*y+m9*z+m13)/w)*halfH, cz=(m2*x+m6*y+m10*z+m14)/w
      if (az > 1 || bz > 1 || cz > 1) continue

      const x0 = Math.min(ax, bx, cx), x1 = Math.max(ax, bx, cx)
      if (x1 < 0 || x0 > width) continue
      const dx1=bx-ax, dy1=by-ay, dx2=cx-ax, dy2=cy-ay, area=dx1*dy2-dy1*dx2
      if (area < .001 && area > -.001 || cast && area > 0) continue
      const side = area < 0 ? flip : -flip
      if (!cast && side < 0 && solid[i/9]) continue
      // Corners from top to bottom, and the rows whose middle lies between them.
      let tx=ax, ty=ay, hx=bx, hy=by, lx=cx, ly=cy, swap
      if (ty > hy) { swap=tx; tx=hx; hx=swap; swap=ty; ty=hy; hy=swap }
      if (hy > ly) { swap=hx; hx=lx; lx=swap; swap=hy; hy=ly; ly=swap }
      if (ty > hy) { swap=tx; tx=hx; hx=swap; swap=ty; ty=hy; hy=swap }
      const y0 = Math.max(0, ty+.5|0), y1 = Math.min(height, ly+.5|0)
      if (y0 >= y1) continue

      let rgba = 0x29352219
      if (!cast) {
        const nx=side*n[i], ny=side*n[i+1], nz=side*n[i+2]
        const a = Math.max(0, nx*p.x+ny*p.y+nz*p.z), b = Math.max(0, nx*q.x+ny*q.y+nz*q.z)
        const c = Math.max(0, nx*s.x+ny*s.y+nz*s.z), up = nx*upX+ny*upY+nz*upZ
        const red = channel(col[i] * (air0 + up*up0 + a*p.r + b*q.r + c*s.r))
        const green = channel(col[i+1] * (air1 + up*up1 + a*p.g + b*q.g + c*s.g))
        const blue = channel(col[i+2] * (air2 + up*up2 + a*p.b + b*q.b + c*s.b))
        rgba = 0xff000000 | blue<<16 | green<<8 | red
      }
      // Scan-convert each row. A tilted leg's triangles are long and thin,
      // so testing every pixel of their bounding rectangle is costly. One side
      // runs from top to bottom, the other one turns at the corner in between.
      const dzx=((bz-az)*dy2-(cz-az)*dy1)/area, dzy=((cz-az)*dx1-(bz-az)*dx2)/area
      const slope=(lx-tx)/(ly-ty), before=hx>tx+(hy-ty)*slope
      let line=y0, row=y0*width, deep=az+(.5-ax)*dzx+(y0+.5-ay)*dzy
      let one=tx+(y0+.5-ty)*slope, step=(hx-tx)/(hy-ty), two=tx+(y0+.5-ty)*step
      for (let stop=Math.min(y1, Math.max(y0, hy+.5|0));;) {
        for (; line<stop; line++, row+=width, deep+=dzy, one+=slope, two+=step) {
          let from=(before ? one : two)+.5|0, to=(before ? two : one)+.5|0
          if (from < 0) from = 0
          if (to > width) to = width
          if (cast) {
            for (let k=row+from; k<row+to; k++) pixels[k] = rgba
            continue
          }
          for (let k=row+from, d=deep+from*dzx; k<row+to; k++, d+=dzx) {
            if (d < depth[k]) { depth[k] = d; pixels[k] = rgba }
          }
        }
        if (stop === y1) break
        stop = y1
        step = (lx-hx)/(ly-hy)
        two = hx+(line+.5-hy)*step
      }
      if (cast) continue
      if (x0 < left) left = x0
      if (x1 > right) right = x1
      if (y0 < top) top = y0
      if (y1 > bottom) bottom = y1
    }
    // Whole pixels, one to spare on either side.
    extent = [Math.max(0, Math.floor(left)), top, Math.min(width, Math.ceil(right)), bottom]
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

  function wipe(x0, y0, x1, y1) {
    for (let y=y0; y<y1; y++) {
      pixels.fill(0, y*width+x0, y*width+x1)
      depth.fill(2, y*width+x0, y*width+x1)
    }
  }
  function render(scene,camera) {
    scene.updateMatrixWorld()
    camera.updateMatrixWorld()
    vp.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse)
    const old=extent
    if (transparent) light=lights(scene)
    else if (scene.background?.isColor) {
      ctx.fillStyle=scene.background.getStyle()
      ctx.fillRect(0,0,width,height)
    } else {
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
    if (transparent) wipe(...old)
    else wipe(0,0,width,height)
    extent=nothing()
    if (!transparent && !camera.isOrthographicCamera) for (const mesh of body) raster(mesh,true)
    for (const mesh of body) raster(mesh,false)
    if (transparent) {
      // Where the last picture was and where this one is.
      const [x0,y0,x1,y1]=extent.map((v,i)=>i<2?Math.min(v,old[i]):Math.max(v,old[i]))
      if (x1>x0 && y1>y0) ctx.putImageData(image,0,0,x0,y0,x1-x0,y1-y0)
    } else {
      model.putImageData(image,0,0)
      ctx.drawImage(fg,0,0)
    }
    overlays.sort((a,b)=>a.renderOrder-b.renderOrder).forEach(overlay)
  }
  return { setSize, render, get extent() { return extent } }
}
