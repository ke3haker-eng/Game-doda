package com.serpentarena.game

import java.io.BufferedInputStream
import java.io.ByteArrayOutputStream
import java.io.InputStream
import java.io.OutputStream
import java.net.DatagramPacket
import java.net.DatagramSocket
import java.net.Inet4Address
import java.net.InetAddress
import java.net.NetworkInterface
import java.net.ServerSocket
import java.net.Socket
import java.security.MessageDigest
import java.util.Base64
import java.util.concurrent.CopyOnWriteArrayList
import java.util.concurrent.atomic.AtomicBoolean

class HotspotServer(private val port: Int = DEFAULT_PORT) {

    companion object {
        const val DEFAULT_PORT = 8765
        const val DISCOVERY_PORT = 8766
        private const val WS_GUID = "258EAFA5-E914-47DA-95CA-C5AB0DC85B11"
        private const val DISCOVER_REQ = "SERPENT_DISCOVER"

        fun getLocalIpv4Addresses(): List<String> {
            val result = mutableListOf<String>()
            try {
                val interfaces = NetworkInterface.getNetworkInterfaces() ?: return result
                for (intf in interfaces) {
                    if (!intf.isUp || intf.isLoopback) continue
                    for (addr in intf.inetAddresses) {
                        if (addr is Inet4Address && !addr.isLoopbackAddress) {
                            addr.hostAddress?.let { result.add(it) }
                        }
                    }
                }
            } catch (_: Exception) {}
            return result
        }
    }

    private val running = AtomicBoolean(false)
    private var serverSocket: ServerSocket? = null
    private var udpSocket: DatagramSocket? = null
    private var hostDisplayName: String = "Host"
    private val clients = CopyOnWriteArrayList<ClientSession>()

    fun isRunning(): Boolean = running.get()

    fun setHostName(name: String) {
        if (name.isNotBlank()) hostDisplayName = name.take(18)
    }

    fun start(hostName: String = "Host"): Boolean {
        setHostName(hostName)
        if (running.get()) return true
        return try {
            serverSocket = ServerSocket(port)
            running.set(true)

            // WebSocket Accept Thread
            Thread({
                while (running.get()) {
                    try {
                        val socket = serverSocket?.accept() ?: break
                        socket.tcpNoDelay = true
                        val session = ClientSession(socket)
                        clients.add(session)
                        Thread({ handleClient(session) }, "WS-Client").start()
                    } catch (_: Exception) {
                        if (!running.get()) break
                    }
                }
            }, "HotspotServer-Accept").start()

            // UDP Discovery Responder Thread (Zero-IP Auto Discovery)
            Thread({ runUdpDiscoveryResponder() }, "HotspotServer-UDP").start()
            true
        } catch (_: Exception) {
            running.set(false)
            false
        }
    }

    private fun runUdpDiscoveryResponder() {
        try {
            val sock = DatagramSocket(DISCOVERY_PORT)
            sock.broadcast = true
            udpSocket = sock
            val buf = ByteArray(256)
            while (running.get()) {
                val packet = DatagramPacket(buf, buf.size)
                sock.receive(packet)
                val msg = String(packet.data, 0, packet.length, Charsets.UTF_8).trim()
                if (msg == DISCOVER_REQ) {
                    val reply = "SERPENT_HOST|$hostDisplayName|$port|${clients.size}".toByteArray(Charsets.UTF_8)
                    val respPacket = DatagramPacket(reply, reply.size, packet.address, packet.port)
                    sock.send(respPacket)
                }
            }
        } catch (_: Exception) {
        } finally {
            try { udpSocket?.close() } catch (_: Exception) {}
            udpSocket = null
        }
    }

    fun stop() {
        running.set(false)
        try { serverSocket?.close() } catch (_: Exception) {}
        serverSocket = null
        try { udpSocket?.close() } catch (_: Exception) {}
        udpSocket = null
        clients.forEach { it.close() }
        clients.clear()
    }

    private fun handleClient(session: ClientSession) {
        try {
            val input = BufferedInputStream(session.socket.getInputStream())
            val output = session.socket.getOutputStream()

            if (!performHandshake(input, output)) {
                session.close()
                clients.remove(session)
                return
            }

            while (running.get() && !session.socket.isClosed) {
                val frame = readFrame(input) ?: break
                when (frame.opcode) {
                    0x8 -> break
                    0x9 -> writeFrame(output, 0xA, frame.payload)
                    0x1 -> {
                        val text = frame.payload.toString(Charsets.UTF_8)
                        broadcast(text, exclude = session)
                    }
                }
            }
        } catch (_: Exception) {
        } finally {
            session.close()
            clients.remove(session)
        }
    }

    private fun broadcast(message: String, exclude: ClientSession) {
        val bytes = message.toByteArray(Charsets.UTF_8)
        for (client in clients) {
            if (client === exclude) continue
            try {
                synchronized(client.writeLock) {
                    writeFrame(client.socket.getOutputStream(), 0x1, bytes)
                }
            } catch (_: Exception) {
                client.close()
                clients.remove(client)
            }
        }
    }

    private fun performHandshake(input: InputStream, output: OutputStream): Boolean {
        val headerBytes = ByteArrayOutputStream()
        var prev = 0
        var b: Int
        var crlfCount = 0
        while (true) {
            b = input.read()
            if (b == -1) return false
            headerBytes.write(b)
            if (prev == '\r'.code && b == '\n'.code) {
                crlfCount++
                if (crlfCount == 2) break
            } else if (b != '\r'.code) {
                crlfCount = 0
            }
            prev = b
            if (headerBytes.size() > 8192) return false
        }

        val headers = headerBytes.toString(Charsets.UTF_8.name())
        val keyLine = headers.lines().firstOrNull {
            it.startsWith("Sec-WebSocket-Key:", ignoreCase = true)
        } ?: return false

        val clientKey = keyLine.substringAfter(":").trim()
        val sha1 = MessageDigest.getInstance("SHA-1")
            .digest((clientKey + WS_GUID).toByteArray(Charsets.UTF_8))
        val acceptKey = Base64.getEncoder().encodeToString(sha1)

        val response = (
            "HTTP/1.1 101 Switching Protocols\r\n" +
            "Upgrade: websocket\r\n" +
            "Connection: Upgrade\r\n" +
            "Sec-WebSocket-Accept: $acceptKey\r\n\r\n"
        ).toByteArray(Charsets.UTF_8)
        output.write(response)
        output.flush()
        return true
    }

    private fun readFrame(input: InputStream): WsFrame? {
        val b0 = input.read()
        if (b0 == -1) return null
        val b1 = input.read()
        if (b1 == -1) return null

        val opcode = b0 and 0x0F
        val masked = (b1 and 0x80) != 0
        var len = (b1 and 0x7F).toLong()

        if (len == 126L) {
            val hi = input.read()
            val lo = input.read()
            if (hi == -1 || lo == -1) return null
            len = ((hi shl 8) or lo).toLong()
        } else if (len == 127L) {
            len = 0
            for (i in 0 until 8) {
                val next = input.read()
                if (next == -1) return null
                len = (len shl 8) or next.toLong()
            }
        }

        if (len > 1_048_576L) return null

        val maskKey = ByteArray(4)
        if (masked) {
            if (!readExact(input, maskKey, 4)) return null
        }

        val payload = ByteArray(len.toInt())
        if (!readExact(input, payload, payload.size)) return null

        if (masked) {
            for (i in payload.indices) {
                payload[i] = (payload[i].toInt() xor maskKey[i % 4].toInt()).toByte()
            }
        }
        return WsFrame(opcode, payload)
    }

    private fun readExact(input: InputStream, buf: ByteArray, length: Int): Boolean {
        var offset = 0
        while (offset < length) {
            val read = input.read(buf, offset, length - offset)
            if (read == -1) return false
            offset += read
        }
        return true
    }

    private fun writeFrame(output: OutputStream, opcode: Int, payload: ByteArray) {
        val out = ByteArrayOutputStream()
        out.write(0x80 or (opcode and 0x0F))
        val len = payload.size
        when {
            len <= 125 -> out.write(len)
            len <= 65535 -> {
                out.write(126)
                out.write((len shr 8) and 0xFF)
                out.write(len and 0xFF)
            }
            else -> {
                out.write(127)
                for (i in 7 downTo 0) {
                    out.write(((len.toLong() shr (i * 8)) and 0xFF).toInt())
                }
            }
        }
        out.write(payload)
        output.write(out.toByteArray())
        output.flush()
    }

    private data class WsFrame(val opcode: Int, val payload: ByteArray)

    private class ClientSession(val socket: Socket) {
        val writeLock = Any()
        fun close() {
            try { socket.close() } catch (_: Exception) {}
        }
    }
}
