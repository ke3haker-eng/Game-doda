package com.serpentarena.game

import android.Manifest
import android.annotation.SuppressLint
import android.content.Context
import android.content.pm.PackageManager
import android.os.Build
import android.os.Bundle
import android.view.View
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.viewinterop.AndroidView
import androidx.core.content.ContextCompat
import androidx.core.view.WindowCompat
import androidx.core.view.WindowInsetsCompat
import androidx.core.view.WindowInsetsControllerCompat
import androidx.webkit.WebViewAssetLoader
import com.serpentarena.game.ui.NativeSettingsDialog
import com.serpentarena.game.ui.OnboardingScreen

class MainActivity : ComponentActivity() {

    private val hotspotServer = HotspotServer(HotspotServer.DEFAULT_PORT)
    private var showNativeSettingsState by mutableStateOf(false)

    private val permissionLauncher = registerForActivityResult(
        ActivityResultContracts.RequestMultiplePermissions()
    ) { _ -> }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        enableImmersiveFullscreen()

        val prefs = getSharedPreferences("serpent_arena_prefs", Context.MODE_PRIVATE)
        val onboarded = prefs.getBoolean("onboarding_done", false)

        setContent {
            var showOnboarding by remember { mutableStateOf(!onboarded) }
            var serverRunning by remember { mutableStateOf(hotspotServer.isRunning()) }

            if (showOnboarding) {
                OnboardingScreen(
                    onContinue = {
                        requestRuntimePermissions()
                        prefs.edit().putBoolean("onboarding_done", true).apply()
                        showOnboarding = false
                    }
                )
            } else {
                GameWebView(
                    modifier = Modifier.fillMaxSize(),
                    onOpenNativeSettings = {
                        serverRunning = hotspotServer.isRunning()
                        showNativeSettingsState = true
                    }
                )
            }

            if (showNativeSettingsState) {
                NativeSettingsDialog(
                    serverRunning = serverRunning,
                    localIps = HotspotServer.getLocalIpv4Addresses(),
                    onToggleServer = {
                        if (hotspotServer.isRunning()) hotspotServer.stop() else hotspotServer.start()
                        serverRunning = hotspotServer.isRunning()
                    },
                    onDismiss = { showNativeSettingsState = false }
                )
            }
        }
    }

    private fun requestRuntimePermissions() {
        val needed = mutableListOf<String>()
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            if (ContextCompat.checkSelfPermission(this, Manifest.permission.NEARBY_WIFI_DEVICES)
                != PackageManager.PERMISSION_GRANTED
            ) {
                needed.add(Manifest.permission.NEARBY_WIFI_DEVICES)
            }
        }
        if (needed.isNotEmpty()) {
            permissionLauncher.launch(needed.toTypedArray())
        }
    }

    private fun enableImmersiveFullscreen() {
        WindowCompat.setDecorFitsSystemWindows(window, false)
        val controller = WindowInsetsControllerCompat(window, window.decorView)
        controller.hide(WindowInsetsCompat.Type.systemBars())
        controller.systemBarsBehavior =
            WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE
    }

    @SuppressLint("SetJavaScriptEnabled")
    @Composable
    private fun GameWebView(
        modifier: Modifier = Modifier,
        onOpenNativeSettings: () -> Unit
    ) {
        val assetLoader = remember {
            WebViewAssetLoader.Builder()
                .addPathHandler("/assets/", WebViewAssetLoader.AssetsPathHandler(this))
                .build()
        }

        AndroidView(
            modifier = modifier,
            factory = { ctx ->
                WebView(ctx).apply {
                    setLayerType(View.LAYER_TYPE_HARDWARE, null)
                    settings.apply {
                        javaScriptEnabled = true
                        domStorageEnabled = true
                        databaseEnabled = true
                        mediaPlaybackRequiresUserGesture = false
                        cacheMode = WebSettings.LOAD_DEFAULT
                        mixedContentMode = WebSettings.MIXED_CONTENT_ALWAYS_ALLOW
                        allowFileAccess = false
                        allowContentAccess = false
                    }
                    addJavascriptInterface(
                        AndroidBridge(ctx, hotspotServer) {
                            runOnUiThread { onOpenNativeSettings() }
                        },
                        "AndroidBridge"
                    )
                    webViewClient = object : WebViewClient() {
                        override fun shouldInterceptRequest(
                            view: WebView?,
                            request: WebResourceRequest
                        ): WebResourceResponse? {
                            return assetLoader.shouldInterceptRequest(request.url)
                        }
                    }
                    loadUrl("https://appassets.androidplatform.net/assets/web/index.html")
                }
            }
        )
    }

    override fun onDestroy() {
        super.onDestroy()
        hotspotServer.stop()
    }
}
