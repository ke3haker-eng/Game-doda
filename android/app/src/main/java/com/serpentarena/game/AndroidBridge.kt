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
import org.json.JSONObject
import java.io.File
import java.net.DatagramPacket
import java.net.DatagramSocket
import java.net.InetAddress
import java.net.InetSocketAddress
import java.net.NetworkInterface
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
    fun startHotspotServer(port: Int, hostName: String): String {
        if (hotspotServer.isRunning()) {
            hotspotServer.setHostName(hostName)
            return "ALREADY_RUNNING"
        }
        return if (hotspotServer.start(hostName)) "OK" else "ERROR"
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
        val foundMap = linkedMapOf<String, JSONObject>()

        // 1. Fast UDP Broadcast Discovery (works on same Wi-Fi router AND Hotspot!)
        try {
            val wm = context.applicationContext.getSystemService(Context.WIFI_SERVICE) as? WifiManager
            val lock = wm?.createMulticastLock("SerpentDiscovery")
            lock?.setReferenceCounted(true)
            lock?.acquire()
            try {
                DatagramSocket().use { sock ->
                    sock.broadcast = true
                    sock.soTimeout = 450
                    val req = "SERPENT_DISCOVER".toByteArray(Charsets.UTF_8)

                    val targets = mutableSetOf("255.255.255.255", "192.168.43.255", "192.168.49.255")
                    try {
                        val intfs = NetworkInterface.getNetworkInterfaces()
                        for (intf in intfs) {
                            if (!intf.isUp || intf.isLoopback) continue
                            for (ia in intf.interfaceAddresses) {
                                ia.broadcast?.hostAddress?.let { targets.add(it) }
                            }
                        }
                    } catch (_: Exception) {}

                    for (bcast in targets) {
                        try {
                            val addr = InetAddress.getByName(bcast)
                            sock.send(DatagramPacket(req, req.size, addr, HotspotServer.DISCOVERY_PORT))
                        } catch (_: Exception) {}
                    }

                    val deadline = System.currentTimeMillis() + 650
                    val buf = ByteArray(256)
                    while (System.currentTimeMillis() < deadline) {
                        try {
                            val pkt = DatagramPacket(buf, buf.size)
                            sock.receive(pkt)
                            val resp = String(pkt.data, 0, pkt.length, Charsets.UTF_8).trim()
                            if (resp.startsWith("SERPENT_HOST|")) {
                                val parts = resp.split("|")
                                val ip = pkt.address.hostAddress ?: continue
                                val obj = JSONObject().apply {
                                    put("ip", ip)
                                    put("name", parts.getOrNull(1) ?: "Host")
                                    put("port", parts.getOrNull(2)?.toIntOrNull() ?: port)
                                    put("players", parts.getOrNull(3)?.toIntOrNull() ?: 1)
                                }
                                foundMap[ip] = obj
                            }
                        } catch (_: Exception) {
                            break
                        }
                    }
                }
            } finally {
                try { lock?.release() } catch (_: Exception) {}
            }
        } catch (_: Exception) {}

        // 2. Fallback TCP probe on Hotspot & Gateway IPs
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

        for (ip in candidates) {
            if (foundMap.containsKey(ip)) continue
            try {
                Socket().use { sock ->
                    sock.connect(InetSocketAddress(ip, port), 260)
                    foundMap[ip] = JSONObject().apply {
                        put("ip", ip)
                        put("name", "Arena Room")
                        put("port", port)
                        put("players", 1)
                    }
                }
            } catch (_: Exception) {}
        }

        val arr = JSONArray()
        foundMap.values.forEach { arr.put(it) }
        return arr.toString()
    }

    @JavascriptInterface
    fun openNativeSettings() {
        onOpenNativeSettings()
    }
}
