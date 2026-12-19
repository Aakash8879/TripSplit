package com.puthisab.app;

import android.Manifest;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.webkit.JavascriptInterface;
import android.webkit.WebResourceRequest;
import android.webkit.WebView;
import android.widget.Toast;
import androidx.activity.EdgeToEdge;
import androidx.core.app.ActivityCompat;
import androidx.core.app.NotificationCompat;
import androidx.core.app.NotificationManagerCompat;
import androidx.core.content.ContextCompat;
import com.getcapacitor.BridgeActivity;
import com.getcapacitor.BridgeWebViewClient;
import java.util.Arrays;
import java.util.HashSet;
import java.util.Set;
import org.json.JSONObject;

public class MainActivity extends BridgeActivity {

    private static final String NOTIFICATION_CHANNEL_ID = "puthisab_alerts";
    private static final String EXTRA_NAV_PATH = "puthisab_nav_path";
    private static final int REQ_POST_NOTIFICATIONS = 1042;

    private static final Set<String> PAYMENT_SCHEMES = new HashSet<>(
        Arrays.asList("upi", "tez", "phonepe", "paytmmp", "bhim")
    );

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        EdgeToEdge.enable(this);
        ensureNotificationChannel();

        if (this.bridge != null && this.bridge.getWebView() != null) {
            this.bridge.getWebView().addJavascriptInterface(
                new NotificationBridge(),
                "PutHisabNotify"
            );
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

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
        String navPath = intent != null ? intent.getStringExtra(EXTRA_NAV_PATH) : null;
        if (
            navPath != null &&
            navPath.startsWith("/") &&
            this.bridge != null &&
            this.bridge.getWebView() != null
        ) {
            String safeQuoted = JSONObject.quote(navPath);
            this.bridge.getWebView().post(() ->
                this.bridge.getWebView().evaluateJavascript(
                    "window.location.assign(" + safeQuoted + ");",
                    null
                )
            );
        }
    }

    private void ensureNotificationChannel() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            NotificationChannel channel = new NotificationChannel(
                NOTIFICATION_CHANNEL_ID,
                "Trip & Payment Alerts",
                NotificationManager.IMPORTANCE_HIGH
            );
            channel.setDescription("New trip expenses, payment confirmations, and invites");
            NotificationManager manager = getSystemService(NotificationManager.class);
            if (manager != null) {
                manager.createNotificationChannel(channel);
            }
        }
    }

    private boolean hasNotificationPermission() {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.TIRAMISU) {
            return true;
        }
        return (
            ContextCompat.checkSelfPermission(
                this,
                Manifest.permission.POST_NOTIFICATIONS
            ) == PackageManager.PERMISSION_GRANTED
        );
    }

    public class NotificationBridge {
        @JavascriptInterface
        public boolean hasPermission() {
            return hasNotificationPermission();
        }

        @JavascriptInterface
        public void requestPermission() {
            if (
                Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU &&
                !hasNotificationPermission()
            ) {
                runOnUiThread(() ->
                    ActivityCompat.requestPermissions(
                        MainActivity.this,
                        new String[] { Manifest.permission.POST_NOTIFICATIONS },
                        REQ_POST_NOTIFICATIONS
                    )
                );
            }
        }

        @JavascriptInterface
        public void notifyAlert(String id, String title, String body, String path) {
            if (!hasNotificationPermission()) {
                return;
            }
            ensureNotificationChannel();
            String safePath = path != null && path.startsWith("/") ? path : "/dashboard";
            Intent tapIntent = new Intent(MainActivity.this, MainActivity.class);
            tapIntent.addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_CLEAR_TOP);
            tapIntent.putExtra(EXTRA_NAV_PATH, safePath);

            int notifId = id != null ? id.hashCode() : (int) System.currentTimeMillis();
            PendingIntent pendingIntent = PendingIntent.getActivity(
                MainActivity.this,
                notifId,
                tapIntent,
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
            );

            NotificationCompat.Builder builder = new NotificationCompat.Builder(
                MainActivity.this,
                NOTIFICATION_CHANNEL_ID
            )
                .setSmallIcon(R.mipmap.ic_launcher)
                .setContentTitle(title != null && !title.isEmpty() ? title : "Put Hisab")
                .setContentText(body != null ? body : "")
                .setStyle(new NotificationCompat.BigTextStyle().bigText(body != null ? body : ""))
                .setPriority(NotificationCompat.PRIORITY_HIGH)
                .setAutoCancel(true)
                .setContentIntent(pendingIntent);

            try {
                NotificationManagerCompat.from(MainActivity.this).notify(notifId, builder.build());
            } catch (SecurityException ignored) {
                // Permission revoked mid-flight
            }
        }
    }
}
