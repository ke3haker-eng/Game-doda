(function (global) {
  'use strict';

  const DEFAULT_PORT = 8765;
  const CANDIDATE_IPS = [
    '192.168.43.1',
    '192.168.49.1',
    '192.168.137.1',
    '192.168.1.1',
    '192.168.0.1',
    '127.0.0.1'
  ];

  let ws = null;
  let role = 'solo'; // 'solo' | 'host' | 'client'
  let myClientId = null;
  let hostRunning = false;
  let connectedPeers = new Map(); // id -> { id, name, skin }
  let callbacks = {};

  function setCallbacks(cb) {
    callbacks = cb || {};
  }

  function getRole() {
    return role;
  }

  function getMyId() {
    return myClientId;
  }

  function startHostServer() {
    if (global.AndroidBridge && global.AndroidBridge.startHotspotServer) {
      const res = global.AndroidBridge.startHotspotServer(DEFAULT_PORT);
      hostRunning = (res === 'OK' || res === 'ALREADY_RUNNING' || res === true);
    } else if (global.DesktopBridge && global.DesktopBridge.startLanServer) {
      global.DesktopBridge.startLanServer(DEFAULT_PORT);
      hostRunning = true;
    } else {
      hostRunning = true;
    }
    if (hostRunning) {
      connectAsHostClient();
    }
    return hostRunning;
  }

  function stopHostServer() {
    if (ws) {
      try { ws.close(); } catch (e) {}
      ws = null;
    }
    if (global.AndroidBridge && global.AndroidBridge.stopHotspotServer) {
      global.AndroidBridge.stopHotspotServer();
    } else if (global.DesktopBridge && global.DesktopBridge.stopLanServer) {
      global.DesktopBridge.stopLanServer();
    }
    hostRunning = false;
    role = 'solo';
    connectedPeers.clear();
  }

  function getHostIps() {
    try {
      if (global.AndroidBridge && global.AndroidBridge.getLocalIpAddresses) {
        const raw = global.AndroidBridge.getLocalIpAddresses();
        if (raw) {
          const parsed = JSON.parse(raw);
          if (Array.isArray(parsed) && parsed.length > 0) return parsed;
        }
      }
    } catch (e) {}
    return ['192.168.43.1'];
  }

  function connectAsHostClient() {
    role = 'host';
    myClientId = 'host_' + Math.random().toString(36).slice(2, 7);
    connectedPeers.clear();

    try {
      ws = new WebSocket(`ws://127.0.0.1:${DEFAULT_PORT}`);
      ws.onopen = () => {
        if (callbacks.onHostReady) callbacks.onHostReady();
      };
      ws.onmessage = (evt) => handleMessage(evt.data);
      ws.onerror = () => {};
      ws.onclose = () => {};
    } catch (e) {
      if (callbacks.onHostReady) callbacks.onHostReady();
    }
  }

  async function discoverServers() {
    const found = new Set();
    let candidates = [...CANDIDATE_IPS];

    try {
      if (global.AndroidBridge && global.AndroidBridge.discoverLanServers) {
        const nativeRes = global.AndroidBridge.discoverLanServers(DEFAULT_PORT);
        if (nativeRes) {
          const arr = JSON.parse(nativeRes);
          if (Array.isArray(arr)) {
            arr.forEach(ip => {
              if (!candidates.includes(ip)) candidates.unshift(ip);
            });
          }
        }
      }
    } catch (e) {}

    const checks = candidates.map(ip => probeWebSocket(ip, DEFAULT_PORT, 950).then(ok => {
      if (ok) found.add(ip);
    }));
    await Promise.all(checks);
    return Array.from(found);
  }

  function probeWebSocket(ip, port, timeoutMs) {
    return new Promise((resolve) => {
      let done = false;
      let sock = null;
      const timer = setTimeout(() => {
        if (!done) {
          done = true;
          try { if (sock) sock.close(); } catch (e) {}
          resolve(false);
        }
      }, timeoutMs);

      try {
        sock = new WebSocket(`ws://${ip}:${port}`);
        sock.onopen = () => {
          if (!done) {
            done = true;
            clearTimeout(timer);
            try { sock.close(); } catch (e) {}
            resolve(true);
          }
        };
        sock.onerror = () => {
          if (!done) {
            done = true;
            clearTimeout(timer);
            resolve(false);
          }
        };
      } catch (e) {
        if (!done) {
          done = true;
          clearTimeout(timer);
          resolve(false);
        }
      }
    });
  }

  function joinServer(ip, playerName, skinId) {
    if (ws) {
      try { ws.close(); } catch (e) {}
      ws = null;
    }
    role = 'client';
    myClientId = 'p_' + Math.random().toString(36).slice(2, 8);
    const cleanIp = ip.trim().replace(/^ws:\/\//, '').split(':')[0];

    return new Promise((resolve, reject) => {
      let settled = false;
      try {
        ws = new WebSocket(`ws://${cleanIp}:${DEFAULT_PORT}`);
        const timer = setTimeout(() => {
          if (!settled) {
            settled = true;
            try { ws.close(); } catch (e) {}
            reject(new Error('timeout'));
          }
        }, 4000);

        ws.onopen = () => {
          clearTimeout(timer);
          settled = true;
          send({
            type: 'join',
            id: myClientId,
            name: playerName,
            skin: skinId
          });
          resolve(true);
        };

        ws.onmessage = (evt) => handleMessage(evt.data);
        ws.onerror = () => {
          if (!settled) {
            clearTimeout(timer);
            settled = true;
            reject(new Error('error'));
          }
        };
        ws.onclose = () => {
          if (callbacks.onDisconnected) callbacks.onDisconnected();
        };
      } catch (e) {
        if (!settled) {
          settled = true;
          reject(e);
        }
      }
    });
  }

  function handleMessage(raw) {
    let msg;
    try {
      msg = JSON.parse(raw);
    } catch (e) {
      return;
    }
    if (!msg || !msg.type) return;

    if (role === 'host') {
      if (msg.type === 'join' && msg.id !== myClientId) {
        connectedPeers.set(msg.id, {
          id: msg.id,
          name: msg.name || 'Player',
          skin: msg.skin || 'neon'
        });
        if (callbacks.onPeersChanged) {
          callbacks.onPeersChanged(Array.from(connectedPeers.values()));
        }
      } else if (msg.type === 'input' && msg.id !== myClientId) {
        if (callbacks.onRemoteInput) callbacks.onRemoteInput(msg);
      } else if (msg.type === 'respawn' && msg.id !== myClientId) {
        if (callbacks.onRemoteRespawn) callbacks.onRemoteRespawn(msg);
      }
    } else if (role === 'client') {
      if (msg.type === 'start') {
        if (callbacks.onMatchStart) callbacks.onMatchStart(msg);
      } else if (msg.type === 'state') {
        if (callbacks.onWorldState) callbacks.onWorldState(msg);
      }
    }
  }

  function send(obj) {
    if (ws && ws.readyState === WebSocket.OPEN) {
      try {
        ws.send(JSON.stringify(obj));
      } catch (e) {}
    }
  }

  function broadcastMatchStart(config) {
    send({ type: 'start', config });
  }

  function broadcastState(statePayload) {
    if (role !== 'host') return;
    send({ type: 'state', ...statePayload });
  }

  function sendInput(angle, boosting) {
    if (role !== 'client') return;
    send({ type: 'input', id: myClientId, angle, boosting });
  }

  function sendRespawn(name, skin) {
    if (role !== 'client') return;
    send({ type: 'respawn', id: myClientId, name, skin });
  }

  function getConnectedPeers() {
    return Array.from(connectedPeers.values());
  }

  function setSolo() {
    stopHostServer();
    role = 'solo';
    myClientId = 'local_player';
  }

  global.Network = {
    DEFAULT_PORT,
    setCallbacks,
    getRole,
    getMyId,
    setSolo,
    startHostServer,
    stopHostServer,
    getHostIps,
    discoverServers,
    joinServer,
    broadcastMatchStart,
    broadcastState,
    sendInput,
    sendRespawn,
    getConnectedPeers
  };
})(window);
