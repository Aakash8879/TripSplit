package com.puthisab.app;

import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;
import android.webkit.WebResourceRequest;
import android.webkit.WebView;
import android.widget.Toast;
import androidx.activity.EdgeToEdge;
import com.getcapacitor.BridgeActivity;
import com.getcapacitor.BridgeWebViewClient;
import java.util.Arrays;
import java.util.HashSet;
import java.util.Set;

public class MainActivity extends BridgeActivity {

    private static final Set<String> PAYMENT_SCHEMES = new HashSet<>(
        Arrays.asList("upi", "tez", "phonepe", "paytmmp", "bhim")
    );

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        EdgeToEdge.enable(this);

        if (this.bridge != null && this.bridge.getWebView() != null) {
            this.bridge.setWebViewClient(new BridgeWebViewClient(this.bridge) {
                @Override
                public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                    Uri url = request.getUrl();
                    String scheme = url.getScheme() != null ? url.getScheme().toLowerCase() : "";

                    if (PAYMENT_SCHEMES.contains(scheme)) {
                        try {
                            Intent intent = new Intent(Intent.ACTION_VIEW, url);
                            startActivity(Intent.createChooser(intent, "Pay with UPI"));
                        } catch (ActivityNotFoundException e) {
                            Toast.makeText(
                                MainActivity.this,
                                "No UPI app installed on this device.",
                                Toast.LENGTH_SHORT
                            ).show();
                        }
                        return true;
                    }

                    if ("whatsapp".equals(scheme) || "wa.me".equalsIgnoreCase(url.getHost())) {
                        try {
                            startActivity(new Intent(Intent.ACTION_VIEW, url));
                        } catch (ActivityNotFoundException e) {
                            Toast.makeText(
                                MainActivity.this,
                                "Could not open WhatsApp.",
                                Toast.LENGTH_SHORT
                            ).show();
                        }
                        return true;
                    }

                    return super.shouldOverrideUrlLoading(view, request);
                }
            });
        }
    }
}
