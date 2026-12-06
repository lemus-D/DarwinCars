package com.darwincars.lanrace;

import android.content.Context;
import android.net.nsd.NsdManager;
import android.net.nsd.NsdServiceInfo;
import android.net.wifi.WifiManager;

import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

import org.java_websocket.WebSocket;
import org.java_websocket.client.WebSocketClient;
import org.java_websocket.handshake.ClientHandshake;
import org.java_websocket.handshake.ServerHandshake;
import org.java_websocket.server.WebSocketServer;

import java.net.Inet4Address;
import java.net.InetAddress;
import java.net.InetSocketAddress;
import java.net.NetworkInterface;
import java.net.URI;
import java.util.ArrayDeque;
import java.util.Collections;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.atomic.AtomicInteger;

/**
 * LanRace (Android): hosts a WebSocket server advertised over NSD (mDNS), discovers hosts,
 * and connects to a host as a client. All game logic stays in JavaScript.
 */
@CapacitorPlugin(name = "LanRace")
public class LanRacePlugin extends Plugin {

    private static final String SERVICE_TYPE = "_darwincars._tcp.";

    // host side
    private GameServer server;
    private final Map<String, WebSocket> clients = new ConcurrentHashMap<>();
    private final AtomicInteger nextClient = new AtomicInteger(1);
    private NsdManager.RegistrationListener registration;

    // discovery
    private NsdManager.DiscoveryListener discovery;
    private WifiManager.MulticastLock multicastLock;
    private final ArrayDeque<NsdServiceInfo> resolveQueue = new ArrayDeque<>();
    private boolean resolving = false;

    // client side
    private GameClient client;

    private NsdManager nsd() {
        return (NsdManager) getContext().getSystemService(Context.NSD_SERVICE);
    }

    // ------------------------------------------------------------ hosting

    private class GameServer extends WebSocketServer {
        PluginCall pending;

        GameServer(int port) {
            super(new InetSocketAddress(port));
            setReuseAddr(true);
            setTcpNoDelay(true);
        }

        @Override
        public void onStart() {
            if (pending != null) {
                JSObject ret = new JSObject();
                ret.put("port", getPort());
                pending.resolve(ret);
                pending = null;
            }
        }

        @Override
        public void onOpen(WebSocket conn, ClientHandshake handshake) {
            String id = "c" + nextClient.getAndIncrement();
            conn.setAttachment(id);
            clients.put(id, conn);
            JSObject ev = new JSObject();
            ev.put("clientId", id);
            notifyListeners("serverConnection", ev);
        }

        @Override
        public void onClose(WebSocket conn, int code, String reason, boolean remote) {
            String id = conn.getAttachment();
            if (id != null && clients.remove(id) != null) {
                JSObject ev = new JSObject();
                ev.put("clientId", id);
                notifyListeners("serverDisconnect", ev);
            }
        }

        @Override
        public void onMessage(WebSocket conn, String message) {
            String id = conn.getAttachment();
            if (id == null) return;
            JSObject ev = new JSObject();
            ev.put("clientId", id);
            ev.put("data", message);
            notifyListeners("serverMessage", ev);
        }

        @Override
        public void onError(WebSocket conn, Exception ex) {
            if (conn == null && pending != null) {
                pending.reject("Could not host: " + ex.getMessage());
                pending = null;
            }
        }
    }

    @PluginMethod
    public void startServer(PluginCall call) {
        int port = call.getInt("port", 7777);
        String name = call.getString("serviceName", "DarwinCars");
        stopServerInternal();
        server = new GameServer(port);
        server.pending = call;
        server.start();

        NsdServiceInfo info = new NsdServiceInfo();
        info.setServiceName(name);
        info.setServiceType(SERVICE_TYPE);
        info.setPort(port);
        registration = new NsdManager.RegistrationListener() {
            @Override public void onServiceRegistered(NsdServiceInfo s) {}
            @Override public void onRegistrationFailed(NsdServiceInfo s, int err) {}
            @Override public void onServiceUnregistered(NsdServiceInfo s) {}
            @Override public void onUnregistrationFailed(NsdServiceInfo s, int err) {}
        };
        try {
            nsd().registerService(info, NsdManager.PROTOCOL_DNS_SD, registration);
        } catch (Exception ignored) {
            registration = null; // hosting still works via manual IP
        }
    }

    @PluginMethod
    public void stopServer(PluginCall call) {
        stopServerInternal();
        call.resolve();
    }

    private void stopServerInternal() {
        if (registration != null) {
            try { nsd().unregisterService(registration); } catch (Exception ignored) {}
            registration = null;
        }
        final GameServer s = server;
        server = null;
        clients.clear();
        if (s != null) {
            new Thread(() -> {
                try { s.stop(500); } catch (InterruptedException ignored) {}
            }).start();
        }
    }

    @PluginMethod
    public void broadcast(PluginCall call) {
        String data = call.getString("data", "");
        String except = call.getString("except");
        for (Map.Entry<String, WebSocket> e : clients.entrySet()) {
            if (e.getKey().equals(except)) continue;
            WebSocket ws = e.getValue();
            if (ws.isOpen()) ws.send(data);
        }
        call.resolve();
    }

    @PluginMethod
    public void sendTo(PluginCall call) {
        WebSocket ws = clients.get(call.getString("clientId", ""));
        if (ws != null && ws.isOpen()) ws.send(call.getString("data", ""));
        call.resolve();
    }

    @PluginMethod
    public void kick(PluginCall call) {
        WebSocket ws = clients.get(call.getString("clientId", ""));
        if (ws != null) ws.close();
        call.resolve();
    }

    // ------------------------------------------------------------ discovery

    @PluginMethod
    public void startDiscovery(PluginCall call) {
        stopDiscoveryInternal();
        WifiManager wifi = (WifiManager) getContext().getApplicationContext().getSystemService(Context.WIFI_SERVICE);
        if (wifi != null) {
            multicastLock = wifi.createMulticastLock("darwincars");
            multicastLock.setReferenceCounted(false);
            multicastLock.acquire();
        }
        discovery = new NsdManager.DiscoveryListener() {
            @Override public void onDiscoveryStarted(String type) {}
            @Override public void onDiscoveryStopped(String type) {}
            @Override public void onStartDiscoveryFailed(String type, int err) {}
            @Override public void onStopDiscoveryFailed(String type, int err) {}

            @Override
            public void onServiceFound(NsdServiceInfo info) {
                synchronized (resolveQueue) { resolveQueue.add(info); }
                resolveNext();
            }

            @Override
            public void onServiceLost(NsdServiceInfo info) {
                JSObject ev = new JSObject();
                ev.put("id", info.getServiceName());
                notifyListeners("hostLost", ev);
            }
        };
        nsd().discoverServices(SERVICE_TYPE, NsdManager.PROTOCOL_DNS_SD, discovery);
        call.resolve();
    }

    /** NsdManager resolves one service at a time, so resolve sequentially. */
    @SuppressWarnings("deprecation")
    private void resolveNext() {
        NsdServiceInfo next;
        synchronized (resolveQueue) {
            if (resolving || resolveQueue.isEmpty()) return;
            resolving = true;
            next = resolveQueue.poll();
        }
        nsd().resolveService(next, new NsdManager.ResolveListener() {
            @Override
            public void onResolveFailed(NsdServiceInfo info, int err) {
                synchronized (resolveQueue) { resolving = false; }
                resolveNext();
            }

            @Override
            public void onServiceResolved(NsdServiceInfo info) {
                InetAddress host = info.getHost();
                if (host instanceof Inet4Address) {
                    JSObject ev = new JSObject();
                    ev.put("id", info.getServiceName());
                    ev.put("name", info.getServiceName());
                    ev.put("host", host.getHostAddress());
                    ev.put("port", info.getPort());
                    notifyListeners("hostFound", ev);
                }
                synchronized (resolveQueue) { resolving = false; }
                resolveNext();
            }
        });
    }

    @PluginMethod
    public void stopDiscovery(PluginCall call) {
        stopDiscoveryInternal();
        call.resolve();
    }

    private void stopDiscoveryInternal() {
        if (discovery != null) {
            try { nsd().stopServiceDiscovery(discovery); } catch (Exception ignored) {}
            discovery = null;
        }
        if (multicastLock != null && multicastLock.isHeld()) multicastLock.release();
        multicastLock = null;
        synchronized (resolveQueue) { resolveQueue.clear(); resolving = false; }
    }

    // ------------------------------------------------------------ client

    private class GameClient extends WebSocketClient {
        PluginCall pending;
        boolean closedByUs = false;

        GameClient(URI uri) {
            super(uri);
            setTcpNoDelay(true);
            setConnectionLostTimeout(10);
        }

        @Override
        public void onOpen(ServerHandshake handshake) {
            if (pending != null) { pending.resolve(); pending = null; }
            notifyListeners("clientOpen", new JSObject());
        }

        @Override
        public void onMessage(String message) {
            JSObject ev = new JSObject();
            ev.put("data", message);
            notifyListeners("clientMessage", ev);
        }

        @Override
        public void onClose(int code, String reason, boolean remote) {
            if (pending != null) {
                pending.reject("Could not connect: " + reason);
                pending = null;
                return;
            }
            if (closedByUs) return;
            JSObject ev = new JSObject();
            ev.put("reason", reason == null || reason.isEmpty() ? "closed" : reason);
            notifyListeners("clientClose", ev);
        }

        @Override
        public void onError(Exception ex) {
            if (pending != null) {
                pending.reject("Could not connect: " + ex.getMessage());
                pending = null;
            }
        }
    }

    @PluginMethod
    public void connect(PluginCall call) {
        String host = call.getString("host");
        Integer port = call.getInt("port");
        if (host == null || port == null) {
            call.reject("Missing host or port");
            return;
        }
        disconnectInternal();
        try {
            client = new GameClient(new URI("ws://" + host + ":" + port + "/ws"));
            client.pending = call;
            client.connect();
        } catch (Exception e) {
            call.reject("Could not connect: " + e.getMessage());
        }
    }

    @PluginMethod
    public void disconnect(PluginCall call) {
        disconnectInternal();
        call.resolve();
    }

    private void disconnectInternal() {
        if (client != null) {
            client.closedByUs = true;
            client.close();
            client = null;
        }
    }

    @PluginMethod
    public void send(PluginCall call) {
        if (client != null && client.isOpen()) client.send(call.getString("data", ""));
        call.resolve();
    }

    // ------------------------------------------------------------ misc

    @PluginMethod
    public void getLocalAddresses(PluginCall call) {
        JSArray list = new JSArray();
        try {
            for (NetworkInterface ni : Collections.list(NetworkInterface.getNetworkInterfaces())) {
                if (!ni.isUp() || ni.isLoopback()) continue;
                for (InetAddress a : Collections.list(ni.getInetAddresses())) {
                    if (a instanceof Inet4Address) list.put(a.getHostAddress());
                }
            }
        } catch (Exception ignored) {}
        JSObject ret = new JSObject();
        ret.put("addresses", list);
        call.resolve(ret);
    }

    @Override
    protected void handleOnDestroy() {
        stopDiscoveryInternal();
        stopServerInternal();
        disconnectInternal();
    }
}
