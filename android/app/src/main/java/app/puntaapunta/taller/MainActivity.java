package app.puntaapunta.taller;

import android.os.Bundle;
import android.webkit.WebSettings;
import androidx.activity.EdgeToEdge;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        EdgeToEdge.enable(this);
        achicarLetraEnorme();
    }

    /** La letra grande del teléfono agranda también la de la app. Con más de 130 % las pantallas ya no entran. */
    private void achicarLetraEnorme() {
        if (getBridge() == null) return; // el teléfono no tiene WebView y Capacitor ya mostró el aviso
        WebSettings ajustes = getBridge().getWebView().getSettings();
        ajustes.setTextZoom(Math.min(ajustes.getTextZoom(), 130));
    }
}
