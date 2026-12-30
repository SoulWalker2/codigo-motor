// Las reglas de los datos, sin disco ni pantalla.
//
// Las usan validar.mjs (en la PC y en GitHub) y la app (en el teléfono, al importar un paquete).
// Así hay una sola versión de las reglas. Están explicadas en docs/3-datos.md.

const ES_IA = /\b(claude|ia|ai|gpt|gemini|copilot|asistente|modelo)\b/i;

const recorrer = (nodo, visita, camino = "") => {
  if (Array.isArray(nodo)) nodo.forEach((v, i) => recorrer(v, visita, `${camino}[${i}]`));
  else if (nodo && typeof nodo === "object") {
    visita(nodo, camino);
    for (const [k, v] of Object.entries(nodo)) recorrer(v, visita, camino ? `${camino}.${k}` : k);
  }
};
const repetidos = (lista) => [...new Set(lista.filter((x, i) => lista.indexOf(x) !== i))];
const mensajes = (errores, donde) => (errores || []).filter((e) => e.keyword !== "if")
  .map((e) => `${donde}${e.instancePath}: ${e.message}${e.params?.additionalProperty ? ` (${e.params.additionalProperty})` : ""}`);

/**
 * validadores: una función por cada tipo de archivo (manifest, auto, fuentes, componentes, circuito,
 *   lamina, ecu) y otra para cada nota (evento). Devuelven true o false y dejan el detalle en `.errors`.
 * colores: la lista de colores.json.
 */
export function crearReglas({ validadores, colores }) {
  const iecDe = (abrev, idioma) =>
    colores.find((c) => (c[idioma] || [c.abrev]).some((a) => a.toLowerCase() === abrev.toLowerCase()))?.iec;

  /** lector: { existe(ruta), leer(ruta) => datos, listar(carpeta) => nombres }. */
  function revisarPaquete(lector) {
    const errores = [];
    const err = (donde, que) => errores.push(`${donde}: ${que}`);
    const cargar = (archivo, def) => {
      if (!lector.existe(archivo)) { err(archivo, "no existe"); return null; }
      let datos;
      try { datos = lector.leer(archivo); } catch (e) { err(archivo, `no es JSON válido (${e.message})`); return null; }
      const v = validadores[def];
      if (!v(datos)) errores.push(...mensajes(v.errors, archivo));
      return datos;
    };
    const cargarCarpeta = (nombre, def) => lector.listar(nombre).filter((f) => f.endsWith(".json")).sort()
      .map((f) => ({ archivo: `${nombre}/${f}`, datos: cargar(`${nombre}/${f}`, def) })).filter((x) => x.datos);

    const manifest = cargar("manifest.json", "manifest");
    const auto = cargar("auto.json", "auto");
    const fuentes = cargar("fuentes.json", "fuentes");
    const comps = cargar("componentes.json", "componentes");
    const circuitos = cargarCarpeta("circuitos", "circuito");
    const laminas = cargarCarpeta("laminas", "lamina");
    const ecus = cargarCarpeta("ecus", "ecu");
    const conteo = { medido: 0, con_fuente: 0, sin_verificar: 0, contradictorio: 0, no_encontrado: 0 };
    if (!manifest || !auto || !fuentes || !comps) return { errores, conteo, resumen: "incompleto" };

    const partes = { lector, manifest, auto, fuentes, comps, circuitos, laminas, ecus, conteo, err };
    // Si el formato ya venía mal, las reglas que cruzan archivos pueden tropezar: alcanza con lo encontrado.
    try { cruzar(partes); } catch (e) { if (!errores.length) err("paquete", `tiene una forma que no se entiende (${e.message})`); }

    const lista = Array.isArray(comps.componentes) ? comps.componentes : [];
    const cables = circuitos.reduce((n, c) => n + (c.datos.cables?.length || 0), 0);
    return {
      errores, conteo, titulo: manifest.titulo, falta: auto.falta || [],
      resumen: `${lista.length} piezas, ${cables} cables, ${circuitos.length} circuitos, ${laminas.length} láminas, ${ecus.length} computadoras`,
      contenido: { manifest, auto, fuentes: fuentes.fuentes, componentes: lista, circuitos: circuitos.map((x) => x.datos), laminas: laminas.map((x) => x.datos), ecus: ecus.map((x) => x.datos) },
    };
  }

  function cruzar({ lector, manifest, auto, fuentes, comps, circuitos, laminas, ecus, conteo, err }) {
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

    // Reglas que valen para cualquier dato, esté donde esté
    const todos = [["componentes.json", comps], ["auto.json", auto], ...circuitos.map((c) => [c.archivo, c.datos]), ...laminas.map((l) => [l.archivo, l.datos]), ...ecus.map((e) => [e.archivo, e.datos])];
    for (const [archivo, datos] of todos) recorrer(datos, (n, camino) => {
      const donde = `${archivo} ${camino}`;
      if (Array.isArray(n.fuentes)) for (const f of n.fuentes) if (f?.fuente && !idsFuente.has(f.fuente)) err(donde, `cita la fuente "${f.fuente}", que no está en fuentes.json`);
      if (n.cita?.fuente && !idsFuente.has(n.cita.fuente)) err(donde, `cita la fuente "${n.cita.fuente}", que no está en fuentes.json`);
      if (typeof n.estado === "string" && Object.hasOwn(conteo, n.estado)) {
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
      if (typeof n.imagen === "string" && !lector.existe(n.imagen)) err(donde, `falta la imagen ${n.imagen}`);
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
  }

  /** texto: el contenido de eventos.jsonl, una nota por línea. */
  function revisarNotas(texto) {
    const errores = [], vistos = new Map();
    texto.split("\n").filter((l) => l.trim()).forEach((l, i) => {
      let e;
      try { e = JSON.parse(l); } catch { errores.push(`línea ${i + 1}: no es JSON válido`); return; }
      if (!validadores.evento(e)) errores.push(...mensajes(validadores.evento.errors, `línea ${i + 1}`));
      if (vistos.has(e?.id)) errores.push(`línea ${i + 1}: el id ${e.id} está repetido`);
      vistos.set(e?.id, e);
    });
    for (const e of vistos.values()) if (e?.reemplaza && !vistos.has(e.reemplaza)) errores.push(`${e.id}: reemplaza a ${e.reemplaza}, que no está en el archivo`);
    const tipos = {};
    for (const e of vistos.values()) tipos[e?.tipo] = (tipos[e?.tipo] || 0) + 1;
    return { errores, eventos: [...vistos.values()], resumen: `${vistos.size} eventos (${Object.entries(tipos).map(([k, v]) => `${k} ${v}`).join(", ")})` };
  }

  return { revisarPaquete, revisarNotas };
}
