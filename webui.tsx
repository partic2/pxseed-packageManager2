import * as React from 'preact'
import { ReactRefEx, css, JsxClassComponent } from 'partic2/pComponentUi/domui'
import { bindToRemoteRpcTask, easyCallRemoteJsonFunction, getPersistentRegistered, importRemoteModule, ServerHostWorker1Rpc, ServerHostWorker1RpcName } from 'partic2/pxprpcClient/registry'
import { GenerateRandomString, LogHandlerArg0, Task, assert, requirejs, throwIfAbortError } from 'partic2/jsutils1/base'
import { GetPersistentConfig, getResourceManager, path, RequestDownload, SavePersistentConfig, selectFile, useDeviceWidth } from 'partic2/jsutils1/webutils'
import { promptWithForm, SimpleReactForm1, ValueCheckBox } from 'partic2/pComponentUi/input'
import { alert, confirm, prompt, ensureRootWindowContainer, language, rootWindowGroup, appendFloatWindow, removeFloatWindow, WindowComponent } from 'partic2/pComponentUi/window'
import { Singleton, utf8conv } from 'partic2/CodeRunner/jsutils2'
import { setPackageManagerWebuiEntry } from 'partic2/packageManager/webui'

var registryModuleName = 'partic2/packageManager/registry'

export var __name__ = requirejs.getLocalRequireModule(require)

import type * as registryModType from 'partic2/packageManager/registry'
import type { PxseedConfig } from 'pxseedBuildScript/buildlib'
import { PlainTextEditorInput, TextEditor } from 'partic2/pComponentUi/texteditor'
import { DefaultWorkspaceWindowComponent, NewWindowHandle, NewWindowHandleLists, openNewWindow, openNewWindowPipeline } from 'partic2/pComponentUi/workspace'
import { ReactDragController } from 'partic2/pComponentUi/transform'
import { getSimpleFileSystemFromPxprpc, getSimpleFileSysteNormalizedWWWRoot } from 'partic2/CodeRunner/JsEnviron'
import { getIconUrl } from 'partic2/pxseedMedia1/index1'
import { StyledWindow } from './windowstyle'

let resourceManager = getResourceManager(__name__)

// ---------------------------------------------------------------------------
// i18n
// ---------------------------------------------------------------------------
let i18n = {
    packageManager: 'Package Manager',
    searchPlaceholder: 'Search packages by name or description...',
    searchPlaceholderMobile: 'Search packages...',
    install: 'Install',
    installHint: 'URL or package name (e.g. partic2/xxx or https://...)',
    installBtn: 'Install',
    uninstall: 'Uninstall',
    upgrade: 'Upgrade',
    launch: 'Launch',
    createPackage: 'Create Package',
    exportInstallation: 'Export',
    importInstallation: 'Import',
    upgradeCorePackages: 'Upgrade Core',
    cleanPackageInstallCache: 'Clean Cache',
    updatePackageIndex: 'Update Index',
    openNotebook: 'Notebook',
    refresh: 'Refresh',
    allPackages: 'All',
    webuiOnly: 'WebUI only',
    showing: 'Showing',
    packages: 'packages',
    noPackages: 'No packages found.',
    ready: 'Ready',
    installing: 'Installing...',
    uninstalling: 'Uninstalling...',
    upgrading: 'Upgrading...',
    cleaning: 'Cleaning...',
    updating: 'Updating index...',
    upgradingCore: 'Upgrading core packages...',
    done: 'Done',
    error: 'Error',
    confirmUninstall: 'Uninstall package',
    confirmUpgradeCore: 'Upgrade pxseed core packages?',
    description: 'Description',
    name: 'Name',
    loaders: 'Loaders',
    dependencies: 'Dependencies',
    webuiEntry: 'WebUI entry',
    webuiLabel: 'WebUI label',
    webuiIcon: 'WebUI icon',
    clean: 'Clean',
    repositories: 'Repositories',
    packageName: 'Package name',
    urlOrPackageName: 'URL / package name',
    backToV1:'Back to v1.0',
    fileManager: 'Files',
    windowList: 'Windows',
    noWindows: 'No open windows',
    scanQr: 'Scan QR',
    more: 'More',
    proxySettings: 'Proxy',
    proxyEnable: 'Enable proxy',
    proxyType: 'Proxy type',
    proxyUrl: 'Proxy URL',
    proxyUsername: 'Username (optional)',
    proxyPassword: 'Password (optional)',
    proxyKey: 'Key (optional)',
    testProxy: 'Test',
    proxyTestOk: 'Proxy connection OK.',
    proxySaved: 'Saved.',
    on: 'On',
    off: 'Off',
    viewLog: 'Logs',
    logTitle: 'Operation Log',
    clearLog: 'Clear',
    logEmpty: 'No log output yet.',
    installDone: 'Installation finished',
    uninstallDone: 'Uninstall finished',
    upgradeDone: 'Upgrade finished',
    upgradeCoreDone: 'Core packages upgraded',
    cleanDone: 'Cache cleaned',
    updateIndexDone: 'Package index updated',
    syncRemotes: 'Sync Git Remotes',
    syncRemotesHint: 'Set the git remotes of each selected package repository to match the repositories registered for its scope in RepositoriesRegistry. Remotes that are not registered will be removed.',
    syncingRemotes: 'Syncing git remotes...',
    checkingRemotes: 'Checking git remotes...',
    syncRemotesNone: 'No package git repository with registered repositories was found.',
    syncRemotesAllInSync: 'All git remotes are already in sync.',
    remoteInSync: 'in sync',
    syncRemotesDone: 'Git remotes synced',
    syncRemotesSkipped: 'skipped',
    remoteSkipNotGit: 'not a git repository',
    remoteSkipNoRepo: 'no repository registered',
    gitStatus: 'Preview Changes',
    gitStatusTitle: 'Git Status',
    gitStatusLoading: 'Reading git status...',
    gitStatusChanged: 'repositories changed',
    gitStatusClean: 'No changes',
    gitStatusSkippedLabel: 'skipped',
    gitStatusNoRepos: 'No package repository found.',
    gitStatusFiles: 'files',
    gitStatusRefresh: 'Refresh',
    gitLegend: 'M modified · A added · D deleted · ?? untracked'
}

if (language.get().split('-').includes('zh')) {
    i18n.packageManager = '包管理'
    i18n.searchPlaceholder = '按名称或描述搜索包...'
    i18n.searchPlaceholderMobile = '搜索包...'
    i18n.install = '安装'
    i18n.installHint = 'URL 或包名（如 partic2/xxx 或 https://...）'
    i18n.installBtn = '安装'
    i18n.uninstall = '卸载'
    i18n.upgrade = '升级'
    i18n.launch = '启动'
    i18n.createPackage = '创建包'
    i18n.exportInstallation = '导出'
    i18n.importInstallation = '导入'
    i18n.upgradeCorePackages = '升级核心'
    i18n.cleanPackageInstallCache = '清理缓存'
    i18n.updatePackageIndex = '更新索引'
    i18n.openNotebook = '笔记本'
    i18n.refresh = '刷新'
    i18n.allPackages = '全部'
    i18n.webuiOnly = '仅WebUI'
    i18n.showing = '显示'
    i18n.packages = '个包'
    i18n.noPackages = '未找到匹配的包。'
    i18n.ready = '就绪'
    i18n.installing = '正在安装...'
    i18n.uninstalling = '正在卸载...'
    i18n.upgrading = '正在升级...'
    i18n.cleaning = '正在清理...'
    i18n.updating = '正在更新索引...'
    i18n.upgradingCore = '正在升级核心包...'
    i18n.done = '完成'
    i18n.error = '错误'
    i18n.confirmUninstall = '卸载包'
    i18n.confirmUpgradeCore = '升级 pxseed 核心包？'
    i18n.description = '描述'
    i18n.name = '名称'
    i18n.loaders = '加载器'
    i18n.dependencies = '依赖'
    i18n.webuiEntry = 'WebUI 入口'
    i18n.webuiLabel = 'WebUI 标签'
    i18n.webuiIcon = 'WebUI 图标'
    i18n.clean = '清理'
    i18n.repositories = '仓库'
    i18n.packageName = '包名'
    i18n.urlOrPackageName = 'URL / 包名'
    i18n.backToV1='返回 v1.0 版本'
    i18n.fileManager = '文件管理'
    i18n.windowList = '窗口'
    i18n.noWindows = '暂无打开的窗口'
    i18n.scanQr = '扫描二维码'
    i18n.more = '更多'
    i18n.proxySettings = '代理'
    i18n.proxyEnable = '启用代理'
    i18n.proxyType = '代理类型'
    i18n.proxyUrl = '代理地址'
    i18n.proxyUsername = '用户名（可选）'
    i18n.proxyPassword = '密码（可选）'
    i18n.proxyKey = '密钥（可选）'
    i18n.testProxy = '测试'
    i18n.proxyTestOk = '代理连接正常。'
    i18n.proxySaved = '已保存。'
    i18n.on = '启用'
    i18n.off = '关闭'
    i18n.viewLog = '日志'
    i18n.logTitle = '操作日志'
    i18n.clearLog = '清空'
    i18n.logEmpty = '暂无日志输出。'
    i18n.installDone = '安装完成'
    i18n.uninstallDone = '卸载完成'
    i18n.upgradeDone = '升级完成'
    i18n.upgradeCoreDone = '核心包升级完成'
    i18n.cleanDone = '缓存清理完成'
    i18n.updateIndexDone = '索引更新完成'
    i18n.syncRemotes = '同步 Git Remote'
    i18n.syncRemotesHint = '将所选包源码仓库的 git remote 调整为当前 RepositoriesRegistry 中该包所属 scope 的仓库地址，未在其中的 remote 会被删除。'
    i18n.syncingRemotes = '正在同步 git remote...'
    i18n.checkingRemotes = '正在检查 git remote...'
    i18n.syncRemotesNone = '没有找到可同步的包（需要是 git 仓库且所属 scope 已登记仓库）。'
    i18n.syncRemotesAllInSync = '所有 git remote 均已一致。'
    i18n.remoteInSync = '已一致'
    i18n.syncRemotesDone = 'Git remote 同步完成'
    i18n.syncRemotesSkipped = '已跳过'
    i18n.remoteSkipNotGit = '不是 git 仓库'
    i18n.remoteSkipNoRepo = '未登记仓库'
    i18n.gitStatus = '查看修改'
    i18n.gitStatusTitle = 'Git 状态'
    i18n.gitStatusLoading = '正在读取 git 状态...'
    i18n.gitStatusChanged = '个仓库有修改'
    i18n.gitStatusClean = '无修改'
    i18n.gitStatusSkippedLabel = '已跳过'
    i18n.gitStatusNoRepos = '没有找到包仓库。'
    i18n.gitStatusFiles = '个文件'
    i18n.gitStatusRefresh = '刷新'
    i18n.gitLegend = 'M 修改 · A 新增 · D 删除 · ?? 未跟踪'
}

// ---------------------------------------------------------------------------
// Remote modules
// ---------------------------------------------------------------------------
let remoteModule = {
    registry: new Singleton(async () => {
        return await importRemoteModule(
            await (await getPersistentRegistered(ServerHostWorker1RpcName))!.ensureConnected(),
            'partic2/packageManager/registry'
        ) as typeof import('partic2/packageManager/registry')
    }),
    jsutils2: new Singleton(async () => {
        return await importRemoteModule(
            await (await getPersistentRegistered(ServerHostWorker1RpcName))!.ensureConnected(),
            'partic2/CodeRunner/jsutils2'
        ) as typeof import('partic2/CodeRunner/jsutils2')
    }),
    pm2Registry: new Singleton(async () => {
        return await importRemoteModule(
            await (await getPersistentRegistered(ServerHostWorker1RpcName))!.ensureConnected(),
            'partic2/packageManager2/registry'
        ) as typeof import('./registry')
    })
}

let remoteFs: Singleton<Awaited<ReturnType<typeof getSimpleFileSystemFromPxprpc>>> | null = null
async function getRemoteFileSystem() {
    if (remoteFs == null) {
        remoteFs = new Singleton(async () => {
            return await getSimpleFileSystemFromPxprpc(
                await (await getPersistentRegistered(ServerHostWorker1RpcName))!.ensureConnected()
            )
        })
    }
    let fs = await remoteFs.get()
    assert(fs != undefined, 'Server does not provide file system access.')
    return fs
}

// ---------------------------------------------------------------------------
// Shared helpers
// ---------------------------------------------------------------------------

export async function startWebuiForPackage(pkgName: string) {
    let registry = await remoteModule.registry.get()
    let config1 = await registry.getPxseedConfigForPackage(pkgName)
    assert(config1 != null, 'package not found.')
    assert(config1.extra?.[registryModuleName]?.webui != undefined, 'No webui info found in package')
    let pmopt = config1.extra[registryModuleName] as registryModType.PackageManagerConfig
    let entry = pmopt.webui!.entry
    if (entry.startsWith('.')) {
        entry = path.join(pkgName, entry)
    }
    let entryModule = await import(entry)
    if (entryModule.main != undefined) {
        Task.fork(function* (): Generator<any, any> {
            let r: any = null
            if (entryModule.main.constructor.name == 'GeneratorFunction') {
                r = yield* entryModule.main('webui')
            } else {
                r = entryModule.main('webui')
                if (r instanceof Promise) {
                    r = yield r
                }
            }
        }).run()
    }
}

// ---------------------------------------------------------------------------
// Theme
// ---------------------------------------------------------------------------
const theme = {
    pageBg: '#f1f5f9',
    cardBg: '#ffffff',
    border: '#e2e8f0',
    borderStrong: '#cbd5e1',
    text: '#0f172a',
    textMuted: '#64748b',
    textFaint: '#94a3b8',
    primary: '#2563eb',
    primaryHover: '#1d4ed8',
    primarySoft: '#dbeafe',
    danger: '#dc2626',
    dangerSoft: '#fee2e2',
    success: '#16a34a',
    successSoft: '#dcfce7',
    warning: '#d97706',
    warningSoft: '#fef3c7',
    hoverBg: '#f8fafc',
    inputBg: '#ffffff',
    radius: '10px',
    radiusSm: '6px',
    shadow: '0 1px 3px rgba(15,23,42,0.08), 0 1px 2px rgba(15,23,42,0.04)',
    shadowHover: '0 4px 12px rgba(15,23,42,0.12)',
}

// ---------------------------------------------------------------------------
// Operation log
// ---------------------------------------------------------------------------
interface PackageLogEntry {
    level: LogHandlerArg0['level']
    label: string
    message: string
    time: number
}

//Keeps the whole session log client side, so the log window can be opened
//at any time (even after an operation finished) without losing entries.
class PackageLogStore {
    entries: PackageLogEntry[] = []
    version = 0
    private listeners = new Set<() => void>()
    addLevel(level: LogHandlerArg0['level'], label: string, message: string) {
        this.entries.push({ level, label, message, time: Date.now() })
        this.trim()
        this.notify()
    }
    addEvent(event: LogHandlerArg0) {
        this.addLevel(event.level, event.label, (event.msg ?? []).map(t => String(t)).join(' '))
    }
    separator(title: string) {
        this.addLevel('info', '', '──────── ' + title + ' ────────')
    }
    clear() {
        if (this.entries.length === 0) return
        this.entries = []
        this.notify()
    }
    subscribe(listener: () => void) {
        this.listeners.add(listener)
        return () => { this.listeners.delete(listener) }
    }
    private trim() {
        if (this.entries.length > 3000) this.entries.splice(0, this.entries.length - 3000)
    }
    private notify() {
        this.version++
        for (let t1 of this.listeners) t1()
    }
}

function logLevelColor(level: LogHandlerArg0['level']) {
    switch (level) {
        case 'error': return '#fca5a5'
        case 'warning': return '#fcd34d'
        case 'debug': return '#94a3b8'
        default: return '#e2e8f0'
    }
}

function describeRemoteSkipReason(reason: string) {
    switch (reason) {
        case 'not a git repository': return i18n.remoteSkipNotGit
        case 'no repository registered': return i18n.remoteSkipNoRepo
        default: return reason
    }
}

class PackageLogWindow extends React.Component<{ store: PackageLogStore }, { version: number }> {
    state = { version: 0 }
    contentRef = new ReactRefEx<HTMLDivElement>()
    private unsubscribe: (() => void) | null = null
    private refreshTimer: any = null
    componentDidMount() {
        this.unsubscribe = this.props.store.subscribe(() => {
            if (this.refreshTimer != null) return
            this.refreshTimer = setTimeout(() => {
                this.refreshTimer = null
                this.setState({ version: this.props.store.version })
            }, 100)
        })
        this.setState({ version: this.props.store.version })
        this.scrollToEnd()
    }
    componentWillUnmount() {
        this.unsubscribe?.()
        this.unsubscribe = null
        if (this.refreshTimer != null) {
            clearTimeout(this.refreshTimer)
            this.refreshTimer = null
        }
    }
    componentDidUpdate() {
        this.scrollToEnd()
    }
    private scrollToEnd() {
        let el = this.contentRef.current
        if (el != null) el.scrollTop = el.scrollHeight
    }
    render() {
        let entries = this.props.store.entries
        return <div className={css.flexColumn} style={{ height: '100%', minWidth: '420px', minHeight: '260px' }}>
            <div ref={this.contentRef} style={{
                flexGrow: 1, overflow: 'auto', background: '#0b1220', padding: '8px 10px',
                fontFamily: 'Consolas, Menlo, monospace', fontSize: '12px', lineHeight: '1.5',
            }}>
                {entries.length === 0 ? (
                    <div style={{ color: '#64748b' }}>{i18n.logEmpty}</div>
                ) : entries.map((t1, idx) => (
                    <div key={idx} style={{ whiteSpace: 'pre-wrap', wordBreak: 'break-all', color: logLevelColor(t1.level) }}>
                        <span style={{ color: '#64748b' }}>{new Date(t1.time).toLocaleTimeString()} </span>
                        {t1.label !== '' && <span style={{ color: '#93c5fd' }}>[{t1.label}] </span>}
                        {t1.message}
                    </div>
                ))}
            </div>
            <div className={css.flexRow} style={{
                flexShrink: 0, alignItems: 'center', gap: '8px', padding: '6px 10px',
                background: theme.cardBg, borderTop: '1px solid ' + theme.border,
            }}>
                <div style={{ flexGrow: 1, fontSize: '12px', color: theme.textMuted }}>
                    {entries.length}
                </div>
                <button style={secondaryBtnStyle} onClick={() => this.props.store.clear()}>{i18n.clearLog}</button>
            </div>
        </div>
    }
}

// ---------------------------------------------------------------------------
// Git status preview
// ---------------------------------------------------------------------------
type GitStatusResult = import('./registry').PackageGitStatusResult

function gitStatusColor(code: string) {
    if (code === '??') return theme.textMuted
    if (code.includes('D')) return theme.danger
    if (code.includes('A')) return theme.success
    if (code.includes('M')) return theme.warning
    return theme.text
}

//Read only preview of the git status of every package source repository.
class GitStatusWindow extends JsxClassComponent<{ getPackageNames: () => string[] }> {
    loading = true
    error: string | null = null
    results: GitStatusResult[] = []
    expanded: Record<string, boolean> = {}
    private reloadToken = 0
    componentDidMount() {
        this.reload()
    }
    async reload() {
        let token = ++this.reloadToken
        this.loading = true
        this.error = null
        this.setState({})
        try {
            let pm2Registry = await remoteModule.pm2Registry.get()
            let results = await pm2Registry.inspectPackageGitStatus(this.props.getPackageNames())
            if (token !== this.reloadToken) return
            //非 git 仓库不参与 git 状态预览
            results = results.filter(t1 => t1.skipped !== 'not a git repository')
            results.sort((a, b) => Number(b.changes.length > 0) - Number(a.changes.length > 0))
            this.results = results
            this.loading = false
            this.setState({})
        } catch (err: any) {
            if (token !== this.reloadToken) return
            this.loading = false
            this.error = err?.message ?? String(err)
            this.setState({})
        }
    }
    private renderRepo(repo: GitStatusResult) {
        let expanded = this.expanded[repo.packageName] === true
        let hasChanges = repo.changes.length > 0
        return <div key={repo.packageName} style={{
            marginBottom: '6px', border: '1px solid ' + theme.border,
            borderRadius: theme.radiusSm, background: theme.cardBg, overflow: 'hidden',
        }}>
            <div className={css.flexRow} style={{
                alignItems: 'center', gap: '8px', padding: '7px 10px',
                cursor: hasChanges ? 'pointer' : 'default',
            }} onClick={() => {
                if (!hasChanges) return
                this.expanded[repo.packageName] = !expanded
                this.setState({})
            }}>
                <img src={getIconUrl(repo.skipped != undefined ? 'x.svg' : (hasChanges ? 'git-commit.svg' : 'check.svg'))}
                    style={{ width: '14px', height: '14px', flexShrink: 0, opacity: 0.7 }} />
                <div style={{ flexGrow: 1, minWidth: 0 }}>
                    <div style={{
                        fontSize: '13px', fontWeight: 600, overflow: 'hidden',
                        textOverflow: 'ellipsis', whiteSpace: 'nowrap',
                    }}>{repo.packageName}</div>
                    <div style={{
                        fontSize: '11px', color: theme.textFaint, overflow: 'hidden',
                        textOverflow: 'ellipsis', whiteSpace: 'nowrap',
                    }}>{repo.dir}</div>
                </div>
                {repo.branch != undefined && (
                    <span style={{
                        fontSize: '11px', flexShrink: 0, padding: '1px 6px',
                        background: theme.primarySoft, color: theme.primary,
                        borderRadius: '10px', maxWidth: '140px', overflow: 'hidden',
                        textOverflow: 'ellipsis', whiteSpace: 'nowrap',
                    }}>{repo.branch}</span>
                )}
                <span style={{
                    fontSize: '11px', flexShrink: 0,
                    color: repo.skipped != undefined ? theme.textFaint
                        : (hasChanges ? theme.warning : theme.success),
                }}>
                    {repo.skipped != undefined ? describeRemoteSkipReason(repo.skipped)
                        : (hasChanges ? repo.changes.length + ' ' + i18n.gitStatusFiles : i18n.gitStatusClean)}
                </span>
                {hasChanges && (
                    <img src={getIconUrl(expanded ? 'chevron-down.svg' : 'chevron-right.svg')}
                        style={{ width: '14px', height: '14px', flexShrink: 0, opacity: 0.6 }} />
                )}
            </div>
            {expanded && hasChanges && (
                <div style={{
                    borderTop: '1px solid ' + theme.border, background: theme.hoverBg,
                    maxHeight: '320px', overflow: 'auto',
                }}>
                    {repo.changes.map(t1 => (
                        <div key={t1.path} className={css.flexRow} style={{
                            gap: '8px', padding: '2px 10px', fontSize: '12px',
                        }}>
                            <span style={{
                                width: '24px', flexShrink: 0, color: gitStatusColor(t1.code),
                                fontFamily: 'Consolas, Menlo, monospace', fontWeight: 600,
                            }}>{t1.code}</span>
                            <span style={{ wordBreak: 'break-all' }}>{t1.path}</span>
                        </div>
                    ))}
                </div>
            )}
        </div>
    }
    jsx() {
        let total = this.results.length
        let changed = this.results.filter(t1 => t1.skipped == undefined && t1.changes.length > 0).length
        let skipped = this.results.filter(t1 => t1.skipped != undefined).length
        return <div className={css.flexColumn} style={{
            height: '100%', minWidth: '460px', minHeight: '300px', background: theme.pageBg,
        }}>
            <div className={css.flexRow} style={{
                flexShrink: 0, alignItems: 'center', gap: '8px', padding: '8px 10px',
                background: theme.cardBg, borderBottom: '1px solid ' + theme.border,
            }}>
                <div style={{ fontSize: '13px', fontWeight: 600 }}>{i18n.gitStatusTitle}</div>
                <div style={{ fontSize: '12px', color: theme.textMuted, flexGrow: 1 }}>
                    {changed} {i18n.gitStatusChanged}
                    {skipped > 0 ? ' · ' + skipped + ' ' + i18n.gitStatusSkippedLabel : ''}
                </div>
                <button style={secondaryBtnStyle} onClick={() => this.reload()} disabled={this.loading}>
                    {i18n.gitStatusRefresh}
                </button>
            </div>
            <div style={{ flexGrow: 1, overflow: 'auto', padding: '8px' }}>
                {this.loading ? (
                    <div style={{ fontSize: '12px', color: theme.textMuted }}>{i18n.gitStatusLoading}</div>
                ) : this.error != null ? (
                    <div style={{ fontSize: '12px', color: theme.danger, wordBreak: 'break-all' }}>{this.error}</div>
                ) : total === 0 ? (
                    <div style={{ fontSize: '12px', color: theme.textMuted }}>{i18n.gitStatusNoRepos}</div>
                ) : this.results.map(t1 => this.renderRepo(t1))}
            </div>
            <div style={{
                flexShrink: 0, padding: '5px 10px', fontSize: '11px', color: theme.textFaint,
                background: theme.cardBg, borderTop: '1px solid ' + theme.border,
            }}>{i18n.gitLegend}</div>
        </div>
    }
}

// ---------------------------------------------------------------------------
// Window management (floating window list)
// ---------------------------------------------------------------------------
interface WindowListEntry {
    title: string
    visible: boolean
    index: number
}

class WindowListIcon extends React.Component<{}, {
    hideList: boolean
    listWidth: number
    listHeight: number
    windows: WindowListEntry[]
}> {
    drag = new ReactDragController()
    constructor(props: any, ctx: any) {
        super(props, ctx)
        this.setState({ hideList: true, listWidth: 250, listHeight: 320, windows: [] })
    }
    async updateWindowList() {
        let windows: WindowListEntry[] = []
        for (let i = 0; i < NewWindowHandleLists.value.length; i++) {
            let handle = NewWindowHandleLists.value[i]
            if (handle.parentWindow == undefined) {
                windows.push({ title: handle.title ?? 'Untitle', visible: !(await handle.isHidden()), index: i })
            }
        }
        this.setState({ windows })
    }
    async toggleList() {
        if (this.drag.checkIsMovedSinceLastCheck()) return
        if (this.state.hideList) await this.updateWindowList()
        this.setState({ hideList: !this.state.hideList })
    }
    onWindowListChange = async () => { await this.updateWindowList() }
    componentDidMount() {
        this.setState({
            listWidth: Math.min(250, window.innerWidth),
            listHeight: Math.min(320, window.innerHeight - 32),
        })
        NewWindowHandleLists.onChange.setListener(__name__ + '.WindowListIcon', this.onWindowListChange)
        this.updateWindowList()
    }
    componentWillUnmount() {
        NewWindowHandleLists.onChange.deleteListener(__name__ + '.WindowListIcon')
    }
    render() {
        return <div style={{ position: 'absolute', pointerEvents: 'none' }}
            ref={this.drag.draggedRef({ left: window.innerWidth - this.state.listWidth - 10, top: window.innerHeight - this.state.listHeight - 40 })}>
            <div style={{ width: this.state.listWidth + 'px', height: this.state.listHeight + 'px', display: 'flex', flexDirection: 'column-reverse' }}>
                {this.state.hideList ? null : (
                    <div style={{
                        pointerEvents: 'auto', display: 'flex', flexDirection: 'column', gap: '4px',
                        background: theme.cardBg, border: '1px solid ' + theme.border,
                        borderRadius: theme.radius, boxShadow: theme.shadow, padding: '6px',
                        marginBottom: '8px', overflow: 'auto', maxHeight: '100%',
                    }}>
                        <div style={{ fontSize: '12px', fontWeight: 600, color: theme.textMuted, padding: '2px 6px' }}>{i18n.windowList}</div>
                        {this.state.windows.length === 0 ? (
                            <div style={{ fontSize: '12px', color: theme.textFaint, padding: '4px 6px' }}>{i18n.noWindows}</div>
                        ) : this.state.windows.map(t1 => (
                            <div className={css.flexRow} style={{
                                alignItems: 'center', gap: '6px', padding: '4px 6px',
                                borderRadius: theme.radiusSm, background: t1.visible ? theme.hoverBg : 'transparent',
                            }}>
                                <div style={{
                                    flexGrow: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis',
                                    whiteSpace: 'nowrap', fontSize: '12px', cursor: 'pointer',
                                    color: t1.visible ? theme.text : theme.textMuted,
                                }} onClick={() => NewWindowHandleLists.value[t1.index].activate()}>{t1.title}</div>
                                <img draggable={false} src={t1.visible ? getIconUrl('eye.svg') : getIconUrl('eye-off.svg')}
                                    style={{ width: '14px', height: '14px', cursor: 'pointer', opacity: t1.visible ? 1 : 0.5 }}
                                    onClick={() => {
                                        if (t1.visible) NewWindowHandleLists.value[t1.index].hide()
                                        else NewWindowHandleLists.value[t1.index].activate()
                                    }} />
                            </div>
                        ))}
                    </div>
                )}
            </div>
            <div className={css.flexRow}>
                <div style={{ flexGrow: 1 }} />
                <div draggable={false} style={{
                    pointerEvents: 'auto', touchAction: 'none', width: '40px', height: '40px',
                    borderRadius: '50%', background: theme.primary, display: 'flex',
                    alignItems: 'center', justifyContent: 'center',
                    boxShadow: theme.shadow, margin: '0 8px 8px 0', cursor: 'pointer',
                }} {...this.drag.trigger} onPointerUp={() => this.toggleList()}>
                    <img draggable={false} src={getIconUrl('layers.svg')}
                        style={{ width: '20px', height: '20px', filter: 'brightness(0) invert(1)', touchAction: 'none' }} />
                </div>
            </div>
        </div>
    }
}

export let floatTaskListView = {
    ref: new ReactRefEx() as ReactRefEx<WindowComponent> | null,
    component: null as React.VNode | null,
    windowListIconRef: new ReactRefEx<WindowListIcon>(),
    setHideList(hide: boolean) {
        this.windowListIconRef.current?.setState({ hideList: hide })
    }
}

export function enableFloatTaskListView() {
    if (floatTaskListView.component != null) return
    floatTaskListView.component = <WindowComponent keepTop={true} ref={floatTaskListView.ref} borderless={true} initialLayout={{ left: 0, top: 0, width: 0, height: 0 }}>
        <WindowListIcon ref={floatTaskListView.windowListIconRef} />
    </WindowComponent>
    appendFloatWindow(floatTaskListView.component)
}

export function disableFloatTaskListView() {
    if (floatTaskListView.component != null) {
        removeFloatWindow(floatTaskListView.component)
    }
    floatTaskListView.ref = null
    floatTaskListView.component = null
}

// ---------------------------------------------------------------------------
// Package card
// ---------------------------------------------------------------------------
interface PackageCardProps {
    pkg: PxseedConfig
    onLaunch: () => void
    onUpgrade: () => void
    onUninstall: () => void
}

class PackageCard extends React.Component<PackageCardProps & { compact?: boolean }, { hover: boolean }> {
    constructor(props: PackageCardProps & { compact?: boolean }, ctx: any) {
        super(props, ctx)
        this.setState({ hover: false })
    }
    get pmopt(): registryModType.PackageManagerConfig | undefined {
        return this.props.pkg.extra?.[registryModuleName]
    }
    hasWebui(): boolean {
        return this.pmopt?.webui != undefined
    }
    iconUrl(): string {
        let icon = this.pmopt?.webui?.icon
        if (icon == undefined || icon == '') {
            return getIconUrl('package.svg')
        }
        return resourceManager.getUrl(icon)
    }
    label(): string {
        return this.pmopt?.webui?.label ?? this.props.pkg.name
    }
    render() {
        let pkg = this.props.pkg
        let hasWebui = this.hasWebui()
        let desc = pkg.description ?? ''
        if (this.props.compact) {
            return (
                <div style={{
                    background: theme.cardBg,
                    border: '1px solid ' + theme.border,
                    borderRadius: theme.radius,
                    padding: '8px 10px',
                    margin: '4px 0',
                    width: '100%',
                    boxSizing: 'border-box',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '10px',
                    boxShadow: theme.shadow,
                }}>
                    <div style={{
                        width: '34px', height: '34px', borderRadius: theme.radiusSm,
                        background: theme.primarySoft, display: 'flex', alignItems: 'center', justifyContent: 'center',
                        flexShrink: 0,
                    }}>
                        <img src={this.iconUrl()} style={{ width: '20px', height: '20px' }} />
                    </div>
                    <div style={{ flexGrow: 1, minWidth: 0 }}>
                        <div style={{
                            fontWeight: 600, fontSize: '13px', color: theme.text,
                            overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
                        }}>{this.label()}</div>
                        <div style={{
                            fontSize: '10px', color: theme.textFaint,
                            overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
                        }}>{pkg.name}</div>
                        {desc != '' && (
                            <div style={{
                                fontSize: '11px', color: theme.textMuted,
                                overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
                            }}>{desc}</div>
                        )}
                    </div>
                    <div className={css.flexRow} style={{ gap: '4px', flexShrink: 0 }}>
                        {hasWebui && (
                            <button onClick={() => this.props.onLaunch()} title={i18n.launch}
                                style={compactIconBtnStyle(theme.primary, 'transparent')}>
                                <img src={getIconUrl('play.svg')} style={{ width: '15px', height: '15px', filter: 'brightness(0) invert(1)' }} />
                            </button>
                        )}
                        <button onClick={() => this.props.onUpgrade()} title={i18n.upgrade}
                            style={compactIconBtnStyle('#fff', theme.border)}>
                            <img src={getIconUrl('refresh-cw.svg')} style={{ width: '15px', height: '15px' }} />
                        </button>
                        <button onClick={() => this.props.onUninstall()} title={i18n.uninstall}
                            style={compactIconBtnStyle('#fff', theme.border)}>
                            <img src={getIconUrl('trash-2.svg')} style={{ width: '15px', height: '15px' }} />
                        </button>
                    </div>
                </div>
            )
        }
        return (
            <div
                className={css.simpleCard}
                style={{
                    background: theme.cardBg,
                    border: '1px solid ' + theme.border,
                    borderRadius: theme.radius,
                    padding: '14px',
                    margin: '6px',
                    width: '240px',
                    minHeight: '150px',
                    display: 'flex',
                    flexDirection: 'column',
                    boxShadow: this.state.hover ? theme.shadowHover : theme.shadow,
                    transition: 'box-shadow 0.15s ease, transform 0.15s ease',
                    transform: this.state.hover ? 'translateY(-2px)' : 'none',
                    cursor: 'default',
                }}
                onPointerEnter={() => this.setState({ hover: true })}
                onPointerLeave={() => this.setState({ hover: false })}
            >
                {/* Header: icon + label */}
                <div className={css.flexRow} style={{ alignItems: 'flex-start', gap: '10px', marginBottom: '8px' }}>
                    <div style={{
                        width: '44px', height: '44px', borderRadius: theme.radiusSm,
                        background: theme.primarySoft, display: 'flex', alignItems: 'center', justifyContent: 'center',
                        flexShrink: 0,
                    }}>
                        <img src={this.iconUrl()} style={{ width: '28px', height: '28px' }} />
                    </div>
                    <div style={{ flexGrow: 1, minWidth: 0 }}>
                        <div style={{
                            fontWeight: 600, fontSize: '14px', color: theme.text,
                            wordBreak: 'break-all', lineHeight: '1.3',
                        }}>{this.label()}</div>
                        <div style={{ fontSize: '11px', color: theme.textFaint, wordBreak: 'break-all', marginTop: '2px' }}>{pkg.name}</div>
                    </div>
                </div>

                {/* Description */}
                {desc != '' && (
                    <div style={{
                        fontSize: '12px', color: theme.textMuted, lineHeight: '1.4',
                        marginBottom: '10px', overflow: 'hidden',
                        display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical',
                    }}>{desc}</div>
                )}

                {/* Tags */}
                <div className={css.flexRow} style={{ flexWrap: 'wrap', gap: '4px', marginBottom: '10px' }}>
                    {hasWebui && (
                        <span style={{
                            fontSize: '10px', padding: '2px 6px', borderRadius: '10px',
                            background: theme.primarySoft, color: theme.primary, fontWeight: 600,
                        }}>WebUI</span>
                    )}
                </div>

                {/* Actions */}
                <div className={css.flexRow} style={{ marginTop: 'auto', gap: '6px' }}>
                    {hasWebui && (
                        <button
                            onClick={() => this.props.onLaunch()}
                            style={btnStyle(theme.primary, '#fff', theme.primaryHover, true)}
                            title={i18n.launch}
                        >
                            <img src={getIconUrl('play.svg')} style={btnIcon} />
                            <span>{i18n.launch}</span>
                        </button>
                    )}
                    <button
                        onClick={() => this.props.onUpgrade()}
                        style={btnStyle('#fff', theme.primary, theme.primarySoft)}
                        title={i18n.upgrade}
                    >
                        <img src={getIconUrl('refresh-cw.svg')} style={btnIcon} />
                    </button>
                    <button
                        onClick={() => this.props.onUninstall()}
                        style={btnStyle('#fff', theme.danger, theme.dangerSoft)}
                        title={i18n.uninstall}
                    >
                        <img src={getIconUrl('trash-2.svg')} style={btnIcon} />
                    </button>
                </div>
            </div>
        )
    }
}

const btnIcon: React.CSSProperties = { width: '14px', height: '14px' }

function compactIconBtnStyle(bg: string, border: string): React.CSSProperties {
    return {
        display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
        width: '30px', height: '30px', padding: 0,
        background: bg, border: '1px solid ' + border,
        borderRadius: theme.radiusSm, cursor: 'pointer', flexShrink: 0,
    } as any
}

function btnStyle(bg: string, fg: string, hoverBg: string, filled: boolean = false): React.CSSProperties {
    return {
        display: 'inline-flex', alignItems: 'center', gap: '4px',
        background: bg, color: fg,
        border: filled ? 'none' : '1px solid ' + (bg === '#fff' ? theme.border : bg),
        borderRadius: theme.radiusSm, padding: '5px 10px',
        fontSize: '12px', fontWeight: 600, cursor: 'pointer',
        transition: 'background 0.15s ease',
        whiteSpace: 'nowrap',
    } as any
}

// ---------------------------------------------------------------------------
// Main panel
// ---------------------------------------------------------------------------
interface PackagePanelState {
    packageList: PxseedConfig[]
    statusText: string
    statusKind: 'idle' | 'busy' | 'error'
    filter: string
    webuiOnly: boolean
    isMobile: boolean
    moreMenuOpen: boolean
    openSubmenu: string | null
    toast: { message: string, kind: 'success' | 'error' } | null
}

interface ToolbarAction {
    icon: Parameters<typeof getIconUrl>[0]
    label: string
    //Parent actions with children act as a submenu and do not run directly.
    run?: () => void
    group: number
    //Some actions (e.g. viewing the log) stay usable while an operation is running.
    enabledWhileBusy?: boolean
    children?: ToolbarAction[]
}

class PackagePanel extends React.Component<{}, PackagePanelState> {
    rref = {
        installInput: new ReactRefEx<TextEditor>(),
    }
    rootRef = new ReactRefEx<HTMLDivElement>()
    private resizeObserver: ResizeObserver | null = null
    private logStore = new PackageLogStore()
    private logBuffer: any = null
    private logCollectorTask: Task<any> | null = null
    private logWindowHandle: NewWindowHandle | null = null
    private gitStatusWindowHandle: NewWindowHandle | null = null
    private toastTimer: any = null
    constructor(props: any, ctx: any) {
        super(props, ctx)
        this.setState({
            packageList: [], statusText: i18n.ready, statusKind: 'idle', filter: '', webuiOnly: true,
            isMobile: window.innerWidth < 800, moreMenuOpen: false, openSubmenu: null, toast: null,
        })
    }
    private updateMobileState(width: number) {
        let isMobile = width < 800
        if (isMobile !== this.state.isMobile) this.setState({ isMobile, moreMenuOpen: false, openSubmenu: null })
    }
    onWindowResize = () => {
        let el = this.rootRef.current
        this.updateMobileState(el != null ? el.clientWidth : window.innerWidth)
    }

    // ---- Actions ----------------------------------------------------------
    async setStatus(text: string, kind: PackagePanelState['statusKind'] = 'busy') {
        this.setState({ statusText: text, statusKind: kind })
    }

    // ---- Operation log & toast -------------------------------------------
    private async ensureLogBuffer() {
        if (this.logBuffer != null) return
        const jsutils2 = await remoteModule.jsutils2.get()
        this.logBuffer = await jsutils2.newEventBuffer<LogHandlerArg0>()
        const buffer = this.logBuffer
        const store = this.logStore
        const consumerId = GenerateRandomString()
        this.logCollectorTask = Task.fork(function* (this: PackagePanel) {
            try {
                while (true) {
                    let logs: Array<{ event: LogHandlerArg0 }> = yield* Task.yieldWrap(buffer.take(consumerId)) as any
                    for (let t1 of logs) store.addEvent(t1.event)
                }
            } catch (err) {
                this.logCollectorTask = null
            }
        }.bind(this))
        this.logCollectorTask.run()
    }

    //Runs a remote registry call while collecting its logs into the panel log store.
    private async runOperation<T = void>(title: string, fn: (registry: typeof import('partic2/packageManager/registry')) => any): Promise<T> {
        const registry = await remoteModule.registry.get()
        const jsutils2 = await remoteModule.jsutils2.get()
        await this.ensureLogBuffer()
        this.logStore.separator(title)
        return await Task.fork(function* (this: PackagePanel): Generator<any, T, any> {
            bindToRemoteRpcTask()
            yield jsutils2.setTaskLocalLogBuffer(this.logBuffer)
            return yield fn(registry) as any
        }.bind(this)).run() as T
    }

    async openLogWindow() {
        if (this.logWindowHandle != null) {
            await this.logWindowHandle.activate()
            return
        }
        let handle = await openNewWindow(<PackageLogWindow store={this.logStore} />, {
            title: i18n.logTitle, layoutHint: __name__ + '.operationLog'
        })
        this.logWindowHandle = handle
        handle.waitClose().then(() => {
            if (this.logWindowHandle === handle) this.logWindowHandle = null
        })
    }

    async openGitStatusWindow() {
        if (this.gitStatusWindowHandle != null) {
            await this.gitStatusWindowHandle.activate()
            return
        }
        let handle = await openNewWindow(
            <GitStatusWindow getPackageNames={() => this.state.packageList.map(t1 => t1.name)} />,
            { title: i18n.gitStatusTitle, layoutHint: __name__ + '.gitStatus' }
        )
        this.gitStatusWindowHandle = handle
        handle.waitClose().then(() => {
            if (this.gitStatusWindowHandle === handle) this.gitStatusWindowHandle = null
        })
    }

    showToast(message: string, kind: 'success' | 'error') {
        if (this.toastTimer != null) {
            clearTimeout(this.toastTimer)
            this.toastTimer = null
        }
        this.setState({ toast: { message, kind } })
        this.toastTimer = setTimeout(() => {
            this.toastTimer = null
            this.setState({ toast: null })
        }, kind === 'error' ? 10000 : 3500)
    }

    hideToast() {
        if (this.toastTimer != null) {
            clearTimeout(this.toastTimer)
            this.toastTimer = null
        }
        this.setState({ toast: null })
    }

    private reportFailure(err: any) {
        let message = err?.message ?? String(err)
        this.logStore.addLevel('error', 'error', message + (err?.remoteStack ?? ''))
        this.setStatus(i18n.error + ': ' + message, 'error')
        this.showToast(i18n.error + ': ' + message, 'error')
    }

    private reportDone(message: string) {
        this.setStatus(i18n.ready, 'idle')
        this.showToast(message, 'success')
    }

    async install() {
        let dlg = await prompt(
            <div className={css.flexColumn} style={{ gap: '8px', width: '360px' }}>
                <div style={{ color: theme.textMuted, fontSize: '13px' }}>{i18n.installHint}</div>
                <TextEditor
                    ref={this.rref.installInput}
                    divClass={[css.simpleCard]}
                    divStyle={{ width: '100%' }}
                />
                <div className={css.flexRow} style={{ alignItems: 'center', gap: '8px' }}>
                    <button onClick={() => this.scanPackageQr()} style={secondaryBtnStyle}>
                        <img src={getIconUrl('camera.svg')} style={btnIcon} />{i18n.scanQr}
                    </button>
                </div>
            </div>,
            i18n.install
        )
        if ((await dlg.response.get()) === 'cancel') {
            dlg.close()
            return
        }
        let source = (await this.rref.installInput.waitValid()).getPlainText().trim()
        dlg.close()
        if (source === '') return
        this.setStatus(i18n.installing)
        try {
            await this.runOperation('INSTALL', (registry) => registry.installPackage!(source))
            await this.refreshList()
            this.reportDone(i18n.installDone + ': ' + source)
        } catch (err: any) {
            throwIfAbortError(err)
            this.reportFailure(err)
        }
    }

    async scanPackageQr() {
        try {
            let { openWindowToScanQrWithCamera } = await import('partic2/webMediaUtils1/image')
            let result = await openWindowToScanQrWithCamera()
            if (result != null) {
                let text = result.plainText.trim()
                if (text !== '') this.rref.installInput.current?.setPlainText(text)
            }
        } catch (err: any) {
            throwIfAbortError(err)
            await alert('Failed to scan QR: ' + (err.message ?? String(err)), i18n.error)
        }
    }

    async uninstall(pkgName: string) {
        if ((await confirm(`${i18n.confirmUninstall} ${pkgName}?`)) !== 'ok') return
        this.setStatus(i18n.uninstalling)
        try {
            await this.runOperation('UNINSTALL ' + pkgName, (registry) => registry.uninstallPackage!(pkgName))
            await this.refreshList()
            this.reportDone(i18n.uninstallDone + ': ' + pkgName)
        } catch (err: any) {
            throwIfAbortError(err)
            this.reportFailure(err)
        }
    }

    async upgrade(pkgName: string) {
        this.setStatus(i18n.upgrading)
        try {
            await this.runOperation('UPGRADE ' + pkgName, (registry) => registry.upgradePackage!(pkgName))
            await this.refreshList()
            this.reportDone(i18n.upgradeDone + ': ' + pkgName)
        } catch (err: any) {
            throwIfAbortError(err)
            this.reportFailure(err)
        }
    }

    async exportPackagesInstallation() {
        const registry = await remoteModule.registry.get()
        let result = await registry.exportPackagesInstallation!()
        RequestDownload(new TextEncoder().encode(JSON.stringify(result, undefined, 2)), 'packages-export.txt')
    }

    async importPackagesInstallation() {
        let selected = await selectFile()
        if (selected != null && selected.length > 0) {
            let registry = await remoteModule.registry.get()
            try {
                registry.importPackagesInstallation!(
                    JSON.parse(utf8conv(new Uint8Array(await selected.item(0)!.arrayBuffer())))
                )
                await this.refreshList()
            } catch (err: any) {
                alert('Failed: ' + err.message)
            }
        }
    }

    async upgradeCorePackages() {
        if ((await confirm(i18n.confirmUpgradeCore)) !== 'ok') return
        this.setStatus(i18n.upgradingCore)
        try {
            await this.runOperation('UPGRADE CORE', (registry) => registry.UpgradeCorePackages())
            await this.refreshList()
            this.reportDone(i18n.upgradeCoreDone)
        } catch (err: any) {
            throwIfAbortError(err)
            this.reportFailure(err)
        }
    }

    async cleanPackageInstallCache() {
        this.setStatus(i18n.cleaning)
        try {
            await this.runOperation('CLEAN CACHE', (registry) => registry.cleanPackageInstallCache())
            this.reportDone(i18n.cleanDone)
        } catch (err: any) {
            throwIfAbortError(err)
            this.reportFailure(err)
        }
    }

    async updatePackageIndex() {
        this.setStatus(i18n.updating)
        try {
            await this.runOperation('UPDATE INDEX', (registry) => registry.updatePackagesDatabase())
            await this.refreshList()
            this.reportDone(i18n.updateIndexDone)
        } catch (err: any) {
            throwIfAbortError(err)
            this.reportFailure(err)
        }
    }

    async syncGitRemotes() {
        let packages = this.state.packageList
        if (packages.length === 0) {
            await alert(i18n.noPackages, i18n.repositories)
            return
        }
        this.setStatus(i18n.checkingRemotes)
        let inspected: import('./registry').PackageGitRemoteInspectResult[]
        try {
            let pm2Registry = await remoteModule.pm2Registry.get()
            inspected = await pm2Registry.inspectPackageGitRemotes(packages.map(t1 => t1.name))
        } catch (err: any) {
            throwIfAbortError(err)
            this.reportFailure(err)
            return
        }
        this.setStatus(i18n.ready, 'idle')
        //Only git repositories with registered repositories can be synced.
        let eligible = inspected.filter(t1 => t1.skipped == undefined)
        //Packages that still need changes are listed first.
        eligible.sort((a, b) => Number(a.inSync) - Number(b.inSync))
        let skippedCount = inspected.length - eligible.length
        if (eligible.length === 0) {
            await alert(i18n.syncRemotesNone, i18n.syncRemotes)
            return
        }
        if (eligible.every(t1 => t1.inSync)) {
            this.showToast(i18n.syncRemotesAllInSync, 'success')
            return
        }
        //Only packages that still need changes are selected by default.
        let initialValue: Record<string, boolean> = {}
        for (let t1 of eligible) initialValue[t1.packageName] = !t1.inSync
        let result = await promptWithForm(<SimpleReactForm1>{(form1) => {
            return <div className={css.flexColumn} style={{ padding: '8px', minWidth: '380px' }}>
                <div style={{ fontSize: '12px', color: theme.textMuted, lineHeight: '1.5', marginBottom: '8px' }}>
                    <div>{i18n.syncRemotesHint}</div>
                    {skippedCount > 0 && <div>{skippedCount} {i18n.syncRemotesSkipped}</div>}
                </div>
                <div style={{
                    overflow: 'auto', maxHeight: '50vh',
                    border: '1px solid ' + theme.border, borderRadius: theme.radiusSm,
                }}>
                    {eligible.map(t1 => (
                        <label style={{
                            display: 'flex', alignItems: 'center', gap: '8px',
                            padding: '6px 10px', cursor: 'pointer',
                            borderBottom: '1px solid ' + theme.border,
                        }}>
                            <ValueCheckBox ref={form1.getRefForInput(t1.packageName)} />
                            <span style={{ fontSize: '13px', wordBreak: 'break-all', flexGrow: 1 }}>{t1.packageName}</span>
                            <span style={{
                                fontSize: '11px', flexShrink: 0,
                                color: t1.inSync ? theme.textFaint : theme.warning,
                            }}>
                                {t1.inSync ? i18n.remoteInSync
                                    : '+' + t1.pendingAdd.length + ' / -' + t1.pendingRemove.length}
                            </span>
                        </label>
                    ))}
                </div>
            </div>
        }}</SimpleReactForm1>, { title: i18n.syncRemotes, initialValue })
        if (result == null) return
        let selected = eligible.map(t1 => t1.packageName).filter(t1 => result[t1] === true)
        if (selected.length === 0) return
        this.setStatus(i18n.syncingRemotes)
        try {
            let pm2Registry = await remoteModule.pm2Registry.get()
            let summary = await this.runOperation<import('./registry').PackageGitRemoteSyncResult[]>(
                'SYNC GIT REMOTES', () => pm2Registry.syncPackageGitRemotes(selected))
            let addedCount = 0, removedCount = 0, skippedCount = 0
            for (let t1 of summary) {
                if (t1.skipped != undefined) {
                    skippedCount++
                    this.logStore.addLevel('warning', 'remotes',
                        t1.packageName + ': ' + i18n.syncRemotesSkipped + ' (' + describeRemoteSkipReason(t1.skipped) + ')')
                } else {
                    addedCount += t1.added.length
                    removedCount += t1.removed.length
                    let detail = '+' + t1.added.length + ' / -' + t1.removed.length
                    if (t1.added.length > 0) detail += ' +[' + t1.added.map(t2 => t2.remote).join(', ') + ']'
                    if (t1.removed.length > 0) detail += ' -[' + t1.removed.map(t2 => t2.remote).join(', ') + ']'
                    this.logStore.addLevel('info', 'remotes', t1.packageName + ': ' + detail)
                }
            }
            let message = i18n.syncRemotesDone + ': +' + addedCount + ' / -' + removedCount
            if (skippedCount > 0) message += '  ·  ' + i18n.syncRemotesSkipped + ' ' + skippedCount
            this.reportDone(message)
        } catch (err: any) {
            throwIfAbortError(err)
            this.reportFailure(err)
        }
    }

    async showCreatePackage() {
        try {
            let basicInfo = await promptWithForm(<SimpleReactForm1>{(form1) => {
                return <div style={{ padding: '8px', minWidth: '380px' }}>
                    <div style={formLabelStyle}>{i18n.name}:</div>
                    <div><input style={textInputStyle} ref={form1.getRefForInput('name')} type='text' /></div>
                    <div style={formLabelStyle}>{i18n.loaders}:</div>
                    <PlainTextEditorInput ref={form1.getRefForInput('loaders')} divStyle={{ border: '1px solid ' + theme.borderStrong, minHeight: '80px' }} />
                    <div style={formLabelStyle}>{i18n.description}:</div>
                    <PlainTextEditorInput ref={form1.getRefForInput('description')} divStyle={{ border: '1px solid ' + theme.borderStrong, minHeight: '60px' }} />
                    <div style={formLabelStyle}>{i18n.dependencies}:</div>
                    <PlainTextEditorInput ref={form1.getRefForInput('dependencies')} divStyle={{ border: '1px solid ' + theme.borderStrong, minHeight: '50px' }} />
                    <div style={formLabelStyle}>{i18n.webuiEntry}:</div>
                    <div><input style={textInputStyle} ref={form1.getRefForInput('entry')} type='text' /></div>
                    <div style={formLabelStyle}>{i18n.webuiLabel}:</div>
                    <div><input style={textInputStyle} ref={form1.getRefForInput('label')} type='text' /></div>
                    <div style={formLabelStyle}>{i18n.webuiIcon}:</div>
                    <div><input style={textInputStyle} ref={form1.getRefForInput('icon')} type='text' /></div>
                </div>
            }}</SimpleReactForm1>, {
                title: i18n.createPackage,
                initialValue: {
                    name: 'scopeName/packageName',
                    loaders: JSON.stringify([
                        { "name": "copyFiles", "include": ["assets/**/*"] },
                        { "name": "typescript" }
                    ], undefined, 4),
                    description: '',
                    dependencies: '',
                    entry: './webui',
                    label: '',
                    icon: '',
                }
            })
            if (basicInfo == null) return
            try {
                let registry = await remoteModule.registry.get()
                let scopeName = (basicInfo.name as string).split('/')[0]
                let urlTpl = await registry.getUrlTemplateFromScopeName!(scopeName)
                let repos: any = {}
                repos[scopeName] = urlTpl ?? ['https://github.com/' + scopeName + '/pxseed-${subname}']
                let cfg: PxseedConfig = {
                    name: basicInfo.name,
                    loaders: JSON.parse(basicInfo.loaders),
                    description: basicInfo.description,
                    extra: {},
                } as any
                let opt: registryModType.PackageManagerConfig = {}
                let entry = basicInfo.entry as string
                if (entry != '') {
                    if (entry.startsWith('./')) entry = basicInfo.name + entry.substring(1)
                    opt.webui = { entry, label: basicInfo.label || basicInfo.name }
                    let icon = basicInfo.icon as string
                    if (icon != '') {
                        if (icon.startsWith('./')) icon = basicInfo.name + icon.substring(1)
                        opt.webui.icon = icon
                    }
                }
                let deps = (basicInfo.dependencies as string).split(',').map((s: string) => s.trim()).filter((v: string) => v != '')
                if (deps.length > 0) opt.dependencies = deps
                opt.repositories = repos
                ;(cfg as any).extra[registryModuleName] = opt
                await registry.createPackageTemplate1!(cfg)
                await alert(i18n.done, 'CAUTION')
            } catch (err: any) {
                throwIfAbortError(err)
                alert('Failed: ' + err.message + err.stack + '\n--------\n' + err.remoteStack)
            }
        } catch (err: any) {
            await alert(err.message + '\n' + err.stack, 'ERROR')
        }
        await this.refreshList()
    }

    async openFileManager() {
        try {
            let fs = await getRemoteFileSystem()
            let { openFileExplorerWindow, fileIdProp } = await import('partic2/packageManager2/fileviewer')
            let anyFs = fs as any
            if (anyFs[fileIdProp] == undefined) anyFs[fileIdProp] = 'pxprpc:' + location.origin
            await openFileExplorerWindow({ fs, title: i18n.fileManager ,initPath:await easyCallRemoteJsonFunction(ServerHostWorker1Rpc,'partic2/CodeRunner/JsEnviron','getSimpleFileSysteNormalizedWWWRoot',[])})
        } catch (err: any) {
            throwIfAbortError(err)
            await alert('Failed: ' + (err.message ?? String(err)), i18n.error)
        }
    }

    async openNotebook() {
        try {
            let { openWorkspaceWithProfile } = await import('partic2/JsNotebook/workspace')
            let nbw = await openWorkspaceWithProfile.openJSNotebookFirstProfileWorkspace({
                defaultStartupScript: `import2env('partic2/jsutils1/base');
import2env('partic2/jsutils1/webutils');
import2env('partic2/CodeRunner/jsutils2');
import2env('partic2/packageManager/registry');`,
                notebookDirectory: path.join(__name__, '..','..','packageManager', 'notebook'),
                sampleCode: [`installPackage('xxx')`, `listPackagesArray('')`]
            })
            nbw.title = 'PackageManager'
            await nbw.start()
        } catch (err: any) {
            await alert(err.errorMessage, i18n.error)
        }
    }

    // ---- List & filter ----------------------------------------------------
    async refreshList() {
        try {
            let registry = await remoteModule.registry.get()
            this.setState({ packageList: await registry.listPackagesArray('') })
        } catch (err: any) {
            this.setState({
                packageList: [],
                statusText: 'Failed to connect to server: ' + err.toString(),
                statusKind: 'error',
            })
        }
    }

    componentDidMount(): void {
        // 按面板实际宽度判断紧凑布局，窗口模式下比视口宽度更可靠
        let el = this.rootRef.current
        if (el != null) {
            this.updateMobileState(el.clientWidth)
            if (typeof ResizeObserver !== 'undefined') {
                this.resizeObserver = new ResizeObserver(entries => {
                    let width = entries[0]?.contentRect.width
                    if (width != null) this.updateMobileState(width)
                })
                this.resizeObserver.observe(el)
            }
        }
        window.addEventListener('resize', this.onWindowResize)
        this.refreshList()
    }

    componentWillUnmount(): void {
        this.resizeObserver?.disconnect()
        this.resizeObserver = null
        window.removeEventListener('resize', this.onWindowResize)
        if (this.toastTimer != null) {
            clearTimeout(this.toastTimer)
            this.toastTimer = null
        }
        if (this.logCollectorTask != null) {
            this.logCollectorTask.abort()
            this.logCollectorTask = null
        }
        this.logWindowHandle?.close()
        this.logWindowHandle = null
    }

    filteredPackages(): PxseedConfig[] {
        let kw = this.state.filter.trim().toLowerCase()
        let list = this.state.packageList
        if (this.state.webuiOnly) {
            list = list.filter(p => p.extra?.[registryModuleName]?.webui != undefined)
        }
        if (kw === '') return list
        return list.filter(p => {
            let pmcfg = p.extra?.[registryModuleName]
            if (p.name.toLowerCase().includes(kw)) return true
            if (p.description?.toLowerCase().includes(kw)) return true
            if (pmcfg?.webui?.label?.toLowerCase().includes(kw)) return true
            return false
        })
    }
    async backToV1(){
        await setPackageManagerWebuiEntry({module:'partic2/packageManager/webui2',func:'main'});
        location.reload();
    }
    async showProxySettings() {
        try {
            let proxySettings = await remoteModule.pm2Registry.get()
            let [currentHttp, currentWs, initialType] = await Promise.all([
                proxySettings.getHttpProxyConfig(), proxySettings.getWebSocketProxyConfig(), proxySettings.getProxyType()
            ])
            let current = initialType === 'websocket' ? currentWs : currentHttp
            let result = await promptWithForm(<SimpleReactForm1>{(form1) => {
                let read = () => ({
                    type: (form1.getRefForInput('type').current?.value as string) ?? 'http',
                    enabled: (form1.getRefForInput('enabled').current?.value as string) === 'on',
                    url: ((form1.getRefForInput('url').current?.value as string) ?? '').trim(),
                    username: (((form1.getRefForInput('username').current?.value as string) ?? '').trim()) || undefined,
                    password: ((form1.getRefForInput('password').current?.value as string) ?? '') || undefined,
                    key: (((form1.getRefForInput('key').current?.value as string) ?? '').trim()) || undefined,
                })
                let test = async () => {
                    let cfg = read()
                    if (!cfg.enabled || cfg.url === '') {
                        await alert(i18n.proxyUrl + '?', i18n.proxySettings)
                        return
                    }
                    try {
                        if (cfg.type === 'websocket') {
                            await proxySettings.testWebSocketProxy({ enabled: true, url: cfg.url, key: cfg.key })
                        } else {
                            await proxySettings.testHttpProxy({ enabled: true, url: cfg.url, username: cfg.username, password: cfg.password })
                        }
                        await alert(i18n.proxyTestOk, i18n.proxySettings)
                    } catch (err: any) {
                        throwIfAbortError(err)
                        await alert('Failed: ' + (err.message ?? String(err)) + (err.remoteStack ?? ''), i18n.error)
                    }
                }
                return <ProxySettingsFormFields form1={form1} initialType={initialType} onTest={() => test()} />
            }}</SimpleReactForm1>, {
                title: i18n.proxySettings,
                initialValue: {
                    enabled: current.enabled ? 'on' : 'off',
                    type: initialType,
                    url: current.url,
                    username: currentHttp.username ?? '',
                    password: currentHttp.password ?? '',
                    key: currentWs.key ?? '',
                }
            })
            if (result == null) return
            let type = result.type === 'websocket' ? 'websocket' : 'http'
            let enabled = result.enabled === 'on'
            let url = (result.url as string).trim()
            if (enabled && url === '') {
                await alert(i18n.proxyUrl + '?', i18n.proxySettings)
                return
            }
            if (type === 'websocket') {
                await proxySettings.setWebSocketProxyConfig({
                    enabled, url,
                    key: ((result.key as string) ?? '').trim() || undefined,
                })
            } else {
                await proxySettings.setHttpProxyConfig({
                    enabled, url,
                    username: ((result.username as string) ?? '').trim() || undefined,
                    password: ((result.password as string) ?? '') || undefined,
                })
            }
            await alert(i18n.proxySaved, i18n.proxySettings)
        } catch (err: any) {
            throwIfAbortError(err)
            await alert('Failed: ' + (err.message ?? String(err)) + (err.remoteStack ?? ''), i18n.error)
        }
    }
    // ---- Render -----------------------------------------------------------
    private renderSearchBox(): React.VNode {
        return (
            <div className={css.flexRow} style={{
                alignItems: 'center', flex: '1 1 180px', minWidth: 0, maxWidth: '480px',
                background: theme.inputBg, border: '1px solid ' + theme.borderStrong,
                borderRadius: theme.radiusSm, padding: '0 10px',
            }}>
                <img src={getIconUrl('search.svg')} style={{ width: '16px', height: '16px', opacity: 0.5, flexShrink: 0 }} />
                <input
                    type="text"
                    value={this.state.filter}
                    onInput={(e: any) => this.setState({ filter: e.currentTarget.value })}
                    placeholder={this.state.isMobile ? i18n.searchPlaceholderMobile : i18n.searchPlaceholder}
                    style={{
                        border: 'none', outline: 'none', flexGrow: 1, minWidth: 0,
                        padding: '8px 8px', fontSize: '13px', background: 'transparent', color: theme.text,
                    }}
                />
                {this.state.filter !== '' && (
                    <a href="javascript:;" onClick={() => this.setState({ filter: '' })} style={{ opacity: 0.5, flexShrink: 0 }}>
                        <img src={getIconUrl('x.svg')} style={{ width: '14px', height: '14px' }} />
                    </a>
                )}
            </div>
        )
    }
    private renderFilterToggle(): React.VNode {
        return (
            <div className={css.flexRow} style={{
                background: theme.hoverBg, border: '1px solid ' + theme.border,
                borderRadius: theme.radiusSm, padding: '2px', flexShrink: 0,
            }}>
                <a href="javascript:;" onClick={() => this.setState({ webuiOnly: false })}
                    style={toggleStyle(!this.state.webuiOnly)}>{i18n.allPackages}</a>
                <a href="javascript:;" onClick={() => this.setState({ webuiOnly: true })}
                    style={toggleStyle(this.state.webuiOnly)}>{i18n.webuiOnly}</a>
            </div>
        )
    }
    //Single source of truth for toolbar actions, shared by the desktop toolbar
    //and the mobile "more" menu so both always expose the same entries.
    private toolbarActions(): ToolbarAction[] {
        return [
            { icon: 'upload.svg', label: i18n.exportInstallation, run: () => this.exportPackagesInstallation(), group: 1 },
            { icon: 'download-cloud.svg', label: i18n.importInstallation, run: () => this.importPackagesInstallation(), group: 1 },
            { icon: 'zap.svg', label: i18n.upgradeCorePackages, run: () => this.upgradeCorePackages(), group: 2 },
            { icon: 'database.svg', label: i18n.updatePackageIndex, run: () => this.updatePackageIndex(), group: 2 },
            { icon: 'trash.svg', label: i18n.cleanPackageInstallCache, run: () => this.cleanPackageInstallCache(), group: 2 },
            {
                icon: 'git-branch.svg', label: i18n.repositories, group: 2,
                children: [
                    { icon: 'refresh-cw.svg', label: i18n.syncRemotes, run: () => this.syncGitRemotes(), group: 0 },
                    { icon: 'eye.svg', label: i18n.gitStatus, run: () => this.openGitStatusWindow(), group: 0 },
                ]
            },
            { icon: 'terminal.svg', label: i18n.viewLog, run: () => this.openLogWindow(), group: 3, enabledWhileBusy: true },
            { icon: 'folder.svg', label: i18n.fileManager, run: () => this.openFileManager(), group: 3 },
            { icon: 'globe.svg', label: i18n.proxySettings, run: () => this.showProxySettings(), group: 3 },
            { icon: 'book-open.svg', label: i18n.openNotebook, run: () => this.openNotebook(), group: 3 },
            { icon: 'arrow-left.svg', label: i18n.backToV1, run: () => this.backToV1(), group: 3 },
        ]
    }
    private renderDesktopActions(busy: boolean): React.VNode[] {
        let out: React.VNode[] = []
        let actions = this.toolbarActions()
        actions.forEach((t1, idx) => {
            if (idx > 0 && actions[idx - 1].group !== t1.group) {
                //Last group is pushed to the right by a flexible spacer; other groups get a thin divider.
                out.push(t1.group === 3
                    ? <span key={'spacer'} style={{ flexGrow: 1 }} />
                    : <span key={'sep' + idx} style={{ width: '1px', height: '20px', background: theme.border, margin: '0 4px' }} />)
            }
            if (t1.children != undefined) {
                let open = this.state.openSubmenu === t1.label
                out.push(
                    <span key={t1.label} style={{ position: 'relative', display: 'inline-flex' }}>
                        <button onClick={() => this.setState({ openSubmenu: open ? null : t1.label })}
                            style={ghostBtnStyle} disabled={busy && !t1.enabledWhileBusy} title={t1.label}>
                            <img src={getIconUrl(t1.icon)} style={btnIcon} />{t1.label}
                            <img src={getIconUrl('chevron-down.svg')}
                                style={{ width: '12px', height: '12px', opacity: 0.6 }} />
                        </button>
                        {open && (
                            <div style={{ position: 'fixed', inset: 0, zIndex: 998 }}
                                onPointerDown={() => this.setState({ openSubmenu: null })} />
                        )}
                        {open && (
                            <div style={{
                                position: 'absolute', top: '100%', left: 0, zIndex: 999, marginTop: '2px',
                                background: theme.cardBg, border: '1px solid ' + theme.border,
                                borderRadius: theme.radius, boxShadow: theme.shadowHover,
                                padding: '4px', minWidth: '190px', display: 'flex', flexDirection: 'column',
                            }}>
                                {t1.children.map(t2 => (
                                    <button key={t2.label} onClick={() => { this.setState({ openSubmenu: null }); t2.run?.() }}
                                        style={menuItemStyle}>
                                        <img src={getIconUrl(t2.icon)} style={{ width: '16px', height: '16px' }} />{t2.label}
                                    </button>
                                ))}
                            </div>
                        )}
                    </span>
                )
                return
            }
            out.push(
                <button key={t1.label} onClick={t1.run} style={ghostBtnStyle}
                    disabled={busy && !t1.enabledWhileBusy} title={t1.label}>
                    <img src={getIconUrl(t1.icon)} style={btnIcon} />{t1.label}
                </button>
            )
        })
        return out
    }
    private renderMoreMenu(busy: boolean): React.VNode {
        let items = this.toolbarActions()
        return (
            <div>
                <div style={{ position: 'fixed', inset: 0, zIndex: 999 }}
                    onPointerDown={() => this.setState({ moreMenuOpen: false, openSubmenu: null })} />
                <div style={{
                    position: 'absolute', right: '8px', top: '100%', zIndex: 1000,
                    background: theme.cardBg, border: '1px solid ' + theme.border,
                    borderRadius: theme.radius, boxShadow: theme.shadowHover,
                    padding: '4px', minWidth: '170px', display: 'flex', flexDirection: 'column',
                }}>
                    {items.map(t1 => {
                        if (t1.children != undefined) {
                            let open = this.state.openSubmenu === t1.label
                            return (
                                <div key={t1.label}>
                                    <button disabled={busy && !t1.enabledWhileBusy}
                                        onClick={() => this.setState({ openSubmenu: open ? null : t1.label })}
                                        style={menuItemStyle}>
                                        <img src={getIconUrl(t1.icon)} style={{ width: '16px', height: '16px' }} />{t1.label}
                                        <span style={{ flexGrow: 1 }} />
                                        <img src={getIconUrl(open ? 'chevron-down.svg' : 'chevron-right.svg')}
                                            style={{ width: '14px', height: '14px', opacity: 0.6 }} />
                                    </button>
                                    {open && t1.children.map(t2 => (
                                        <button key={t2.label} disabled={busy && !t2.enabledWhileBusy}
                                            onClick={() => { this.setState({ moreMenuOpen: false, openSubmenu: null }); t2.run?.() }}
                                            style={{ ...menuItemStyle, paddingLeft: '28px' }}>
                                            <img src={getIconUrl(t2.icon)} style={{ width: '16px', height: '16px' }} />{t2.label}
                                        </button>
                                    ))}
                                </div>
                            )
                        }
                        return (
                            <button key={t1.label} disabled={busy && !t1.enabledWhileBusy}
                                onClick={() => { this.setState({ moreMenuOpen: false }); t1.run?.() }}
                                style={menuItemStyle}>
                                <img src={getIconUrl(t1.icon)} style={{ width: '16px', height: '16px' }} />{t1.label}
                            </button>
                        )
                    })}
                </div>
            </div>
        )
    }
    render() {
        let filtered = this.filteredPackages()
        let busy = this.state.statusKind === 'busy'
        let mobile = this.state.isMobile
        return (
            <div ref={this.rootRef} className={css.flexColumn} style={{
                height: '100%', background: theme.pageBg, color: theme.text,
                fontFamily: 'system-ui, -apple-system, Segoe UI, Arial, sans-serif',
                position: 'relative',
            }}>
                {/* Header */}
                {mobile ? (
                    <div className={css.flexRow} style={{
                        alignItems: 'center', padding: '8px 10px', gap: '6px',
                        background: theme.cardBg, borderBottom: '1px solid ' + theme.border,
                    }}>
                        {this.renderSearchBox()}
                        {this.renderFilterToggle()}
                        <button onClick={() => this.refreshList()} style={{ ...iconBtnStyle, width: '32px', height: '32px', flexShrink: 0 }} title={i18n.refresh}>
                            <img src={getIconUrl('refresh-cw.svg')} style={{ width: '17px', height: '17px' }} />
                        </button>
                    </div>
                ) : (
                    <div className={css.flexRow} style={{
                        alignItems: 'center', padding: '12px 16px',
                        background: theme.cardBg, borderBottom: '1px solid ' + theme.border,
                        gap: '12px', flexWrap: 'wrap',
                    }}>
                        <div className={css.flexRow} style={{ alignItems: 'center', gap: '10px' }}>
                            <div style={{
                                width: '32px', height: '32px', borderRadius: theme.radiusSm,
                                background: theme.primary, display: 'flex', alignItems: 'center', justifyContent: 'center',
                            }}>
                                <img src={getIconUrl('package.svg')} style={{ width: '20px', height: '20px', filter: 'brightness(0) invert(1)' }} />
                            </div>
                            <div style={{ fontSize: '16px', fontWeight: 700 }}>{i18n.packageManager}</div>
                        </div>
                        {this.renderSearchBox()}
                        {this.renderFilterToggle()}
                        <button onClick={() => this.refreshList()} style={iconBtnStyle} title={i18n.refresh}>
                            <img src={getIconUrl('refresh-cw.svg')} style={{ width: '18px', height: '18px' }} />
                        </button>
                    </div>
                )}

                {/* Toolbar */}
                {mobile ? (
                    <div className={css.flexRow} style={{
                        position: 'relative', alignItems: 'center', gap: '6px', padding: '6px 10px',
                        background: theme.cardBg, borderBottom: '1px solid ' + theme.border,
                        flexWrap: 'nowrap',
                    }}>
                        <button onClick={() => this.install()} style={{ ...primaryBtnStyle, padding: '6px 12px', flexShrink: 0 }} disabled={busy}>
                            <img src={getIconUrl('download.svg')} style={btnIcon} />{i18n.install}
                        </button>
                        <button onClick={() => this.showCreatePackage()} style={{ ...secondaryBtnStyle, padding: '5px 10px', flexShrink: 0 }} disabled={busy}>
                            <img src={getIconUrl('plus.svg')} style={btnIcon} />{i18n.createPackage}
                        </button>
                        <span style={{ flexGrow: 1 }} />
                        <button onClick={() => this.setState({ moreMenuOpen: !this.state.moreMenuOpen })}
                            style={{ ...iconBtnStyle, width: '32px', height: '32px', flexShrink: 0 }} title={i18n.more}>
                            <img src={getIconUrl('more-vertical.svg')} style={{ width: '18px', height: '18px' }} />
                        </button>
                        {this.state.moreMenuOpen && this.renderMoreMenu(busy)}
                    </div>
                ) : (
                    <div className={css.flexRow} style={{
                        alignItems: 'center', gap: '8px', padding: '10px 16px',
                        background: theme.cardBg, borderBottom: '1px solid ' + theme.border,
                        flexWrap: 'wrap',
                    }}>
                        <button onClick={() => this.install()} style={primaryBtnStyle} disabled={busy}>
                            <img src={getIconUrl('download.svg')} style={btnIcon} />{i18n.install}
                        </button>
                        <button onClick={() => this.showCreatePackage()} style={secondaryBtnStyle} disabled={busy}>
                            <img src={getIconUrl('plus.svg')} style={btnIcon} />{i18n.createPackage}
                        </button>
                        {this.renderDesktopActions(busy)}
                    </div>
                )}

                {/* Count bar */}
                {!mobile && (
                    <div style={{
                        padding: '8px 16px', fontSize: '12px', color: theme.textMuted,
                        borderBottom: '1px solid ' + theme.border, background: theme.pageBg,
                    }}>
                        {i18n.showing} <strong style={{ color: theme.text }}>{filtered.length}</strong> {i18n.packages}
                        {this.state.filter !== '' && `  ·  "${this.state.filter}"`}
                    </div>
                )}

                {/* Package grid */}
                <div style={{ flexGrow: 1, overflow: 'auto', padding: mobile ? '4px 8px' : '10px' }}>
                    {filtered.length === 0 ? (
                        <div style={{
                            display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
                            height: '100%', color: theme.textFaint, gap: '12px',
                        }}>
                            <img src={getIconUrl('package.svg')} style={{ width: '48px', height: '48px', opacity: 0.3 }} />
                            <div style={{ fontSize: '14px' }}>{i18n.noPackages}</div>
                        </div>
                    ) : (
                        <div className={css.flexRow} style={{
                            flexWrap: 'wrap', alignItems: 'flex-start',
                            flexDirection: mobile ? 'column' : 'row',
                        }}>
                            {filtered.map(pkg => (
                                <PackageCard
                                    key={pkg.name}
                                    pkg={pkg}
                                    compact={mobile}
                                    onLaunch={() => startWebuiForPackage(pkg.name)}
                                    onUpgrade={() => this.upgrade(pkg.name)}
                                    onUninstall={() => this.uninstall(pkg.name)}
                                />
                            ))}
                        </div>
                    )}
                </div>

                {/* Status bar */}
                <div className={css.flexRow} style={{
                    alignItems: 'center', gap: '8px', padding: mobile ? '4px 10px' : '8px 16px',
                    background: theme.cardBg, borderTop: '1px solid ' + theme.border,
                    fontSize: mobile ? '11px' : '12px',
                }}>
                    <div style={{
                        width: '8px', height: '8px', borderRadius: '50%', flexShrink: 0,
                        background: this.state.statusKind === 'error' ? theme.danger
                            : busy ? theme.warning : theme.success,
                    }} />
                    <div style={{
                        color: this.state.statusKind === 'error' ? theme.danger : theme.textMuted,
                        flexGrow: 1, minWidth: 0,
                        ...(mobile ? { overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' } : {}),
                    }}>
                        {this.state.statusText}
                    </div>
                    {mobile && (
                        <div style={{ color: theme.textMuted, flexShrink: 0 }}>
                            {filtered.length} {i18n.packages}
                        </div>
                    )}
                </div>

                {/* Operation result toast */}
                {this.state.toast != null && (
                    <div className={css.flexRow} style={{
                        position: 'absolute', left: '50%', bottom: mobile ? '34px' : '42px',
                        transform: 'translateX(-50%)', zIndex: 1500,
                        maxWidth: 'calc(100% - 24px)', minWidth: '200px', boxSizing: 'border-box',
                        alignItems: 'flex-start', gap: '8px', padding: '10px 12px',
                        background: theme.cardBg, borderRadius: theme.radius,
                        border: '1px solid ' + (this.state.toast.kind === 'error' ? theme.danger : theme.success),
                        borderLeft: '4px solid ' + (this.state.toast.kind === 'error' ? theme.danger : theme.success),
                        boxShadow: theme.shadowHover,
                    }}>
                        <img src={getIconUrl(this.state.toast.kind === 'error' ? 'alert-circle.svg' : 'check-circle.svg')}
                            style={{ width: '18px', height: '18px', flexShrink: 0, marginTop: '1px' }} />
                        <div style={{
                            flexGrow: 1, minWidth: 0, fontSize: '13px', lineHeight: '1.4',
                            wordBreak: 'break-word',
                            color: this.state.toast.kind === 'error' ? theme.danger : theme.text,
                        }}>{this.state.toast.message}</div>
                        {this.state.toast.kind === 'error' && (
                            <a href="javascript:;" onClick={() => { this.hideToast(); this.openLogWindow() }}
                                style={{ flexShrink: 0, fontSize: '12px', color: theme.primary, fontWeight: 600 }}>
                                {i18n.viewLog}
                            </a>
                        )}
                        <img src={getIconUrl('x.svg')}
                            style={{ width: '14px', height: '14px', flexShrink: 0, cursor: 'pointer', opacity: 0.5, marginTop: '2px' }}
                            onClick={() => this.hideToast()} />
                    </div>
                )}
            </div>
        )
    }
}

//Proxy dialog fields. HTTP proxy needs username/password while websocket proxy needs key,
//so the fields below the type selector are switched when the type changes.
class ProxySettingsFormFields extends React.Component<{
    form1: SimpleReactForm1
    initialType: string
    onTest: () => void
}, { type: string }> {
    constructor(props: { form1: SimpleReactForm1, initialType: string, onTest: () => void }) {
        super(props)
        this.state = { type: props.initialType }
    }
    render() {
        let form1 = this.props.form1
        let isWebSocket = this.state.type === 'websocket'
        return <div style={{ padding: '8px', minWidth: '380px' }}>
            <div style={formLabelStyle}>{i18n.proxyEnable}:</div>
            <select style={textInputStyle} ref={form1.getRefForInput('enabled')}>
                <option value='off'>{i18n.off}</option>
                <option value='on'>{i18n.on}</option>
            </select>
            <div style={formLabelStyle}>{i18n.proxyType}:</div>
            <select style={textInputStyle} ref={form1.getRefForInput('type')} value={this.state.type}
                onChange={(e: any) => this.setState({ type: e.currentTarget.value })}>
                <option value='http'>HTTP</option>
                <option value='websocket'>WebSocket</option>
            </select>
            <div style={formLabelStyle}>{i18n.proxyUrl}:</div>
            <div><input style={textInputStyle} ref={form1.getRefForInput('url')} type='text'
                placeholder='http://127.0.0.1:7890 / ws://127.0.0.1:2081/wsproxy' /></div>
            {/*Keep the hidden fields mounted, so switching type does not lose edited values.*/}
            <div style={{ display: isWebSocket ? 'none' : 'block' }}>
                <div style={formLabelStyle}>{i18n.proxyUsername}:</div>
                <div><input style={textInputStyle} ref={form1.getRefForInput('username')} type='text' /></div>
                <div style={formLabelStyle}>{i18n.proxyPassword}:</div>
                <div><input style={textInputStyle} ref={form1.getRefForInput('password')} type='password' /></div>
            </div>
            <div style={{ display: isWebSocket ? 'block' : 'none' }}>
                <div style={formLabelStyle}>{i18n.proxyKey}:</div>
                <div><input style={textInputStyle} ref={form1.getRefForInput('key')} type='password' /></div>
            </div>
            <div className={css.flexRow} style={{ marginTop: '10px' }}>
                <button style={secondaryBtnStyle} onClick={() => this.props.onTest()}>{i18n.testProxy}</button>
            </div>
        </div>
    }
}

// ---- Shared style helpers ----
const textInputStyle: React.CSSProperties = {
    width: '100%', boxSizing: 'border-box', padding: '6px 8px',
    border: '1px solid ' + theme.borderStrong, borderRadius: theme.radiusSm,
    fontSize: '13px', outline: 'none',
} as any

const formLabelStyle: React.CSSProperties = {
    fontSize: '12px', color: theme.textMuted, marginTop: '8px', marginBottom: '4px', fontWeight: 600,
}

const toggleStyle = (active: boolean): React.CSSProperties => ({
    padding: '4px 12px', fontSize: '12px', fontWeight: 600,
    background: active ? theme.primary : 'transparent',
    color: active ? '#fff' : theme.textMuted,
    borderRadius: theme.radiusSm, border: 'none', cursor: 'pointer',
    textDecoration: 'none',
})

const primaryBtnStyle: React.CSSProperties = {
    display: 'inline-flex', alignItems: 'center', gap: '6px',
    background: theme.primary, color: '#fff', border: 'none',
    borderRadius: theme.radiusSm, padding: '7px 14px',
    fontSize: '13px', fontWeight: 600, cursor: 'pointer',
}

const secondaryBtnStyle: React.CSSProperties = {
    display: 'inline-flex', alignItems: 'center', gap: '6px',
    background: '#fff', color: theme.primary,
    border: '1px solid ' + theme.primary,
    borderRadius: theme.radiusSm, padding: '6px 14px',
    fontSize: '13px', fontWeight: 600, cursor: 'pointer',
}

const ghostBtnStyle: React.CSSProperties = {
    display: 'inline-flex', alignItems: 'center', gap: '6px',
    background: 'transparent', color: theme.textMuted,
    border: '1px solid transparent',
    borderRadius: theme.radiusSm, padding: '6px 10px',
    fontSize: '12px', fontWeight: 500, cursor: 'pointer',
}

const iconBtnStyle: React.CSSProperties = {
    display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
    background: 'transparent', border: '1px solid ' + theme.border,
    borderRadius: theme.radiusSm, padding: '6px', cursor: 'pointer',
    width: '34px', height: '34px',
}

const menuItemStyle: React.CSSProperties = {
    display: 'flex', alignItems: 'center', gap: '8px',
    background: 'transparent', border: 'none', borderRadius: theme.radiusSm,
    padding: '9px 10px', fontSize: '13px', color: theme.text,
    cursor: 'pointer', textAlign: 'left', whiteSpace: 'nowrap',
}

// ---------------------------------------------------------------------------
// Entry
// ---------------------------------------------------------------------------
export let config: {
    startupExecuteFunction?: Record<string, { once: boolean, module: string, functionName: string, arguments?: any[] }>,
    mobileMode?: boolean
} = {}

export let webuiStartupExecuteFunction = {
    async add(id: string, functionInfo: { once: boolean, module: string, functionName: string, arguments?: any[] }) {
        config = await GetPersistentConfig(__name__)
        config.startupExecuteFunction = config.startupExecuteFunction ?? {}
        config.startupExecuteFunction[id] = functionInfo
        await SavePersistentConfig(__name__, config)
    },
    async delete(id: string) {
        config = await GetPersistentConfig(__name__)
        config.startupExecuteFunction = config.startupExecuteFunction ?? {}
        delete config.startupExecuteFunction[id]
        await SavePersistentConfig(__name__, config)
    },
    async get(id: string) {
        config = await GetPersistentConfig(__name__)
        return config.startupExecuteFunction?.[id]
    },
    async iter() {
        config = await GetPersistentConfig(__name__)
        config.startupExecuteFunction = config.startupExecuteFunction ?? {}
        return Object.entries(config.startupExecuteFunction)
    }
}

export async function main(cmd: string) {
    if (cmd == 'webui') {
        useDeviceWidth()
        openNewWindowPipeline.arr().unshift({name:__name__+'.useStyledWindow',handler:(context)=>{
            if(context.request.WindowComponentClass==undefined){
                context.request.WindowComponentClass=StyledWindow;
            }
        }})
        config = await GetPersistentConfig(__name__)
        ensureRootWindowContainer()
        if (config.mobileMode == undefined) {
            let windowWidth = (await (await rootWindowGroup.waitValid()).container.waitValid()).offsetWidth
            config.mobileMode = windowWidth < 800
        }
        if (config.mobileMode) {
            let setMobileDefaultFullScreenName = __name__ + '.setMobileDefaultFullScreen'
            if (openNewWindowPipeline.arr().find(t1 => t1.name == setMobileDefaultFullScreenName) == undefined) {
                openNewWindowPipeline.arr().push({
                    name: setMobileDefaultFullScreenName, handler: async (context) => {
                        (await context.result!.windowRef.waitValid() as DefaultWorkspaceWindowComponent).setMaximized(true)
                    }
                })
            }
        }
        //Load the worker module that replaces git's default http client with the configured proxy.
        remoteModule.pm2Registry.get().then(mod => mod.installGitHttpClient()).catch(() => { })
        openNewWindow(<PackagePanel />, { title: i18n.packageManager, layoutHint: __name__ + '.PackagePanel', windowOptions: { closeIcon: null } })
        enableFloatTaskListView()
        for (let t1 of await webuiStartupExecuteFunction.iter()) {
            import(t1[1].module).then(mod => mod[t1[1].functionName](...(t1[1].arguments ?? []))).catch(() => { })
            if (t1[1].once) {
                await webuiStartupExecuteFunction.delete(t1[0])
            }
        }
    }
}
