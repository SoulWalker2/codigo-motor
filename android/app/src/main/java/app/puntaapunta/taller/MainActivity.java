package app.puntaapunta.taller;

import android.content.Intent;
import android.database.Cursor;
import android.net.Uri;
import android.os.Bundle;
import android.provider.OpenableColumns;
import android.webkit.WebSettings;
import androidx.activity.EdgeToEdge;
import androidx.core.content.IntentCompat;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        // Si Android vuelve a armar la pantalla, o se la abre desde las recientes, el archivo ya se trajo la primera vez.
        boolean yaSeTrajo = savedInstanceState != null || (getIntent().getFlags() & Intent.FLAG_ACTIVITY_LAUNCHED_FROM_HISTORY) != 0;
        if (yaSeTrajo) setIntent(new Intent(Intent.ACTION_MAIN));
        super.onCreate(savedInstanceState);
        EdgeToEdge.enable(this);
        achicarLetraEnorme();
    }

    /** Capacitor pasa por aquí también la primera vez, al abrirse. */
    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(conArchivo(intent));
    }

    /**
     * «Compartir» trae el archivo en otro lugar que «Abrir con». Aquí quedan iguales, y con el nombre del archivo al final de la
     * dirección, porque la dirección sola no lo dice. Lo lee src/plataforma/android.ts.
     */
    private Intent conArchivo(Intent intent) {
        Uri archivo = Intent.ACTION_SEND.equals(intent.getAction()) ? IntentCompat.getParcelableExtra(intent, Intent.EXTRA_STREAM, Uri.class) : intent.getData();
        if (archivo == null || !"content".equals(archivo.getScheme())) return intent;
        String nombre = "archivo";
        try (Cursor c = getContentResolver().query(archivo, new String[] { OpenableColumns.DISPLAY_NAME }, null, null, null)) {
            if (c != null && c.moveToFirst() && c.getString(0) != null) nombre = c.getString(0);
        } catch (RuntimeException e) {
            // Quien lo comparte no dice el nombre. El archivo se reconoce igual por lo que tiene adentro.
        }
        return new Intent(intent).setAction(Intent.ACTION_VIEW).setDataAndType(archivo.buildUpon().fragment(nombre).build(), intent.getType());
    }

    /** La letra grande del teléfono agranda también la de la app. Con más de 130 % las pantallas ya no entran. */
    private void achicarLetraEnorme() {
        if (getBridge() == null) return; // el teléfono no tiene WebView y Capacitor ya mostró el aviso
        WebSettings ajustes = getBridge().getWebView().getSettings();
        ajustes.setTextZoom(Math.min(ajustes.getTextZoom(), 130));
    }
}
