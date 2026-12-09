package com.serpentarena.game.ui

import androidx.compose.foundation.layout.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import com.serpentarena.game.BuildConfig
import com.serpentarena.game.HotspotServer

@Composable
fun NativeSettingsDialog(
    serverRunning: Boolean,
    localIps: List<String>,
    onToggleServer: () -> Unit,
    onDismiss: () -> Unit
) {
    AlertDialog(
        onDismissRequest = onDismiss,
        containerColor = Color(0xFF0E172A),
        titleContentColor = Color(0xFF00E5FF),
        textContentColor = Color(0xFFDDE7F6),
        title = {
            Text(
                text = "Native Engine Settings",
                fontWeight = FontWeight.Bold
            )
        },
        text = {
            Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                Text("Version: ${BuildConfig.VERSION_NAME} (code ${BuildConfig.VERSION_CODE})")
                Text("WebSocket Port: ${HotspotServer.DEFAULT_PORT}")
                Text("Hotspot Server: ${if (serverRunning) "ACTIVE" else "STOPPED"}")
                Text("Local IPs: ${if (localIps.isEmpty()) "None" else localIps.joinToString(", ")}")
                Spacer(modifier = Modifier.height(6.dp))
                OutlinedButton(onClick = onToggleServer, modifier = Modifier.fillMaxWidth()) {
                    Text(if (serverRunning) "Stop Hotspot Server" else "Start Hotspot Server")
                }
            }
        },
        confirmButton = {
            TextButton(onClick = onDismiss) {
                Text("Close", color = Color(0xFF00E5FF))
            }
        }
    )
}
