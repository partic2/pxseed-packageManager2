import { ArrayBufferConcat, assert, requirejs, sleep } from 'partic2/jsutils1/base'
import { defaultHttpClient, GetPersistentConfig, getWWWRoot, SavePersistentConfig } from 'partic2/jsutils1/webutils'
import { ExtendStreamReader } from 'partic2/CodeRunner/jsutils2'
import { defaultGitClient } from 'partic2/packageManager/pkgfetcher'
import { easyCallRemoteJsonFunction, getPersistentRegistered, ServerHostRpcName } from 'partic2/pxprpcClient/registry'
import { getNodeCompatApi } from 'pxseedBuildScript/util'

let __name__ = requirejs.getLocalRequireModule(require)

export interface GitHttpProxyConfig {
    enabled: boolean
    url: string
    username?: string
    password?: string
}

export interface GitWebSocketProxyConfig {
    enabled: boolean
    url: string
    key?: string
}

export type GitProxyType = 'http' | 'websocket'

export async function getProxyType(): Promise<GitProxyType> {
    let cfg = await GetPersistentConfig(__name__)
    return cfg.proxyType === 'websocket' ? 'websocket' : 'http'
}

export async function getHttpProxyConfig(): Promise<GitHttpProxyConfig> {
    let cfg = await GetPersistentConfig(__name__)
    let proxy = cfg.httpProxy ?? {}
    return { enabled: proxy.enabled === true, url: proxy.url ?? '', username: proxy.username, password: proxy.password }
}

export async function setHttpProxyConfig(proxy: GitHttpProxyConfig) {
    let cfg = await GetPersistentConfig(__name__)
    cfg.proxyType = 'http'
    cfg.httpProxy = { enabled: proxy.enabled === true, url: proxy.url ?? '', username: proxy.username, password: proxy.password }
    //The saved proxy type is the only active one, disable the other.
    cfg.wsProxy = { ...(cfg.wsProxy ?? {}), enabled: false }
    await SavePersistentConfig(__name__, cfg)
    await applyProxyToDefaultClient()
}

export async function getWebSocketProxyConfig(): Promise<GitWebSocketProxyConfig> {
    let cfg = await GetPersistentConfig(__name__)
    let proxy = cfg.wsProxy ?? {}
    return { enabled: proxy.enabled === true, url: proxy.url ?? '', key: proxy.key }
}

export async function setWebSocketProxyConfig(proxy: GitWebSocketProxyConfig) {
    let cfg = await GetPersistentConfig(__name__)
    cfg.proxyType = 'websocket'
    cfg.wsProxy = { enabled: proxy.enabled === true, url: proxy.url ?? '', key: proxy.key }
    //The saved proxy type is the only active one, disable the other.
    cfg.httpProxy = { ...(cfg.httpProxy ?? {}), enabled: false }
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

async function createWebSocketProxyClient(proxy: GitWebSocketProxyConfig) {
    let { WebSocketProxyClient } = await import('partic2/proxyTool1/wsproxy')
    let proxyUrl = new URL(/^[a-zA-Z][a-zA-Z0-9+.-]*:\/\//.test(proxy.url) ? proxy.url : 'ws://' + proxy.url)
    assert(proxyUrl.protocol === 'ws:' || proxyUrl.protocol === 'wss:', 'Only ws:// or wss:// proxy is supported.')
    let key = proxy.key?.trim()
    let proxyClient = new WebSocketProxyClient(key === '' || key == undefined ? undefined : key)
    await proxyClient.setServer(proxyUrl.toString())
    return proxyClient
}

interface ProxyTunnelClient {
    connect(target: { host?: string, port?: number }): Promise<[ReadableStream<Uint8Array>, WritableStream<Uint8Array>]>
}

//Adapted to the same request contract as the default client in pkgfetcher.
async function createProxiedHttp(proxyClient: ProxyTunnelClient) {
    let { HttpClient } = await import('partic2/tjshelper/httpprot')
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
    let httpProxy = await getHttpProxyConfig()
    let wsProxy = await getWebSocketProxyConfig()
    let proxyClient: ProxyTunnelClient | null = null
    if (wsProxy.enabled && wsProxy.url.trim() !== '') {
        proxyClient = await createWebSocketProxyClient(wsProxy)
    } else if (httpProxy.enabled && httpProxy.url.trim() !== '') {
        proxyClient = await createHttpProxyClient(httpProxy)
    }
    if (proxyClient == null) {
        client.http = originalHttp
        return
    }
    client.http = await createProxiedHttp(proxyClient)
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

//Check that a websocket proxy can tunnel to the target.
export async function testWebSocketProxy(proxy?: GitWebSocketProxyConfig, targetHost = 'www.gitee.com', targetPort = 443) {
    proxy = proxy ?? await getWebSocketProxyConfig()
    assert(proxy.enabled && proxy.url.trim() !== '', 'WebSocket proxy is not enabled.')
    let proxyClient = await createWebSocketProxyClient(proxy)
    let tunnel = await proxyClient.connect({ host: targetHost, port: targetPort })
    try {
        await tunnel[0].cancel()
        await tunnel[1].close()
    } catch (err) { }
}

// ---------------------------------------------------------------------------
// Git remote sync
// ---------------------------------------------------------------------------
export interface GitRemoteEntry {
    remote: string
    url: string
}

export interface PackageGitRemoteSyncResult {
    packageName: string
    dir: string
    //Reason why the package has been skipped, undefined means the sync has been applied.
    skipped?: string
    added: GitRemoteEntry[]
    removed: GitRemoteEntry[]
    unchanged: GitRemoteEntry[]
}

export interface PackageGitRemoteInspectResult {
    packageName: string
    dir: string
    //Reason why the package can not be synced, undefined means it can be synced.
    skipped?: string
    current: GitRemoteEntry[]
    desired: string[]
    pendingAdd: GitRemoteEntry[]
    pendingRemove: GitRemoteEntry[]
    inSync: boolean
}

function expandRepoUrlTemplate(template: string, pkgFullName: string): string | null {
    let parts = pkgFullName.split('/')
    let scope = parts[0] ?? ''
    let subname = parts[1] ?? ''
    try {
        return new Function('fullname', 'subname', 'scope', 'return `' + template + '`')(pkgFullName, subname, scope) as string
    } catch (err) {
        return null
    }
}

async function getSourceDirOfPackage(pkgName: string) {
    const { path, wwwroot } = await getNodeCompatApi()
    return path.join(wwwroot, '..', 'source', ...pkgName.split('/'))
}

//Repository urls registered for the package scope in PackageDatabases.
async function getPackageRepositoryUrls(pkgName: string) {
    let { PackageDatabases } = await import('partic2/packageManager/registry')
    let scope = pkgName.split('/')[0]
    let templates = await PackageDatabases.getScopeRepo(scope)
    if (templates == null) return []
    let urls = templates.map(t1 => expandRepoUrlTemplate(t1, pkgName)).filter((t1): t1 is string => t1 != null)
    return Array.from(new Set(urls.filter(t1 => t1 !== '')))
}

function remoteNameForUrl(url: string, usedNames: Set<string>) {
    let base = 'repo'
    try {
        let host = new URL(url).hostname
        let labels = host.split('.').filter(t1 => t1 !== '' && t1 !== 'www')
        if (labels.length > 0) base = labels[0]
    } catch (err) { }
    let name = base
    let idx = 2
    while (usedNames.has(name)) {
        name = base + idx
        idx++
    }
    return name
}

async function inspectOnePackageGitRemotes(pkgName: string): Promise<PackageGitRemoteInspectResult> {
    const { fs, path } = await getNodeCompatApi()
    let dir = await getSourceDirOfPackage(pkgName)
    let result: PackageGitRemoteInspectResult = {
        packageName: pkgName, dir, current: [], desired: [],
        pendingAdd: [], pendingRemove: [], inSync: true,
    }
    try {
        await fs.access(path.join(dir, '.git'))
    } catch (err) {
        result.skipped = 'not a git repository'
        return result
    }
    let repoUrls = await getPackageRepositoryUrls(pkgName)
    if (repoUrls.length === 0) {
        result.skipped = 'no repository registered'
        return result
    }
    let git = await import('partic2/packageManager/prebuilt/isomorphic-git')
    let client = await defaultGitClient.get()
    let remotes: GitRemoteEntry[] = await git.listRemotes({ ...client, dir })
    let desiredUrls = new Set(repoUrls)
    result.current = remotes
    result.desired = repoUrls
    //Strict alignment: remotes not registered are removed.
    result.pendingRemove = remotes.filter(t1 => !desiredUrls.has(t1.url))
    let remain = remotes.filter(t1 => desiredUrls.has(t1.url))
    let existingUrls = new Set(remain.map(t1 => t1.url))
    let usedNames = new Set(remain.map(t1 => t1.remote))
    for (let url of repoUrls) {
        if (existingUrls.has(url)) continue
        let remote = remoteNameForUrl(url, usedNames)
        usedNames.add(remote)
        existingUrls.add(url)
        result.pendingAdd.push({ remote, url })
    }
    result.inSync = result.pendingAdd.length === 0 && result.pendingRemove.length === 0
    return result
}

//Read only inspection, used by the ui to show which packages need a sync.
export async function inspectPackageGitRemotes(pkgNames: string[]): Promise<PackageGitRemoteInspectResult[]> {
    let results: PackageGitRemoteInspectResult[] = []
    for (let pkgName of pkgNames) {
        try {
            results.push(await inspectOnePackageGitRemotes(pkgName))
        } catch (err: any) {
            results.push({
                packageName: pkgName, dir: '', skipped: err?.message ?? String(err),
                current: [], desired: [], pendingAdd: [], pendingRemove: [], inSync: true
            })
        }
    }
    return results
}

async function syncOnePackageGitRemotes(pkgName: string): Promise<PackageGitRemoteSyncResult> {
    let inspected = await inspectOnePackageGitRemotes(pkgName)
    let result: PackageGitRemoteSyncResult = {
        packageName: pkgName, dir: inspected.dir, skipped: inspected.skipped,
        added: [], removed: [], unchanged: [],
    }
    if (inspected.skipped != undefined) return result
    let git = await import('partic2/packageManager/prebuilt/isomorphic-git')
    let client = await defaultGitClient.get()
    for (let t1 of inspected.pendingRemove) {
        await git.deleteRemote({ ...client, dir: inspected.dir, remote: t1.remote })
        result.removed.push(t1)
    }
    for (let t1 of inspected.pendingAdd) {
        await git.addRemote({ ...client, dir: inspected.dir, remote: t1.remote, url: t1.url })
        result.added.push(t1)
    }
    let removedNames = new Set(inspected.pendingRemove.map(t1 => t1.remote))
    result.unchanged = inspected.current.filter(t1 => !removedNames.has(t1.remote))
    return result
}

//Align the git remotes of each package git repository with the repositories
//registered in PackageDatabases for the package scope.
export async function syncPackageGitRemotes(pkgNames: string[]): Promise<PackageGitRemoteSyncResult[]> {
    let results: PackageGitRemoteSyncResult[] = []
    for (let pkgName of pkgNames) {
        try {
            results.push(await syncOnePackageGitRemotes(pkgName))
        } catch (err: any) {
            results.push({
                packageName: pkgName, dir: '', skipped: err?.message ?? String(err),
                added: [], removed: [], unchanged: []
            })
        }
    }
    return results
}

// ---------------------------------------------------------------------------
// Server host control
// ---------------------------------------------------------------------------
//Ask the server host process to exit. This runs on the server worker, the real
//exit happens in ServerHost where process.exit is available.
export async function serverHostExit() {
    easyCallRemoteJsonFunction(await (await getPersistentRegistered(ServerHostRpcName))!.ensureConnected(),
        'partic2/packageManager2/registry', '__exitServerHostProcess', []).catch(() => { })
    await sleep(100)
}

export function __exitServerHostProcess() {
    let g: any = globalThis
    if (g.process != undefined && typeof g.process.exit === 'function') {
        g.process.exit(0)
    } else if (typeof g.close === 'function') {
        g.close()
    }
}

// ---------------------------------------------------------------------------
// Git status
// ---------------------------------------------------------------------------
export interface GitStatusFileEntry {
    path: string
    //Porcelain style two letter code, e.g. 'M ', ' M', 'A ', 'D ', '??'.
    code: string
}

export interface PackageGitStatusResult {
    packageName: string
    dir: string
    //Reason why the package has been skipped, undefined means status has been read.
    skipped?: string
    branch?: string
    changes: GitStatusFileEntry[]
}

//Convert a statusMatrix row into a porcelain style two letter code.
//head/workdir/stage: 0 absent, 1 identical, 2 different, 3 (stage) different from both.
function gitStatusRowCode(head: number, workdir: number, stage: number): string | null {
    if (head === 1 && workdir === 1 && stage === 1) return null
    //New file which is not tracked yet.
    if (head === 0 && workdir === 2 && stage === 0) return '??'
    let x = ' '
    if (head === 0) {
        if (stage !== 0) x = 'A'
    } else if (stage === 0) {
        x = 'D'
    } else if (stage !== 1) {
        x = 'M'
    }
    let y = ' '
    if (workdir === 2) y = 'M'
    else if (workdir === 0) y = 'D'
    if (x === ' ' && y === ' ') return null
    //Deleted from both the index and the workdir.
    if (x === 'D' && y === 'D') return 'D '
    if (x === ' ' && head === 0) return '??'
    return x + y
}

async function inspectOnePackageGitStatus(pkgName: string): Promise<PackageGitStatusResult> {
    const { fs, path } = await getNodeCompatApi()
    let dir = await getSourceDirOfPackage(pkgName)
    let result: PackageGitStatusResult = { packageName: pkgName, dir, changes: [] }
    try {
        await fs.access(path.join(dir, '.git'))
    } catch (err) {
        result.skipped = 'not a git repository'
        return result
    }
    let git = await import('partic2/packageManager/prebuilt/isomorphic-git')
    let client = await defaultGitClient.get()
    try {
        let branch = await git.currentBranch({ ...client, dir, fullname: false })
        if (typeof branch === 'string') result.branch = branch
    } catch (err) { }
    let matrix: any[] = await git.statusMatrix({ ...client, dir })
    let changes: GitStatusFileEntry[] = []
    for (let row of matrix) {
        let code = gitStatusRowCode(Number(row[1]), Number(row[2]), Number(row[3]))
        if (code != null) changes.push({ path: String(row[0]), code })
    }
    changes.sort((a, b) => a.path < b.path ? -1 : (a.path > b.path ? 1 : 0))
    result.changes = changes
    return result
}

//Read only git status of each package source repository.
export async function inspectPackageGitStatus(pkgNames: string[]): Promise<PackageGitStatusResult[]> {
    let results: PackageGitStatusResult[] = []
    for (let pkgName of pkgNames) {
        try {
            results.push(await inspectOnePackageGitStatus(pkgName))
        } catch (err: any) {
            results.push({
                packageName: pkgName, dir: '', skipped: err?.message ?? String(err), changes: []
            })
        }
    }
    return results
}

// ---------------------------------------------------------------------------
// PackageDatabases repository scope management
// ---------------------------------------------------------------------------
export interface ScopeRepoConfig {
    scope: string
    //Url templates in priority order, the first one is tried first.
    repos: string[]
}

export interface RepoHostProbeResult {
    template: string
    //Expanded url and origin used for the probe, undefined when the template is invalid.
    url?: string
    origin?: string
    ok: boolean
    latencyMs?: number
    statusCode?: number
    error?: string
}

export interface ScopeRepoProbeResult {
    scope: string
    //Probe result of each repository, aligned with the probed repository list.
    probes: RepoHostProbeResult[]
    //Repositories reordered by probe result: reachable hosts first, faster ones first.
    suggested: string[]
    //True when the suggested order differs from the probed order.
    changed: boolean
    //True when the suggested order has been persisted.
    saved: boolean
}

//Timeout of one host probe, a host that does not answer in time is treated as unreachable.
const repoProbeTimeoutMs = 8000

async function getPackageDatabases() {
    let { PackageDatabases } = await import('partic2/packageManager/registry')
    return PackageDatabases
}

export async function listRepoScopes(): Promise<ScopeRepoConfig[]> {
    let repositoryRegistry = await getPackageDatabases()
    let result: ScopeRepoConfig[] = []
    for await (let item of repositoryRegistry.iterateScopes()) {
        result.push(item)
    }
    return result
}

//Replace the whole repository list of a scope, order is the priority.
export async function setScopeRepos(scope: string, repos: string[]): Promise<ScopeRepoConfig[]> {
    scope = scope.trim()
    assert(scope !== '', 'Scope name is required.')
    assert(scope.indexOf('/') < 0, 'Scope name should not contain "/".')
    let clean: string[] = []
    for (let t1 of repos) {
        let t2 = String(t1).trim()
        if (t2 === '' || clean.includes(t2)) continue
        clean.push(t2)
    }
    let repositoryRegistry = await getPackageDatabases()
    await repositoryRegistry.setScopeRepo(scope, clean)
    return await listRepoScopes()
}

//Expand the template with a placeholder package name, so the host can be tested
//without knowing a real package in this scope.
function repoProbeTarget(template: string, scope: string) {
    let url = expandRepoUrlTemplate(String(template).trim(), scope + '/probe')
    if (url == null || url.trim() === '') return null
    try {
        let parsed = new URL(url.trim())
        if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return null
        return { url: url.trim(), origin: parsed.origin }
    } catch (err) {
        return null
    }
}

//One http request is enough to know whether the host is reachable from the server.
async function probeOneRepoHost(template: string, scope: string): Promise<RepoHostProbeResult> {
    let target = repoProbeTarget(template, scope)
    if (target == null) return { template, ok: false, error: 'invalid-repository-url' }
    let controller = new AbortController()
    let timer = setTimeout(() => controller.abort(), repoProbeTimeoutMs)
    let startedAt = Date.now()
    try {
        let resp = await defaultHttpClient.fetch(target.origin + '/', { method: 'GET', signal: controller.signal })
        let latencyMs = Date.now() - startedAt
        //Any http answer means the host is reachable, the body is not needed.
        try {
            resp.body?.cancel().catch(() => { })
        } catch (err) { }
        return { template, url: target.url, origin: target.origin, ok: true, latencyMs, statusCode: resp.status }
    } catch (err: any) {
        return {
            template, url: target.url, origin: target.origin, ok: false,
            latencyMs: Date.now() - startedAt, error: err?.message ?? String(err)
        }
    } finally {
        clearTimeout(timer)
    }
}

function reorderByProbeResult(repos: string[], probes: RepoHostProbeResult[]) {
    let latencyOf = new Map<string, number>()
    probes.forEach((t1, idx) => {
        if (t1.ok) latencyOf.set(repos[idx], t1.latencyMs ?? Number.MAX_SAFE_INTEGER)
    })
    return repos.map((t1, idx) => {
        return { repo: t1, idx, latency: latencyOf.get(t1) }
    }).sort((a, b) => {
        if (a.latency != undefined && b.latency == undefined) return -1
        if (a.latency == undefined && b.latency != undefined) return 1
        if (a.latency != undefined && b.latency != undefined && a.latency !== b.latency) {
            return a.latency - b.latency
        }
        return a.idx - b.idx
    }).map(t1 => t1.repo)
}

//Probe every distinct host of the scope repositories concurrently and suggest an
//order with reachable and faster repositories first.
export async function probeScopeRepos(scope: string, repos?: string[]): Promise<ScopeRepoProbeResult> {
    let sourceRepos = repos
    if (sourceRepos == undefined) {
        let repositoryRegistry = await getPackageDatabases()
        sourceRepos = await repositoryRegistry.getScopeRepo(scope.trim()) ?? []
    }
    let repoList: string[] = []
    for (let t1 of sourceRepos) {
        let t2 = String(t1).trim()
        if (t2 === '' || repoList.includes(t2)) continue
        repoList.push(t2)
    }
    let probes = new Map<string, Promise<RepoHostProbeResult>>()
    for (let t1 of repoList) {
        let target = repoProbeTarget(t1, scope)
        if (target == null || probes.has(target.origin)) continue
        probes.set(target.origin, probeOneRepoHost(t1, scope))
    }
    let probeByOrigin = new Map<string, RepoHostProbeResult>()
    await Promise.all(Array.from(probes.entries()).map(async (entry) => {
        probeByOrigin.set(entry[0], await entry[1])
    }))
    let results: RepoHostProbeResult[] = repoList.map(t1 => {
        let target = repoProbeTarget(t1, scope)
        if (target == null) return { template: t1, ok: false, error: 'invalid-repository-url' }
        let originResult = probeByOrigin.get(target.origin)!
        return { ...originResult, template: t1, url: target.url, origin: target.origin }
    })
    let suggested = reorderByProbeResult(repoList, results)
    let changed = suggested.some((t1, idx) => t1 !== repoList[idx])
    return { scope, probes: results, suggested, changed, saved: false }
}

//Probe the scope repositories, then persist them ordered by reachable latency.
export async function optimizeScopeRepoOrder(scope: string, repos?: string[]): Promise<ScopeRepoProbeResult> {
    let result = await probeScopeRepos(scope, repos)
    let repositoryRegistry = await getPackageDatabases()
    await repositoryRegistry.setScopeRepo(scope.trim(), result.suggested)
    result.saved = true
    return result
}
