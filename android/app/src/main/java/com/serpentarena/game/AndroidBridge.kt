package com.serpentarena.game

import android.content.ClipData
import android.content.ClipboardManager
import android.content.ContentValues
import android.content.Context
import android.net.wifi.WifiManager
import android.os.Build
import android.os.Environment
import android.provider.MediaStore
import android.webkit.JavascriptInterface
import org.json.JSONArray
import java.io.File
import java.net.InetSocketAddress
import java.net.Socket

class AndroidBridge(
    private val context: Context,
    private val hotspotServer: HotspotServer,
    private val onOpenNativeSettings: () -> Unit
) {
    private val prefs = context.getSharedPreferences("serpent_arena_prefs", Context.MODE_PRIVATE)

    @JavascriptInterface
    fun savePref(key: String, value: String) {
        prefs.edit().putString(key, value).apply()
    }

    @JavascriptInterface
    fun loadPref(key: String): String {
        return prefs.getString(key, "") ?: ""
    }

    @JavascriptInterface
    fun copyToClipboard(text: String) {
        val cm = context.getSystemService(Context.CLIPBOARD_SERVICE) as ClipboardManager
        cm.setPrimaryClip(ClipData.newPlainText("SerpentArena", text))
    }

    @JavascriptInterface
    fun saveFileToDownloads(filename: String, content: String): Boolean {
        return try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                val values = ContentValues().apply {
                    put(MediaStore.Downloads.DISPLAY_NAME, filename)
                    put(MediaStore.Downloads.MIME_TYPE, "application/octet-stream")
                    put(MediaStore.Downloads.RELATIVE_PATH, Environment.DIRECTORY_DOWNLOADS)
                }
                val uri = context.contentResolver.insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, values)
                    ?: return false
                context.contentResolver.openOutputStream(uri)?.use { it.write(content.toByteArray()) }
            } else {
                val dir = Environment.getExternalStoragePublicDirectory(Environment.DIRECTORY_DOWNLOADS)
                File(dir, filename).writeText(content)
            }
            true
        } catch (_: Exception) {
            false
        }
    }

    @JavascriptInterface
    fun startHotspotServer(port: Int): String {
        if (hotspotServer.isRunning()) return "ALREADY_RUNNING"
        return if (hotspotServer.start()) "OK" else "ERROR"
    }

    @JavascriptInterface
    fun stopHotspotServer() {
        hotspotServer.stop()
    }

    @JavascriptInterface
    fun getServerStatus(): Boolean {
        return hotspotServer.isRunning()
    }

    @JavascriptInterface
    fun getLocalIpAddresses(): String {
        val arr = JSONArray()
        HotspotServer.getLocalIpv4Addresses().forEach { arr.put(it) }
        return arr.toString()
    }

    @JavascriptInterface
    fun discoverLanServers(port: Int): String {
        val candidates = linkedSetOf("192.168.43.1", "192.168.49.1", "192.168.137.1")
        try {
            val wm = context.applicationContext.getSystemService(Context.WIFI_SERVICE) as? WifiManager
            @Suppress("DEPRECATION")
            val gatewayInt = wm?.dhcpInfo?.gateway ?: 0
            if (gatewayInt != 0) {
                val gw = String.format(
                    "%d.%d.%d.%d",
                    gatewayInt and 0xff,
                    (gatewayInt shr 8) and 0xff,
                    (gatewayInt shr 16) and 0xff,
                    (gatewayInt shr 24) and 0xff
                )
                candidates.add(gw)
            }
        } catch (_: Exception) {}

        val found = JSONArray()
        for (ip in candidates) {
            try {
                Socket().use { sock ->
                    sock.connect(InetSocketAddress(ip, port), 350)
                    found.put(ip)
                }
            } catch (_: Exception) {}
        }
        return found.toString()
    }

    @JavascriptInterface
    fun openNativeSettings() {
        onOpenNativeSettings()
    }
}
