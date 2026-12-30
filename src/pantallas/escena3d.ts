// La computadora en 3D: la caja con sus medidas, el conector con sus pines y la placa adentro. Hecha con three.js.
//
// No es una copia de la pieza real: es un dibujo armado con los datos del paquete. Donde hay fotos, van las fotos.
// Dibuja solo cuando algo cambia, para no gastar batería mientras está quieta.
import {
  BoxGeometry, CanvasTexture, Color, DirectionalLight, DynamicDrawUsage, EdgesGeometry, ExtrudeGeometry, Group, InstancedMesh, LineBasicMaterial, LineSegments, Matrix4, Mesh,
  MeshBasicMaterial, MeshStandardMaterial, NeutralToneMapping, Path, PerspectiveCamera, PlaneGeometry, PMREMGenerator, Raycaster, Scene, Shape, Spherical, SRGBColorSpace, Vector2, Vector3, WebGLRenderer, type Material, type Object3D,
} from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { RADIO_DEDO, zonaCercana } from '../dominio/geometria';
import type { Cara } from '../dominio/tipos';

export interface Pieza3D { id: string; x: number; y: number; w: number; h: number }
export interface Datos3D {
  /** Los renglones de la etiqueta de arriba. */
  etiqueta: string[];
  medidas: { ancho: number; alto: number; fondo: number };
  conectores: { id: string; filas: string[][]; libres: Set<string> }[];
  fotos: Partial<Record<Cara, HTMLCanvasElement>>;
  placa: { imagen: HTMLCanvasElement; piezas: Pieza3D[] } | null;
}
export type Tocado3D = { tipo: 'pin'; conector: string; n: string } | { tipo: 'placa'; id: string };
export interface Escena3D {
  ir(cara: Cara): void;
  abrir(si: boolean): void;
  marcar(t: Tocado3D | null): void;
  soltar(): void;
}

/** Desde dónde se mira cada cara: vuelta y altura, en radianes. Justo arriba y justo abajo no se puede, por eso el poquito. */
const MIRAR: Partial<Record<Cara, [vuelta: number, altura: number]>> = {
  frente: [0, Math.PI / 2], atras: [Math.PI, Math.PI / 2], izquierda: [-Math.PI / 2, Math.PI / 2], derecha: [Math.PI / 2, Math.PI / 2], arriba: [0, 0.001], abajo: [0, Math.PI - 0.001],
};
const DE_ENTRADA: [number, number] = [-0.5, 1.02], ABIERTA: [number, number] = [-0.28, 0.62];
const TINTA = '#10161A';

/** Una tabla con las esquinas redondeadas, apoyada en y = 0. Con `pared`, es solo el borde. */
function losa(ancho: number, fondo: number, alto: number, radio: number, pared = 0): ExtrudeGeometry {
  const contorno = <T extends Path>(p: T, w: number, h: number, r: number): T => {
    p.moveTo(-w / 2 + r, -h / 2); p.lineTo(w / 2 - r, -h / 2); p.absarc(w / 2 - r, -h / 2 + r, r, -Math.PI / 2, 0, false);
    p.lineTo(w / 2, h / 2 - r); p.absarc(w / 2 - r, h / 2 - r, r, 0, Math.PI / 2, false);
    p.lineTo(-w / 2 + r, h / 2); p.absarc(-w / 2 + r, h / 2 - r, r, Math.PI / 2, Math.PI, false);
    p.lineTo(-w / 2, -h / 2 + r); p.absarc(-w / 2 + r, -h / 2 + r, r, Math.PI, Math.PI * 1.5, false);
    return p;
  };
  const bisel = Math.min(1, alto / 4), s = contorno(new Shape(), ancho - bisel * 2, fondo - bisel * 2, radio);
  if (pared) s.holes.push(contorno(new Path(), ancho - pared * 2, fondo - pared * 2, Math.max(0.5, radio - pared / 2)));
  const g = new ExtrudeGeometry(s, { depth: alto - bisel * 2, bevelSize: bisel, bevelThickness: bisel, bevelSegments: 2, curveSegments: 6 });
  g.translate(0, 0, bisel);
  g.rotateX(-Math.PI / 2);
  return g;
}

const lienzo = (ancho: number, alto: number): [HTMLCanvasElement, CanvasRenderingContext2D] => { const c = Object.assign(document.createElement('canvas'), { width: ancho, height: alto }); return [c, c.getContext('2d')!]; };
const textura = (c: HTMLCanvasElement): CanvasTexture => { const t = new CanvasTexture(c); t.colorSpace = SRGBColorSpace; t.anisotropy = 4; return t; };
/** Las fotos van tal cual, sin la luz de la escena encima. */
const conFoto = (c: HTMLCanvasElement) => new MeshBasicMaterial({ map: textura(c), toneMapped: false });

export function armarEscena(en: HTMLElement, d: Datos3D, alTocar: (t: Tocado3D) => void, quieta: boolean): Escena3D {
  const { ancho: W, alto: H, fondo: D } = d.medidas, base = H * 0.72, dibujo = new WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'low-power' });
  dibujo.setPixelRatio(Math.min(devicePixelRatio, 2));
  dibujo.toneMapping = NeutralToneMapping;
  en.append(dibujo.domElement);
  const escena = new Scene(), pmrem = new PMREMGenerator(dibujo), taller = new RoomEnvironment(), entorno = pmrem.fromScene(taller, 0.04);
  escena.environment = entorno.texture;
  escena.environmentIntensity = 0.5;
  const sol = new DirectionalLight('#fff', 2.2);
  sol.position.set(-W * 1.1, H * 5, D * 0.9);
  escena.add(sol);

  // ---------------------------------------------------------------- La caja
  const chapa = new MeshStandardMaterial({ color: '#A3ADB3', metalness: 0.55, roughness: 0.48 }), plastico = new MeshStandardMaterial({ color: '#1D2225', metalness: 0.05, roughness: 0.55 });
  const poner = (g: ConstructorParameters<typeof Mesh>[0], m: Material, x = 0, y = 0, z = 0, padre: Object3D = escena): Mesh => { const o = new Mesh(g, m); o.position.set(x, y, z); padre.add(o); return o; };
  poner(losa(W, D, 3, 4), chapa);
  poner(losa(W, D, base - 2, 4, 3), chapa, 0, 2);
  const tapa = new Group();
  tapa.position.set(0, base, -D / 2);
  escena.add(tapa);
  const chapaTapa = chapa.clone();
  const aletas = d.fotos.arriba ? 0 : Math.min(3, H * 0.08), grosor = H - base - aletas;
  poner(losa(W, D, grosor, 4), chapaTapa, 0, 0, D / 2, tapa);
  if (d.fotos.arriba) poner(new PlaneGeometry(W - 3, D - 3).rotateX(-Math.PI / 2), conFoto(d.fotos.arriba), 0, grosor + 0.15, D / 2, tapa);
  else {
    // Las aletas que enfrían van atrás y la etiqueta adelante.
    for (let i = 0; i < 6; i++) poner(new BoxGeometry(W * 0.84, aletas, D * 0.022), chapaTapa, 0, grosor + aletas / 2, D * (0.08 + i * 0.06), tapa);
    const [c, x] = lienzo(768, 384), [titulo = '', ...resto] = d.etiqueta;
    x.fillStyle = '#fff'; x.fillRect(0, 0, 768, 384); x.strokeStyle = '#8B969D'; x.lineWidth = 4; x.strokeRect(10, 10, 748, 364);
    x.fillStyle = TINTA; x.textAlign = 'center';
    const renglon = (t: string, y: number, alto: number) => { let s = alto; do x.font = `600 ${s}px "Barlow Condensed", sans-serif`; while (x.measureText(t).width > 700 && (s -= 4) > 16); x.fillText(t, 384, y); };
    renglon(titulo, 150, 118);
    resto.forEach((t, i) => renglon(t, 224 + i * 56, 54));
    for (let i = 0, px = 200; px < 560; i++) { const a = [4, 8, 4, 12, 6][i % 5]!; x.fillRect(px, 292, a, 58); px += a + [6, 4, 10, 5][i % 4]!; }
    const an = Math.min(W * 0.62, D * 0.9);
    poner(new PlaneGeometry(an, an / 2).rotateX(-Math.PI / 2), new MeshStandardMaterial({ map: textura(c), roughness: 0.75 }), 0, grosor + 0.12, D - Math.min(D * 0.26, an / 4 + 6), tapa);
  }
  const lado = (cara: Cara, w: number, h: number, girar: (g: PlaneGeometry) => void, x: number, y: number, z: number) => { const f = d.fotos[cara]; if (!f) return; const g = new PlaneGeometry(w, h); girar(g); poner(g, conFoto(f), x, y, z); };
  lado('frente', W - 2, H - 2, () => {}, 0, H / 2, D / 2 + 0.2);
  lado('atras', W - 2, H - 2, (g) => g.rotateY(Math.PI), 0, H / 2, -D / 2 - 0.2);
  lado('izquierda', D - 2, H - 2, (g) => g.rotateY(-Math.PI / 2), -W / 2 - 0.2, H / 2, 0);
  lado('derecha', D - 2, H - 2, (g) => g.rotateY(Math.PI / 2), W / 2 + 0.2, H / 2, 0);
  lado('abajo', W - 2, D - 2, (g) => g.rotateX(Math.PI / 2), 0, -0.2, 0);

  // Una sombra dibujada, para que no flote. Desde abajo no se ve.
  const [cs, xs] = lienzo(128, 128), degradado = xs.createRadialGradient(64, 64, 20, 64, 64, 64);
  degradado.addColorStop(0, 'rgb(0 0 0 / .42)'); degradado.addColorStop(1, 'rgb(0 0 0 / 0)');
  xs.fillStyle = degradado; xs.fillRect(0, 0, 128, 128);
  poner(new PlaneGeometry(W * 1.5, D * 1.6).rotateX(-Math.PI / 2), new MeshBasicMaterial({ map: textura(cs), transparent: true, depthWrite: false }), 0, -0.6);

  // ---------------------------------------------------------------- El conector
  const lugarDe = (q: Enchufe, n: string): [number, number] | null => { const i = q.filas.findIndex((f) => f.includes(n)); return i < 0 ? null : enFila(q, i, q.filas[i]!.indexOf(n)); };
  const enFila = (q: Enchufe, i: number, j: number): [number, number] => [q.fondo.position.x + (j + 0.5 - Math.max(...q.filas.map((f) => f.length)) / 2) * q.paso, q.fondo.position.y + (q.filas.length / 2 - i - 0.5) * q.paso];
  interface Enchufe { id: string; filas: string[][]; libres: Set<string>; paso: number; fondo: Mesh; pines: InstancedMesh; pintar: (n: string | null) => void }
  const enchufes: Enchufe[] = [], cuantas = d.conectores.map((k) => Math.max(1, ...k.filas.map((f) => f.length))), columnas = cuantas.reduce((a, b) => a + b, 0) + (d.conectores.length - 1) * 2;
  const renglones = Math.max(1, ...d.conectores.map((k) => k.filas.length)), paso = Math.min(W * 0.88 / Math.max(columnas, 1), (base - 5) / renglones, 12), oro = new Color('#E3BE66'), apagado = new Color('#5E6366');
  let desde = -columnas * paso / 2;
  if (!d.fotos.frente) d.conectores.forEach((k, i) => {
    const cols = cuantas[i]!, w = cols * paso, h = k.filas.length * paso, cx = desde + w / 2, cy = base / 2 + 0.5, C = Math.min(96, Math.floor(2048 / cols)), [c, x] = lienzo(cols * C, k.filas.length * C), t = textura(c);
    desde += w + paso * 2;
    const marco = losa(w + 5, h + 5, 11, 1.5, 1.6);
    marco.rotateX(Math.PI / 2);
    poner(marco, plastico, cx, cy, D / 2 - 0.5);
    const fondo = poner(new PlaneGeometry(w, h), new MeshStandardMaterial({ map: t, roughness: 0.8 }), cx, cy, D / 2 + 0.8);
    const lista = k.filas.flatMap((f, r) => f.map((n, q) => ({ n, x: cx - w / 2 + (q + 0.5) * paso, y: cy + h / 2 - (r + 0.5) * paso, r, q })));
    const patas = Math.min(7, paso * 0.9), pines = new InstancedMesh(new BoxGeometry(paso * 0.24, paso * 0.24, patas), new MeshStandardMaterial({ metalness: 0.95, roughness: 0.3 }), lista.length);
    pines.instanceMatrix.setUsage(DynamicDrawUsage);
    escena.add(pines);
    // Cada pin con su número debajo, como los muestra la pestaña Pines. El elegido se da vuelta: blanco con el número en negro.
    const pintar = (elegido: string | null) => {
      x.fillStyle = '#23292D'; x.fillRect(0, 0, c.width, c.height); x.textAlign = 'center'; x.font = `600 ${C * 0.4}px "Barlow Condensed", sans-serif`;
      lista.forEach((p, j) => {
        const este = p.n === elegido, libre = k.libres.has(p.n);
        if (este) { x.fillStyle = '#fff'; x.fillRect(p.q * C + 2, p.r * C + 2, C - 4, C - 4); }
        x.fillStyle = este ? TINTA : libre ? '#87929A' : '#EEF3F5';
        x.fillText(p.n, (p.q + 0.5) * C, (p.r + 0.92) * C);
        pines.setMatrixAt(j, new Matrix4().makeScale(este ? 1.35 : 1, este ? 1.35 : 1, libre ? 0.55 : 1).setPosition(p.x, p.y + paso * 0.18, D / 2 + 0.6 + patas * (libre ? 0.275 : 0.5)));
        pines.setColorAt(j, libre ? apagado : oro);
      });
      t.needsUpdate = pines.instanceMatrix.needsUpdate = true;
      if (pines.instanceColor) pines.instanceColor.needsUpdate = true;
    };
    pintar(null);
    enchufes.push({ id: k.id, filas: k.filas, libres: k.libres, paso, fondo, pines, pintar });
  });

  // ---------------------------------------------------------------- La placa
  let foto: Mesh | null = null;
  const marcas = new Map<string, MeshBasicMaterial>();
  if (d.placa) {
    const { imagen, piezas } = d.placa, forma = imagen.width / imagen.height, pw = Math.min(W - 12, (D - 12) * forma), pd = pw / forma, y = Math.min(9, base * 0.35);
    poner(new BoxGeometry(pw, 1.6, pd), new MeshStandardMaterial({ color: '#2C5A46', roughness: 0.6 }), 0, y, 0);
    foto = poner(new PlaneGeometry(pw, pd).rotateX(-Math.PI / 2), conFoto(imagen), 0, y + 0.9, 0);
    for (const p of piezas) {
      const g = new BoxGeometry(p.w * pw, 3, p.h * pd), m = new MeshBasicMaterial({ color: '#fff', transparent: true, opacity: 0.12, depthWrite: false, toneMapped: false }), o = poner(g, m, (p.x + p.w / 2 - 0.5) * pw, y + 2.6, (p.y + p.h / 2 - 0.5) * pd);
      o.add(new LineSegments(new EdgesGeometry(g), new LineBasicMaterial({ color: '#fff', toneMapped: false })));
      marcas.set(p.id, m);
    }
  }

  // ---------------------------------------------------------------- Mirarla
  const camara = new PerspectiveCamera(32, 1, 1, 5000), centro = new Vector3(0, H * 0.45, 0), radio = Math.hypot(W, H, D) / 2, mando = new OrbitControls(camara, dibujo.domElement);
  Object.assign(mando, { enablePan: false, enableDamping: true, dampingFactor: 0.09, rotateSpeed: 0.85 });
  mando.target.copy(centro);
  let lejos = 1;
  const poneCamara = (vuelta: number, altura: number, distancia: number) => camara.position.setFromSpherical(new Spherical(distancia, altura, vuelta)).add(mando.target);

  let pedido = 0, camina: ((t: number) => boolean) | null = null, gira: ((t: number) => boolean) | null = null;
  const cuadro = (t: number) => {
    pedido = 0;
    if (camina && !camina(t)) camina = null;
    if (gira && !gira(t)) gira = null;
    mando.update();
    dibujo.render(escena, camara);
    if (camina || gira) pedir();
  };
  function pedir(): void { if (!pedido) pedido = requestAnimationFrame(cuadro); }
  mando.addEventListener('change', pedir);
  /** Lleva algo de un lado a otro: arranca rápido y frena suave. */
  const paso_ = (ms: number, hacer: (k: number) => void): ((t: number) => boolean) | null => {
    if (quieta) { hacer(1); return null; }
    let t0 = 0;
    return (t) => { t0 ||= t; const k = Math.min(1, (t - t0) / ms); hacer(1 - (1 - k) ** 3); return k < 1; };
  };
  const mirar = ([vuelta, altura]: [number, number], distancia: number, blanco: Vector3, ms: number) => {
    const b0 = mando.target.clone(), s = new Spherical().setFromVector3(camara.position.clone().sub(b0)), v0 = s.theta, a0 = s.phi, r0 = s.radius, dv = Math.atan2(Math.sin(vuelta - v0), Math.cos(vuelta - v0));
    mando.minDistance = Math.min(radio * 1.15, distancia * 0.6);
    camina = paso_(ms, (k) => { mando.target.lerpVectors(b0, blanco, k); poneCamara(v0 + dv * k, a0 + (altura - a0) * k, r0 + (distancia - r0) * k); });
    pedir();
  };
  /** Desde dónde se miraba antes de elegir algo. Al cerrar la ficha se vuelve ahí, como en los dibujos. */
  let antes: { mira: [number, number]; distancia: number } | null = null;

  const ajustar = () => {
    const w = en.clientWidth, h = en.clientHeight;
    if (!w || !h) return;
    dibujo.setSize(w, h, false);
    camara.aspect = w / h;
    camara.updateProjectionMatrix();
    const primera = lejos === 1;
    lejos = radio / Math.sin(camara.fov * Math.PI / 360) / Math.min(1, camara.aspect) * 0.98;
    mando.maxDistance = lejos * 1.5;
    if (primera) { mando.minDistance = radio * 1.15; poneCamara(...DE_ENTRADA, lejos); }
    pedir();
  };
  const tamano = new ResizeObserver(ajustar);
  tamano.observe(en);
  ajustar();

  // ---------------------------------------------------------------- Tocarla
  const rayo = new Raycaster(), tela = dibujo.domElement;
  let abajo: { x: number; y: number; varios: boolean } | null = null, abierta = 0;
  const alBajar = (e: PointerEvent) => { camina = null; abajo = abajo ? { ...abajo, varios: true } : { x: e.clientX, y: e.clientY, varios: false }; };
  const alSubir = (e: PointerEvent) => {
    const a = abajo;
    abajo = null;
    if (!a || a.varios || Math.hypot(e.clientX - a.x, e.clientY - a.y) > 8) return;
    const r = tela.getBoundingClientRect();
    rayo.setFromCamera(new Vector2((e.clientX - r.left) / r.width * 2 - 1, 1 - (e.clientY - r.top) / r.height * 2), camara);
    // Lo primero que encuentra el dedo. Un pin que sobresale o una marca de la placa cuentan como lo que tienen debajo.
    const seVe = (o: Object3D | null): boolean => !o || (o.visible && seVe(o.parent));
    const golpes = rayo.intersectObjects(escena.children, true).filter((g) => seVe(g.object) && (g.object as Mesh).isMesh && !(g.object instanceof InstancedMesh) && ![...marcas.values()].includes((g.object as Mesh).material as MeshBasicMaterial));
    const g = golpes[0], dedo = g ? RADIO_DEDO * 2 * g.distance * Math.tan(camara.fov * Math.PI / 360) / r.height : 0;
    const k = g && enchufes.find((q) => q.fondo === g.object || (g.object as Mesh).material === plastico);
    if (g && k) {
      let mejor: { t: Tocado3D; dist: number } | null = null;
      for (const q of enchufes) q.filas.forEach((fila, i) => fila.forEach((n, j) => {
        const [x, y] = enFila(q, i, j), dist = Math.hypot(g.point.x - x, g.point.y - y);
        if (dist < Math.max(q.paso, dedo) && dist < (mejor?.dist ?? Infinity)) mejor = { t: { tipo: 'pin', conector: q.id, n }, dist };
      }));
      if (mejor) alTocar((mejor as { t: Tocado3D }).t);
    } else if (g && foto && g.object === foto && d.placa) {
      const { width: pw, height: pd } = (foto.geometry as PlaneGeometry).parameters, z = zonaCercana(d.placa.piezas, g.point.x + pw / 2, g.point.z + pd / 2, pw, pd, dedo);
      if (z) alTocar({ tipo: 'placa', id: z.id });
    }
  };
  const alSoltar = () => { abajo = null; }, sinClic = (e: TouchEvent) => { if (e.cancelable) e.preventDefault(); };
  tela.addEventListener('pointerdown', alBajar); tela.addEventListener('pointerup', alSubir); tela.addEventListener('pointercancel', alSoltar);
  tela.addEventListener('touchend', sinClic, { passive: false });

  return {
    ir(cara) { const m = MIRAR[cara]; if (m) mirar(m, lejos, centro, 450); },
    abrir(si) {
      const de = abierta, a = si ? 1 : 0;
      // La tapa se levanta y se va, para que no tape la placa desde ningún lado.
      gira = paso_(520, (k) => {
        abierta = de + (a - de) * k;
        tapa.position.y = base + abierta * H * 1.8;
        tapa.visible = abierta < 0.99;
        tapa.traverse((o) => { const m = (o as Mesh).material as Material | undefined; if (m) { m.transparent = abierta > 0; m.opacity = 1 - abierta; } });
      });
      if (!antes) mirar(si ? ABIERTA : DE_ENTRADA, lejos, centro, 520);
    },
    marcar(t) {
      for (const q of enchufes) q.pintar(t?.tipo === 'pin' && t.conector === q.id ? t.n : null);
      for (const [id, m] of marcas) m.opacity = t?.tipo === 'placa' && t.id === id ? 0.6 : 0.12;
      pedir();
      if (!t) { if (antes) { const a = antes; antes = null; mirar(a.mira, a.distancia, centro, 400); } return; }
      const s = new Spherical().setFromVector3(camara.position.clone().sub(mando.target)), k = 1 / Math.tan(camara.fov * Math.PI / 360);
      antes ??= { mira: [s.theta, s.phi], distancia: s.radius };
      // Se acerca a lo elegido: en un conector de 80 pines, de lejos no se lee el número.
      const q = t.tipo === 'pin' && enchufes.find((x) => x.id === t.conector), p = t.tipo === 'placa' && d.placa?.piezas.find((x) => x.id === t.id);
      if (q) { const l = lugarDe(q, t.n); if (l) mirar([-0.16, 1.42], Math.max(q.paso * 4, 22) * k, new Vector3(l[0], l[1], D / 2), 450); }
      else if (p && foto) {
        const { width: pw, height: pd } = (foto.geometry as PlaneGeometry).parameters;
        mirar([-0.12, 0.42], Math.max(p.w * pw, p.h * pd, pd * 0.28) * k, new Vector3((p.x + p.w / 2 - 0.5) * pw, foto.position.y, (p.y + p.h / 2 - 0.5) * pd), 450);
      }
    },
    soltar() {
      cancelAnimationFrame(pedido);
      pedido = -1; // ya no se dibuja más, aunque llegue un aviso atrasado
      tamano.disconnect();
      mando.dispose();
      escena.traverse((o) => { const m = o as Mesh; m.geometry?.dispose(); for (const x of m.material ? [m.material].flat() : []) { (x as MeshBasicMaterial).map?.dispose(); x.dispose(); } if (o instanceof InstancedMesh) o.dispose(); });
      taller.dispose(); entorno.dispose(); pmrem.dispose(); dibujo.dispose(); dibujo.forceContextLoss();
      tela.remove();
    },
  };
}
