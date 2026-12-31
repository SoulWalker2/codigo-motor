// Sin esto, en Windows se abre también una consola negra.
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

fn main() {
    codigo_motor_lib::run()
}
