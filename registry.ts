import { ArrayBufferConcat, assert, requirejs } from 'partic2/jsutils1/base'
import { GetPersistentConfig, getWWWRoot, SavePersistentConfig } from 'partic2/jsutils1/webutils'
import { ExtendStreamReader } from 'partic2/CodeRunner/jsutils2'
import { defaultGitClient } from 'partic2/packageManager/pkgfetcher'

let __name__ = requirejs.getLocalRequireModule(require)

export interface GitHttpProxyConfig {
    enabled: boolean
    url: string
    username?: string
    password?: string
}

export async function getHttpProxyConfig(): Promise<GitHttpProxyConfig> {
    let cfg = await GetPersistentConfig(__name__)
    let proxy = cfg.httpProxy ?? {}
    return { enabled: proxy.enabled === true, url: proxy.url ?? '', username: proxy.username, password: proxy.password }
}

export async function setHttpProxyConfig(proxy: GitHttpProxyConfig) {
    let cfg = await GetPersistentConfig(__name__)
    cfg.httpProxy = { enabled: proxy.enabled === true, url: proxy.url ?? '', username: proxy.username, password: proxy.password }
    await SavePersistentConfig(__name__, cfg)
    await applyProxyToDefaultClient()
}

async function createHttpProxyClient(proxy: GitHttpProxyConfig) {
    let { HttpProxyClient } = await import('partic2/proxyTool1/httpp')
    let { createTcpTunnelDirectly } = await import('partic2/proxyTool1/base')
    let proxyUrl = new URL(/^[a-zA-Z][a-zA-Z0-9+.-]*:\/\//.test(proxy.url) ? proxy.url : 'http://' + proxy.url)
    assert(proxyUrl.protocol === 'http:', 'Only http:// proxy is supported.')
    let proxyPort = proxyUrl.port === '' ? 80 : Number(proxyUrl.port)
    assert(Number.isInteger(proxyPort) && proxyPort > 0, 'Invalid proxy port.')
    let proxyClient = new HttpProxyClient()
    if (proxy.username != undefined && proxy.username !== '') {
        let { Buffer } = await import('buffer')
        proxyClient.proxyAuthorization = 'Basic ' + Buffer.from(proxy.username + ':' + (proxy.password ?? ''), 'utf8').toString('base64')
    }
    await proxyClient.setServer(() => createTcpTunnelDirectly({ host: proxyUrl.hostname, port: proxyPort }))
    return proxyClient
}

//Adapted to the same request contract as the default client in pkgfetcher.
async function createProxiedHttp(proxy: GitHttpProxyConfig) {
    let { HttpClient } = await import('partic2/tjshelper/httpprot')
    let proxyClient = await createHttpProxyClient(proxy)
    let client = new HttpClient()
    client.setConnector(async (url: URL) => {
        let isSsl = url.protocol === 'https:' || url.protocol === 'wss:'
        let port = url.port === '' ? (isSsl ? 443 : 80) : Number(url.port)
        let tunnel = await proxyClient.connect({ host: url.hostname, port })
        let streams: { r: ReadableStream, w: WritableStream } = { r: tunnel[0], w: tunnel[1] }
        if (isSsl) {
            let { createTlsStream } = await import('partic2/tjshelper/tjsutil')
            let tls =await createTlsStream(streams , url.hostname);
            streams = { r: tls.r, w: tls.w }
        }
        return { r: new ExtendStreamReader(streams.r.getReader()), w: streams.w.getWriter() }
    })
    return {
        async request(c: {
            onProgress?: any
            url: string
            method?: string
            headers?: Record<string, string>
            body?: string | Uint8Array | AsyncIterableIterator<Uint8Array<ArrayBuffer>>
        }) {
            c.method = c.method ?? 'GET'
            c.headers = c.headers ?? {}
            if (typeof c.body === 'object' && c.body != null && (Symbol.asyncIterator in c.body)) {
                let bodyPart: { buffer: ArrayBuffer, byteLength: number, byteOffset: number }[] = []
                let t2 = c.body[Symbol.asyncIterator]()
                try {
                    for (let t1 = await t2.next(); !t1.done; t1 = await t2.next()) {
                        bodyPart.push(t1.value)
                    }
                } finally {
                    t2.return?.()
                }
                c.body = new Uint8Array(ArrayBufferConcat(bodyPart))
            }
            let req = new Request(c.url, { method: c.method, headers: c.headers, body: c.body as any })
            let res = await client.fetch(req)
            let body: any = res.body == null ? null : function (stream: ReadableStream) {
                const reader = stream.getReader()
                return {
                    next() {
                        return reader.read()
                    },
                    return() {
                        reader.releaseLock()
                        return {}
                    },
                    [Symbol.asyncIterator]() {
                        return this
                    },
                }
            }(res.body)
            let headers: Record<string, string> = {}
            res.headers.forEach((key: string, value: string) => {
                headers[key] = value
            })
            return {
                url: res.url || c.url,
                method: c.method,
                statusCode: res.status,
                statusMessage: res.statusText,
                body,
                headers,
            }
        }
    }
}

let originalHttp: any = null

//Replace defaultGitClient.http in place. The Singleton caches the client object,
//so no cache reset is needed when the proxy config changes.
async function applyProxyToDefaultClient() {
    if (getWWWRoot().startsWith('http')) return
    let client: any = await defaultGitClient.get()
    if (originalHttp == null) originalHttp = client.http
    let proxy = await getHttpProxyConfig()
    if (!proxy.enabled || proxy.url.trim() === '') {
        client.http = originalHttp
        return
    }
    client.http = await createProxiedHttp(proxy)
}

//Ensure this module(and the patched client above) is loaded in the current context.
export async function installGitHttpClient() {
    await applyProxyToDefaultClient()
}

//Check that a CONNECT tunnel through the configured proxy can be established.
export async function testHttpProxy(proxy?: GitHttpProxyConfig, targetHost = 'www.gitee.com', targetPort = 443) {
    proxy = proxy ?? await getHttpProxyConfig()
    assert(proxy.enabled && proxy.url.trim() !== '', 'HTTP proxy is not enabled.')
    let proxyClient = await createHttpProxyClient(proxy)
    let tunnel = await proxyClient.connect({ host: targetHost, port: targetPort })
    try {
        await tunnel[0].cancel()
        await tunnel[1].close()
    } catch (err) { }
}
