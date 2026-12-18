// Карта проектов из v5: луч из камеры в сферу в WebGL-шейдере. Вращение — перетаскиванием и стрелками.
import { bounds } from '../data/map';

type V3 = [number, number, number];
const { L0, L1, B0, B1 } = bounds;
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

const map = document.getElementById('map')!;
const canvas = document.getElementById('mcv') as HTMLCanvasElement;
const card = document.getElementById('pcard')!;
const pins = [...map.querySelectorAll<HTMLElement>('.pin')];
const labels = [...map.querySelectorAll<HTMLElement>('.cl')];
const cases = [...card.querySelectorAll<HTMLElement>('.pcase')];
const coords = (el: HTMLElement): [number, number] => [Number(el.dataset.lon), Number(el.dataset.lat)];

let active = 0;
let flyTo: (ll: [number, number]) => void = () => {};

const setCase = (i: number, fly: boolean) => {
  if (!cases.length) return;
  active = (i + cases.length) % cases.length;
  cases.forEach((c, k) => c.classList.toggle('on', k === active));
  pins.forEach((p) => p.classList.toggle('on', p.dataset.i === String(active)));
  document.getElementById('pcount')!.textContent = `${active + 1} / ${cases.length}`;
  const pin = pins.find((p) => p.dataset.i === String(active));
  if (fly && pin) flyTo(coords(pin));
};
card.addEventListener('click', (e) => {
  const b = (e.target as Element).closest<HTMLElement>('[data-cn]');
  if (b) setCase(active + Number(b.dataset.cn), true);
});
map.addEventListener('click', (e) => {
  const p = (e.target as Element).closest<HTMLElement>('.pin[data-i]');
  if (p) setCase(Number(p.dataset.i), true);
});
setCase(0, false);

const VS = 'attribute vec2 p;varying vec2 v;void main(){v=p;gl_Position=vec4(p,0.,1.);}';
const FS = `precision highp float;varying vec2 v;uniform vec3 cp,cr,cu,cf;uniform float tf,asp;uniform sampler2D tx;
void main(){vec3 rd=normalize(cf+cr*v.x*tf*asp+cu*v.y*tf);float b=dot(cp,rd),c=dot(cp,cp)-1.,h=b*b-c;vec3 col;float dm=sqrt(max(dot(cp,cp)-b*b,0.));
if(h>0.&&-b-sqrt(h)>0.){float t=-b-sqrt(h);vec3 q=cp+rd*t;float lat=degrees(asin(clamp(q.y,-1.,1.))),lon=degrees(atan(-q.z,q.x));
 vec2 uv=vec2((lon-${L0}.)/${L1 - L0}.,(${B1}.-lat)/${B1 - B0}.);
 if(uv.x<0.||uv.x>1.||uv.y<0.||uv.y>1.)col=vec3(.075,.085,.1);else col=texture2D(tx,uv).rgb;
 float f=1.-max(dot(q,-rd),0.);col+=vec3(.10,.15,.24)*pow(f,4.)*.9;col*=.8+.2*max(dot(q,-rd),0.);}
else{float a=clamp((dm-1.)/.05,0.,1.);col=mix(vec3(.11,.17,.27),vec3(.027,.035,.047),pow(a,.45));}
gl_FragColor=vec4(col,1.);}`;

const R = Math.PI / 180;
const ll2v = (lo: number, la: number): V3 => [Math.cos(la * R) * Math.cos(lo * R), Math.sin(la * R), -Math.cos(la * R) * Math.sin(lo * R)];
const add = (a: V3, b: V3, s = 1): V3 => [a[0] + b[0] * s, a[1] + b[1] * s, a[2] + b[2] * s];
const mul = (a: V3, s: number): V3 => [a[0] * s, a[1] * s, a[2] * s];
const dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const nrm = (a: V3): V3 => mul(a, 1 / Math.hypot(...a));
const crs = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

function start() {
  const gl2 = canvas.getContext('webgl2', { antialias: false });
  const gl = (gl2 ?? canvas.getContext('webgl', { antialias: false })) as WebGLRenderingContext | null;
  if (!gl) return;

  const shader = (type: number, source: string) => {
    const s = gl.createShader(type)!;
    gl.shaderSource(s, source);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s) ?? 'shader');
    return s;
  };
  const program = gl.createProgram()!;
  gl.attachShader(program, shader(gl.VERTEX_SHADER, VS));
  gl.attachShader(program, shader(gl.FRAGMENT_SHADER, FS));
  gl.linkProgram(program);
  gl.useProgram(program);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  const attr = gl.getAttribLocation(program, 'p');
  gl.enableVertexAttribArray(attr);
  gl.vertexAttribPointer(attr, 2, gl.FLOAT, false, 0, 0);
  const U = (n: string) => gl.getUniformLocation(program, n);
  const u = { cp: U('cp'), cr: U('cr'), cu: U('cu'), cf: U('cf'), tf: U('tf'), asp: U('asp'), tx: U('tx') };

  const texture = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);

  const view = { lon: 61, lat: 55, h: 0.42, tilt: 50, fov: 36 };
  if (map.clientWidth < 600) Object.assign(view, { h: 0.62, lon: 64, lat: 56 });
  const tf = Math.tan((view.fov * R) / 2);
  let width = 0;
  let height = 0;
  let offset = 0;
  let pending = false;
  let loaded = false;

  const camera = () => {
    const target = ll2v(view.lon, view.lat);
    const north: V3 = [-Math.sin(view.lat * R) * Math.cos(view.lon * R), Math.cos(view.lat * R), Math.sin(view.lat * R) * Math.sin(view.lon * R)];
    const ct = Math.cos(view.tilt * R);
    const st = Math.sin(view.tilt * R);
    const dir = add(mul(target, ct), north, -st);
    const cp = add(target, dir, view.h);
    let cf = mul(dir, -1);
    const cu = nrm(add(mul(north, ct), target, st));
    let cr = nrm(crs(cf, cu));
    // сдвиг кадра, чтобы центр карты не прятался под карточкой объекта
    cf = nrm(add(cf, cr, (offset / width) * 2 * tf * (width / height)));
    cr = nrm(crs(cf, cu));
    return { cp, cf, cu, cr };
  };

  const draw = () => {
    pending = false;
    if (!width || !loaded) return;
    const C = camera();
    gl.uniform3fv(u.cp, C.cp);
    gl.uniform3fv(u.cr, C.cr);
    gl.uniform3fv(u.cu, C.cu);
    gl.uniform3fv(u.cf, C.cf);
    gl.uniform1f(u.tf, tf);
    gl.uniform1f(u.asp, width / height);
    gl.uniform1i(u.tx, 0);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);

    const place = (el: HTMLElement) => {
      const p = ll2v(...coords(el));
      const vv = add(p, C.cp, -1);
      const z = dot(vv, C.cf);
      let pos: [number, number] | null = null;
      if (z > 0 && dot(p, add(C.cp, p, -1)) >= 0) {
        pos = [((dot(vv, C.cr) / (z * tf * (width / height)) + 1) / 2) * width, ((1 - dot(vv, C.cu) / (z * tf)) / 2) * height];
        if (pos[0] < -20 || pos[0] > width + 20 || pos[1] < -20 || pos[1] > height + 20) pos = null;
      }
      el.classList.toggle('hid', !pos);
      if (pos) {
        el.style.left = `${pos[0]}px`;
        el.style.top = `${pos[1]}px`;
      }
      return pos;
    };
    const marks = pins.map(place).filter((p) => p !== null);
    labels.forEach((el) => {
      const pos = place(el);
      // подпись города не должна налезать на метку объекта
      if (pos && marks.some(([x, y]) => pos[0] > x - 150 && pos[0] < x + 130 && Math.abs(pos[1] - y) < 22)) el.classList.add('hid');
    });
  };
  const redraw = () => {
    if (!pending) {
      pending = true;
      requestAnimationFrame(draw);
    }
  };

  const resize = () => {
    const d = Math.min(2, devicePixelRatio || 1);
    width = map.clientWidth;
    height = map.clientHeight;
    if (!width || !height) return;
    canvas.width = Math.round(width * d);
    canvas.height = Math.round(height * d);
    gl.viewport(0, 0, canvas.width, canvas.height);
    offset = innerWidth > 900 ? Math.min(width * 0.18, card.offsetWidth / 2) : 0;
    redraw();
  };

  const clampView = () => {
    view.lat = Math.max(42, Math.min(70, view.lat));
    view.lon = Math.max(36, Math.min(110, view.lon));
    view.h = Math.max(0.12, Math.min(0.75, view.h));
  };

  let animation = 0;
  flyTo = ([lon, lat]) => {
    cancelAnimationFrame(animation);
    const from = { lon: view.lon, lat: view.lat };
    const t0 = performance.now();
    const step = (now: number) => {
      const k = Math.min(1, Math.max(0, (now - t0) / (reduced ? 1 : 900)));
      const q = k < 0.5 ? 2 * k * k : 1 - (-2 * k + 2) ** 2 / 2;
      view.lon = from.lon + (lon - from.lon) * q;
      view.lat = from.lat + (lat - 1.2 - from.lat) * q;
      clampView();
      redraw();
      if (k < 1) animation = requestAnimationFrame(step);
    };
    animation = requestAnimationFrame(step);
  };

  const rotate = (dx: number, dy: number) => {
    const k = (view.h * 2 * tf) / height / R;
    view.lon -= (dx * k) / Math.cos(view.lat * R);
    view.lat += dy * k * 1.4;
    clampView();
    redraw();
  };
  const zoom = (f: number) => {
    view.h *= f;
    clampView();
    redraw();
  };

  let drag: [number, number] | null = null;
  map.addEventListener('pointerdown', (e) => {
    if ((e.target as Element).closest('.pin')) return;
    cancelAnimationFrame(animation);
    drag = [e.clientX, e.clientY];
    map.setPointerCapture(e.pointerId);
    map.classList.add('drag');
  });
  map.addEventListener('pointermove', (e) => {
    if (!drag) return;
    rotate(e.clientX - drag[0], e.clientY - drag[1]);
    drag = [e.clientX, e.clientY];
  });
  const end = () => {
    drag = null;
    map.classList.remove('drag');
  };
  map.addEventListener('pointerup', end);
  map.addEventListener('pointercancel', end);
  map.addEventListener('keydown', (e) => {
    const moves: Record<string, [number, number]> = { ArrowLeft: [60, 0], ArrowRight: [-60, 0], ArrowUp: [0, 40], ArrowDown: [0, -40] };
    const move = moves[e.key];
    if (!move) return;
    e.preventDefault();
    rotate(...move);
  });
  map.addEventListener('wheel', (e) => {
    if (!e.ctrlKey && !e.metaKey) return;
    e.preventDefault();
    zoom(e.deltaY > 0 ? 1.12 : 0.89);
  }, { passive: false });
  document.getElementById('zin')!.addEventListener('click', () => zoom(0.8));
  document.getElementById('zout')!.addEventListener('click', () => zoom(1.25));

  new ResizeObserver(resize).observe(map);

  const load = () => {
    const image = new Image();
    image.onload = () => {
      gl.bindTexture(gl.TEXTURE_2D, texture);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, image);
      if (gl2) {
        gl2.generateMipmap(gl2.TEXTURE_2D);
        gl2.texParameteri(gl2.TEXTURE_2D, gl2.TEXTURE_MIN_FILTER, gl2.LINEAR_MIPMAP_LINEAR);
        const ext = gl2.getExtension('EXT_texture_filter_anisotropic');
        if (ext) gl2.texParameterf(gl2.TEXTURE_2D, ext.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(8, gl2.getParameter(ext.MAX_TEXTURE_MAX_ANISOTROPY_EXT)));
      }
      loaded = true;
      map.classList.add('ready');
      resize();
    };
    image.src = map.dataset.texture!;
  };
  const near = new IntersectionObserver((es) => {
    if (es[0]?.isIntersecting) {
      near.disconnect();
      load();
    }
  }, { rootMargin: '800px' });
  near.observe(map);
}

try {
  start();
} catch (error) {
  console.warn('map', error);
}
