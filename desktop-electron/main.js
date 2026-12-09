const { app, BrowserWindow, ipcMain } = require('electron');
const path = require('path');
const http = require('http');
const crypto = require('crypto');

let mainWindow = null;
let lanServer = null;
const wsClients = new Set();

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1280,
    height: 760,
    backgroundColor: '#070b14',
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false
    }
  });
  mainWindow.loadFile(path.join(__dirname, 'web', 'index.html'));
}

// Pure Node.js RFC 6455 WebSocket relay server for Desktop LAN Hosting
function startLanServer(port = 8765) {
  if (lanServer) return true;
  lanServer = http.createServer();
  lanServer.on('upgrade', (req, socket) => {
    const key = req.headers['sec-websocket-key'];
    if (!key) return socket.destroy();
    const accept = crypto
      .createHash('sha1')
      .update(key + '258EAFA5-E914-47DA-95CA-C5AB0DC85B11')
      .digest('base64');

    socket.write(
      'HTTP/1.1 101 Switching Protocols\r\n' +
      'Upgrade: websocket\r\n' +
      'Connection: Upgrade\r\n' +
      `Sec-WebSocket-Accept: ${accept}\r\n\r\n`
    );

    wsClients.add(socket);
    let buffer = Buffer.alloc(0);

    socket.on('data', (chunk) => {
      buffer = Buffer.concat([buffer, chunk]);
      while (buffer.length >= 2) {
        const b0 = buffer[0];
        const b1 = buffer[1];
        const opcode = b0 & 0x0f;
        const masked = (b1 & 0x80) !== 0;
        let len = b1 & 0x7f;
        let offset = 2;

        if (len === 126) {
          if (buffer.length < 4) return;
          len = buffer.readUInt16BE(2);
          offset = 4;
        } else if (len === 127) {
          if (buffer.length < 10) return;
          len = Number(buffer.readBigUInt64BE(2));
          offset = 10;
        }

        const maskLen = masked ? 4 : 0;
        if (buffer.length < offset + maskLen + len) return;

        const mask = masked ? buffer.subarray(offset, offset + 4) : null;
        offset += maskLen;
        const payload = Buffer.from(buffer.subarray(offset, offset + len));
        buffer = buffer.subarray(offset + len);

        if (masked && mask) {
          for (let i = 0; i < payload.length; i++) {
            payload[i] ^= mask[i % 4];
          }
        }

        if (opcode === 0x8) {
          socket.end();
          return;
        }
        if (opcode === 0x1) {
          broadcastWs(payload, socket);
        }
      }
    });

    socket.on('close', () => wsClients.delete(socket));
    socket.on('error', () => wsClients.delete(socket));
  });

  lanServer.listen(port, '0.0.0.0');
  return true;
}

function broadcastWs(payload, sender) {
  const len = payload.length;
  let header;
  if (len <= 125) {
    header = Buffer.from([0x81, len]);
  } else if (len <= 65535) {
    header = Buffer.alloc(4);
    header[0] = 0x81;
    header[1] = 126;
    header.writeUInt16BE(len, 2);
  } else {
    header = Buffer.alloc(10);
    header[0] = 0x81;
    header[1] = 127;
    header.writeBigUInt64BE(BigInt(len), 2);
  }
  const frame = Buffer.concat([header, payload]);
  for (const client of wsClients) {
    if (client !== sender && !client.destroyed) {
      client.write(frame);
    }
  }
}

function stopLanServer() {
  for (const c of wsClients) c.destroy();
  wsClients.clear();
  if (lanServer) {
    lanServer.close();
    lanServer = null;
  }
}

ipcMain.handle('lan:start', (_e, port) => startLanServer(port));
ipcMain.handle('lan:stop', () => { stopLanServer(); return true; });

app.whenReady().then(createWindow);
app.on('window-all-closed', () => {
  stopLanServer();
  if (process.platform !== 'darwin') app.quit();
});
