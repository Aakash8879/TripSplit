package com.puthisab.app;

import android.Manifest;
import android.app.DownloadManager;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.ActivityNotFoundException;
import android.content.BroadcastReceiver;
import android.content.ContentResolver;
import android.content.ContentValues;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.content.pm.PackageInfo;
import android.content.pm.PackageManager;
import android.database.Cursor;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Environment;
import android.os.Handler;
import android.os.Looper;
import android.provider.MediaStore;
import android.provider.Settings;
import android.util.Base64;
import android.view.ViewGroup;
import android.view.ViewParent;
import android.webkit.JavascriptInterface;
import android.webkit.WebResourceRequest;
import android.webkit.WebView;
import android.widget.Toast;
import androidx.activity.EdgeToEdge;
import androidx.activity.OnBackPressedCallback;
import androidx.core.app.ActivityCompat;
import androidx.core.app.NotificationCompat;
import androidx.core.app.NotificationManagerCompat;
import androidx.core.content.ContextCompat;
import androidx.core.content.FileProvider;
import androidx.core.content.pm.PackageInfoCompat;
import com.getcapacitor.BridgeActivity;
import com.getcapacitor.BridgeWebViewClient;
import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.OutputStream;
import java.util.Arrays;
import java.util.HashSet;
import java.util.Set;
import org.json.JSONObject;

public class MainActivity extends BridgeActivity {

    private static final String NOTIFICATION_CHANNEL_ID = "puthisab_alerts";
    private static final String EXTRA_NAV_PATH = "puthisab_nav_path";
    private static final int REQ_POST_NOTIFICATIONS = 1042;
    private static final int MAX_EXPORT_BYTES = 20 * 1024 * 1024;
    // Updates are only ever downloaded from this repo's GitHub Releases
    private static final String UPDATE_URL_PREFIX =
        "https://github.com/Aakash8879/TripSplit/releases/download/";
    private static final String UPDATE_FILE_NAME = "PutHisab-update.apk";
    private static final String APK_MIME = "application/vnd.android.package-archive";

    private volatile long updateDownloadId = -1;
    private WebView launchOverlay;
    private boolean mainPageReady = false;
    private boolean minAnimElapsed = false;
    private boolean launchDismissed = false;
    private final Handler mainHandler = new Handler(Looper.getMainLooper());

    private final BroadcastReceiver updateDownloadReceiver = new BroadcastReceiver() {
        @Override
        public void onReceive(Context context, Intent intent) {
            long id = intent.getLongExtra(DownloadManager.EXTRA_DOWNLOAD_ID, -1);
            if (id == -1 || id != updateDownloadId) {
                return;
            }
            updateDownloadId = -1;
            if (updateDownloadSucceeded(id)) {
                notifyUpdateStatus("ready");
                openUpdateInstaller();
            } else {
                notifyUpdateStatus("failed");
            }
        }
    };
    // Asks the page to close its top sheet; true when it did
    private static final String CLOSE_SHEET_JS =
        "(function(){try{return !!(window.__putHisabBack&&window.__putHisabBack());}catch(e){return false;}})()";

    private static final Set<String> PAYMENT_SCHEMES = new HashSet<>(
        Arrays.asList("upi", "tez", "phonepe", "paytmmp", "bhim")
    );

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        EdgeToEdge.enable(this);
        attachLaunchOverlay();
        ensureNotificationChannel();
        registerBackHandler();
        ContextCompat.registerReceiver(
            this,
            updateDownloadReceiver,
            new IntentFilter(DownloadManager.ACTION_DOWNLOAD_COMPLETE),
            ContextCompat.RECEIVER_EXPORTED
        );

        if (this.bridge != null && this.bridge.getWebView() != null) {
            this.bridge.getWebView().addJavascriptInterface(
                new NotificationBridge(),
                "PutHisabNotify"
            );
            this.bridge.getWebView().addJavascriptInterface(
                new FileBridge(),
                "PutHisabFiles"
            );
            this.bridge.getWebView().addJavascriptInterface(
                new AppUpdateBridge(),
                "PutHisabApp"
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

                @Override
                public void onPageFinished(WebView view, String url) {
                    super.onPageFinished(view, url);
                    mainPageReady = true;
                    maybeDismissLaunchOverlay();
                }
            });
        }
    }

    private void attachLaunchOverlay() {
        ViewGroup root = findViewById(android.R.id.content);
        if (root == null) {
            return;
        }
        WebView overlay = new WebView(this);
        overlay.setBackgroundColor(Color.parseColor("#046A4A"));
        overlay.setVerticalScrollBarEnabled(false);
        overlay.setHorizontalScrollBarEnabled(false);
        overlay.getSettings().setJavaScriptEnabled(false);
        overlay.setOnClickListener(v -> {
            if (mainPageReady) {
                dismissLaunchOverlayNow();
            }
        });
        overlay.loadUrl("file:///android_asset/public/launch.html");

        root.addView(
            overlay,
            new ViewGroup.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.MATCH_PARENT
            )
        );
        this.launchOverlay = overlay;

        mainHandler.postDelayed(() -> {
            minAnimElapsed = true;
            maybeDismissLaunchOverlay();
        }, 1600L);
        mainHandler.postDelayed(this::dismissLaunchOverlayNow, 6500L);
    }

    private void maybeDismissLaunchOverlay() {
        if (mainPageReady && minAnimElapsed) {
            dismissLaunchOverlayNow();
        }
    }

    private void dismissLaunchOverlayNow() {
        if (launchDismissed) {
            return;
        }
        launchDismissed = true;
        final WebView overlay = this.launchOverlay;
        if (overlay == null) {
            return;
        }
        overlay.animate()
            .alpha(0f)
            .setDuration(280L)
            .withEndAction(() -> {
                ViewParent parent = overlay.getParent();
                if (parent instanceof ViewGroup) {
                    ((ViewGroup) parent).removeView(overlay);
                }
                overlay.destroy();
                if (this.launchOverlay == overlay) {
                    this.launchOverlay = null;
                }
            })
            .start();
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

    @Override
    public void onDestroy() {
        mainHandler.removeCallbacksAndMessages(null);
        if (this.launchOverlay != null) {
            this.launchOverlay.destroy();
            this.launchOverlay = null;
        }
        try {
            unregisterReceiver(updateDownloadReceiver);
        } catch (IllegalArgumentException ignored) {
            // Was never registered
        }
        super.onDestroy();
    }

    private File updateFile() {
        File dir = getExternalFilesDir(Environment.DIRECTORY_DOWNLOADS);
        return dir != null ? new File(dir, UPDATE_FILE_NAME) : null;
    }

    private boolean updateDownloadSucceeded(long id) {
        DownloadManager manager = (DownloadManager) getSystemService(Context.DOWNLOAD_SERVICE);
        if (manager == null) {
            return false;
        }
        try (Cursor cursor = manager.query(new DownloadManager.Query().setFilterById(id))) {
            if (cursor == null || !cursor.moveToFirst()) {
                return false;
            }
            int column = cursor.getColumnIndex(DownloadManager.COLUMN_STATUS);
            return column >= 0 && cursor.getInt(column) == DownloadManager.STATUS_SUCCESSFUL;
        }
    }

    /** Opens Android's install screen; the person taps Update to finish. */
    private void openUpdateInstaller() {
        File file = updateFile();
        if (file == null || !file.isFile()) {
            notifyUpdateStatus("failed");
            return;
        }
        Uri uri = FileProvider.getUriForFile(this, getPackageName() + ".fileprovider", file);
        Intent install = new Intent(Intent.ACTION_VIEW);
        install.setDataAndType(uri, APK_MIME);
        install.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_ACTIVITY_NEW_TASK);
        try {
            startActivity(install);
        } catch (ActivityNotFoundException e) {
            notifyUpdateStatus("failed");
        }
    }

    /** Tells the page how the update download went: ready or failed. */
    private void notifyUpdateStatus(String status) {
        if (this.bridge == null || this.bridge.getWebView() == null) {
            return;
        }
        String js = "window.__putHisabUpdate&&window.__putHisabUpdate(" + JSONObject.quote(status) + ")";
        this.bridge.getWebView().post(() -> this.bridge.getWebView().evaluateJavascript(js, null));
    }

    public class AppUpdateBridge {
        @JavascriptInterface
        public int getVersionCode() {
            try {
                PackageInfo info = getPackageManager().getPackageInfo(getPackageName(), 0);
                return (int) PackageInfoCompat.getLongVersionCode(info);
            } catch (PackageManager.NameNotFoundException e) {
                return 0;
            }
        }

        @JavascriptInterface
        public String getVersionName() {
            try {
                PackageInfo info = getPackageManager().getPackageInfo(getPackageName(), 0);
                return info.versionName != null ? info.versionName : "";
            } catch (PackageManager.NameNotFoundException e) {
                return "";
            }
        }

        /**
         * Downloads the APK and opens the installer when it finishes.
         * Returns downloading, permission (allow installs first), invalid or failed.
         */
        @JavascriptInterface
        public String installUpdate(String url) {
            if (
                url == null ||
                !url.startsWith(UPDATE_URL_PREFIX) ||
                !url.endsWith(".apk") ||
                url.contains("..")
            ) {
                return "invalid";
            }
            if (!getPackageManager().canRequestPackageInstalls()) {
                runOnUiThread(() -> {
                    try {
                        startActivity(new Intent(
                            Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES,
                            Uri.parse("package:" + getPackageName())
                        ));
                    } catch (ActivityNotFoundException ignored) {
                        // Very old or locked-down phones; the page offers a link instead
                    }
                });
                return "permission";
            }
            if (updateDownloadId != -1) {
                return "downloading";
            }
            DownloadManager manager = (DownloadManager) getSystemService(Context.DOWNLOAD_SERVICE);
            File target = updateFile();
            if (manager == null || target == null) {
                return "failed";
            }
            if (target.exists() && !target.delete()) {
                return "failed";
            }
            DownloadManager.Request request = new DownloadManager.Request(Uri.parse(url))
                .setTitle("Put Hisab update")
                .setDescription("Downloading the new version")
                .setMimeType(APK_MIME)
                .setNotificationVisibility(DownloadManager.Request.VISIBILITY_VISIBLE_NOTIFY_COMPLETED)
                .setDestinationInExternalFilesDir(
                    MainActivity.this,
                    Environment.DIRECTORY_DOWNLOADS,
                    UPDATE_FILE_NAME
                );
            try {
                updateDownloadId = manager.enqueue(request);
            } catch (IllegalArgumentException | SecurityException e) {
                return "failed";
            }
            return "downloading";
        }
    }

    /**
     * Back closes an open sheet first, then goes back a page, and only leaves
     * the app from the first page.
     */
    private void registerBackHandler() {
        getOnBackPressedDispatcher().addCallback(this, new OnBackPressedCallback(true) {
            @Override
            public void handleOnBackPressed() {
                WebView webView = bridge != null ? bridge.getWebView() : null;
                if (webView == null) {
                    runDefaultBack(this);
                    return;
                }
                webView.evaluateJavascript(CLOSE_SHEET_JS, value -> {
                    if ("true".equals(value)) {
                        return;
                    }
                    if (webView.canGoBack()) {
                        webView.goBack();
                    } else {
                        runDefaultBack(this);
                    }
                });
            }
        });
    }

    private void runDefaultBack(OnBackPressedCallback callback) {
        callback.setEnabled(false);
        getOnBackPressedDispatcher().onBackPressed();
        callback.setEnabled(true);
    }

    /** Keeps letters, numbers, spaces and . _ ( ) - so the name can't leave the folder. */
    private static String safePdfName(String fileName) {
        String name = fileName == null ? "" : fileName.replaceAll("[^\\p{L}\\p{N} ._()-]", "_").trim();
        if (name.isEmpty() || name.startsWith(".")) {
            name = "hisab" + name;
        }
        if (!name.toLowerCase().endsWith(".pdf")) {
            name = name + ".pdf";
        }
        if (name.length() > 100) {
            name = name.substring(0, 96) + ".pdf";
        }
        return name;
    }

    private File writeToCache(String name, byte[] bytes) throws IOException {
        File dir = new File(getCacheDir(), "exports");
        if (!dir.isDirectory() && !dir.mkdirs()) {
            throw new IOException("Could not create the exports folder");
        }
        File file = new File(dir, name);
        try (FileOutputStream out = new FileOutputStream(file)) {
            out.write(bytes);
        }
        return file;
    }

    /** Android 10+ can add files to Downloads without a storage permission. */
    private boolean saveToDownloads(String name, byte[] bytes) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.Q) {
            return false;
        }
        ContentResolver resolver = getContentResolver();
        ContentValues values = new ContentValues();
        values.put(MediaStore.MediaColumns.DISPLAY_NAME, name);
        values.put(MediaStore.MediaColumns.MIME_TYPE, "application/pdf");
        values.put(MediaStore.MediaColumns.RELATIVE_PATH, Environment.DIRECTORY_DOWNLOADS);
        values.put(MediaStore.MediaColumns.IS_PENDING, 1);
        Uri uri = resolver.insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, values);
        if (uri == null) {
            return false;
        }
        try (OutputStream out = resolver.openOutputStream(uri)) {
            if (out == null) {
                throw new IOException("No output stream");
            }
            out.write(bytes);
        } catch (IOException | SecurityException e) {
            resolver.delete(uri, null, null);
            return false;
        }
        values.clear();
        values.put(MediaStore.MediaColumns.IS_PENDING, 0);
        resolver.update(uri, values, null, null);
        return true;
    }

    private void openPdf(Uri uri) {
        Intent view = new Intent(Intent.ACTION_VIEW);
        view.setDataAndType(uri, "application/pdf");
        view.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
        try {
            startActivity(view);
        } catch (ActivityNotFoundException e) {
            // No PDF viewer; the file is still in Downloads
        }
    }

    public class FileBridge {
        @JavascriptInterface
        public boolean savePdf(String base64, String fileName) {
            if (base64 == null || base64.isEmpty()) {
                return false;
            }
            byte[] bytes;
            try {
                bytes = Base64.decode(base64, Base64.DEFAULT);
            } catch (IllegalArgumentException e) {
                return false;
            }
            if (bytes.length == 0 || bytes.length > MAX_EXPORT_BYTES) {
                return false;
            }
            String name = safePdfName(fileName);
            Uri viewUri;
            try {
                File file = writeToCache(name, bytes);
                viewUri = FileProvider.getUriForFile(
                    MainActivity.this,
                    getPackageName() + ".fileprovider",
                    file
                );
            } catch (IOException | IllegalArgumentException e) {
                return false;
            }
            final Uri openUri = viewUri;
            final boolean saved = saveToDownloads(name, bytes);
            runOnUiThread(() -> {
                Toast.makeText(
                    MainActivity.this,
                    saved ? "Saved to Downloads" : "PDF ready",
                    Toast.LENGTH_SHORT
                ).show();
                openPdf(openUri);
            });
            return true;
        }

        @JavascriptInterface
        public boolean shareText(String text) {
            if (text == null || text.isEmpty()) {
                return false;
            }
            Intent send = new Intent(Intent.ACTION_SEND);
            send.setType("text/plain");
            send.putExtra(Intent.EXTRA_TEXT, text);
            runOnUiThread(() -> {
                try {
                    startActivity(Intent.createChooser(send, "Share hisab"));
                } catch (ActivityNotFoundException e) {
                    Toast.makeText(MainActivity.this, "No app to share with.", Toast.LENGTH_SHORT).show();
                }
            });
            return true;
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
