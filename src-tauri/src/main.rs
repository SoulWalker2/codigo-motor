// Sin esto, en Windows se abre también una consola negra.
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

fn main() {
    punta_a_punta_lib::run()
}
