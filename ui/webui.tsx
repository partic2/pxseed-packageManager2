import * as React from 'preact'
import { ReactRefEx, css } from 'partic2/pComponentUi/domui'
import { bindToRemoteRpcTask, easyCallRemoteJsonFunction, getPersistentRegistered, importRemoteModule, ServerHostWorker1Rpc, ServerHostWorker1RpcName } from 'partic2/pxprpcClient/registry'
import { GenerateRandomString, LogHandlerArg0, Task, assert, requirejs, sleep, throwIfAbortError } from 'partic2/jsutils1/base'
import { GetPersistentConfig, getResourceManager, path, RequestDownload, SavePersistentConfig, selectFile, useDeviceWidth } from 'partic2/jsutils1/webutils'
import { promptWithForm, ReactEventTarget, SimpleReactForm1, ValueCheckBox } from 'partic2/pComponentUi/input'
import { alert, confirm, prompt, ensureRootWindowContainer, rootWindowGroup } from 'partic2/pComponentUi/window'
import { Singleton } from 'partic2/CodeRunner/jsutils2'
import { setPackageManagerWebuiEntry } from 'partic2/packageManager/webui'

var registryModuleName = 'partic2/packageManager/registry'

export var __name__ = requirejs.getLocalRequireModule(require)
//Stable name for persisted config and window layouts, keep it when this file moves.
const persistentName = 'partic2/packageManager2/webui'

import type * as registryModType from 'partic2/packageManager/registry'
import type { PxseedConfig } from 'pxseedBuildScript/buildlib'
import { PlainTextEditorInput, TextEditor } from 'partic2/pComponentUi/texteditor'
import { DefaultWorkspaceWindowComponent, NewWindowHandle, openNewWindow, openNewWindowPipeline } from 'partic2/pComponentUi/workspace'
import { getSimpleFileSystemFromPxprpc, getSimpleFileSysteNormalizedWWWRoot } from 'partic2/CodeRunner/JsEnviron'
import { getIconUrl } from 'partic2/pxseedMedia1/index1'
import { StyledWindow } from '../windowstyle'
import { i18n } from './i18n'
import { theme, btnIcon, textInputStyle, formLabelStyle, toggleStyle, primaryBtnStyle, secondaryBtnStyle, ghostBtnStyle, iconBtnStyle, menuItemStyle } from './theme'
import { PackageLogStore, PackageLogWindow, describeRemoteSkipReason } from './operationlog'
import { GitStatusWindow } from './gitstatus'
import { ReposManagerWindow } from './reposmanager'
import { enableFloatTaskListView } from './windowlist'
import { PackageCard } from './packagecard'
import { ProxySettingsFormFields } from './proxysettings'
import { PxseedDiscoverWindow } from '../pxseeddiscover/ui'

let resourceManager = getResourceManager(__name__)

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
        ) as typeof import('../registry')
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

class PackagePicker extends React.Component<{ allPackages: PxseedConfig[], alreadySelected: string[] }, { filter: string }> {
    filter = ''
    selected = new Set<string>()

    getSelected() {
        return Array.from(this.selected)
    }

    toggle(name: string) {
        if (this.selected.has(name)) {
            this.selected.delete(name)
        } else {
            this.selected.add(name)
        }
        this.setState({})
    }

    render() {
        let filter = this.filter.trim().toLowerCase()
        let list = this.props.allPackages.filter(t1 => {
            if (filter === '') return true
            return t1.name.toLowerCase().includes(filter)
                || String(t1.description ?? '').toLowerCase().includes(filter)
        })
        return <div style={{ padding: '10px', width: '460px', maxWidth: '80vw' }}>
            <input type='text' value={this.filter} placeholder={i18n.filterPackages}
                onInput={(e: any) => { this.filter = e.currentTarget.value; this.setState({}) }}
                style={{ ...textInputStyle, marginBottom: '8px' }} />
            <div style={{
                border: '1px solid ' + theme.border, borderRadius: theme.radiusSm,
                maxHeight: '50vh', overflow: 'auto',
            }}>
                {list.length === 0
                    ? <div style={{ padding: '12px', fontSize: '13px', color: theme.textMuted }}>{i18n.noPackages}</div>
                    : list.map(t1 => {
                        let already = this.props.alreadySelected.includes(t1.name)
                        let checked = already || this.selected.has(t1.name)
                        return <label key={t1.name} style={{
                            display: 'flex', alignItems: 'flex-start', gap: '8px',
                            padding: '6px 10px', cursor: already ? 'default' : 'pointer',
                            opacity: already ? 0.6 : 1,
                            borderBottom: '1px solid ' + theme.border,
                        }}>
                            <input type='checkbox' checked={checked} disabled={already}
                                onChange={() => { if (!already) this.toggle(t1.name) }}
                                style={{ marginTop: '2px' }} />
                            <div style={{ flexGrow: 1, minWidth: 0 }}>
                                <div style={{ fontSize: '13px', wordBreak: 'break-all' }}>
                                    {t1.name}{already ? ` (${i18n.alreadySelected})` : ''}
                                </div>
                                {t1.description
                                    ? <div style={{ fontSize: '11px', color: theme.textMuted }}>{t1.description}</div>
                                    : null}
                            </div>
                        </label>
                    })
                }
            </div>
        </div>
    }
}

async function openPackagePicker(allPackages: PxseedConfig[], alreadySelected: string[]): Promise<string[] | null> {
    let pickerRef = new ReactRefEx<PackagePicker>()
    let dlg = await prompt(<PackagePicker ref={pickerRef} allPackages={allPackages} alreadySelected={alreadySelected} />, i18n.pickPackages)
    let response = await dlg.response.get()
    let result: string[] | null = null
    if (response === 'ok') {
        let picker = await pickerRef.waitValid()
        result = picker.getSelected()
    }
    dlg.close()
    return result
}

class PackageNameListInput extends ReactEventTarget<{ allPackages: PxseedConfig[] }> {
    selected: string[] = []

    get value(): string[] {
        return [...this.selected]
    }

    set value(v: any) {
        let list: string[] = []
        if (Array.isArray(v)) {
            list = v.map(t1 => String(t1).trim()).filter(t1 => t1 !== '')
        } else if (typeof v === 'string') {
            list = v.split(/\r?\n/).map(t1 => t1.trim()).filter(t1 => t1 !== '')
        }
        this.selected = Array.from(new Set(list))
        this.setState({})
    }

    async addPackages() {
        let picked = await openPackagePicker(this.props.allPackages, this.selected)
        if (picked != null && picked.length > 0) {
            this.selected = Array.from(new Set([...this.selected, ...picked]))
            this.setState({})
            this.dispatchEvent(new Event('change'))
        }
    }

    removePackage(name: string) {
        this.selected = this.selected.filter(t1 => t1 !== name)
        this.setState({})
        this.dispatchEvent(new Event('change'))
    }

    render() {
        return <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <button type='button' style={secondaryBtnStyle} onClick={() => this.addPackages()}>
                    <img src={getIconUrl('plus.svg')} style={btnIcon} />{i18n.addPackages}
                </button>
                <span style={{ fontSize: '12px', color: theme.textMuted }}>
                    {i18n.selectedPackages}: {this.selected.length}
                </span>
            </div>
            <div style={{
                border: '1px solid ' + theme.border, borderRadius: theme.radiusSm,
                maxHeight: '220px', overflow: 'auto',
            }}>
                {this.selected.length === 0
                    ? <div style={{ padding: '10px', fontSize: '12px', color: theme.textMuted }}>{i18n.noSelectedPackages}</div>
                    : this.selected.map(name => (
                        <div key={name} style={{
                            display: 'flex', alignItems: 'center', gap: '8px',
                            padding: '5px 8px', borderBottom: '1px solid ' + theme.border,
                        }}>
                            <span style={{ flexGrow: 1, fontSize: '13px', wordBreak: 'break-all' }}>{name}</span>
                            <button type='button' style={iconBtnStyle} title={i18n.removePackage}
                                onClick={() => this.removePackage(name)}>
                                <img src={getIconUrl('x.svg')} style={btnIcon} />
                            </button>
                        </div>
                    ))
                }
            </div>
        </div>
    }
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
    private reposManagerWindowHandle: NewWindowHandle | null = null
    private discoverWindowHandle: NewWindowHandle | null = null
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
            title: i18n.logTitle, layoutHint: persistentName + '.operationLog'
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
            { title: i18n.gitStatusTitle, layoutHint: persistentName + '.gitStatus' }
        )
        this.gitStatusWindowHandle = handle
        handle.waitClose().then(() => {
            if (this.gitStatusWindowHandle === handle) this.gitStatusWindowHandle = null
        })
    }

    async openReposManagerWindow() {
        if (this.reposManagerWindowHandle != null) {
            await this.reposManagerWindowHandle.activate()
            return
        }
        let handle = await openNewWindow(<ReposManagerWindow />,
            { title: i18n.reposManagerTitle, layoutHint: persistentName + '.reposManager' })
        this.reposManagerWindowHandle = handle
        handle.waitClose().then(() => {
            if (this.reposManagerWindowHandle === handle) this.reposManagerWindowHandle = null
        })
    }

    async openDiscoverWindow() {
        if (this.discoverWindowHandle != null) {
            await this.discoverWindowHandle.activate()
            return
        }
        let handle = await openNewWindow(<PxseedDiscoverWindow />,
            { title: i18n.pxseedDiscoverTitle, layoutHint: persistentName + '.pxseedDiscover' })
        this.discoverWindowHandle = handle
        handle.waitClose().then(() => {
            if (this.discoverWindowHandle === handle) this.discoverWindowHandle = null
        })
    }

    private async refreshExternalFileHandlers() {
        try {
            let mod = await import('../viewers/externalhandlers')
            await mod.refreshFileOpenHandlers()
        } catch { }
    }

    //Restart the server host worker, then reload the page once it is back.
    async restartServerProcess() {
        if ((await confirm(i18n.confirmRestartServer)) !== 'ok') return
        this.setStatus(i18n.restartingServer);
        (await remoteModule.registry.get()).serverHostWorker1Restart().catch(()=>{});
        await sleep(500);
        //Wait for the old process to go down and the restarted one to come up.
        let {config}=await import('partic2/packageManager/webui');
        config.warningBeforeUnload=false;
        window.location.reload()
    }

    //Ask the ServerHost process to exit, the page will lose its connection.
    async exitServerProcess() {
        if ((await confirm(i18n.confirmExitServer)) !== 'ok') return
        this.setStatus(i18n.exitingServer, 'busy')
        try {
            let pm2Registry = await remoteModule.pm2Registry.get()
            pm2Registry.serverHostExit().catch(() => { })
        } catch (err) { }
        await sleep(500)
        this.setStatus(i18n.serverExited, 'error')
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
            await this.refreshExternalFileHandlers()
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
            await this.refreshExternalFileHandlers()
            this.reportDone(i18n.uninstallDone + ': ' + pkgName)
        } catch (err: any) {
            throwIfAbortError(err)
            this.reportFailure(err)
        }
    }

    async upgrade(pkgName: string) {
        if ((await confirm(`${i18n.confirmUpgrade} ${pkgName}?`)) !== 'ok') return
        this.setStatus(i18n.upgrading)
        try {
            await this.runOperation('UPGRADE ' + pkgName, (registry) => registry.upgradePackage!(pkgName))
            await this.refreshList()
            await this.refreshExternalFileHandlers()
            this.reportDone(i18n.upgradeDone + ': ' + pkgName)
        } catch (err: any) {
            throwIfAbortError(err)
            this.reportFailure(err)
        }
    }

    private async pickServerPath(form1: any, fieldName: string, mode: 'file' | 'folder', title: string) {
        try {
            let fs = await getRemoteFileSystem()
            let { openFilePickerWindow, fileIdProp } = await import('../viewers/fileviewer')
            let anyFs = fs as any
            if (anyFs[fileIdProp] == undefined) anyFs[fileIdProp] = 'pxprpc:' + location.origin
            let ref = form1.getRefForInput(fieldName)
            let current = String((ref.current as any)?.value ?? '').trim()
            let startPath = ''
            if (current !== '') {
                let normalized = current.replace(/\\/g, '/')
                let idx = normalized.lastIndexOf('/')
                let dir = idx >= 0 ? normalized.substring(0, idx) : ''
                if (dir !== '' && (dir.startsWith('/') || /^[a-zA-Z]:\//.test(dir))) {
                    if (/^[a-zA-Z]:\//.test(dir)) dir = '/' + dir
                    startPath = dir
                }
            }
            if (startPath === '') {
                startPath = await easyCallRemoteJsonFunction(ServerHostWorker1Rpc, 'partic2/CodeRunner/JsEnviron', 'getSimpleFileSysteNormalizedWWWRoot', [])
            }
            let picked = await openFilePickerWindow({ fs, mode, title, initPath: startPath })
            if (picked != null && picked !== '') {
                if (ref.current != null) (ref.current as any).value = picked
            }
        } catch (err: any) {
            throwIfAbortError(err)
            await alert('Failed: ' + (err?.message ?? String(err)), i18n.error)
        }
    }

    async exportPackagesArchive() {
        let allPackages: PxseedConfig[] = []
        try {
            const registry = await remoteModule.registry.get()
            allPackages = await registry.listPackagesArray('')
            allPackages.sort((a, b) => a.name.localeCompare(b.name))
        } catch (err: any) {
            throwIfAbortError(err)
            this.reportFailure(err)
            return
        }
        let lastInput = { packages: [] as string[], browserDownload: false, filePath: '' }
        while (true) {
            let input = await promptWithForm(<SimpleReactForm1>{(form1) => {
                return <div className={css.flexColumn} style={{ padding: '10px', minWidth: '420px', maxWidth: '80vw' }}>
                    <div style={{ fontSize: '12px', color: theme.textMuted, lineHeight: '1.5', marginBottom: '6px' }}>
                        {i18n.exportPackagesHint}
                    </div>
                    <PackageNameListInput allPackages={allPackages} ref={form1.getRefForInput('packages')} />
                    <label style={{ display: 'flex', alignItems: 'center', gap: '8px', marginTop: '10px', cursor: 'pointer' }}>
                        <ValueCheckBox ref={form1.getRefForInput('browserDownload')} />
                        <span style={{ fontSize: '13px', color: theme.text }}>{i18n.browserDownload}</span>
                    </label>
                    <div style={formLabelStyle}>{i18n.saveFilePath}:</div>
                    <div style={{ display: 'flex', gap: '6px', alignItems: 'center' }}>
                        <input style={{ ...textInputStyle, flexGrow: 1 } as any} ref={form1.getRefForInput('filePath')} type='text' />
                        <button type='button' style={secondaryBtnStyle}
                            onClick={() => this.pickServerPath(form1, 'filePath', 'folder', i18n.pickArchiveFolder)}>
                            <img src={getIconUrl('folder.svg')} style={btnIcon} />{i18n.browse}
                        </button>
                    </div>
                    <div style={{ fontSize: '11px', color: theme.textMuted, marginTop: '4px' }}>{i18n.filePathHint}</div>
                </div>
            }}</SimpleReactForm1>, { title: i18n.exportPackageArchive, initialValue: lastInput })
            if (input == null) return
            lastInput = {
                packages: Array.isArray(input.packages)
                    ? input.packages.map((t1: any) => String(t1))
                    : String(input.packages ?? '').split(/\r?\n/).map(t1 => t1.trim()).filter(t1 => t1 !== ''),
                browserDownload: input.browserDownload === true,
                filePath: String(input.filePath ?? ''),
            }
            let names = lastInput.packages
            if (names.length === 0) {
                await alert(i18n.packageNamesRequired, i18n.error)
                continue
            }
            let filePath = lastInput.filePath.trim()
            if (!lastInput.browserDownload && filePath === '') {
                await alert(i18n.filePathRequired, i18n.error)
                continue
            }
            try {
                this.setStatus(i18n.exporting)
                if (lastInput.browserDownload) {
                    let result = await this.runOperation<import('partic2/packageManager/registry').ExportPackagesArchiveResult>(
                        'EXPORT PACKAGES', (registry) => registry.exportPackagesArchive!(names))
                    RequestDownload(result.data as any, result.fileName)
                    this.reportDone(i18n.exportDone)
                } else {
                    let result = await this.runOperation<import('partic2/packageManager/registry').ExportPackagesArchiveToFileResult>(
                        'EXPORT PACKAGES', (registry) => registry.exportPackagesArchiveToFile!(names, filePath))
                    this.reportDone(i18n.exportDone + ': ' + result.filePath)
                }
                return
            } catch (err: any) {
                throwIfAbortError(err)
                this.setStatus(i18n.ready, 'idle')
                await alert('Failed: ' + (err?.message ?? String(err)) + (err?.remoteStack ?? ''), i18n.error)
            }
        }
    }

    async importPackagesArchive() {
        let lastInput = { browserUpload: false, filePath: '' }
        while (true) {
            let input = await promptWithForm(<SimpleReactForm1>{(form1) => {
                return <div className={css.flexColumn} style={{ padding: '10px', minWidth: '420px', maxWidth: '80vw' }}>
                    <div style={{ fontSize: '12px', color: theme.textMuted, lineHeight: '1.5', marginBottom: '6px' }}>
                        {i18n.importPackagesHint}
                    </div>
                    <label style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer' }}>
                        <ValueCheckBox ref={form1.getRefForInput('browserUpload')} />
                        <span style={{ fontSize: '13px', color: theme.text }}>{i18n.browserUpload}</span>
                    </label>
                    <div style={formLabelStyle}>{i18n.importFilePath}:</div>
                    <div style={{ display: 'flex', gap: '6px', alignItems: 'center' }}>
                        <input style={{ ...textInputStyle, flexGrow: 1 } as any} ref={form1.getRefForInput('filePath')} type='text' />
                        <button type='button' style={secondaryBtnStyle}
                            onClick={() => this.pickServerPath(form1, 'filePath', 'file', i18n.pickArchiveFile)}>
                            <img src={getIconUrl('folder.svg')} style={btnIcon} />{i18n.browse}
                        </button>
                    </div>
                    <div style={{ fontSize: '11px', color: theme.textMuted, marginTop: '4px' }}>{i18n.filePathHint}</div>
                </div>
            }}</SimpleReactForm1>, { title: i18n.importPackageArchive, initialValue: lastInput })
            if (input == null) return
            lastInput = {
                browserUpload: input.browserUpload === true,
                filePath: String(input.filePath ?? ''),
            }
            let filePath = lastInput.filePath.trim()
            if (!lastInput.browserUpload && filePath === '') {
                await alert(i18n.filePathRequired, i18n.error)
                continue
            }
            try {
                let data: Uint8Array | null = null
                if (lastInput.browserUpload) {
                    let selected = await selectFile()
                    if (selected == null || selected.length === 0) return
                    data = new Uint8Array(await selected.item(0)!.arrayBuffer())
                }
                this.setStatus(i18n.importing)
                let result = lastInput.browserUpload
                    ? await this.runOperation<import('partic2/packageManager/registry').ImportPackagesArchiveResult>(
                        'IMPORT PACKAGES', (registry) => registry.importPackagesArchive!(data!))
                    : await this.runOperation<import('partic2/packageManager/registry').ImportPackagesArchiveResult>(
                        'IMPORT PACKAGES', (registry) => registry.importPackagesArchiveFromFile!(filePath))
                await this.refreshList()
                await this.refreshExternalFileHandlers()
                let installed = result?.installed?.length ?? 0
                let failed = result?.failed ?? []
                if (failed.length > 0) {
                    this.reportFailure(new Error(installed + ' ok, ' + failed.length + ' failed: '
                        + failed.map(t1 => t1.name + ': ' + t1.error).join('; ')))
                } else {
                    this.reportDone(i18n.importDone + ': ' + installed)
                }
                return
            } catch (err: any) {
                throwIfAbortError(err)
                this.setStatus(i18n.ready, 'idle')
                await alert('Failed: ' + (err?.message ?? String(err)) + (err?.remoteStack ?? ''), i18n.error)
            }
        }
    }

    async upgradeCorePackages() {
        if ((await confirm(i18n.confirmUpgradeCore)) !== 'ok') return
        this.setStatus(i18n.upgradingCore)
        try {
            await this.runOperation('UPGRADE CORE', (registry) => registry.UpgradeCorePackages())
            await this.refreshList()
            await this.refreshExternalFileHandlers()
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
        let inspected: import('../registry').PackageGitRemoteInspectResult[]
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
        //Nothing is selected by default.
        let initialValue: Record<string, boolean> = {}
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
        let notSyncYet = eligible.map(t1 => t1.packageName).filter(t1 => result[t1] === true)
        if (notSyncYet.length === 0) return
        this.setStatus(i18n.syncingRemotes)
        try {
            let pm2Registry = await remoteModule.pm2Registry.get()
            let summary = await this.runOperation<import('../registry').PackageGitRemoteSyncResult[]>(
                'SYNC GIT REMOTES', () => pm2Registry.syncPackageGitRemotes(notSyncYet))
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
            let { openFileExplorerWindow, fileIdProp } = await import('../viewers/fileviewer')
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
        let {config}=await import('partic2/packageManager/webui');
        config.warningBeforeUnload=false;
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
            { icon: 'upload.svg', label: i18n.exportPackageArchive, run: () => this.exportPackagesArchive(), group: 1 },
            { icon: 'download-cloud.svg', label: i18n.importPackageArchive, run: () => this.importPackagesArchive(), group: 1 },
            { icon: 'zap.svg', label: i18n.upgradeCorePackages, run: () => this.upgradeCorePackages(), group: 2 },
            { icon: 'database.svg', label: i18n.updatePackageIndex, run: () => this.updatePackageIndex(), group: 2 },
            { icon: 'trash.svg', label: i18n.cleanPackageInstallCache, run: () => this.cleanPackageInstallCache(), group: 2 },
            {
                icon: 'git-branch.svg', label: i18n.repositories, group: 2,
                children: [
                    { icon: 'refresh-cw.svg', label: i18n.syncRemotes, run: () => this.syncGitRemotes(), group: 0 },
                    { icon: 'eye.svg', label: i18n.gitStatus, run: () => this.openGitStatusWindow(), group: 0 },
                    { icon: 'settings.svg', label: i18n.manageRepos, run: () => this.openReposManagerWindow(), group: 0 },
                ]
            },
            { icon: 'terminal.svg', label: i18n.viewLog, run: () => this.openLogWindow(), group: 3, enabledWhileBusy: true },
            { icon: 'folder.svg', label: i18n.fileManager, run: () => this.openFileManager(), group: 3 },
            { icon: 'globe.svg', label: i18n.proxySettings, run: () => this.showProxySettings(), group: 3 },
            { icon: 'wifi.svg', label: i18n.pxseedDiscover, run: () => this.openDiscoverWindow(), group: 3, enabledWhileBusy: true },
            { icon: 'book-open.svg', label: i18n.openNotebook, run: () => this.openNotebook(), group: 3 },
            { icon: 'arrow-left.svg', label: i18n.backToV1, run: () => this.backToV1(), group: 3 },
            {
                icon: 'power.svg', label: i18n.serverControl, group: 3,
                children: [
                    { icon: 'refresh-cw.svg', label: i18n.restartServer, run: () => this.restartServerProcess(), group: 0 },
                    { icon: 'log-out.svg', label: i18n.exitServer, run: () => this.exitServerProcess(), group: 0 },
                ]
            },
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

// ---------------------------------------------------------------------------
// Entry
// ---------------------------------------------------------------------------
export let config: {
    startupExecuteFunction?: Record<string, { once: boolean, module: string, functionName: string, arguments?: any[] }>,
    mobileMode?: boolean
} = {}

export let webuiStartupExecuteFunction = {
    async add(id: string, functionInfo: { once: boolean, module: string, functionName: string, arguments?: any[] }) {
        config = await GetPersistentConfig(persistentName)
        config.startupExecuteFunction = config.startupExecuteFunction ?? {}
        config.startupExecuteFunction[id] = functionInfo
        await SavePersistentConfig(persistentName, config)
    },
    async delete(id: string) {
        config = await GetPersistentConfig(persistentName)
        config.startupExecuteFunction = config.startupExecuteFunction ?? {}
        delete config.startupExecuteFunction[id]
        await SavePersistentConfig(persistentName, config)
    },
    async get(id: string) {
        config = await GetPersistentConfig(persistentName)
        return config.startupExecuteFunction?.[id]
    },
    async iter() {
        config = await GetPersistentConfig(persistentName)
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
        config = await GetPersistentConfig(persistentName)
        ensureRootWindowContainer()
        if (config.mobileMode == undefined) {
            let windowWidth = (await (await rootWindowGroup.waitValid()).reactContainer.waitValid()).offsetWidth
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
        openNewWindow(<PackagePanel />, { title: i18n.packageManager, layoutHint: persistentName + '.PackagePanel', windowOptions: { closeIcon: null } })
        enableFloatTaskListView()
        for (let t1 of await webuiStartupExecuteFunction.iter()) {
            import(t1[1].module).then(mod => mod[t1[1].functionName](...(t1[1].arguments ?? []))).catch(() => { })
            if (t1[1].once) {
                await webuiStartupExecuteFunction.delete(t1[0])
            }
        }
    }
}
