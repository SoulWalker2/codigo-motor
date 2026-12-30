// Comprueba paquetes de datos y archivos de notas antes de que lleguen a la app.
//   node validar.mjs ejemplos/demo-inventado ejemplos/fox-16-2005
//   node validar.mjs ejemplos/notas-exportadas
// Sale con codigo 1 si hay errores. Las reglas estan explicadas en docs/3-datos.md.
import { readFileSync, readdirSync, existsSync, statSync } from "node:fs";
import { join, dirname, basename } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import Ajv from "ajv/dist/2020.js";
import addFormats from "ajv-formats";

const AQUI = dirname(fileURLToPath(import.meta.url));
const leer = (ruta) => JSON.parse(readFileSync(ruta, "utf8"));
const ajv = new Ajv({ allErrors: true, strict: false });
addFormats(ajv);
ajv.addSchema(leer(join(AQUI, "esquema/paquete-1.schema.json")), "paquete");
const validarEvento = ajv.compile(leer(join(AQUI, "esquema/notas-1.schema.json")));
const COLORES = leer(join(AQUI, "colores.json")).colores;
const ES_IA = /\b(claude|ia|ai|gpt|gemini|copilot|asistente|modelo)\b/i;

const recorrer = (nodo, visita, camino = "") => {
  if (Array.isArray(nodo)) nodo.forEach((v, i) => recorrer(v, visita, `${camino}[${i}]`));
  else if (nodo && typeof nodo === "object") {
    visita(nodo, camino);
    for (const [k, v] of Object.entries(nodo)) recorrer(v, visita, camino ? `${camino}.${k}` : k);
  }
};
const repetidos = (lista) => [...new Set(lista.filter((x, i) => lista.indexOf(x) !== i))];
const iecDe = (abrev, idioma) =>
  COLORES.find((c) => (c[idioma] || [c.abrev]).some((a) => a.toLowerCase() === abrev.toLowerCase()))?.iec;

export function validarPaquete(carpeta) {
  const errores = [];
  const err = (donde, que) => errores.push(`${donde}: ${que}`);
  const cargar = (archivo, def) => {
    const ruta = join(carpeta, archivo);
    if (!existsSync(ruta)) { err(archivo, "no existe"); return null; }
    let datos;
    try { datos = leer(ruta); } catch (e) { err(archivo, `no es JSON válido (${e.message})`); return null; }
    const v = ajv.getSchema(`paquete#/$defs/${def}`);
    if (!v(datos)) for (const e of v.errors) if (e.keyword !== "if") err(`${archivo}${e.instancePath}`, `${e.message}${e.params?.additionalProperty ? ` (${e.params.additionalProperty})` : ""}`);
    return datos;
  };
  const cargarCarpeta = (nombre, def) => {
    const ruta = join(carpeta, nombre);
    if (!existsSync(ruta)) return [];
    return readdirSync(ruta).filter((f) => f.endsWith(".json")).map((f) => ({ archivo: `${nombre}/${f}`, datos: cargar(`${nombre}/${f}`, def) })).filter((x) => x.datos);
  };

  const manifest = cargar("manifest.json", "manifest");
  const auto = cargar("auto.json", "auto");
  const fuentes = cargar("fuentes.json", "fuentes");
  const comps = cargar("componentes.json", "componentes");
  const circuitos = cargarCarpeta("circuitos", "circuito");
  const laminas = cargarCarpeta("laminas", "lamina");
  const ecus = cargarCarpeta("ecus", "ecu");
  const conteo = { medido: 0, con_fuente: 0, sin_verificar: 0, contradictorio: 0, no_encontrado: 0 };
  if (!manifest || !auto || !fuentes || !comps) return { errores, conteo, resumen: "incompleto" };

  const lista = Array.isArray(comps.componentes) ? comps.componentes : [];
  const porId = new Map(lista.map((c) => [c.id, c]));
  const idsFuente = new Set((fuentes.fuentes || []).map((f) => f.id));
  const ensamblados = new Set((auto.ensamblado || []).map((e) => e.id));
  const cables = circuitos.flatMap((c) => c.datos.cables || []);
  for (const [que, ids] of [["componente", lista.map((c) => c.id)], ["cable", cables.map((c) => c.id)], ["circuito", circuitos.map((c) => c.datos.id)], ["fuente", (fuentes.fuentes || []).map((f) => f.id)]])
    for (const r of repetidos(ids)) err(que, `el id "${r}" está repetido`);

  const existePin = (donde, p) => {
    if (!p || p.lugar) return;
    const c = porId.get(p.componente);
    if (!c) return err(donde, `el componente "${p.componente}" no existe`);
    if (p.pin !== undefined && !c.pines?.some((x) => x.n === p.pin)) err(donde, `"${p.componente}" no tiene el pin "${p.pin}"`);
  };

  // Reglas que valen para cualquier dato, este donde este
  const todos = [["componentes.json", comps], ["auto.json", auto], ...circuitos.map((c) => [c.archivo, c.datos]), ...laminas.map((l) => [l.archivo, l.datos]), ...ecus.map((e) => [e.archivo, e.datos])];
  for (const [archivo, datos] of todos) recorrer(datos, (n, camino) => {
    const donde = `${archivo} ${camino}`;
    if (Array.isArray(n.fuentes)) for (const f of n.fuentes) if (f?.fuente && !idsFuente.has(f.fuente)) err(donde, `cita la fuente "${f.fuente}", que no está en fuentes.json`);
    if (n.cita?.fuente && !idsFuente.has(n.cita.fuente)) err(donde, `cita la fuente "${n.cita.fuente}", que no está en fuentes.json`);
    if (typeof n.estado === "string" && n.estado in conteo) {
      conteo[n.estado]++;
      if (n.confirmado_por && ES_IA.test(n.confirmado_por)) err(donde, `"confirmado_por" tiene que ser una persona, no "${n.confirmado_por}"`);
    }
    if (typeof n.valor === "number") {
      if (!n.unidad && !n.magnitud) err(donde, "un valor numérico necesita unidad");
      if (typeof n.min === "number" && n.valor < n.min) err(donde, `el valor ${n.valor} es menor que el mínimo ${n.min}`);
      if (typeof n.max === "number" && n.valor > n.max) err(donde, `el valor ${n.valor} es mayor que el máximo ${n.max}`);
    }
    if (n.texto_fuente && n.idioma_fuente && n.base) {
      const [b, r] = n.texto_fuente.split(/[\/\-]/).map((x) => x.trim());
      const eb = iecDe(b, n.idioma_fuente), er = r ? iecDe(r, n.idioma_fuente) : undefined;
      if (eb && eb !== n.base) err(donde, `"${b}" en ${n.idioma_fuente} es ${eb}, pero el dato dice ${n.base}`);
      if (er && er !== n.raya) err(donde, `"${r}" en ${n.idioma_fuente} es ${er}, pero la raya dice ${n.raya ?? "nada"}`);
    }
    if (n.magnitud && n.roja && n.negra) {
      existePin(donde, n.roja); existePin(donde, n.negra);
      const c = porId.get(n.roja.componente);
      if (n.magnitud === "resistencia" && c?.tecnologia === "hall" && n.roja.componente === n.negra.componente) err(donde, `no se mide resistencia entre los pines de un sensor Hall (${c.codigo})`);
    }
    if (typeof n.imagen === "string" && !existsSync(join(carpeta, n.imagen))) err(donde, `falta la imagen ${n.imagen}`);
  });
  if (manifest.ficticio === false) for (const f of fuentes.fuentes || []) if (f.tipo === "inventado") err("fuentes.json", `"${f.id}" es inventada y el paquete no está marcado como ficticio`);

  for (const c of lista) {
    for (const par of [...(c.continuidad || []), ...(c.conmutada || []).map((x) => x.pines)]) for (const n of par) existePin(`componentes.json ${c.id}`, { componente: c.id, pin: n });
    if (c.pines?.some((p) => p.funcion === "referencia_5v") && !c.advertencias?.some((a) => a.nivel === "peligro" && /12\s?V/.test(a.texto))) err(`componentes.json ${c.id}`, "tiene una línea de 5 V y le falta la advertencia de peligro sobre los 12 V");
  }

  for (const { archivo, datos: c } of circuitos) {
    const dib = c.dibujo || {}, piezas = new Map((dib.piezas || []).map((p) => [p.componente, p])), rutas = new Map((dib.rutas || []).map((r) => [r.cable, r]));
    for (const k of c.cables || []) {
      const donde = `${archivo} cable ${k.id}`;
      existePin(donde, k.de); existePin(donde, k.a);
      const incierto = [k.de?.pin, k.a?.pin].some((p) => p?.startsWith("?"));
      if (incierto && ["medido", "con_fuente"].includes(k.conexion?.estado)) err(donde, "no puede estar confirmado si uno de sus pines es desconocido (?)");
      for (const v of k.variantes || []) for (const e of v.ensamblado || []) if (!ensamblados.has(e)) err(donde, `la variante "${e}" no está en auto.json`);
      const r = rutas.get(k.id);
      if (!r) { err(donde, "no tiene ruta en el dibujo"); continue; }
      for (const [punta, xy] of [[k.de, r.puntos[0]], [k.a, r.puntos.at(-1)]]) {
        const p = piezas.get(punta?.componente);
        if (!p) { err(donde, `"${punta?.componente}" no está dibujado`); continue; }
        const barra = ["alimentacion", "masa"].includes(porId.get(punta.componente)?.tipo);
        const pin = p.pines.find((x) => x.n === punta.pin);
        const bien = barra ? xy[0] >= p.x && xy[0] <= p.x + p.ancho && xy[1] >= p.y && xy[1] <= p.y + p.alto : pin && Math.hypot(pin.x - xy[0], pin.y - xy[1]) <= 1;
        if (!bien) err(donde, `la ruta no llega al pin ${punta.componente}.${punta.pin}`);
      }
    }
    for (const id of rutas.keys()) if (!(c.cables || []).some((k) => k.id === id)) err(archivo, `la ruta "${id}" no corresponde a ningún cable`);
    for (const p of piezas.values()) {
      if (!porId.has(p.componente)) err(archivo, `dibuja "${p.componente}", que no existe`);
      if (p.x < 0 || p.y < 0 || p.x + p.ancho > dib.ancho || p.y + p.alto > dib.alto) err(archivo, `"${p.componente}" se sale del dibujo`);
    }
  }
  const idsCirc = new Set(circuitos.map((c) => c.datos.id)), idsLam = new Set(laminas.map((l) => l.datos.id));
  for (const { archivo, datos: l } of laminas) for (const z of l.zonas || []) {
    if (z.componente && !porId.has(z.componente)) err(`${archivo} zona ${z.id}`, `el componente "${z.componente}" no existe`);
    if (z.circuito && !idsCirc.has(z.circuito)) err(`${archivo} zona ${z.id}`, `el circuito "${z.circuito}" no existe`);
    if (z.sigue_en && !idsLam.has(z.sigue_en)) err(`${archivo} zona ${z.id}`, `la lámina "${z.sigue_en}" no existe`);
  }
  for (const { archivo, datos: e } of ecus) {
    if (!porId.has(e.componente)) err(archivo, `el componente "${e.componente}" no existe`);
    for (const k of e.conectores || []) {
      const enFilas = (k.filas || []).flat();
      if (enFilas.length !== k.vias) err(`${archivo} ${k.id}`, `dice ${k.vias} vías y dibuja ${enFilas.length}`);
      for (const p of k.pines || []) {
        if (!enFilas.includes(p.n)) err(`${archivo} ${k.id}`, `el pin ${p.n} no está en las filas`);
        existePin(`${archivo} ${k.id} pin ${p.n}`, p.va_a);
      }
    }
  }
  return { errores, conteo, titulo: manifest.titulo, resumen: `${lista.length} piezas, ${cables.length} cables, ${circuitos.length} circuitos, ${laminas.length} láminas, ${ecus.length} computadoras`, falta: auto.falta || [] };
}

export function validarNotas(ruta) {
  const errores = [], vistos = new Map();
  const lineas = readFileSync(ruta, "utf8").split("\n").filter((l) => l.trim());
  lineas.forEach((l, i) => {
    let e;
    try { e = JSON.parse(l); } catch { errores.push(`línea ${i + 1}: no es JSON válido`); return; }
    if (!validarEvento(e)) for (const x of validarEvento.errors) if (x.keyword !== "if") errores.push(`línea ${i + 1}${x.instancePath}: ${x.message}`);
    if (vistos.has(e.id)) errores.push(`línea ${i + 1}: el id ${e.id} está repetido`);
    vistos.set(e.id, e);
  });
  for (const e of vistos.values()) if (e.reemplaza && !vistos.has(e.reemplaza)) errores.push(`${e.id}: reemplaza a ${e.reemplaza}, que no está en el archivo`);
  const tipos = {};
  for (const e of vistos.values()) tipos[e.tipo] = (tipos[e.tipo] || 0) + 1;
  return { errores, resumen: `${vistos.size} eventos (${Object.entries(tipos).map(([k, v]) => `${k} ${v}`).join(", ")})` };
}

if (import.meta.url === pathToFileURL(process.argv[1] || "").href) {
  const rutas = process.argv.slice(2);
  if (!rutas.length) { console.log("Uso: node validar.mjs <carpeta del paquete o de notas> [...]"); process.exit(2); }
  let mal = 0;
  for (const r of rutas) {
    const notas = statSync(r).isDirectory() ? join(r, "eventos.jsonl") : r;
    const esNotas = existsSync(notas) && notas.endsWith(".jsonl");
    const res = esNotas ? validarNotas(notas) : validarPaquete(r);
    console.log(`\n${res.errores.length ? "✘" : "✔"} ${basename(r)}: ${res.titulo ? res.titulo + ". " : ""}${res.resumen}`);
    if (res.conteo) console.log(`  Datos: ${Object.entries(res.conteo).map(([k, v]) => `${k.replace("_", " ")} ${v}`).join(" · ")}`);
    if (res.falta?.length) console.log("  Falta: " + res.falta.map((f) => f.que).join("; "));
    for (const e of res.errores) console.log(`  - ${e}`);
    mal += res.errores.length;
  }
  console.log(mal ? `\n${mal} errores.` : "\nTodo en orden.");
  process.exit(mal ? 1 : 0);
}
