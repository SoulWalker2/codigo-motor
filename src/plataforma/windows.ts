// La PC del taller: .exe hecho con Tauri. Los tres comandos están en src-tauri/src/lib.rs.
import { invoke } from '@tauri-apps/api/core';
import { crearWeb } from './web';
import type { Plataforma } from './tipos';

const conNombre = (nombre: string) => ({ headers: { nombre: encodeURIComponent(nombre) } });

export function crearWindows(): Plataforma {
  return {
    ...crearWeb(),
    nombre: 'windows',
    equipo: 'pc',
    async entregar({ nombre, datos }) {
      return (await invoke<boolean>('guardar_como', datos, conNombre(nombre))) ? 'guardado' : 'cancelado';
    },
    async respaldar(nombre, datos, mia) { return invoke<string>('respaldar', datos, { headers: { ...conNombre(mia ?? nombre).headers, ...(mia ? { mia: 'si' } : {}) } }); },
    copiaCada: 1, // al cerrar la ventana el programa se va enseguida y no llega a escribir nada
    async abrirEnlace(url) { await invoke('abrir_enlace', { url }); },
  };
}
