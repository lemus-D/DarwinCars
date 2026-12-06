import Foundation
import Network
import Capacitor

/// LanRace (iOS): hosts a WebSocket server advertised over Bonjour, discovers hosts,
/// and connects to a host as a client. All game logic stays in JavaScript.
@objc(LanRacePlugin)
public class LanRacePlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "LanRacePlugin"
    public let jsName = "LanRace"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "startServer", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "stopServer", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "broadcast", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "sendTo", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "kick", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "startDiscovery", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "stopDiscovery", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "connect", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "disconnect", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "send", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "getLocalAddresses", returnType: CAPPluginReturnPromise)
    ]

    static let serviceType = "_darwincars._tcp"
    private let queue = DispatchQueue(label: "darwincars.lanrace")

    // host side
    private var listener: NWListener?
    private var clients: [String: NWConnection] = [:]
    private var readyClients = Set<String>()
    private var nextClient = 1
    // discovery
    private var browser: NWBrowser?
    private var resolving: [String: NWConnection] = [:]
    // client side
    private var client: NWConnection?
    private var clientCloseSent = false

    private func wsParams() -> NWParameters {
        let params = NWParameters.tcp
        let ws = NWProtocolWebSocket.Options()
        ws.autoReplyPing = true
        params.defaultProtocolStack.applicationProtocols.insert(ws, at: 0)
        return params
    }

    // MARK: - Hosting

    @objc func startServer(_ call: CAPPluginCall) {
        let port = call.getInt("port") ?? 7777
        let name = call.getString("serviceName") ?? "DarwinCars"
        queue.async {
            self.stopServerInternal()
            guard let nwPort = NWEndpoint.Port(rawValue: UInt16(port)) else { call.reject("Bad port"); return }
            do {
                let l = try NWListener(using: self.wsParams(), on: nwPort)
                l.service = NWListener.Service(name: name, type: LanRacePlugin.serviceType)
                var answered = false
                l.stateUpdateHandler = { [weak self] state in
                    switch state {
                    case .ready:
                        if !answered { answered = true; call.resolve(["port": Int(l.port?.rawValue ?? UInt16(port))]) }
                    case .failed(let err):
                        if !answered { answered = true; call.reject("Could not host: \(err)") }
                        self?.stopServerInternal()
                    default: break
                    }
                }
                l.newConnectionHandler = { [weak self] conn in self?.accept(conn) }
                self.listener = l
                l.start(queue: self.queue)
            } catch {
                call.reject("Could not host: \(error.localizedDescription)")
            }
        }
    }

    @objc func stopServer(_ call: CAPPluginCall) {
        queue.async { self.stopServerInternal(); call.resolve() }
    }

    private func stopServerInternal() {
        listener?.cancel()
        listener = nil
        for (_, c) in clients { c.cancel() }
        clients.removeAll()
        readyClients.removeAll()
    }

    private func accept(_ conn: NWConnection) {
        let id = "c\(nextClient)"
        nextClient += 1
        clients[id] = conn
        conn.stateUpdateHandler = { [weak self] state in
            guard let self = self else { return }
            switch state {
            case .ready:
                self.readyClients.insert(id)
                self.notifyListeners("serverConnection", data: ["clientId": id])
            case .failed, .cancelled:
                self.dropClient(id)
            default: break
            }
        }
        receiveLoop(conn, onText: { [weak self] text in
            self?.notifyListeners("serverMessage", data: ["clientId": id, "data": text])
        }, onClose: { [weak self] in
            self?.dropClient(id)
        })
        conn.start(queue: queue)
    }

    private func dropClient(_ id: String) {
        guard let c = clients.removeValue(forKey: id) else { return }
        c.cancel()
        if readyClients.remove(id) != nil {
            notifyListeners("serverDisconnect", data: ["clientId": id])
        }
    }

    @objc func broadcast(_ call: CAPPluginCall) {
        let data = call.getString("data") ?? ""
        let except = call.getString("except")
        queue.async {
            for id in self.readyClients where id != except {
                if let c = self.clients[id] { self.sendText(c, data) }
            }
            call.resolve()
        }
    }

    @objc func sendTo(_ call: CAPPluginCall) {
        let data = call.getString("data") ?? ""
        let id = call.getString("clientId") ?? ""
        queue.async {
            if let c = self.clients[id] { self.sendText(c, data) }
            call.resolve()
        }
    }

    @objc func kick(_ call: CAPPluginCall) {
        let id = call.getString("clientId") ?? ""
        queue.async { self.dropClient(id); call.resolve() }
    }

    // MARK: - Discovery

    @objc func startDiscovery(_ call: CAPPluginCall) {
        queue.async {
            self.browser?.cancel()
            let b = NWBrowser(for: .bonjour(type: LanRacePlugin.serviceType, domain: nil), using: NWParameters())
            b.browseResultsChangedHandler = { [weak self] _, changes in
                for change in changes {
                    switch change {
                    case .added(let r):
                        self?.resolve(r.endpoint)
                    case .removed(let r):
                        if case let .service(name, _, _, _) = r.endpoint {
                            self?.notifyListeners("hostLost", data: ["id": name])
                        }
                    default: break
                    }
                }
            }
            b.start(queue: self.queue)
            self.browser = b
            call.resolve()
        }
    }

    @objc func stopDiscovery(_ call: CAPPluginCall) {
        queue.async {
            self.browser?.cancel()
            self.browser = nil
            for (_, c) in self.resolving { c.cancel() }
            self.resolving.removeAll()
            call.resolve()
        }
    }

    /// Bonjour gives a service name; open a short TCP connection to learn its IPv4 address and port.
    private func resolve(_ endpoint: NWEndpoint) {
        guard case let .service(name, _, _, _) = endpoint else { return }
        let params = NWParameters.tcp
        if let ip = params.defaultProtocolStack.internetProtocol as? NWProtocolIP.Options { ip.version = .v4 }
        let c = NWConnection(to: endpoint, using: params)
        resolving[name]?.cancel()
        resolving[name] = c
        c.stateUpdateHandler = { [weak self] state in
            switch state {
            case .ready:
                if let remote = c.currentPath?.remoteEndpoint, case let .hostPort(host, port) = remote {
                    var h = "\(host)"
                    if let pct = h.firstIndex(of: "%") { h = String(h[..<pct]) }
                    self?.notifyListeners("hostFound", data: ["id": name, "name": name, "host": h, "port": Int(port.rawValue)])
                }
                c.cancel()
                self?.resolving.removeValue(forKey: name)
            case .failed:
                c.cancel()
                self?.resolving.removeValue(forKey: name)
            default: break
            }
        }
        c.start(queue: queue)
    }

    // MARK: - Client

    @objc func connect(_ call: CAPPluginCall) {
        guard let host = call.getString("host"), let port = call.getInt("port"),
              let url = URL(string: "ws://\(host):\(port)/ws") else {
            call.reject("Missing host or port")
            return
        }
        queue.async {
            self.client?.cancel()
            let c = NWConnection(to: .url(url), using: self.wsParams())
            self.client = c
            self.clientCloseSent = false
            var answered = false
            c.stateUpdateHandler = { [weak self] state in
                guard let self = self else { return }
                switch state {
                case .ready:
                    if !answered { answered = true; call.resolve() }
                    self.notifyListeners("clientOpen", data: [:])
                case .waiting(let err):
                    if !answered { answered = true; call.reject("Could not reach the host: \(err)"); c.cancel() }
                case .failed(let err):
                    if !answered { answered = true; call.reject("Could not connect: \(err)") } else { self.clientClosed(c, "\(err)") }
                case .cancelled:
                    if answered { self.clientClosed(c, "closed") }
                default: break
                }
            }
            self.receiveLoop(c, onText: { [weak self] text in
                self?.notifyListeners("clientMessage", data: ["data": text])
            }, onClose: { [weak self] in
                self?.clientClosed(c, "closed by host")
            })
            c.start(queue: self.queue)
        }
    }

    private func clientClosed(_ c: NWConnection, _ reason: String) {
        guard client === c, !clientCloseSent else { return }
        clientCloseSent = true
        client = nil
        c.cancel()
        notifyListeners("clientClose", data: ["reason": reason])
    }

    @objc func disconnect(_ call: CAPPluginCall) {
        queue.async {
            if let c = self.client { self.clientCloseSent = true; self.client = nil; c.cancel() }
            call.resolve()
        }
    }

    @objc func send(_ call: CAPPluginCall) {
        let data = call.getString("data") ?? ""
        queue.async {
            if let c = self.client { self.sendText(c, data) }
            call.resolve()
        }
    }

    // MARK: - Helpers

    private func sendText(_ conn: NWConnection, _ text: String) {
        let meta = NWProtocolWebSocket.Metadata(opcode: .text)
        let ctx = NWConnection.ContentContext(identifier: "text", metadata: [meta])
        conn.send(content: text.data(using: .utf8), contentContext: ctx, isComplete: true, completion: .contentProcessed { _ in })
    }

    private func receiveLoop(_ conn: NWConnection, onText: @escaping (String) -> Void, onClose: @escaping () -> Void) {
        conn.receiveMessage { [weak self] content, context, _, error in
            if error != nil { onClose(); return }
            if let meta = context?.protocolMetadata(definition: NWProtocolWebSocket.definition) as? NWProtocolWebSocket.Metadata {
                if meta.opcode == .close { onClose(); return }
                if let d = content, let s = String(data: d, encoding: .utf8) { onText(s) }
            } else if content == nil {
                onClose()
                return
            }
            self?.receiveLoop(conn, onText: onText, onClose: onClose)
        }
    }

    @objc func getLocalAddresses(_ call: CAPPluginCall) {
        var out: [String] = []
        var ifaddr: UnsafeMutablePointer<ifaddrs>?
        if getifaddrs(&ifaddr) == 0, let first = ifaddr {
            var ptr: UnsafeMutablePointer<ifaddrs>? = first
            while let p = ptr {
                let flags = Int32(p.pointee.ifa_flags)
                if let sa = p.pointee.ifa_addr, sa.pointee.sa_family == UInt8(AF_INET),
                   (flags & IFF_UP) != 0, (flags & IFF_LOOPBACK) == 0 {
                    var buf = [CChar](repeating: 0, count: Int(NI_MAXHOST))
                    if getnameinfo(sa, socklen_t(sa.pointee.sa_len), &buf, socklen_t(buf.count), nil, 0, NI_NUMERICHOST) == 0 {
                        let name = String(cString: p.pointee.ifa_name)
                        if name.hasPrefix("en") || name.hasPrefix("bridge") { out.append(String(cString: buf)) }
                    }
                }
                ptr = p.pointee.ifa_next
            }
            freeifaddrs(ifaddr)
        }
        call.resolve(["addresses": out])
    }
}
