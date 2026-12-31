# Los idiomas del lector de texto que no se incluyen (ver build.gradle). Solo se usa el alfabeto latino.
-dontwarn com.google.mlkit.vision.text.chinese.**
-dontwarn com.google.mlkit.vision.text.devanagari.**
-dontwarn com.google.mlkit.vision.text.japanese.**
-dontwarn com.google.mlkit.vision.text.korean.**

# Capacitor llama a los complementos por su nombre.
-keep public class * extends com.getcapacitor.Plugin { *; }
