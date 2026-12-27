import * as React from 'preact'
import { SimpleFileSystem } from 'partic2/CodeRunner/JsEnviron'
import { ReactRefEx, css, JsxClassComponent } from 'partic2/pComponentUi/domui'
import { requirejs, throwIfAbortError, future } from 'partic2/jsutils1/base'
import { path, selectFile, RequestDownload, GetPersistentConfig, SavePersistentConfig } from 'partic2/jsutils1/webutils'
import { alert, confirm, prompt } from 'partic2/pComponentUi/window'
import { TextEditor } from 'partic2/pComponentUi/texteditor'
import { SimpleReactForm1, ValueCheckBox } from 'partic2/pComponentUi/input'
import { getIconUrl } from 'partic2/pxseedMedia1/index1'
import { openNewWindow, NewWindowHandle } from 'partic2/pComponentUi/workspace'
import { utf8conv } from 'partic2/CodeRunner/jsutils2'
import {
    theme, getFileKindIcon, formatSize, formatDate, FileHandler, fileHandlerRegistry,
} from './fileviewerlib'
import { registerBuiltinFileHandlers, ensureOptionalFileHandlersLoaded } from 'partic2/packageManager2/viewers/index'
export var __name__ = requirejs.getLocalRequireModule(require)
export const fileIdProp = '__partic2/packageManager2/fileviewer.fileId'

// 跨窗口/跨文件系统共享的剪贴板
const sharedClipboard: {
    fs: SimpleFileSystem | null
    paths: string[]
    mode: 'copy' | 'cut'
} = { fs: null, paths: [], mode: 'copy' }

// ---------------------------------------------------------------------------
// 文件夹收藏（所有 FileSystem 汇总在同一个持久化配置中，便于统一查询）
// ---------------------------------------------------------------------------
const BOOKMARKS_CONFIG_NAME = 'partic2/packageManager2/fileExplorer/bookmarks'

export interface BookmarksConfig {
    fsBookmarks?: { [fsId: string]: string[] }
}

/** 从 FileSystem 上读取统一约定的 fileIdProp 作为标识，缺失时退回 'default' */
export function getFileSystemId(fs: (SimpleFileSystem & { [fileIdProp]?: string }) | undefined): string {
    let id = fs?.[fileIdProp]
    return typeof id === 'string' && id !== '' ? id : 'default'
}

/** 查询所有 FileSystem 的收藏，返回 { fsId: string[] } */
export async function listAllFileSystemBookmarks(): Promise<{ [fsId: string]: string[] }> {
    try {
        let cfg = await GetPersistentConfig(BOOKMARKS_CONFIG_NAME) as BookmarksConfig | undefined
        let all = cfg?.fsBookmarks
        if (all != null && typeof all === 'object') return all
    } catch { }
    return {}
}

async function loadBookmarks(fsId: string): Promise<string[]> {
    let all = await listAllFileSystemBookmarks()
    let list = all[fsId]
    return Array.isArray(list) ? list.filter(t1 => typeof t1 === 'string') : []
}

// 串行化写入，避免多个窗口同时保存时互相覆盖
let bookmarksSaveQueue: Promise<void> = Promise.resolve()

async function persistBookmarks(fsId: string, bookmarks: string[]) {
    let update = async () => {
        try {
            let cfg = await GetPersistentConfig(BOOKMARKS_CONFIG_NAME) as BookmarksConfig | undefined
            let all = (cfg?.fsBookmarks != null && typeof cfg.fsBookmarks === 'object') ? cfg.fsBookmarks : {}
            all[fsId] = bookmarks
            if (cfg == null) cfg = {}
            cfg.fsBookmarks = all
            await SavePersistentConfig(BOOKMARKS_CONFIG_NAME, cfg)
        } catch { }
    }
    bookmarksSaveQueue = bookmarksSaveQueue.then(update, update)
    await bookmarksSaveQueue
}

// 文件打开处理器与共享主题/工具位于 fileviewerlib.tsx，
// 各类型查看器位于 viewers/ 目录下。
// ---------------------------------------------------------------------------
// i18n
// ---------------------------------------------------------------------------
let i18n = {
    fileExplorer: 'File Explorer',
    searchPlaceholder: 'Search files...',
    newFile: 'New',
    rename: 'Rename',
    delete: 'Delete',
    upload: 'Upload',
    copy: 'Copy',
    cut: 'Cut',
    paste: 'Paste',
    refresh: 'Refresh',
    back: 'Back',
    name: 'Name',
    size: 'Size',
    modified: 'Modified',
    type: 'Type',
    actions: 'Actions',
    folder: 'Folder',
    file: 'File',
    confirmDelete: 'Delete selected item(s)?',
    noHandler: 'No handler registered for this file type.',
    openWith: 'Open with...',
    view: 'View',
    empty: 'This folder is empty.',
    root: 'Root',
    open: 'Open',
    download: 'Download',
    newFileItem: 'New File',
    newFolderItem: 'New Folder',
    selectAll: 'Select All',
    copyPath: 'Copy Path',
    editPath: 'Edit Path',
    go: 'Go',
    cancel: 'Cancel',
    multiSelect: 'Multi-select',
    bookmarks: 'Bookmarks',
    addBookmark: 'Add to bookmarks',
    removeBookmark: 'Remove from bookmarks',
    noBookmarks: 'No bookmarked folders yet.',
    select: 'Select',
    pickFileHint: 'Select a file',
    pickFolderHint: 'Current folder will be selected',
    pickAnyHint: 'Select a file or folder',
    invalidPath: 'Cannot open path',
}

// ---------------------------------------------------------------------------
// 内置查看器注册
// ---------------------------------------------------------------------------
registerBuiltinFileHandlers()

// ---------------------------------------------------------------------------
// FileExplorer (the explorer)
// ---------------------------------------------------------------------------
export type FilePickMode = 'file' | 'folder' | 'any'

export class FileExplorer extends JsxClassComponent<{
    fs: SimpleFileSystem&{[fileIdProp]?:string}
    initPath?: string
    title?: string
    pickMode?: FilePickMode
    pickLabel?: string
    onPick?: (pickedPath: string) => void
}> {
    // props (synced to fields by JsxClassComponent)
    fs!: SimpleFileSystem
    initPath?: string
    title?: string
    pickMode?: FilePickMode
    pickLabel?: string
    onPick?: (pickedPath: string) => void

    // state (synced to fields via setState)
    currPath: string = ''
    children: { name: string; type: 'dir' | 'file' }[] = []
    selected: Set<string> = new Set()
    filter: string = ''
    sortBy: 'name' | 'size' | 'mtime' = 'name'
    sortAsc: boolean = true
    statusText: string = ''
    contextMenu: { x: number; y: number; targetPath?: string; targetType?: 'dir' | 'file' } | null = null
    sizeWidth: number = 90
    modifiedWidth: number = 150
    renamingPath: string | null = null
    pathEditing: boolean = false
    pathInput: string = ''
    isMobile: boolean = window.innerWidth < 800
    moreMenuOpen: boolean = false
    multiSelectMode: boolean = false
    bookmarks: string[] = []
    bookmarksMenuOpen: boolean = false
    /** 当前 FileSystem 的收藏标识，componentDidMount 时解析 */
    bookmarkFsId: string = 'default'
    reactFilterInput= new ReactRefEx<HTMLInputElement>()
    reactPathInput= new ReactRefEx<HTMLInputElement>()
    reactBreadcrumb= new ReactRefEx<HTMLDivElement>()
    reactRoot= new ReactRefEx<HTMLDivElement>()
    private resizeObserver: ResizeObserver | null = null
    history: string[] = []
    lastClickedPath: string | null = null
    filterFocused = false
    filterBlurTime = 0
    resizing: { col: 'size' | 'modified'; startX: number; startWidth: number } | null = null

    // ---- Bookmarks --------------------------------------------------------
    private async loadBookmarksFromConfig() {
        let bookmarks = await loadBookmarks(this.bookmarkFsId)
        this.setState({ bookmarks })
    }
    isBookmarked(p: string) {
        return this.bookmarks.includes(p)
    }
    bookmarkName(p: string) {
        return p === '' ? i18n.root : p.substring(p.lastIndexOf('/') + 1)
    }
    toggleBookmark(p: string = this.currPath) {
        let bookmarks = this.bookmarks.slice()
        let i = bookmarks.indexOf(p)
        if (i >= 0) bookmarks.splice(i, 1)
        else {
            bookmarks.push(p)
            bookmarks.sort((a, b) => a.localeCompare(b))
        }
        persistBookmarks(this.bookmarkFsId, bookmarks)
        this.setState({ bookmarks })
    }
    removeBookmark(p: string) {
        let bookmarks = this.bookmarks.filter(t1 => t1 !== p)
        persistBookmarks(this.bookmarkFsId, bookmarks)
        this.setState({ bookmarks })
    }
    async gotoBookmark(p: string) {
        this.setState({ bookmarksMenuOpen: false })
        await this.openPath(p)
    }

    // ---- Picker -----------------------------------------------------------
    getPickedPath(): string | null {
        if (this.pickMode == null) return null
        if (this.pickMode === 'folder') return this.currPath
        if (this.selected.size !== 1) return null
        let sel = Array.from(this.selected)[0]
        let child = this.children.find(c => path.join(this.currPath, c.name) === sel)
        if (child == null) return null
        if (this.pickMode === 'any') return sel
        return child.type === 'file' ? sel : null
    }
    confirmPick(p?: string | null) {
        let target = p !== undefined ? p : this.getPickedPath()
        if (target == null) return
        this.onPick?.(target)
    }
    async onRowOpen(fullPath: string, type: 'dir' | 'file') {
        if (this.pickMode != null) {
            if (type === 'dir') {
                await this.openPath(fullPath)
                return
            }
            this.setState({ selected: new Set([fullPath]) })
            if (this.pickMode !== 'folder') this.confirmPick(fullPath)
            return
        }
        await this.openPath(fullPath)
    }

    startResize(col: 'size' | 'modified', ev: any) {
        ev.preventDefault()
        ev.stopPropagation()
        let startWidth = col === 'size' ? this.sizeWidth : this.modifiedWidth
        this.resizing = { col, startX: ev.clientX, startWidth }
        let onMove = (e: PointerEvent) => {
            if (!this.resizing) return
            let delta = e.clientX - this.resizing.startX
            let w = Math.max(40, this.resizing.startWidth + delta)
            if (this.resizing.col === 'size') this.setState({ sizeWidth: w })
            else this.setState({ modifiedWidth: w })
        }
        let onUp = () => {
            this.resizing = null
            document.removeEventListener('pointermove', onMove)
            document.removeEventListener('pointerup', onUp)
        }
        document.addEventListener('pointermove', onMove)
        document.addEventListener('pointerup', onUp)
    }

    private updateMobileState(width: number) {
        let isMobile = width < 800
        if (isMobile !== this.isMobile) this.setState({ isMobile, moreMenuOpen: false })
    }
    onWindowResize = () => {
        let el = this.reactRoot.current
        this.updateMobileState(el != null ? el.clientWidth : window.innerWidth)
    }

    async componentDidMount() {
        let el = this.reactRoot.current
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
        this.bookmarkFsId = getFileSystemId(this.props.fs)
        this.loadBookmarksFromConfig()
        try {
            await this.props.fs.ensureInited()
            await this.openPath(this.initPath ?? '')
        } catch (err: any) {
            throwIfAbortError(err)
        }
    }

    componentWillUnmount() {
        this.resizeObserver?.disconnect()
        this.resizeObserver = null
        window.removeEventListener('resize', this.onWindowResize)
    }

    // ---- Navigation -------------------------------------------------------
    getParentPath(p: string): string {
        let i = p.lastIndexOf('/')
        if (i < 0) return ''
        return p.substring(0, i)
    }

    async openPath(p: string, opts?: { noHistory?: boolean }) {
        let ft = await this.fs.filetype(p)
        if (ft === 'file') {
            await this.openFile(p)
            return
        }
        if (ft !== 'dir') {
            p = ''
        }
        let children: { name: string; type: 'dir' | 'file' }[] = []
        try {
            children = await this.fs.listdir(p)
        } catch (err: any) {
            throwIfAbortError(err)
        }
        if (opts?.noHistory !== true) {
            if (this.history[this.history.length - 1] !== this.currPath && this.currPath !== p) {
                this.history.push(this.currPath)
                if (this.history.length > 50) this.history.shift()
            }
        }
        let restoreFocus = this.filterFocused || (this.filterBlurTime > 0 && Date.now() - this.filterBlurTime < 600)
        this.setState({ currPath: p, children, selected: new Set(), filter: '' }, () => {
            requestAnimationFrame(() => {
                let el = this.reactBreadcrumb.current
                if (el != null) el.scrollLeft = el.scrollWidth
                if (restoreFocus) this.reactFilterInput.current?.focus()
            })
        })
        this.lastClickedPath = null
    }

    async goBack() {
        let prev = this.history.pop()
        if (prev != null) await this.openPath(prev, { noHistory: true })
    }

    startEditPath() {
        this.setState({
            pathEditing: true,
            pathInput: this.currPath === '' ? '/' : this.currPath,
        }, () => {
            requestAnimationFrame(() => {
                let inp = this.reactPathInput.current
                if (inp != null) { inp.focus(); inp.select() }
            })
        })
    }

    cancelEditPath() {
        this.setState({ pathEditing: false }, () => {
            requestAnimationFrame(() => {
                let el = this.reactBreadcrumb.current
                if (el != null) el.scrollLeft = el.scrollWidth
            })
        })
    }

    async jumpToPath() {
        let raw = this.pathInput.trim()
        let p = raw
        if (p === '') p = '/'
        if (!p.startsWith('/')) p = '/' + p
        p = p.replace(/\/+/g, '/')
        if (p.length > 1) p = p.replace(/\/+$/, '')
        let target = p === '/' ? '' : p
        try {
            let ft = await this.fs.filetype(target)
            if (ft === 'none') throw new Error('not found')
            this.setState({ pathEditing: false })
            if (ft === 'file') {
                await this.openPath(this.getParentPath(target))
                await this.openFile(target)
            } else {
                await this.openPath(target)
            }
        } catch (err: any) {
            throwIfAbortError(err)
            await alert(`${i18n.invalidPath}: ${p}`)
            requestAnimationFrame(() => {
                let inp = this.reactPathInput.current
                if (inp != null) { inp.focus(); inp.select() }
            })
        }
    }

    // ---- File open with dynamic handler ----------------------------------
    async openFile(filePath: string, opts?: { choose?: boolean }) {
        await ensureOptionalFileHandlersLoaded()
        if (opts?.choose === true) {
            // 显式选择打开方式：不要求存在匹配的处理器，
            // 列出所有已注册处理器（如用二进制编辑器打开未知类型）
            let all = this.getHandlersForOpenWith(filePath)
            if (all.length === 0) {
                await alert(i18n.noHandler)
                return
            }
            let chosen = await this.pickHandler(all)
            if (chosen != null) await this.runHandler(chosen, filePath)
            return
        }
        let handlers = fileHandlerRegistry.findAllHandlers(filePath)
        if (handlers.length === 0) {
            await alert(i18n.noHandler)
            return
        }
        // 默认打开：仅一个明确匹配的处理器时直接打开，否则让用户选择
        let nonCatchAll = handlers.filter(h => !h.extension.includes('*'))
        if (nonCatchAll.length <= 1) {
            await this.runHandler(handlers[0], filePath)
            return
        }
        // 最高优先级处理器严格高于其它匹配项时直接使用它
        let top = nonCatchAll[0]
        if (top.priority > 0 && nonCatchAll.every(h => h === top || top.priority > h.priority)) {
            await this.runHandler(top, filePath)
            return
        }
        let chosen = await this.pickHandler(handlers)
        if (chosen != null) await this.runHandler(chosen, filePath)
    }

    /** Open With 列表：匹配的处理器优先，之后是可强制使用的其他处理器 */
    getHandlersForOpenWith(filePath: string): FileHandler[] {
        let matched = fileHandlerRegistry.findAllHandlers(filePath)
        let rest = fileHandlerRegistry.handlers.filter(h => !matched.includes(h))
        return matched.concat(rest)
    }

    private async runHandler(handler: FileHandler, filePath: string) {
        try {
            await handler.open({ fs: this.fs }, filePath)
        } catch (err: any) {
            throwIfAbortError(err)
            await alert('Open failed: ' + (err?.message ?? String(err)))
        }
    }

    async pickHandler(handlers: FileHandler[]): Promise<FileHandler | null> {
        type PromptHandle = Awaited<ReturnType<typeof prompt>>
        let dlg: PromptHandle | null = null
        let picked = await new Promise<FileHandler | null>(async (resolve) => {
            dlg = await prompt(
                <div className={css.flexColumn} style={{
                    gap: '6px', minWidth: '300px', maxWidth: '70vw',
                    maxHeight: '60vh', overflow: 'auto',
                }}>
                    {handlers.map((h, i) => (
                        <button
                            key={i}
                            onClick={() => { resolve(h); dlg?.close() }}
                            className={css.simpleCard}
                            style={{
                                display: 'flex', alignItems: 'center', gap: '8px',
                                padding: '8px 10px', textAlign: 'left', cursor: 'pointer',
                                background: '#fff', border: '1px solid ' + theme.border,
                                borderRadius: theme.radiusSm, color: theme.text,
                            }}
                        >
                            <img src={getIconUrl(getHandlerIcon(h.title))} style={icon16} />
                            <span style={{ minWidth: 0 }}>
                                <span style={{ display: 'block', fontSize: '12.5px', fontWeight: 600 }}>{h.title}</span>
                                <span style={{
                                    display: 'block', fontSize: '10.5px', color: theme.textFaint,
                                    overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
                                }}>{h.extension.join(', ')}</span>
                            </span>
                        </button>
                    ))}
                    <button
                        onClick={() => { resolve(null); dlg?.close() }}
                        style={{ ...toolBtnText, justifyContent: 'center', marginTop: '4px' }}
                    >{i18n.cancel}</button>
                </div>,
                { title: i18n.openWith, noButton: true }
            )
            dlg.response.get().then(() => resolve(null))
        })
        return picked
    }

    // ---- Actions ----------------------------------------------------------
    async doRefresh() { await this.openPath(this.currPath, { noHistory: true }) }

    async doNew() {
        let form1 = new ReactRefEx<SimpleReactForm1>()
        let dlg = await prompt(
            <div><SimpleReactForm1 ref={form1}>
                {form1 => <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', minWidth: '280px' }}>
                    <div className={css.flexRow} style={{ alignItems: 'center', gap: '8px' }}>
                        <ValueCheckBox ref={form1.getRefForInput('isDir')} /> <span>Directory</span>
                    </div>
                    <div>Name:</div>
                    <input type="text" ref={form1.getRefForInput('name')} style={{ width: '100%', boxSizing: 'border-box', padding: '6px' }} />
                </div>}
            </SimpleReactForm1></div>,
            i18n.newFile
        )
        ;(await form1.waitValid()).value = { isDir: false, name: 'untitled' }
        if (await dlg.response.get() === 'ok') {
            let { isDir, name } = (await form1.waitValid()).value
            let full = path.join(this.currPath, name)
            if (isDir) await this.fs.mkdir(full)
            else await this.fs.writeAll(full, new Uint8Array(0))
            await this.doRefresh()
        }
        dlg.close()
    }

    doRename() {
        if (this.selected.size === 0) { return }
        let target = Array.from(this.selected)[0]
        this.setState({ renamingPath: target })
    }

    async commitRename(oldPath: string, newName: string) {
        this.setState({ renamingPath: null })
        let oldName = oldPath.substring(oldPath.lastIndexOf('/') + 1)
        newName = newName.trim()
        if (!newName || newName === oldName) return
        try {
            await this.fs.rename(oldPath, path.join(this.currPath, newName))
            await this.doRefresh()
        } catch (err: any) {
            throwIfAbortError(err)
            alert('Rename failed: ' + err.message)
        }
    }

    async doDelete() {
        if (this.selected.size === 0) { await alert('No file selected'); return }
        if ((await confirm(`${i18n.confirmDelete} (${this.selected.size})`)) !== 'ok') return
        for (let p of this.selected) {
            await this.fs.delete2(p)
        }
        await this.doRefresh()
    }

    async doUpload() {
        let selected = await selectFile()
        if (selected != null) {
            for (let i = 0; i < selected.length; i++) {
                let data = await selected.item(i)!.arrayBuffer()
                let name = selected.item(i)!.name
                await this.fs.writeAll(path.join(this.currPath, name), new Uint8Array(data!))
            }
        }
        await this.doRefresh()
    }

    doCopy() {
        sharedClipboard.fs = this.fs
        sharedClipboard.paths = Array.from(this.selected)
        sharedClipboard.mode = 'copy'
        this.setState({})
    }
    doCut() {
        sharedClipboard.fs = this.fs
        sharedClipboard.paths = Array.from(this.selected)
        sharedClipboard.mode = 'cut'
        this.setState({})
    }
    async doPaste() {
        if (sharedClipboard.paths.length === 0) return
        let srcFs = sharedClipboard.fs ?? this.fs
        let dstFs = this.fs
        let sameFs = srcFs === dstFs
        let remaining: string[] = []
        let errors: string[] = []
        for (let src of sharedClipboard.paths) {
            let name = src.substring(src.lastIndexOf('/') + 1)
            let dst = path.join(this.currPath, name)
            if (sameFs && dst === src) dst = dst + '_Copy'
            try {
                if (sharedClipboard.mode === 'cut' && sameFs) {
                    await dstFs.rename(src, dst)
                } else {
                    let ft = await srcFs.filetype(src)
                    if (ft === 'none') throw new Error('Source not found')
                    if (ft === 'dir') {
                        await this.copyDirFrom(srcFs, src, dstFs, dst)
                    } else {
                        let data = await srcFs.readAll(src)
                        if (data == null) throw new Error('Failed to read source file')
                        await dstFs.writeAll(dst, data)
                    }
                    if (sharedClipboard.mode === 'cut') {
                        await this.deleteTree(srcFs, src)
                    }
                }
            } catch (err: any) {
                throwIfAbortError(err)
                errors.push(`${name}: ${err?.message ?? err}`)
                remaining.push(src)
            }
        }
        if (sharedClipboard.mode === 'cut') sharedClipboard.paths = remaining
        if (errors.length > 0) {
            await alert('Paste failed:\n' + errors.join('\n'))
        }
        await this.doRefresh()
    }

    protected async copyDirFrom(srcFs: SimpleFileSystem, src: string, dstFs: SimpleFileSystem, dst: string) {
        await dstFs.mkdir(dst)
        let children = await srcFs.listdir(src)
        for (let c of children) {
            let s = path.join(src, c.name)
            let d = path.join(dst, c.name)
            if (c.type === 'dir') await this.copyDirFrom(srcFs, s, dstFs, d)
            else {
                let data = await srcFs.readAll(s)
                if (data != null) await dstFs.writeAll(d, data)
            }
        }
    }

    protected async deleteTree(fs: SimpleFileSystem, target: string) {
        let ft = await fs.filetype(target)
        if (ft === 'dir') {
            let children = await fs.listdir(target)
            for (let c of children) {
                await this.deleteTree(fs, path.join(target, c.name))
            }
        }
        await fs.delete2(target)
    }

    // ---- Context menu -----------------------------------------------------
    closeContextMenu() {
        if (this.contextMenu != null) this.setState({ contextMenu: null })
    }

    showItemContextMenu(targetPath: string, targetType: 'dir' | 'file', ev: any) {
        ev.preventDefault()
        ev.stopPropagation()
        // Select the item if not already selected
        if (!this.selected.has(targetPath)) {
            this.onSelect(targetPath, false)
        }
        this.setState({
            contextMenu: { x: ev.clientX, y: ev.clientY, targetPath, targetType },
        })
    }

    showDirectoryMenu(x: number, y: number) {
        this.setState({
            contextMenu: { x, y },
        })
    }

    showEmptyContextMenu(ev: any) {
        ev.preventDefault()
        this.showDirectoryMenu(ev.clientX, ev.clientY)
    }

    async doNewFile() {
        let input = new ReactRefEx<HTMLInputElement>()
        let dlg = await prompt(
            <input type="text" ref={input} style={{ width: '100%', boxSizing: 'border-box', padding: '6px' }} />,
            i18n.newFileItem
        )
        ;(await input.waitValid()).value = 'untitled'
        if (await dlg.response.get() === 'ok') {
            let name = (await input.waitValid()).value
            if (name) {
                await this.fs.writeAll(path.join(this.currPath, name), new Uint8Array(0))
                await this.doRefresh()
            }
        }
        dlg.close()
    }

    async doNewFolder() {
        let input = new ReactRefEx<HTMLInputElement>()
        let dlg = await prompt(
            <input type="text" ref={input} style={{ width: '100%', boxSizing: 'border-box', padding: '6px' }} />,
            i18n.newFolderItem
        )
        ;(await input.waitValid()).value = 'newfolder'
        if (await dlg.response.get() === 'ok') {
            let name = (await input.waitValid()).value
            if (name) {
                await this.fs.mkdir(path.join(this.currPath, name))
                await this.doRefresh()
            }
        }
        dlg.close()
    }

    async doDownload(filePath: string) {
        let data = await this.fs.readAll(filePath)
        if (data == null) return
        let name = filePath.substring(filePath.lastIndexOf('/') + 1)
        RequestDownload(data, name)
    }

    doSelectAll() {
        let sel = new Set<string>()
        for (let c of this.children) {
            sel.add(path.join(this.currPath, c.name))
        }
        this.setState({ selected: sel })
    }

    async doCopyPath(filePath: string) {
        try {
            if (navigator.clipboard?.writeText) {
                await navigator.clipboard.writeText(filePath)
            } else {
                let ta = document.createElement('textarea')
                ta.value = filePath
                ta.style.position = 'fixed'
                ta.style.left = '-9999px'
                document.body.appendChild(ta)
                ta.select()
                try { document.execCommand('copy') } catch { }
                document.body.removeChild(ta)
            }
        } catch { }
    }

    // ---- Selection --------------------------------------------------------
    onSelect(filePath: string, multi: boolean) {
        let sel = new Set(this.selected)
        if (multi) {
            if (sel.has(filePath)) sel.delete(filePath); else sel.add(filePath)
        } else {
            sel.clear()
            sel.add(filePath)
        }
        this.setState({ selected: sel })
    }

    onItemClick(filePath: string, ev: any) {
        // 多选模式下单击即切换选中状态（移动端无 Ctrl 键）
        if (this.multiSelectMode) {
            this.lastClickedPath = filePath
            this.onSelect(filePath, true)
            return
        }
        let ctrl = ev.ctrlKey || ev.metaKey
        let shift = ev.shiftKey

        if (shift && this.lastClickedPath != null) {
            // Range select between lastClickedPath and filePath (based on current visible order)
            let visible = this.sortedChildren().map(c => path.join(this.currPath, c.name))
            let anchorIdx = visible.indexOf(this.lastClickedPath)
            let targetIdx = visible.indexOf(filePath)
            if (anchorIdx >= 0 && targetIdx >= 0) {
                let [start, end] = anchorIdx < targetIdx ? [anchorIdx, targetIdx] : [targetIdx, anchorIdx]
                let range = visible.slice(start, end + 1)
                let sel = ctrl ? new Set(this.selected) : new Set<string>()
                for (let p of range) sel.add(p)
                this.setState({ selected: sel })
                return
            }
        }

        this.lastClickedPath = filePath
        this.onSelect(filePath, ctrl)
    }

    // ---- Sorting ----------------------------------------------------------
    setSort(by: 'name' | 'size' | 'mtime') {
        if (this.sortBy === by) {
            this.setState({ sortAsc: !this.sortAsc })
        } else {
            this.setState({ sortBy: by, sortAsc: true })
        }
    }

    sortedChildren(): { name: string; type: 'dir' | 'file' }[] {
        let list = this.children.slice()
        let kw = this.filter.trim().toLowerCase()
        if (kw !== '') list = list.filter(c => c.name.toLowerCase().includes(kw))
        list.sort((a, b) => {
            // dirs first
            if (a.type !== b.type) return a.type === 'dir' ? -1 : 1
            let cmp = 0
            if (this.sortBy === 'name') cmp = a.name.localeCompare(b.name)
            else cmp = 0 // size/mtime require stat; fall back to name
            return this.sortAsc ? cmp : -cmp
        })
        return list
    }

    // ---- Render -----------------------------------------------------------
    renderBreadcrumb() {
        let p = this.currPath
        let parts = p === '' ? [] : p.split('/').filter(Boolean)
        return (
            <div ref={this.reactBreadcrumb} className={css.flexRow} style={{
                alignItems: 'center', gap: '2px', flexWrap: 'nowrap', whiteSpace: 'nowrap',
                fontSize: '13px', overflowX: 'auto', overflowY: 'hidden', minWidth: 0,
            }}>
                <a href="javascript:;" onClick={() => this.openPath('')} style={crumbStyle}>{i18n.root}</a>
                {parts.map((part, i) => {
                    let subPath = '/' + parts.slice(0, i + 1).join('/')
                    return [
                        <span key={'sep' + i} style={{ color: theme.textFaint, flexShrink: 0 }}>/</span>,
                        <a key={i} href="javascript:;" onClick={() => this.openPath(subPath)} style={crumbStyle}>{part}</a>,
                    ]
                })}
            </div>
        )
    }

    renderMoreMenu(hasSel: boolean) {
        let singleSel = this.selected.size === 1 ? Array.from(this.selected)[0] : null
        let singleChild = singleSel != null ? this.children.find(c => path.join(this.currPath, c.name) === singleSel) : undefined
        let openWithTarget = singleChild?.type === 'file' ? singleSel : null
        let items: { label: string; icon: Parameters<typeof getIconUrl>[0]; action: () => void; disabled?: boolean; danger?: boolean }[] = [
            {
                label: i18n.openWith, icon: 'external-link.svg',
                action: () => { if (openWithTarget != null) this.openFile(openWithTarget, { choose: true }) },
                disabled: openWithTarget == null,
            },
            { label: i18n.rename, icon: 'edit-2.svg', action: () => this.doRename(), disabled: !hasSel },
            { label: i18n.delete, icon: 'trash-2.svg', action: () => this.doDelete(), disabled: !hasSel, danger: true },
            { label: i18n.copy, icon: 'copy.svg', action: () => this.doCopy(), disabled: !hasSel },
            { label: i18n.cut, icon: 'scissors.svg', action: () => this.doCut(), disabled: !hasSel },
            { label: i18n.paste, icon: 'clipboard.svg', action: () => this.doPaste(), disabled: sharedClipboard.paths.length === 0 },
            { label: i18n.newFolderItem, icon: 'folder-plus.svg', action: () => this.doNewFolder() },
            { label: i18n.selectAll, icon: 'check-square.svg', action: () => this.doSelectAll() },
        ]
        return (
            <div>
                <div style={{ position: 'fixed', inset: 0, zIndex: 999 }}
                    onPointerDown={() => this.setState({ moreMenuOpen: false })} />
                <div style={{
                    position: 'absolute', right: '8px', top: '100%', zIndex: 1000,
                    background: theme.cardBg, border: '1px solid ' + theme.border,
                    borderRadius: theme.radius, boxShadow: '0 6px 20px rgba(15,23,42,0.18)',
                    padding: '4px', minWidth: '160px', display: 'flex', flexDirection: 'column',
                }}>
                    {items.map(t1 => (
                        <button key={t1.label} disabled={t1.disabled}
                            onClick={() => { this.setState({ moreMenuOpen: false }); t1.action() }}
                            style={{
                                display: 'flex', alignItems: 'center', gap: '8px',
                                background: 'transparent', border: 'none', borderRadius: theme.radiusSm,
                                padding: '9px 10px', fontSize: '13px',
                                color: t1.danger ? theme.danger : theme.text,
                                cursor: 'pointer', textAlign: 'left', whiteSpace: 'nowrap',
                                opacity: t1.disabled ? 0.4 : 1,
                            }}>
                            <img src={getIconUrl(t1.icon)} style={icon16} />{t1.label}
                        </button>
                    ))}
                </div>
            </div>
        )
    }

    renderBookmarksMenu() {
        let p = this.currPath
        let currentBookmarked = this.isBookmarked(p)
        return (
            <div>
                <div style={{ position: 'fixed', inset: 0, zIndex: 999 }}
                    onPointerDown={() => this.setState({ bookmarksMenuOpen: false })} />
                <div style={{
                    position: 'absolute', right: '8px', top: '100%', zIndex: 1000,
                    background: theme.cardBg, border: '1px solid ' + theme.border,
                    borderRadius: theme.radius, boxShadow: '0 6px 20px rgba(15,23,42,0.18)',
                    padding: '4px', minWidth: '230px', maxWidth: '80vw', maxHeight: '55vh',
                    overflow: 'auto', display: 'flex', flexDirection: 'column',
                }}>
                    <div style={{
                        padding: '6px 8px', fontSize: '11px', fontWeight: 600,
                        color: theme.textMuted, flexShrink: 0,
                    }}>{i18n.bookmarks}</div>
                    {this.bookmarks.length === 0 ? (
                        <div style={{ padding: '10px 8px', fontSize: '12px', color: theme.textFaint }}>
                            {i18n.noBookmarks}
                        </div>
                    ) : this.bookmarks.map(bp => (
                        <div key={bp} className={css.flexRow} style={{
                            alignItems: 'center', gap: '2px',
                            borderRadius: theme.radiusSm, padding: '1px 1px 1px 6px',
                        }}>
                            <button onClick={() => this.gotoBookmark(bp)} style={{
                                display: 'flex', alignItems: 'center', gap: '8px',
                                flexGrow: 1, minWidth: 0, background: 'transparent', border: 'none',
                                padding: '7px 2px', cursor: 'pointer', textAlign: 'left',
                            }}>
                                <img src={getIconUrl('folder.svg')} style={{ width: '15px', height: '15px', flexShrink: 0 }} />
                                <span style={{ minWidth: 0, display: 'flex', flexDirection: 'column' }}>
                                    <span style={{
                                        fontSize: '12.5px', color: theme.text,
                                        overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
                                    }}>{this.bookmarkName(bp)}</span>
                                    {bp !== '' && (
                                        <span style={{
                                            fontSize: '10.5px', color: theme.textFaint,
                                            overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
                                        }}>{bp}</span>
                                    )}
                                </span>
                            </button>
                            <button onClick={() => this.removeBookmark(bp)} title={i18n.removeBookmark} style={{
                                width: '24px', height: '24px', flexShrink: 0,
                                display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
                                background: 'transparent', border: 'none', cursor: 'pointer', opacity: 0.55,
                            }}>
                                <img src={getIconUrl('x.svg')} style={{ width: '13px', height: '13px' }} />
                            </button>
                        </div>
                    ))}
                    <div style={{ height: '1px', background: theme.border, margin: '4px 6px', flexShrink: 0 }} />
                    <button onClick={() => { this.toggleBookmark(); this.setState({ bookmarksMenuOpen: false }) }} style={{
                        display: 'flex', alignItems: 'center', gap: '8px',
                        background: 'transparent', border: 'none', borderRadius: theme.radiusSm,
                        padding: '9px 8px', fontSize: '12.5px', cursor: 'pointer', textAlign: 'left',
                        color: currentBookmarked ? theme.danger : theme.primary,
                    }}>
                        <img src={getIconUrl('star.svg')} style={{ width: '15px', height: '15px' }} />
                        {currentBookmarked ? i18n.removeBookmark : i18n.addBookmark}
                    </button>
                </div>
            </div>
        )
    }

    renderToolbar() {
        let hasSel = this.selected.size > 0
        if (this.isMobile) {
            return (
                <div className={css.flexRow} style={{
                    position: 'relative', alignItems: 'center', gap: '6px', padding: '6px 10px',
                    background: theme.cardBg, borderBottom: '1px solid ' + theme.border, flexWrap: 'nowrap',
                }}>
                    <button onClick={() => this.goBack()} style={toolBtn} disabled={this.history.length === 0} title={i18n.back}>
                        <img src={getIconUrl('arrow-left.svg')} style={icon16} />
                    </button>
                    <button onClick={() => this.doRefresh()} style={toolBtn} title={i18n.refresh}>
                        <img src={getIconUrl('refresh-cw.svg')} style={icon16} />
                    </button>
                    <button onClick={() => this.doNew()} style={toolBtn} title={i18n.newFile}>
                        <img src={getIconUrl('plus.svg')} style={icon16} />
                    </button>
                    <button onClick={() => this.doUpload()} style={toolBtn} title={i18n.upload}>
                        <img src={getIconUrl('upload.svg')} style={icon16} />
                    </button>
                    <button
                        onClick={() => this.setState({ multiSelectMode: !this.multiSelectMode })}
                        style={this.multiSelectMode
                            ? { ...toolBtn, background: theme.primarySoft, borderColor: theme.primary } : toolBtn}
                        title={i18n.multiSelect}
                    >
                        <img src={getIconUrl('check-square.svg')} style={icon16} />
                    </button>
                    <span style={{ flexGrow: 1 }} />
                    <button onClick={() => this.setState({ bookmarksMenuOpen: !this.bookmarksMenuOpen, moreMenuOpen: false })} style={toolBtn} title={i18n.bookmarks}>
                        <img src={getIconUrl('star.svg')} style={icon16} />
                    </button>
                    <button onClick={() => this.setState({ moreMenuOpen: !this.moreMenuOpen, bookmarksMenuOpen: false })} style={toolBtn} title={i18n.actions}>
                        <img src={getIconUrl('more-vertical.svg')} style={icon16} />
                    </button>
                    {this.bookmarksMenuOpen && this.renderBookmarksMenu()}
                    {this.moreMenuOpen && this.renderMoreMenu(hasSel)}
                </div>
            )
        }
        return (
            <div className={css.flexRow} style={{
                position: 'relative',
                alignItems: 'center', gap: '6px', padding: '8px 12px',
                background: theme.cardBg, borderBottom: '1px solid ' + theme.border, flexWrap: 'wrap',
            }}>
                <button onClick={() => this.goBack()} style={toolBtn} disabled={this.history.length === 0} title={i18n.back}>
                    <img src={getIconUrl('arrow-left.svg')} style={icon16} />
                </button>
                <button onClick={() => this.doRefresh()} style={toolBtn} title={i18n.refresh}>
                    <img src={getIconUrl('refresh-cw.svg')} style={icon16} />
                </button>
                <span style={{ width: '1px', height: '20px', background: theme.border, margin: '0 4px' }} />
                <button onClick={() => this.doNew()} style={toolBtnText}><img src={getIconUrl('plus.svg')} style={icon14} />{i18n.newFile}</button>
                <button onClick={() => this.doUpload()} style={toolBtnText}><img src={getIconUrl('upload.svg')} style={icon14} />{i18n.upload}</button>
                <span style={{ width: '1px', height: '20px', background: theme.border, margin: '0 4px' }} />
                <button onClick={() => this.doRename()} style={toolBtnText} disabled={!hasSel}><img src={getIconUrl('edit-2.svg')} style={icon14} />{i18n.rename}</button>
                <button onClick={() => this.doDelete()} style={{ ...toolBtnText, color: theme.danger }} disabled={!hasSel}><img src={getIconUrl('trash-2.svg')} style={icon14} />{i18n.delete}</button>
                <span style={{ width: '1px', height: '20px', background: theme.border, margin: '0 4px' }} />
                <button onClick={() => this.doCopy()} style={toolBtnText} disabled={!hasSel}><img src={getIconUrl('copy.svg')} style={icon14} />{i18n.copy}</button>
                <button onClick={() => this.doCut()} style={toolBtnText} disabled={!hasSel}><img src={getIconUrl('scissors.svg')} style={icon14} />{i18n.cut}</button>
                <button onClick={() => this.doPaste()} style={toolBtnText} disabled={sharedClipboard.paths.length === 0}><img src={getIconUrl('clipboard.svg')} style={icon14} />{i18n.paste}</button>
                <div style={{ flexGrow: 1 }} />
                <button onClick={() => this.setState({ bookmarksMenuOpen: !this.bookmarksMenuOpen })} style={toolBtn} title={i18n.bookmarks}>
                    <img src={getIconUrl('star.svg')} style={icon16} />
                </button>
                <button
                    onClick={(e) => { let r = (e.currentTarget as HTMLElement).getBoundingClientRect(); this.showDirectoryMenu(r.left, r.bottom) }}
                    style={toolBtn}
                    title={i18n.actions}
                >
                    <img src={getIconUrl('more-vertical.svg')} style={icon16} />
                </button>
                {this.bookmarksMenuOpen && this.renderBookmarksMenu()}
            </div>
        )
    }

    renderHeaderRow() {
        let arrow = (by: string) => this.sortBy === by ? (this.sortAsc ? ' ▲' : ' ▼') : ''
        let sw = this.sizeWidth
        let mw = this.modifiedWidth
        return (
            <div className={css.flexRow} style={{
                padding: '6px 12px', borderBottom: '1px solid ' + theme.border,
                background: theme.hoverBg, fontSize: '12px', color: theme.textMuted, fontWeight: 600,
                userSelect: 'none', flexShrink: 0,
            }} onContextMenu={(ev) => this.showEmptyContextMenu(ev)}>
                <div style={{ flex: '1 0 150px', minWidth: '150px', cursor: 'pointer', boxSizing: 'border-box', borderRight: '1px solid ' + theme.border, paddingRight: '8px' }} onClick={() => this.setSort('name')}>{i18n.name}{arrow('name')}</div>
                <div style={{ position: 'relative', width: sw + 'px', textAlign: 'right', boxSizing: 'border-box', borderRight: '1px solid ' + theme.border, paddingRight: '8px' }}>
                    {i18n.size}
                    <div onPointerDown={(e) => this.startResize('size', e)}
                        onPointerOver={(e) => { (e.currentTarget.firstChild as HTMLElement).style.background = theme.primary }}
                        onPointerOut={(e) => { (e.currentTarget.firstChild as HTMLElement).style.background = theme.borderStrong }}
                        style={resizeHandleStyle} title={i18n.size}>
                        <div style={resizeHandleInnerStyle} />
                    </div>
                </div>
                <div style={{ position: 'relative', width: mw + 'px', boxSizing: 'border-box', paddingLeft: '8px' }}>
                    {i18n.modified}
                    <div onPointerDown={(e) => this.startResize('modified', e)}
                        onPointerOver={(e) => { (e.currentTarget.firstChild as HTMLElement).style.background = theme.primary }}
                        onPointerOut={(e) => { (e.currentTarget.firstChild as HTMLElement).style.background = theme.borderStrong }}
                        style={resizeHandleStyle} title={i18n.modified}>
                        <div style={resizeHandleInnerStyle} />
                    </div>
                </div>
            </div>
        )
    }
    cancelRename() {
        this.setState({ renamingPath: null })
    }
    renderFileItem(c: { name: string; type: 'dir' | 'file' }) {
        let full = path.join(this.currPath, c.name)
        let selected = this.selected.has(full)
        return (
            <FileRow
                key={full}
                name={c.name}
                type={c.type}
                fullPath={full}
                selected={selected}
                fs={this.fs}
                sizeWidth={this.sizeWidth}
                modifiedWidth={this.modifiedWidth}
                isRenaming={this.renamingPath === full}
            />
        )
    }

    jsx() {
        let list = this.sortedChildren()
        let showParent = this.currPath !== ''
        let mobile = this.isMobile
        let picked = this.getPickedPath()
        return (
            <div ref={this.reactRoot} className={css.flexColumn} style={{ height: '100%', background: theme.pageBg, color: theme.text, fontFamily: 'system-ui, -apple-system, Segoe UI, Arial, sans-serif' }}>
                {/* Title bar */}
                <div className={css.flexRow} style={{
                    alignItems: 'center', padding: mobile ? '8px 10px' : '10px 12px', gap: mobile ? '0' : '10px',
                    background: theme.cardBg, borderBottom: '1px solid ' + theme.border,
                }}>
                    {!mobile && (
                        <div style={{
                            width: '28px', height: '28px', borderRadius: theme.radiusSm, background: theme.primary,
                            display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0,
                        }}>
                            <img src={getIconUrl('folder.svg')} style={{ width: '18px', height: '18px', filter: 'brightness(0) invert(1)' }} />
                        </div>
                    )}
                    {!mobile && <div style={{ fontSize: '15px', fontWeight: 700 }}>{this.title ?? i18n.fileExplorer}</div>}
                    {!mobile && <div style={{ flexGrow: 1 }} />}
                    <div className={css.flexRow} style={{
                        alignItems: 'center', background: '#fff', border: '1px solid ' + theme.borderStrong,
                        borderRadius: theme.radiusSm, padding: '0 8px',
                        maxWidth: mobile ? 'none' : '300px', flex: mobile ? '1 1 auto' : '1 1 180px',
                    }}>
                        <img src={getIconUrl('search.svg')} style={{ width: '14px', height: '14px', opacity: 0.5 }} />
                        <input
                            ref={this.reactFilterInput}
                            type="text"
                            value={this.filter}
                            onInput={(e: any) => this.setState({ filter: e.currentTarget.value })}
                            onFocus={() => { this.filterFocused = true }}
                            onBlur={() => { this.filterFocused = false; this.filterBlurTime = Date.now() }}
                            placeholder={i18n.searchPlaceholder}
                            style={{ border: 'none', outline: 'none', flexGrow: 1, padding: '6px 8px', fontSize: '12px', background: 'transparent' }}
                        />
                    </div>
                </div>

                {/* Breadcrumb / path input */}
                {this.pathEditing ? (
                    <div className={css.flexRow} style={{
                        alignItems: 'center', gap: '6px', padding: mobile ? '4px 10px' : '6px 12px',
                        background: theme.cardBg, borderBottom: '1px solid ' + theme.border,
                    }}>
                        <input
                            ref={this.reactPathInput}
                            type="text"
                            value={this.pathInput}
                            onInput={(e: any) => this.setState({ pathInput: e.currentTarget.value })}
                            onKeyDown={(e: any) => {
                                if (e.key === 'Enter') this.jumpToPath()
                                else if (e.key === 'Escape') this.cancelEditPath()
                            }}
                            style={{
                                flexGrow: 1, minWidth: 0, boxSizing: 'border-box',
                                border: '1px solid ' + theme.primary, borderRadius: theme.radiusSm,
                                padding: '5px 8px', fontSize: '13px', outline: 'none',
                                background: '#fff', color: theme.text,
                            }}
                        />
                        <button onClick={() => this.jumpToPath()} style={toolBtn} title={i18n.go}>
                            <img src={getIconUrl('arrow-right.svg')} style={icon16} />
                        </button>
                        <button onClick={() => this.cancelEditPath()} style={toolBtn} title={i18n.cancel}>
                            <img src={getIconUrl('x.svg')} style={icon16} />
                        </button>
                    </div>
                ) : (
                    <div className={css.flexRow} style={{
                        alignItems: 'center', gap: '6px', padding: mobile ? '4px 10px' : '6px 12px',
                        background: theme.cardBg, borderBottom: '1px solid ' + theme.border,
                    }}>
                        <div style={{ flexGrow: 1, minWidth: 0 }}>{this.renderBreadcrumb()}</div>
                        <button onClick={() => this.startEditPath()} style={toolBtn} title={i18n.editPath}>
                            <img src={getIconUrl('edit-3.svg')} style={icon16} />
                        </button>
                    </div>
                )}

                {this.renderToolbar()}

                {/* File list (header sticky inside scroll container for horizontal alignment) */}
                <div style={{ flexGrow: 1, overflow: 'auto', scrollbarGutter: 'stable' }} onContextMenu={(ev) => this.showEmptyContextMenu(ev)}>
                    <div style={{ position: 'sticky', top: 0, zIndex: 2 }}>{this.renderHeaderRow()}</div>
                    {showParent && this.renderFileItem({ name: '..', type: 'dir' })}
                    {list.length === 0 && !showParent ? (
                        <div style={{ padding: '40px', textAlign: 'center', color: theme.textFaint, fontSize: '13px' }}>{i18n.empty}</div>
                    ) : (
                        list.map(c => this.renderFileItem(c))
                    )}
                </div>

                {/* Picker bar */}
                {this.pickMode != null && (
                    <div className={css.flexRow} style={{
                        alignItems: 'center', gap: '8px', padding: '6px 12px', flexShrink: 0,
                        background: theme.primarySoft, borderTop: '1px solid ' + theme.border,
                    }}>
                        <img
                            src={getIconUrl(this.pickMode === 'folder' ? 'folder.svg' : this.pickMode === 'file' ? 'file.svg' : 'layers.svg')}
                            style={{ width: '15px', height: '15px', flexShrink: 0 }}
                        />
                        <div style={{
                            flexGrow: 1, minWidth: 0, fontSize: '12px', color: theme.text,
                            overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
                        }}>
                            {picked != null
                                ? (picked === '' ? '/' : picked)
                                : (this.pickMode === 'file' ? i18n.pickFileHint
                                    : this.pickMode === 'folder' ? i18n.pickFolderHint : i18n.pickAnyHint)}
                        </div>
                        <button
                            onClick={() => this.confirmPick()}
                            disabled={picked == null}
                            style={{
                                ...toolBtnText,
                                borderColor: theme.primary,
                                background: picked == null ? '#fff' : theme.primary,
                                color: picked == null ? theme.textMuted : '#fff',
                                opacity: picked == null ? 0.6 : 1,
                            }}
                        >
                            {this.pickLabel ?? i18n.select}
                        </button>
                    </div>
                )}

                {/* Status bar */}
                <div style={{
                    padding: '6px 12px', fontSize: '11px', color: theme.textMuted,
                    background: theme.cardBg, borderTop: '1px solid ' + theme.border,
                }}>
                    {list.length} items{this.selected.size > 0 ? ` · ${this.selected.size} selected` : ''}
                    {sharedClipboard.paths.length > 0 ? ` · clipboard: ${sharedClipboard.paths.length} (${sharedClipboard.mode})` : ''}
                </div>

                {/* Context menu */}
                {this.renderContextMenu()}
            </div>
        )
    }

    renderContextMenu() {
        let cm = this.contextMenu
        if (cm == null) return null
        let isItem = cm.targetPath != null
        let isFile = cm.targetType === 'file'
        let items: { label: string; icon?: string; danger?: boolean; action: () => void; disabled?: boolean; separator?: boolean }[] = []
        if (isItem) {
            items.push({ label: i18n.open, icon: 'play.svg', action: () => { this.closeContextMenu(); this.openPath(cm.targetPath!) } })
            if (isFile) items.push({ label: i18n.openWith, icon: 'external-link.svg', action: () => { this.closeContextMenu(); this.openFile(cm.targetPath!, { choose: true }) } })
            items.push({ separator: true } as any)
            items.push({ label: i18n.copy, icon: 'copy.svg', action: () => { this.doCopy(); this.closeContextMenu() } })
            items.push({ label: i18n.cut, icon: 'scissors.svg', action: () => { this.doCut(); this.closeContextMenu() } })
            items.push({ label: i18n.copyPath, icon: 'link.svg', action: () => { this.doCopyPath(cm.targetPath!); this.closeContextMenu() } })
            items.push({ separator: true } as any)
            items.push({ label: i18n.rename, icon: 'edit-2.svg', action: () => { this.closeContextMenu(); this.doRename() } })
            if (isFile) items.push({ label: i18n.download, icon: 'download.svg', action: () => { this.doDownload(cm.targetPath!); this.closeContextMenu() } })
            items.push({ label: i18n.delete, icon: 'trash-2.svg', danger: true, action: () => { this.closeContextMenu(); this.doDelete() } })
        } else {
            items.push({ label: i18n.newFileItem, icon: 'file-plus.svg', action: () => { this.closeContextMenu(); this.doNewFile() } })
            items.push({ label: i18n.newFolderItem, icon: 'folder-plus.svg', action: () => { this.closeContextMenu(); this.doNewFolder() } })
            items.push({ separator: true } as any)
            items.push({ label: i18n.paste, icon: 'clipboard.svg', action: () => { this.closeContextMenu(); this.doPaste() }, disabled: sharedClipboard.paths.length === 0 })
            items.push({ label: i18n.selectAll, icon: 'check-square.svg', action: () => { this.doSelectAll(); this.closeContextMenu() } })
            items.push({ separator: true } as any)
            items.push({ label: i18n.refresh, icon: 'refresh-cw.svg', action: () => { this.doRefresh(); this.closeContextMenu() } })
        }
        return (
            <ContextMenu x={cm.x} y={cm.y} items={items} onClose={() => this.closeContextMenu()} />
        )
    }
}

const icon14: React.CSSProperties = { width: '14px', height: '14px' } as any
const icon16: React.CSSProperties = { width: '16px', height: '16px' } as any

function getHandlerIcon(title: string): Parameters<typeof getIconUrl>[0] {
    let t = title.toLowerCase()
    if (t.includes('code')) return 'code.svg'
    if (t.includes('text')) return 'file-text.svg'
    if (t.includes('image')) return 'image.svg'
    if (t.includes('media') || t.includes('video') || t.includes('audio')) return 'film.svg'
    if (t.includes('download')) return 'download.svg'
    return 'file.svg'
}

const crumbStyle: React.CSSProperties = {
    padding: '2px 6px', borderRadius: '4px', color: theme.primary, textDecoration: 'none', fontSize: '13px',
    flexShrink: 0, whiteSpace: 'nowrap',
} as any

const toolBtn: React.CSSProperties = {
    display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
    width: '30px', height: '30px', border: '1px solid ' + theme.border,
    background: '#fff', borderRadius: theme.radiusSm, cursor: 'pointer',
} as any

const toolBtnText: React.CSSProperties = {
    display: 'inline-flex', alignItems: 'center', gap: '4px',
    padding: '5px 10px', border: '1px solid ' + theme.border,
    background: '#fff', borderRadius: theme.radiusSm, cursor: 'pointer',
    fontSize: '12px', color: theme.text,
} as any

const resizeHandleStyle: React.CSSProperties = {
    position: 'absolute', top: 0, right: '-3px', width: '6px', height: '100%',
    cursor: 'col-resize', userSelect: 'none',
} as any

const resizeHandleInnerStyle: React.CSSProperties = {
    position: 'absolute', top: '25%', left: '2px', width: '2px', height: '50%',
    background: theme.borderStrong, borderRadius: '1px',
    transition: 'background 0.15s',
} as any

// ---------------------------------------------------------------------------
// File row component (loads size/mtime lazily)
// ---------------------------------------------------------------------------
interface FileRowProps {
    name: string
    type: 'dir' | 'file'
    fullPath: string
    selected: boolean
    fs: SimpleFileSystem
    sizeWidth: number
    modifiedWidth: number
    isRenaming: boolean
}

class FileRow extends JsxClassComponent<FileRowProps> {
    // props (synced to fields by JsxClassComponent)
    name!: string
    type!: 'dir' | 'file'
    fullPath!: string
    selected!: boolean
    fs!: SimpleFileSystem
    sizeWidth!: number
    modifiedWidth!: number
    isRenaming!: boolean

    // state (synced to fields via setState)
    size: number = -1
    mtime: Date | null = null
    editValue: string = ''

    renameInput = new ReactRefEx<HTMLInputElement>()
    renameCancelled = false
    constructor(props: FileRowProps, ctx: any) {
        super(props, ctx)
        this.editValue = props.name
    }
    async componentDidMount() {
        try {
            let st = await this.props.fs.stat(this.props.fullPath)
            //Remote FileSystem may serialize Date as ISO string.
            let mtime = st.mtime instanceof Date ? st.mtime : new Date(st.mtime as any)
            this.setState({ size: st.size, mtime })
        } catch { }
    }
    componentDidUpdate(prev: FileRowProps) {
        if (this.isRenaming && !prev.isRenaming) {
            this.renameCancelled = false
            this.setState({ editValue: this.name })
            requestAnimationFrame(() => {
                let el = this.renameInput.current as any
                if (el) {
                    el.focus()
                    el.select()
                }
            })
        }
    }
    finishRename() {
        if (this.renameCancelled) return
        this.renameCancelled = true
        let explorer = this.getAncestorJsxClassComponents({ clazz: FileExplorer, count: 1 })
        if (explorer.length > 0) explorer[0].commitRename(this.fullPath, this.editValue)
    }
    cancelRename() {
        this.renameCancelled = true
        let explorer = this.getAncestorJsxClassComponents({ clazz: FileExplorer, count: 1 })
        if (explorer.length > 0) explorer[0].setState({ renamingPath: null })
    }
    jsx() {
        let { name, type, selected, isRenaming } = this
        return (
            <div
                onClick={(ev)=>{
                    // “..” 与普通文件夹保持一致：单击不动作，双击才进入
                    if (this.name == '..') return
                    let explorer=this.getAncestorJsxClassComponents({clazz:FileExplorer,count:1});
                    if(explorer.length>0){
                        explorer[0].onItemClick(this.fullPath,ev);
                    }
                }}
                onDblClick={() => {
                    let explorer=this.getAncestorJsxClassComponents({clazz:FileExplorer,count:1});
                    if(explorer.length>0){
                        if (this.name=='..'){
                            explorer[0].openPath(explorer[0].getParentPath(explorer[0].currPath))
                        }
                        else if (!explorer[0].multiSelectMode){
                            explorer[0].onRowOpen(this.fullPath, this.type)
                        }
                    }
                }}
                onContextMenu={(ev) => {
                    let explorer=this.getAncestorJsxClassComponents({clazz:FileExplorer,count:1});
                    if(explorer.length>0){
                        explorer[0].showItemContextMenu(this.fullPath,this.type, ev);
                    }
                }}
                style={{
                    display: 'flex', alignItems: 'center', padding: '6px 12px',
                    background: selected ? theme.selectedBg : 'transparent',
                    borderBottom: '1px solid ' + theme.border,
                    cursor: 'pointer', fontSize: '13px',
                    userSelect: 'none', flexShrink: 0,
                }}
                onPointerOver={(e) => { if (!selected) (e.currentTarget as HTMLDivElement).style.background = theme.hoverBg }}
                onPointerOut={(e) => { if (!selected) (e.currentTarget as HTMLDivElement).style.background = 'transparent' }}
            >
                <img src={getFileKindIcon(name, type)} style={{ width: '18px', height: '18px', marginRight: '10px', flexShrink: 0 }} />
                <div style={{ flex: '1 0 150px', minWidth: '150px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', boxSizing: 'border-box', borderRight: '1px solid ' + theme.border, paddingRight: '8px' }}>
                    {isRenaming ? (
                        <input
                            ref={this.renameInput}
                            type="text"
                            value={this.editValue}
                            onClick={(e) => e.stopPropagation()}
                            onInput={(e: any) => this.setState({ editValue: e.currentTarget.value })}
                            onKeyDown={(e: any) => {
                                if (e.key === 'Enter') { e.preventDefault(); this.finishRename() }
                                else if (e.key === 'Escape') { e.preventDefault(); this.cancelRename() }
                            }}
                            onBlur={() => this.finishRename()}
                            style={{
                                width: '100%', boxSizing: 'border-box', padding: '2px 6px',
                                border: '1px solid ' + theme.primary, borderRadius: theme.radiusSm,
                                fontSize: '13px', outline: 'none', background: '#fff',
                            }}
                        />
                    ) : name}
                </div>
                <div style={{ width: this.sizeWidth + 'px', textAlign: 'right', color: theme.textMuted, fontSize: '12px', flexShrink: 0, boxSizing: 'border-box', borderRight: '1px solid ' + theme.border, paddingRight: '8px' }}>
                    {type === 'dir' ? '—' : (this.size >= 0 ? formatSize(this.size) : '...')}
                </div>
                <div style={{ width: this.modifiedWidth + 'px', color: theme.textMuted, fontSize: '12px', flexShrink: 0, boxSizing: 'border-box', paddingLeft: '8px' }}>
                    {this.mtime ? formatDate(this.mtime) : '...'}
                </div>
            </div>
        )
    }
}

// ---------------------------------------------------------------------------
// Context menu component
// ---------------------------------------------------------------------------
interface ContextMenuItem {
    label?: string
    icon?: string
    danger?: boolean
    disabled?: boolean
    separator?: boolean
    action?: () => void
}

class ContextMenu extends JsxClassComponent<{ x: number; y: number; items: ContextMenuItem[]; onClose: () => void }> {
    // props (synced to fields by JsxClassComponent)
    x!: number
    y!: number
    items!: ContextMenuItem[]
    onClose!: () => void

    menuRef = new ReactRefEx<HTMLDivElement>()

    componentDidMount() {
        document.addEventListener('pointerdown', this.handleOutsideClick)
        document.addEventListener('keydown', this.handleKeyDown)
        document.addEventListener('scroll', this.onClose, true)
        window.addEventListener('resize', this.onClose)
    }
    componentWillUnmount() {
        document.removeEventListener('pointerdown', this.handleOutsideClick)
        document.removeEventListener('keydown', this.handleKeyDown)
        document.removeEventListener('scroll', this.onClose, true)
        window.removeEventListener('resize', this.onClose)
    }
    handleOutsideClick = (ev: PointerEvent) => {
        let el = this.menuRef.current as any
        if (el && !el.contains(ev.target as Node)) {
            this.onClose()
        }
    }
    handleKeyDown = (ev: KeyboardEvent) => {
        if (ev.key === 'Escape') this.onClose()
    }

    jsx() {
        let { x, y, items } = this
        // Adjust position to keep within viewport
        let menuWidth = 220
        let menuHeight = items.length * 32 + 8
        let left = Math.min(x, window.innerWidth - menuWidth - 8)
        let top = Math.min(y, window.innerHeight - menuHeight - 8)
        return (
            <div
                ref={this.menuRef}
                onClick={(e) => e.stopPropagation()}
                onContextMenu={(e) => e.preventDefault()}
                style={{
                    position: 'fixed', left: left + 'px', top: top + 'px',
                    minWidth: '200px', maxWidth: '280px',
                    background: theme.cardBg,
                    border: '1px solid ' + theme.border,
                    borderRadius: theme.radiusSm,
                    boxShadow: '0 8px 24px rgba(15,23,42,0.18)',
                    padding: '4px', zIndex: 9999, userSelect: 'none',
                }}
            >
                {items.map((item, i) => {
                    if (item.separator) {
                        return <div key={i} style={{ height: '1px', background: theme.border, margin: '4px 6px' }} />
                    }
                    return (
                        <a
                            key={i}
                            href="javascript:;"
                            onClick={(e) => { e.preventDefault(); if (!item.disabled) item.action?.() }}
                            style={{
                                display: 'flex', alignItems: 'center', gap: '10px',
                                padding: '6px 10px', borderRadius: theme.radiusSm,
                                fontSize: '13px',
                                color: item.danger ? theme.danger : (item.disabled ? theme.textFaint : theme.text),
                                cursor: item.disabled ? 'default' : 'pointer',
                                textDecoration: 'none',
                                opacity: item.disabled ? 0.5 : 1,
                            }}
                            onPointerOver={(e) => { if (!item.disabled) (e.currentTarget as HTMLAnchorElement).style.background = theme.hoverBg }}
                            onPointerOut={(e) => { (e.currentTarget as HTMLAnchorElement).style.background = 'transparent' }}
                        >
                            {item.icon && <img src={getIconUrl(item.icon as any)} style={{ width: '15px', height: '15px', opacity: 0.7, flexShrink: 0 }} />}
                            <span style={{ flexGrow: 1 }}>{item.label}</span>
                        </a>
                    )
                })}
            </div>
        )
    }
}

// ---------------------------------------------------------------------------
// Helper: open explorer window
// ---------------------------------------------------------------------------
export async function openFileExplorerWindow(p: { fs: SimpleFileSystem; title?: string; initPath?: string }) {
    await openNewWindow(<FileExplorer fs={p.fs} title={p.title} initPath={p.initPath} />, { title: p.title ?? i18n.fileExplorer })
}

/**
 * 以“选择模式”打开文件浏览器：
 * - mode='file'   选择一个文件
 * - mode='folder' 选择当前所在文件夹
 * - mode='any'    选择一个文件或文件夹
 * 返回选中的绝对路径；用户关闭窗口则返回 null。
 */
export async function openFilePickerWindow(p: {
    fs: SimpleFileSystem
    mode?: FilePickMode
    title?: string
    initPath?: string
    pickLabel?: string
}): Promise<string | null> {
    let result = new future<string | null>()
    let picked = false
    let handle: NewWindowHandle | null = null
    handle = await openNewWindow(
        <FileExplorer
            fs={p.fs}
            title={p.title}
            initPath={p.initPath}
            pickMode={p.mode ?? 'file'}
            pickLabel={p.pickLabel}
            onPick={(target: string) => {
                if (picked) return
                picked = true
                result.setResult(target)
                handle?.close()
            }}
        />,
        { title: p.title ?? i18n.fileExplorer }
    )
    handle.waitClose().then(() => {
        if (!picked) result.setResult(null)
    })
    return await result.get()
}
