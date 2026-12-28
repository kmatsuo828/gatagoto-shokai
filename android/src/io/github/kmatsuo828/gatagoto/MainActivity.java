package io.github.kmatsuo828.gatagoto;

import android.app.Activity;
import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.view.View;
import android.view.WindowInsets;
import android.view.WindowInsetsController;
import android.webkit.*;
import android.util.AtomicFile;
import java.io.ByteArrayInputStream;
import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;
import java.util.HashMap;
import java.util.Map;

/** アプリに入れた web/ を、アプリ内だけの住所から読みこんで表示する */
public class MainActivity extends Activity {
  private static final String HOST = "appassets.androidplatform.net";
  private WebView web;

  @Override protected void onCreate(Bundle b) {
    super.onCreate(b);
    build();
    if (Build.VERSION.SDK_INT >= 33) getOnBackInvokedDispatcher().registerOnBackInvokedCallback(0, this::back);
  }

  private void build() {
    web = new WebView(this);
    web.setBackgroundColor(0xFF26A9C0);
    web.setOverScrollMode(View.OVER_SCROLL_NEVER);
    WebSettings s = web.getSettings();
    s.setJavaScriptEnabled(true);
    s.setDomStorageEnabled(true);
    s.setMediaPlaybackRequiresUserGesture(false);
    s.setAllowFileAccess(false);
    s.setAllowContentAccess(false);
    s.setTextZoom(100);
    s.setSupportZoom(false);
    web.addJavascriptInterface(new Bridge(), "GTG_APP");
    web.setWebViewClient(new WebViewClient() {
      @Override public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest r) {
        Uri u = r.getUrl();
        return HOST.equals(u.getHost()) ? asset(u.getPath()) : null;
      }
      @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) { return !HOST.equals(r.getUrl().getHost()); }
      @Override public boolean onRenderProcessGone(WebView v, RenderProcessGoneDetail d) { v.destroy(); build(); return true; }
    });
    setContentView(web);
    web.loadUrl("https://" + HOST + "/index.html");
    immersive();
  }

  private WebResourceResponse asset(String path) {
    String p = path == null || path.equals("/") ? "index.html" : path.substring(1);
    String ext = p.substring(p.lastIndexOf('.') + 1), type;
    switch (ext) {
      case "html": type = "text/html"; break;
      case "js": type = "text/javascript"; break;
      case "css": type = "text/css"; break;
      case "png": type = "image/png"; break;
      case "webmanifest": type = "application/manifest+json"; break;
      default: type = "text/plain";
    }
    Map<String, String> h = new HashMap<>();
    h.put("Cache-Control", "no-cache");
    try {
      InputStream in = getAssets().open("web/" + p);
      return new WebResourceResponse(type, type.startsWith("image") ? null : "utf-8", 200, "OK", h, in);
    } catch (IOException e) {
      return new WebResourceResponse("text/plain", "utf-8", 404, "Not Found", h, new ByteArrayInputStream(new byte[0]));
    }
  }

  private final class Bridge {
    private AtomicFile file() { return new AtomicFile(new File(getFilesDir(), "save.json")); }
    /** とちゅうの記録を、その場で端末に書ききる（書いている間に閉じても前の記録が残る） */
    @JavascriptInterface public synchronized void saveGame(String json) {
      AtomicFile f = file(); FileOutputStream o = null;
      try { o = f.startWrite(); o.write(json.getBytes(StandardCharsets.UTF_8)); f.finishWrite(o); } catch (IOException e) { if (o != null) f.failWrite(o); }
    }
    @JavascriptInterface public synchronized String loadGame() {
      try { return new String(file().readFully(), StandardCharsets.UTF_8); } catch (IOException e) { return ""; }
    }

    /** 部屋コードのさそい文を、LINEなどへ送る画面をひらく */
    @JavascriptInterface public void share(String text) {
      Intent i = new Intent(Intent.ACTION_SEND).setType("text/plain").putExtra(Intent.EXTRA_TEXT, text);
      runOnUiThread(() -> startActivity(Intent.createChooser(i, null)));
    }
  }

  private void back() {
    web.evaluateJavascript("window.gameBack ? window.gameBack() : false", r -> { if (!"true".equals(r)) moveTaskToBack(true); });
  }
  @SuppressWarnings("deprecation") @Override public void onBackPressed() { back(); }

  @SuppressWarnings("deprecation") private void immersive() {
    if (Build.VERSION.SDK_INT >= 30) {
      getWindow().setDecorFitsSystemWindows(false);
      WindowInsetsController c = getWindow().getDecorView().getWindowInsetsController();
      if (c != null) { c.hide(WindowInsets.Type.systemBars()); c.setSystemBarsBehavior(WindowInsetsController.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE); }
    } else getWindow().getDecorView().setSystemUiVisibility(View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY | View.SYSTEM_UI_FLAG_FULLSCREEN | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION | View.SYSTEM_UI_FLAG_LAYOUT_STABLE | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION);
  }
  @Override public void onWindowFocusChanged(boolean f) { super.onWindowFocusChanged(f); if (f) immersive(); }
  @Override protected void onPause() { super.onPause(); web.onPause(); web.pauseTimers(); }
  @Override protected void onResume() { super.onResume(); web.resumeTimers(); web.onResume(); }
  @Override protected void onDestroy() { web.destroy(); super.onDestroy(); }
}
