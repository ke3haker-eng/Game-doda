(function (global) {
  'use strict';

  const DEFAULT_PORT = 8765;
  const CANDIDATE_IPS = ['192.168.43.1', '192.168.49.1', '192.168.137.1', '127.0.0.1'];

  let ws = null;
  let role = 'solo';
  let myClientId = getOrCreateDeviceId();
  let hostRunning = false;
  let hostDisplayName = 'Host';
  let connectedPeers = new Map();
  let kickedIds = new Set();
  let callbacks = {};
  let voluntaryLeave = false;
  let pingInterval = null;
  let currentPingMs = 0;

  function clearPingTimer() {
    if (pingInterval) { clearInterval(pingInterval); pingInterval = null; }
  }

  function getOrCreateDeviceId() {
    try {
      let id = localStorage.getItem('sa_device_id');
      if (!id) {
        id = 'p_' + Math.random().toString(36).slice(2, 9);
        localStorage.setItem('sa_device_id', id);
      }
      return id;
    } catch (e) {
      return 'p_' + Math.random().toString(36).slice(2, 9);
    }
  }

  function setCallbacks(cb) { callbacks = cb || {}; }
  function getRole() { return role; }
  function getMyId() { return myClientId; }

  function startHostServer(hostName) {
    hostDisplayName = hostName || 'Host';
    if (global.AndroidBridge && global.AndroidBridge.startHotspotServer) {
      const res = global.AndroidBridge.startHotspotServer(DEFAULT_PORT, hostDisplayName);
      hostRunning = (res === 'OK' || res === 'ALREADY_RUNNING' || res === true);
    } else if (global.DesktopBridge && global.DesktopBridge.startLanServer) {
      global.DesktopBridge.startLanServer(DEFAULT_PORT);
      hostRunning = true;
    } else {
      hostRunning = true;
    }
    if (hostRunning) connectAsHostClient();
    return hostRunning;
  }

  function stopHostServer() {
    voluntaryLeave = true;
    clearPingTimer();
    if (ws) { try { ws.close(); } catch (e) {} ws = null; }
    if (global.AndroidBridge && global.AndroidBridge.stopHotspotServer) {
      global.AndroidBridge.stopHotspotServer();
    } else if (global.DesktopBridge && global.DesktopBridge.stopLanServer) {
      global.DesktopBridge.stopLanServer();
    }
    hostRunning = false;
    role = 'solo';
    connectedPeers.clear();
    kickedIds.clear();
  }

  function leaveServer() {
    voluntaryLeave = true;
    clearPingTimer();
    if (role === 'client') {
      send({ type: 'leave', id: myClientId });
    }
    if (ws) { try { ws.close(); } catch (e) {} ws = null; }
    role = 'solo';
  }

  function connectAsHostClient() {
    role = 'host';
    myClientId = 'host_' + getOrCreateDeviceId();
    connectedPeers.clear();
    kickedIds.clear();
    try {
      ws = new WebSocket(`ws://127.0.0.1:${DEFAULT_PORT}`);
      ws.onopen = () => { if (callbacks.onHostReady) callbacks.onHostReady(); };
      ws.onmessage = (evt) => handleMessage(evt.data);
      ws.onerror = () => {};
      ws.onclose = () => {};
    } catch (e) {
      if (callbacks.onHostReady) callbacks.onHostReady();
    }
  }

  function broadcastLobbyState() {
    if (role !== 'host') return;
    send({
      type: 'lobby_state',
      hostName: hostDisplayName,
      peers: Array.from(connectedPeers.values())
    });
  }

  function kickPlayer(targetId) {
    if (role !== 'host' || !targetId) return;
    kickedIds.add(targetId);
    connectedPeers.delete(targetId);
    send({ type: 'kick', targetId });
    broadcastLobbyState();
    if (callbacks.onPeersChanged) callbacks.onPeersChanged(Array.from(connectedPeers.values()));
    if (callbacks.onPeerRemoved) callbacks.onPeerRemoved(targetId);
  }

  async function discoverServers() {
    const rooms = new Map();
    try {
      if (global.AndroidBridge && global.AndroidBridge.discoverLanServers) {
        const nativeRes = global.AndroidBridge.discoverLanServers(DEFAULT_PORT);
        if (nativeRes) {
          const arr = JSON.parse(nativeRes);
          if (Array.isArray(arr)) {
            arr.forEach(item => {
              if (typeof item === 'string') {
                rooms.set(item, { ip: item, name: 'Arena Room', players: 1 });
              } else if (item && item.ip) {
                rooms.set(item.ip, { ip: item.ip, name: item.name || 'Arena Room', players: item.players || 1 });
              }
            });
          }
        }
      }
    } catch (e) {}

    if (rooms.size === 0) {
      const checks = CANDIDATE_IPS.map(ip => probeWebSocket(ip, DEFAULT_PORT, 750).then(ok => {
        if (ok && !rooms.has(ip)) rooms.set(ip, { ip, name: 'Arena Room', players: 1 });
      }));
      await Promise.all(checks);
    }
    return Array.from(rooms.values());
  }

  function probeWebSocket(ip, port, timeoutMs) {
    return new Promise((resolve) => {
      let done = false;
      let sock = null;
      const timer = setTimeout(() => {
        if (!done) { done = true; try { if (sock) sock.close(); } catch (e) {} resolve(false); }
      }, timeoutMs);

      try {
        sock = new WebSocket(`ws://${ip}:${port}`);
        sock.onopen = () => { if (!done) { done = true; clearTimeout(timer); try { sock.close(); } catch (e) {} resolve(true); } };
        sock.onerror = () => { if (!done) { done = true; clearTimeout(timer); resolve(false); } };
      } catch (e) {
        if (!done) { done = true; clearTimeout(timer); resolve(false); }
      }
    });
  }

  function joinServer(ip, playerName, skinId, eyeStyle, trailStyle) {
    if (ws && ws.readyState === WebSocket.OPEN && role === 'client') {
      return Promise.resolve(true);
    }
    voluntaryLeave = true;
    clearPingTimer();
    if (ws) { try { ws.close(); } catch (e) {} ws = null; }
    voluntaryLeave = false;
    currentPingMs = 0;
    role = 'client';
    myClientId = getOrCreateDeviceId();
    const cleanIp = ip.trim().replace(/^ws:\/\//, '').split(':')[0];

    return new Promise((resolve, reject) => {
      let settled = false;
      try {
        ws = new WebSocket(`ws://${cleanIp}:${DEFAULT_PORT}`);
        const timer = setTimeout(() => {
          if (!settled) { settled = true; try { ws.close(); } catch (e) {} reject(new Error('timeout')); }
        }, 4000);

        ws.onopen = () => {
          clearTimeout(timer);
          settled = true;
          send({ type: 'join', id: myClientId, name: playerName, skin: skinId, eye: eyeStyle || 'normal', trail: trailStyle || 'spark' });
          send({ type: 'ping', id: myClientId, t: Date.now() });
          clearPingTimer();
          pingInterval = setInterval(() => {
            if (role === 'client' && ws && ws.readyState === WebSocket.OPEN) {
              send({ type: 'ping', id: myClientId, t: Date.now() });
            }
          }, 2000);
          resolve(true);
        };
        ws.onmessage = (evt) => handleMessage(evt.data);
        ws.onerror = () => { if (!settled) { clearTimeout(timer); settled = true; reject(new Error('error')); } };
        ws.onclose = () => {
          clearPingTimer();
          if (!voluntaryLeave && callbacks.onDisconnected) callbacks.onDisconnected();
        };
      } catch (e) {
        if (!settled) { settled = true; reject(e); }
      }
    });
  }

  function handleMessage(raw) {
    let msg;
    try { msg = JSON.parse(raw); } catch (e) { return; }
    if (!msg || !msg.type) return;

    if (role === 'host') {
      if (msg.type === 'join' && msg.id && msg.id !== myClientId) {
        if (kickedIds.has(msg.id)) { send({ type: 'kick', targetId: msg.id }); return; }
        const isNew = !connectedPeers.has(msg.id);
        connectedPeers.set(msg.id, { id: msg.id, name: msg.name || 'Player', skin: msg.skin || 'neon', eye: msg.eye || 'normal', trail: msg.trail || 'spark' });
        broadcastLobbyState();
        if (callbacks.onPeersChanged) callbacks.onPeersChanged(Array.from(connectedPeers.values()));
        if (isNew && callbacks.onPeerJoined) callbacks.onPeerJoined(connectedPeers.get(msg.id));
      } else if (msg.type === 'leave' && msg.id) {
        connectedPeers.delete(msg.id);
        broadcastLobbyState();
        if (callbacks.onPeersChanged) callbacks.onPeersChanged(Array.from(connectedPeers.values()));
        if (callbacks.onPeerRemoved) callbacks.onPeerRemoved(msg.id);
      } else if (msg.type === 'input' && msg.id !== myClientId && !kickedIds.has(msg.id)) {
        if (callbacks.onRemoteInput) callbacks.onRemoteInput(msg);
      } else if (msg.type === 'respawn' && msg.id !== myClientId) {
        if (callbacks.onRemoteRespawn) callbacks.onRemoteRespawn(msg);
      } else if (msg.type === 'ping' && msg.id) {
        send({ type: 'pong', targetId: msg.id, t: msg.t });
      } else if (msg.type === 'signal' && msg.id && !kickedIds.has(msg.id)) {
        if (callbacks.onRemoteSignal) callbacks.onRemoteSignal(msg);
      }
    } else if (role === 'client') {
      if (msg.type === 'lobby_state' && callbacks.onLobbyState) {
        callbacks.onLobbyState(msg);
      } else if (msg.type === 'kick' && msg.targetId === myClientId) {
        leaveServer();
        if (callbacks.onKicked) callbacks.onKicked();
      } else if (msg.type === 'start' && callbacks.onMatchStart) {
        callbacks.onMatchStart(msg);
      } else if (msg.type === 'state' && callbacks.onWorldState) {
        callbacks.onWorldState(msg);
      } else if (msg.type === 'kill_event' && callbacks.onKillEvent) {
        callbacks.onKillEvent(msg);
      } else if (msg.type === 'pong' && msg.targetId === myClientId) {
        currentPingMs = Math.max(1, Date.now() - (msg.t || Date.now()));
        if (callbacks.onPingUpdate) callbacks.onPingUpdate(currentPingMs);
      } else if (msg.type === 'match_end' && callbacks.onMatchEnd) {
        callbacks.onMatchEnd(msg);
      }
    }
  }

  function send(obj) {
    if (ws && ws.readyState === WebSocket.OPEN) {
      try { ws.send(JSON.stringify(obj)); } catch (e) {}
    }
  }

  function broadcastMatchStart(config) { send({ type: 'start', config }); }
  function broadcastState(statePayload) { if (role === 'host') send({ type: 'state', ...statePayload }); }
  function broadcastKillEvent(payload) { if (role === 'host') send({ type: 'kill_event', ...payload }); }
  function getPingMs() { return currentPingMs; }
  function sendInput(angle, boosting) { if (role === 'client') send({ type: 'input', id: myClientId, angle, boosting }); }
  function broadcastMatchEnd(payload) { if (role === 'host') send({ type: 'match_end', ...payload }); }
  function sendRespawn(name, skin, eye, trail) { if (role === 'client') send({ type: 'respawn', id: myClientId, name, skin, eye: eye || 'normal', trail: trail || 'spark' }); }
  function sendSignal(sig) { if (role === 'client') send({ type: 'signal', id: myClientId, sig }); }
  function getConnectedPeers() { return Array.from(connectedPeers.values()); }
  function setSolo() { stopHostServer(); role = 'solo'; myClientId = 'local_player'; }

  global.Network = {
    DEFAULT_PORT,
    setCallbacks,
    getRole,
    getMyId,
    setSolo,
    startHostServer,
    stopHostServer,
    leaveServer,
    kickPlayer,
    discoverServers,
    joinServer,
    broadcastMatchStart,
    broadcastState,
    broadcastKillEvent,
    broadcastMatchEnd,
    getPingMs,
    sendInput,
    sendRespawn,
    sendSignal,
    getConnectedPeers
  };
})(window);
