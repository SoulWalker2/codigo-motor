// Nombres y escritura de archivos, sin nada de Tauri. Se prueba solo:
//   rustc --test --edition 2021 src-tauri/src/archivos.rs -o prueba && ./prueba
use std::{fs, path::Path};

/// El nombre viene como en una dirección web: `%C3%B1` es una ñ.
pub fn decodificar(texto: &str) -> String {
    let b = texto.as_bytes();
    let mut salida = Vec::with_capacity(b.len());
    let mut i = 0;
    while i < b.len() {
        let par = (b[i] == b'%').then(|| texto.get(i + 1..i + 3)).flatten().and_then(|h| u8::from_str_radix(h, 16).ok());
        salida.push(par.unwrap_or(b[i]));
        i += if par.is_some() { 3 } else { 1 };
    }
    String::from_utf8_lossy(&salida).into_owned()
}

/// Un nombre de archivo, nunca una ruta: nada puede escribirse fuera de la carpeta elegida.
pub fn solo_nombre(nombre: &str) -> Result<String, String> {
    let prohibido = |c: char| c.is_control() || "\\/:*?\"<>|".contains(c);
    if nombre.is_empty() || nombre.starts_with('.') || nombre.chars().any(prohibido) {
        return Err("El nombre del archivo no es válido".into());
    }
    Ok(nombre.to_owned())
}

/// El primer nombre que no esté ocupado: `copia.vwnotas`, `copia-2.vwnotas`, `copia-3.vwnotas`…
pub fn libre(carpeta: &Path, nombre: &str) -> String {
    let (base, extension) = nombre.rsplit_once('.').map_or((nombre, String::new()), |(b, e)| (b, format!(".{e}")));
    let mut elegido = nombre.to_owned();
    let mut n = 1;
    while carpeta.join(&elegido).exists() {
        n += 1;
        elegido = format!("{base}-{n}{extension}");
    }
    elegido
}

/// Escribe al lado y después cambia el nombre: si se corta la luz, la copia anterior sigue entera.
pub fn escribir(destino: &Path, datos: &[u8]) -> Result<(), String> {
    let mut nuevo = destino.as_os_str().to_owned();
    nuevo.push(".nuevo");
    fs::write(&nuevo, datos).and_then(|()| fs::rename(&nuevo, destino)).map_err(|e| {
        let _ = fs::remove_file(&nuevo);
        e.to_string()
    })
}

#[cfg(test)]
mod pruebas {
    use super::*;

    #[test]
    fn el_nombre_llega_entero_con_acentos() {
        assert_eq!(decodificar("notas%20del%20%C3%B1and%C3%BA.vwnotas"), "notas del ñandú.vwnotas");
        assert_eq!(decodificar("100%"), "100%");
        assert_eq!(decodificar("a%zz"), "a%zz");
    }

    #[test]
    fn nunca_acepta_una_ruta() {
        for malo in ["../x", "C:\\x", "a/b", "", ".oculto", "x\n", "a:b"] {
            assert!(solo_nombre(malo).is_err(), "{malo:?}");
        }
        assert!(solo_nombre("respaldo-taller.vwnotas").is_ok());
    }

    #[test]
    fn busca_un_nombre_libre_al_lado() {
        let carpeta = std::env::temp_dir().join(format!("motor-libre-{}", std::process::id()));
        fs::create_dir_all(&carpeta).unwrap();
        for esperado in ["copia.vwnotas", "copia-2.vwnotas", "copia-3.vwnotas"] {
            assert_eq!(libre(&carpeta, "copia.vwnotas"), esperado);
            fs::write(carpeta.join(esperado), b"ajena").unwrap();
        }
        fs::write(carpeta.join("suelto"), b"").unwrap();
        assert_eq!(libre(&carpeta, "suelto"), "suelto-2");
        fs::remove_dir_all(&carpeta).unwrap();
    }

    #[test]
    fn pisa_la_copia_vieja_y_no_deja_restos() {
        let carpeta = std::env::temp_dir().join(format!("motor-{}", std::process::id()));
        fs::create_dir_all(&carpeta).unwrap();
        let destino = carpeta.join("copia.vwnotas");
        escribir(&destino, b"uno").unwrap();
        escribir(&destino, b"dos").unwrap();
        assert_eq!(fs::read(&destino).unwrap(), b"dos");
        assert_eq!(fs::read_dir(&carpeta).unwrap().count(), 1);
        fs::remove_dir_all(&carpeta).unwrap();
    }
}
