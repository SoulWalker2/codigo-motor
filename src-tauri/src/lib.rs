// Lo que la app no puede hacer sola en Windows: preguntar dónde guardar un archivo, dejar la copia de
// seguridad en Documentos y abrir un enlace en el navegador. Nada más: no lee archivos por su cuenta.
mod archivos;

use std::fs;

use archivos::{decodificar, escribir, libre, solo_nombre};
use tauri::{
    ipc::{InvokeBody, Request},
    AppHandle, Manager,
};
use tauri_plugin_dialog::DialogExt;

/// El archivo llega entero en el cuerpo del pedido y su nombre en un encabezado, codificado como en una dirección web.
fn abrir_pedido<'a>(pedido: &'a Request<'_>) -> Result<(String, &'a [u8]), String> {
    let InvokeBody::Raw(datos) = pedido.body() else {
        return Err("Se esperaba un archivo".into());
    };
    let nombre = pedido.headers().get("nombre").and_then(|n| n.to_str().ok()).ok_or("Falta el nombre del archivo")?;
    Ok((solo_nombre(&decodificar(nombre))?, datos))
}

/// Devuelve false si la persona cerró el cuadro sin elegir.
#[tauri::command(async)]
fn guardar_como(app: AppHandle, pedido: Request<'_>) -> Result<bool, String> {
    let (nombre, datos) = abrir_pedido(&pedido)?;
    let extension = nombre.rsplit('.').next().unwrap_or("vwnotas").to_owned();
    let elegido = app.dialog().file().set_file_name(&nombre).add_filter("Archivo del taller", &[&extension]).blocking_save_file();
    let Some(destino) = elegido else { return Ok(false) };
    escribir(&destino.into_path().map_err(|e| e.to_string())?, datos)?;
    Ok(true)
}

/// Devuelve con qué nombre quedó. Con el encabezado «mia», reemplaza la que ya escribió esta instalación. Si no, busca
/// un nombre libre: lo que haya en Documentos puede ser lo único que quedó de una instalación anterior.
#[tauri::command(async)]
fn respaldar(app: AppHandle, pedido: Request<'_>) -> Result<String, String> {
    let (nombre, datos) = abrir_pedido(&pedido)?;
    let carpeta = app.path().document_dir().map_err(|e| e.to_string())?;
    fs::create_dir_all(&carpeta).map_err(|e| e.to_string())?;
    let nombre = if pedido.headers().contains_key("mia") { nombre } else { libre(&carpeta, &nombre) };
    escribir(&carpeta.join(&nombre), datos)?;
    Ok(nombre)
}

#[tauri::command(async)]
fn abrir_enlace(url: String) -> Result<(), String> {
    if !url.starts_with("https://") {
        return Err("Solo se abren enlaces seguros".into());
    }
    tauri_plugin_opener::open_url(url, None::<&str>).map_err(|e| e.to_string())
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .invoke_handler(tauri::generate_handler![guardar_como, respaldar, abrir_enlace])
        .run(tauri::generate_context!())
        .expect("no se pudo abrir la ventana");
}
