import * as React from 'preact'
import { ReactRefEx, css, JsxClassComponent } from 'partic2/pComponentUi/domui'
import { openNewWindow } from 'partic2/pComponentUi/workspace'
import { alert } from 'partic2/pComponentUi/window'
import { getIconUrl } from 'partic2/pxseedMedia1/index1'
import { SimpleFileSystem } from 'partic2/CodeRunner/JsEnviron'
import { FileHandler, FileHandlerContext, ViewerHeader, theme, getFileName, formatSize, viewerButtonStyle } from '../fileviewerlib'

const BYTES_PER_ROW = 16
const ROWS_PER_PAGE = 32
const PAGE_SIZE = BYTES_PER_ROW * ROWS_PER_PAGE
const MAX_HISTORY = 200

/** 一次编辑操作的补丁，用于撤销/重做 */
interface EditRecord {
    offset: number
    removed: Uint8Array
    inserted: Uint8Array
    cursorBefore: number
    cursorAfter: number
}

const BINARY_EXT = [
    '.bin', '.dat', '.hex', '.img', '.iso',
    '.exe', '.dll', '.sys', '.so', '.dylib', '.o', '.obj', '.a', '.lib', '.node',
    '.class', '.jar', '.pyc', '.wasm',
    '.zip', '.gz', '.7z', '.rar', '.tar', '.apk', '.ipa', '.deb', '.rpm',
]

function toHex(v: number, width: number) {
    return v.toString(16).toUpperCase().padStart(width, '0')
}

function isPrintableByte(v: number) {
    return v >= 0x20 && v <= 0x7e
}

function toAscii(v: number) {
    return isPrintableByte(v) ? String.fromCharCode(v) : '.'
}

/** 从文本中解析十六进制字节（支持空格、换行、逗号、0x 前缀） */
function parseHexBytes(text: string): Uint8Array | null {
    let cleaned = text.replace(/0x/gi, ' ').replace(/[^0-9a-fA-F]/g, '')
    if (cleaned.length < 2 || cleaned.length % 2 !== 0) return null
    let out = new Uint8Array(cleaned.length / 2)
    for (let i = 0; i < out.length; i++) {
        out[i] = parseInt(cleaned.substring(i * 2, i * 2 + 2), 16)
    }
    return out
}

// ---------------------------------------------------------------------------
// 二进制（十六进制）编辑器
// ---------------------------------------------------------------------------
export class BinaryViewer extends JsxClassComponent<{
    fs: SimpleFileSystem
    filePath: string
    data: Uint8Array
}> {
    fs!: SimpleFileSystem
    filePath!: string

    bytes: Uint8Array = new Uint8Array(0)
    original: Uint8Array = new Uint8Array(0)
    dirty = false
    saving = false
    page = 0
    cursor = 0
    /** 当前字节输入中的十六进制字符（一位） */
    hexBuffer: string | null = null
    gotoText = ''
    /** 拖动选择的起止字节（含端点，未排序） */
    selStart: number | null = null
    selEnd: number | null = null
    private draggingSelection = false
    private dragPointerId: number | null = null
    /** 内部剪贴板（复制的字节） */
    clipboard: Uint8Array | null = null
    undoStack: EditRecord[] = []
    redoStack: EditRecord[] = []

    container = new ReactRefEx<HTMLDivElement>()

    componentDidMount() {
        let data = this.props.data ?? new Uint8Array(0)
        this.setState({
            bytes: new Uint8Array(data),
            original: new Uint8Array(data),
        })
        requestAnimationFrame(() => this.container.current?.focus())
    }

    // ---- 编辑操作 ---------------------------------------------------------
    pageCount() {
        return Math.max(1, Math.ceil(this.bytes.length / PAGE_SIZE))
    }
    /** 光标范围为 [0, len]，len 表示文件末尾的追加位置 */
    clampCursor(c: number) {
        return Math.max(0, Math.min(this.bytes.length, c))
    }
    pageForCursor() {
        let page = Math.floor(this.cursor / PAGE_SIZE)
        return Math.max(0, Math.min(this.pageCount() - 1, page))
    }
    selectionRange(): { start: number; end: number } | null {
        if (this.selStart == null || this.selEnd == null) return null
        return {
            start: Math.min(this.selStart, this.selEnd),
            end: Math.max(this.selStart, this.selEnd),
        }
    }
    isByteSelected(index: number) {
        let r = this.selectionRange()
        return r != null && index >= r.start && index <= r.end
    }
    clearSelection() {
        this.selStart = null
        this.selEnd = null
    }
    selectByte(index: number) {
        this.cursor = this.clampCursor(index)
        this.selStart = this.cursor
        this.selEnd = this.cursor
        this.hexBuffer = null
        this.setState({})
        this.container.current?.focus()
    }
    private getByteIndexFromEvent(e: any): number | null {
        let el = e.target as HTMLElement | null
        let cell = el?.closest?.('[data-byte-index]') as HTMLElement | null
        if (cell == null) return null
        let idx = parseInt(cell.getAttribute('data-byte-index') ?? '', 10)
        return isNaN(idx) ? null : idx
    }
    onContainerPointerDown = (e: any) => {
        let idx = this.getByteIndexFromEvent(e)
        if (idx == null) return
        e.preventDefault()
        this.selectByte(idx)
        this.draggingSelection = true
        this.dragPointerId = e.pointerId
        try { (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId) } catch { }
    }
    onContainerPointerMove = (e: any) => {
        if (!this.draggingSelection || e.pointerId !== this.dragPointerId) return
        let el = document.elementFromPoint(e.clientX, e.clientY) as HTMLElement | null
        let cell = el?.closest?.('[data-byte-index]') as HTMLElement | null
        if (cell == null) return
        let idx = parseInt(cell.getAttribute('data-byte-index') ?? '', 10)
        if (isNaN(idx)) return
        let c = this.clampCursor(idx)
        if (c === this.selEnd) return
        this.selEnd = c
        this.cursor = c
        this.hexBuffer = null
        this.setState({})
    }
    onContainerPointerUp = (e: any) => {
        if (e.pointerId !== this.dragPointerId) return
        this.draggingSelection = false
        this.dragPointerId = null
        try { (e.currentTarget as HTMLElement).releasePointerCapture(e.pointerId) } catch { }
    }
    moveCursor(delta: number) {
        this.cursor = this.clampCursor(this.cursor + delta)
        this.page = this.pageForCursor()
        this.hexBuffer = null
        this.clearSelection()
        this.setState({})
    }
    markDirty() {
        this.dirty = true
        this.page = this.pageForCursor()
        this.setState({})
    }

    // ---- 撤销 / 重做 ------------------------------------------------------
    canUndo() {
        return this.undoStack.length > 0
    }
    canRedo() {
        return this.redoStack.length > 0
    }
    private spliceBytes(offset: number, removeLength: number, insert: Uint8Array) {
        let next = new Uint8Array(this.bytes.length - removeLength + insert.length)
        next.set(this.bytes.subarray(0, offset), 0)
        next.set(insert, offset)
        next.set(this.bytes.subarray(offset + removeLength), offset + insert.length)
        this.bytes = next
    }
    private recordEdit(offset: number, removed: Uint8Array, inserted: Uint8Array, cursorAfter: number) {
        this.undoStack.push({
            offset, removed, inserted,
            cursorBefore: this.cursor,
            cursorAfter,
        })
        if (this.undoStack.length > MAX_HISTORY) this.undoStack.shift()
        this.redoStack = []
    }
    isSameAsOriginal() {
        if (this.bytes.length !== this.original.length) return false
        for (let i = 0; i < this.bytes.length; i++) {
            if (this.bytes[i] !== this.original[i]) return false
        }
        return true
    }
    undo() {
        let rec = this.undoStack.pop()
        if (rec == null) return
        this.spliceBytes(rec.offset, rec.inserted.length, rec.removed)
        this.redoStack.push(rec)
        this.cursor = this.clampCursor(rec.cursorBefore)
        this.hexBuffer = null
        this.clearSelection()
        this.dirty = !this.isSameAsOriginal()
        this.page = this.pageForCursor()
        this.setState({})
    }
    redo() {
        let rec = this.redoStack.pop()
        if (rec == null) return
        this.spliceBytes(rec.offset, rec.removed.length, rec.inserted)
        this.undoStack.push(rec)
        this.cursor = this.clampCursor(rec.cursorAfter)
        this.hexBuffer = null
        this.clearSelection()
        this.dirty = !this.isSameAsOriginal()
        this.page = this.pageForCursor()
        this.setState({})
    }
    inputHex(ch: string) {
        this.clearSelection()
        // 光标在文件末尾时为追加模式
        let atEnd = this.cursor >= this.bytes.length
        let buf = (this.hexBuffer ?? '') + ch
        if (buf.length < 2) {
            this.hexBuffer = buf
            this.setState({})
            return
        }
        let v = parseInt(buf, 16)
        this.hexBuffer = null
        if (atEnd) {
            let ins = new Uint8Array([v])
            this.recordEdit(this.bytes.length, new Uint8Array(0), ins, this.bytes.length + 1)
            this.spliceBytes(this.bytes.length, 0, ins)
            this.cursor = this.bytes.length
        } else {
            let offset = this.cursor
            let old = this.bytes[offset]
            let nextCursor = this.clampCursor(offset + 1)
            if (old !== v) {
                let ins = new Uint8Array([v])
                this.recordEdit(offset, new Uint8Array([old]), ins, nextCursor)
                this.spliceBytes(offset, 1, ins)
            }
            this.cursor = nextCursor
        }
        this.markDirty()
    }
    deleteByte() {
        let r = this.selectionRange()
        if (r != null && r.end > r.start) {
            // 删除选区（末尾追加位置不是真实字节，需夹取）
            let start = Math.min(r.start, this.bytes.length - 1)
            let end = Math.min(r.end, this.bytes.length - 1)
            if (start > end) return
            let removed = this.bytes.slice(start, end + 1)
            let cursorAfter = this.clampCursor(start)
            this.recordEdit(start, removed, new Uint8Array(0), cursorAfter)
            this.spliceBytes(start, removed.length, new Uint8Array(0))
            this.cursor = cursorAfter
            this.hexBuffer = null
            this.clearSelection()
            this.markDirty()
            return
        }
        if (this.cursor >= this.bytes.length) return
        let removed = this.bytes.slice(this.cursor, this.cursor + 1)
        this.recordEdit(this.cursor, removed, new Uint8Array(0), this.clampCursor(this.cursor))
        this.spliceBytes(this.cursor, 1, new Uint8Array(0))
        this.hexBuffer = null
        this.cursor = this.clampCursor(this.cursor)
        this.markDirty()
    }
    insertByte(v: number) {
        let ins = new Uint8Array([v])
        this.recordEdit(this.cursor, new Uint8Array(0), ins, this.cursor)
        this.spliceBytes(this.cursor, 0, ins)
        this.hexBuffer = null
        this.clearSelection()
        this.markDirty()
    }

    // ---- 复制 / 粘贴 ------------------------------------------------------
    copySelection(): boolean {
        let r = this.selectionRange()
        let data: Uint8Array | null = null
        if (r != null) {
            data = this.bytes.slice(r.start, r.end + 1)
        } else if (this.bytes.length > 0) {
            data = this.bytes.slice(this.cursor, this.cursor + 1)
        }
        if (data == null || data.length === 0) return false
        this.clipboard = data
        // 同时尝试写入系统剪贴板（十六进制文本）
        try {
            let text = Array.from(data, v => toHex(v, 2)).join(' ')
            navigator.clipboard.writeText(text).catch(() => { })
        } catch { }
        this.setState({})
        return true
    }
    cutSelection() {
        if (this.copySelection()) this.deleteByte()
    }
    async pasteClipboard() {
        let data = this.clipboard
        if (data == null) {
            // 内部剪贴板为空时尝试解析系统剪贴板中的十六进制文本
            try {
                let text = await navigator.clipboard?.readText()
                if (text != null) data = parseHexBytes(text)
            } catch { }
        }
        if (data == null || data.length === 0) return
        let r = this.selectionRange()
        let atEnd = this.cursor >= this.bytes.length
        if (r != null && r.end > r.start && this.bytes.length > 0) {
            // 用粘贴内容替换选区（夹取掉末尾追加位置）
            let start = Math.min(r.start, this.bytes.length - 1)
            let end = Math.min(r.end, this.bytes.length - 1)
            let removed = this.bytes.slice(start, end + 1)
            let cursorAfter = this.clampCursor(start + data.length - 1)
            this.recordEdit(start, removed, data, cursorAfter)
            this.spliceBytes(start, removed.length, data)
            this.cursor = cursorAfter
        } else {
            // 在光标处插入（光标在末尾时即追加）
            let insertAt = Math.min(this.cursor, this.bytes.length)
            let cursorAfter = atEnd ? this.bytes.length + data.length : this.clampCursor(insertAt + data.length - 1)
            this.recordEdit(insertAt, new Uint8Array(0), data, cursorAfter)
            this.spliceBytes(insertAt, 0, data)
            this.cursor = cursorAfter
        }
        this.hexBuffer = null
        this.clearSelection()
        this.markDirty()
    }
    jumpTo(text: string) {
        let t = text.trim().toLowerCase().replace(/^0x/, '').replace(/[^0-9a-f]/g, '')
        if (t === '') return
        let off = parseInt(t, 16)
        if (isNaN(off)) return
        this.cursor = this.clampCursor(off)
        this.page = this.pageForCursor()
        this.hexBuffer = null
        this.clearSelection()
        this.setState({})
        this.container.current?.focus()
    }
    changePage(delta: number) {
        let page = Math.max(0, Math.min(this.pageCount() - 1, this.page + delta))
        if (page === this.page) return
        this.page = page
        let pageStart = page * PAGE_SIZE
        if (this.bytes.length > 0 && (this.cursor < pageStart || this.cursor >= pageStart + PAGE_SIZE)) {
            this.cursor = pageStart
        }
        this.hexBuffer = null
        this.setState({})
        let el = this.container.current
        if (el != null) el.scrollTop = 0
    }
    async doSave() {
        if (this.saving || !this.dirty) return
        this.setState({ saving: true })
        try {
            await this.fs.writeAll(this.filePath, this.bytes)
            this.original = new Uint8Array(this.bytes)
            this.dirty = false
            this.undoStack = []
            this.redoStack = []
            this.setState({})
        } catch (err: any) {
            await alert('Save failed: ' + (err?.message ?? String(err)))
        }
        this.setState({ saving: false })
    }

    // ---- 键盘 -------------------------------------------------------------
    onKeyDown = (e: any) => {
        if (e.ctrlKey || e.metaKey) {
            let k = (e.key ?? '').toLowerCase()
            if (k === 's') {
                e.preventDefault()
                this.doSave()
                return
            }
            if (k === 'z') {
                e.preventDefault()
                if (e.shiftKey) this.redo()
                else this.undo()
                return
            }
            if (k === 'y') {
                e.preventDefault()
                this.redo()
                return
            }
            if (k === 'c') {
                e.preventDefault()
                this.copySelection()
                return
            }
            if (k === 'x') {
                e.preventDefault()
                this.cutSelection()
                return
            }
            if (k === 'v') {
                e.preventDefault()
                this.pasteClipboard()
                return
            }
        }
        let key: string = e.key
        if (/^[0-9a-fA-F]$/.test(key)) {
            e.preventDefault()
            this.inputHex(key.toLowerCase())
            return
        }
        switch (key) {
            case 'ArrowLeft': this.moveCursor(-1); break
            case 'ArrowRight': this.moveCursor(1); break
            case 'ArrowUp': this.moveCursor(-BYTES_PER_ROW); break
            case 'ArrowDown': this.moveCursor(BYTES_PER_ROW); break
            case 'Home': this.moveCursor(-(this.cursor % BYTES_PER_ROW)); break
            case 'End': this.moveCursor(BYTES_PER_ROW - 1 - (this.cursor % BYTES_PER_ROW)); break
            case 'PageUp': this.changePage(-1); break
            case 'PageDown': this.changePage(1); break
            case 'Backspace':
            case 'Delete': this.deleteByte(); break
            case 'Insert': this.insertByte(0); break
            case 'Escape':
                this.hexBuffer = null
                this.setState({})
                break
            default:
                return
        }
        e.preventDefault()
    }

    // ---- 渲染 -------------------------------------------------------------
    renderOffset(j: number) {
        return (
            <span key={'o' + j} style={{
                width: '72px', flexShrink: 0, color: theme.textFaint,
                paddingRight: '8px', fontSize: '11px', boxSizing: 'border-box',
            }}>{toHex(this.page * PAGE_SIZE + j * BYTES_PER_ROW, 8)}</span>
        )
    }
    renderHexCell(index: number) {
        let len = this.bytes.length
        let pageStart = this.page * PAGE_SIZE
        let pageEnd = Math.min(len, pageStart + PAGE_SIZE)
        let visible = index >= pageStart && index < pageEnd
        let v = visible ? this.bytes[index] : undefined
        let isCursor = index === this.cursor
        let changed = visible && v !== this.original[index]
        let text = v == undefined ? '' : toHex(v, 2)
        if (isCursor && this.hexBuffer != null) text = this.hexBuffer.toUpperCase() + '_'
        let selected = this.isByteSelected(index)
        return (
            <span
                key={index}
                data-byte-index={visible ? index : undefined}
                style={{
                    width: '21px', height: '17px', flexShrink: 0,
                    display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
                    borderRadius: '3px', fontSize: '11.5px', fontFamily: 'inherit',
                    cursor: 'text', userSelect: 'none', touchAction: 'none',
                    background: isCursor ? theme.primary : (selected ? theme.primarySoft : 'transparent'),
                    color: isCursor ? '#ffffff' : (changed ? theme.warning : theme.text),
                }}
            >{text}</span>
        )
    }
    renderAsciiCell(index: number) {
        let pageStart = this.page * PAGE_SIZE
        let pageEnd = Math.min(this.bytes.length, pageStart + PAGE_SIZE)
        let visible = index >= pageStart && index < pageEnd
        let v = visible ? this.bytes[index] : undefined
        let isCursor = index === this.cursor
        let selected = this.isByteSelected(index)
        return (
            <span
                key={'a' + index}
                data-byte-index={visible ? index : undefined}
                style={{
                    width: '9px', flexShrink: 0, textAlign: 'center',
                    fontSize: '11.5px', fontFamily: 'inherit', cursor: 'text', userSelect: 'none',
                    touchAction: 'none',
                    background: isCursor ? theme.primary : (selected ? theme.primarySoft : 'transparent'),
                    color: isCursor ? '#ffffff' : theme.textMuted,
                }}
            >{v == undefined ? '' : toAscii(v)}</span>
        )
    }
    renderEofCell() {
        let isCursor = this.cursor === this.bytes.length
        let selected = this.isByteSelected(this.bytes.length)
        let text = (isCursor && this.hexBuffer != null) ? this.hexBuffer.toUpperCase() + '_' : '+'
        return (
            <span
                key='eof'
                data-byte-index={this.bytes.length}
                title='文件末尾：在此输入十六进制可追加数据'
                style={{
                    width: '21px', height: '17px', flexShrink: 0,
                    display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
                    borderRadius: '3px', fontSize: '11.5px', fontFamily: 'inherit',
                    cursor: 'text', userSelect: 'none', touchAction: 'none',
                    background: isCursor ? theme.primary : (selected ? theme.primarySoft : 'transparent'),
                    color: isCursor ? '#ffffff' : theme.textFaint,
                }}
            >{text}</span>
        )
    }
    renderPage() {
        let pageStart = this.page * PAGE_SIZE
        let pageEnd = Math.min(this.bytes.length, pageStart + PAGE_SIZE)
        // 文件末尾所在页额外渲染一个追加位置
        let includeEof = pageEnd === this.bytes.length
        let cellCount = (pageEnd - pageStart) + (includeEof ? 1 : 0)
        let rowCount = Math.max(1, Math.ceil(cellCount / BYTES_PER_ROW))
        let rows: React.VNode[] = []
        for (let r = 0; r < rowCount; r++) {
            let rowStart = pageStart + r * BYTES_PER_ROW
            let cells: React.VNode[] = []
            for (let j = 0; j < BYTES_PER_ROW; j++) {
                let index = rowStart + j
                if (includeEof && index === this.bytes.length) cells.push(this.renderEofCell())
                else cells.push(this.renderHexCell(index))
            }
            let ascii: React.VNode[] = []
            for (let j = 0; j < BYTES_PER_ROW; j++) {
                ascii.push(this.renderAsciiCell(rowStart + j))
            }
            rows.push(
                <div key={'r' + r} className={css.flexRow} style={{ alignItems: 'center', height: '18px' }}>
                    {this.renderOffset(r)}
                    {cells}
                    <span style={{ width: '12px', flexShrink: 0 }} />
                    {ascii}
                </div>
            )
        }
        return rows
    }

    jsx() {
        let len = this.bytes.length
        let pageCount = this.pageCount()
        let offsetHex = '0x' + toHex(this.cursor, 8)
        let sel = this.selectionRange()
        let selCount = sel != null ? sel.end - sel.start + 1 : 0
        return (
            <div className={css.flexColumn} style={{ height: '100%', background: theme.pageBg }}>
                <ViewerHeader icon='file.svg' title={getFileName(this.filePath)} subtitle={this.filePath}>
                    {this.dirty && (
                        <span style={{ fontSize: '11px', color: theme.warning, flexShrink: 0 }}>● Unsaved</span>
                    )}
                    <button
                        onClick={() => this.undo()}
                        disabled={!this.canUndo()}
                        title='Undo (Ctrl+Z)'
                        style={{ ...viewerButtonStyle, padding: '5px 7px', opacity: this.canUndo() ? 1 : 0.4 }}
                    >
                        <img src={getIconUrl('rotate-ccw.svg')} style={{ width: '14px', height: '14px' }} />
                    </button>
                    <button
                        onClick={() => this.redo()}
                        disabled={!this.canRedo()}
                        title='Redo (Ctrl+Y / Ctrl+Shift+Z)'
                        style={{ ...viewerButtonStyle, padding: '5px 7px', opacity: this.canRedo() ? 1 : 0.4 }}
                    >
                        <img src={getIconUrl('rotate-cw.svg')} style={{ width: '14px', height: '14px' }} />
                    </button>
                    <input
                        value={this.gotoText}
                        placeholder='Offset (hex)'
                        onInput={(e: any) => this.setState({ gotoText: e.currentTarget.value })}
                        onKeyDown={(e: any) => {
                            if (e.key === 'Enter') this.jumpTo(this.gotoText)
                        }}
                        style={{
                            width: '96px', height: '26px', padding: '0 8px',
                            border: '1px solid ' + theme.border, borderRadius: theme.radiusSm,
                            fontSize: '12px', fontFamily: 'ui-monospace, Menlo, Consolas, monospace',
                            outline: 'none', background: '#fff', color: theme.text,
                        }}
                    />
                    <button
                        onClick={() => this.doSave()}
                        disabled={!this.dirty || this.saving}
                        style={{ ...viewerButtonStyle, opacity: (!this.dirty || this.saving) ? 0.45 : 1 }}
                    >
                        <img src={getIconUrl('save.svg')} style={{ width: '14px', height: '14px' }} />Save
                    </button>
                </ViewerHeader>
                <div style={{ flexGrow: 1, minHeight: 0, display: 'flex', flexDirection: 'column', padding: '8px' }}>
                    <div
                        ref={this.container}
                        tabIndex={0}
                        title='拖动选择字节，Ctrl+C/X/V 复制/剪切/粘贴，输入 0-9/A-F 编辑，Delete 删除选区，Insert 插入字节'
                        onKeyDown={this.onKeyDown}
                        onPointerDown={this.onContainerPointerDown}
                        onPointerMove={this.onContainerPointerMove}
                        onPointerUp={this.onContainerPointerUp}
                        onPointerCancel={this.onContainerPointerUp}
                        style={{
                            flexGrow: 1, minHeight: 0, overflow: 'auto', outline: 'none',
                            userSelect: 'none',
                            background: '#ffffff', border: '1px solid ' + theme.border,
                            borderRadius: theme.radius, padding: '6px 8px',
                            fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace',
                        }}
                    >
                        <div className={css.flexRow} style={{ alignItems: 'center', height: '20px', color: theme.textMuted, fontSize: '11px', fontWeight: 600 }}>
                            <span style={{ width: '72px', flexShrink: 0, boxSizing: 'border-box', paddingRight: '8px' }}>Offset</span>
                            {Array.from({ length: BYTES_PER_ROW }, (_, j) => (
                                <span key={'h' + j} style={{ width: '21px', flexShrink: 0, textAlign: 'center', boxSizing: 'border-box' }}>{toHex(j, 2)}</span>
                            ))}
                            <span style={{ width: '12px', flexShrink: 0 }} />
                            <span>ASCII</span>
                        </div>
                        <div style={{ height: '1px', background: theme.border, margin: '2px 0 4px' }} />
                        {len === 0 && (
                            <div style={{ padding: '4px 4px 8px', fontSize: '12px', color: theme.textFaint }}>
                                空文件 · 在末尾的 + 位置输入十六进制即可追加数据
                            </div>
                        )}
                        {this.renderPage()}
                    </div>
                </div>
                <div className={css.flexRow} style={{
                    alignItems: 'center', gap: '8px', padding: '4px 12px', flexShrink: 0,
                    background: theme.cardBg, borderTop: '1px solid ' + theme.border,
                    fontSize: '11px', color: theme.textMuted,
                }}>
                    <span>{formatSize(len)}</span>
                    <span style={{ color: theme.textFaint }}>·</span>
                    <span style={{ fontFamily: 'ui-monospace, Menlo, Consolas, monospace' }}>{offsetHex}</span>
                    {sel != null && selCount > 1 && (
                        <span style={{ fontFamily: 'ui-monospace, Menlo, Consolas, monospace' }}>
                            <span style={{ color: theme.textFaint, marginRight: '8px' }}>·</span>
                            Sel 0x{toHex(sel.start, 8)}-0x{toHex(sel.end, 8)} ({selCount} B)
                        </span>
                    )}
                    {this.clipboard != null && (
                        <span style={{ color: theme.textFaint }}>· Clipboard {this.clipboard.length} B</span>
                    )}
                    <button
                        onClick={() => this.copySelection()}
                        disabled={len === 0}
                        title='Copy (Ctrl+C)'
                        style={{ ...viewerButtonStyle, padding: '2px 6px', opacity: len === 0 ? 0.4 : 1 }}
                    >
                        <img src={getIconUrl('copy.svg')} style={{ width: '12px', height: '12px' }} />
                    </button>
                    <button
                        onClick={() => this.cutSelection()}
                        disabled={len === 0}
                        title='Cut (Ctrl+X)'
                        style={{ ...viewerButtonStyle, padding: '2px 6px', opacity: len === 0 ? 0.4 : 1 }}
                    >
                        <img src={getIconUrl('scissors.svg')} style={{ width: '12px', height: '12px' }} />
                    </button>
                    <button
                        onClick={() => this.pasteClipboard()}
                        title='Paste (Ctrl+V)'
                        style={{ ...viewerButtonStyle, padding: '2px 6px' }}
                    >
                        <img src={getIconUrl('clipboard.svg')} style={{ width: '12px', height: '12px' }} />
                    </button>
                    <span style={{ flexGrow: 1 }} />
                    <button onClick={() => this.changePage(-1)} disabled={this.page <= 0} style={{ ...viewerButtonStyle, padding: '2px 6px', opacity: this.page <= 0 ? 0.4 : 1 }}>
                        <img src={getIconUrl('arrow-left.svg')} style={{ width: '12px', height: '12px' }} />
                    </button>
                    <span>{this.page + 1} / {pageCount}</span>
                    <button onClick={() => this.changePage(1)} disabled={this.page >= pageCount - 1} style={{ ...viewerButtonStyle, padding: '2px 6px', opacity: this.page >= pageCount - 1 ? 0.4 : 1 }}>
                        <img src={getIconUrl('arrow-right.svg')} style={{ width: '12px', height: '12px' }} />
                    </button>
                </div>
            </div>
        )
    }
}

export class BinaryFileHandler extends FileHandler {
    title = 'Binary Editor'
    extension = BINARY_EXT
    async open(ctx: FileHandlerContext, filePath: string) {
        let data = await ctx.fs.readAll(filePath)
        await openNewWindow(
            <BinaryViewer fs={ctx.fs} filePath={filePath} data={data ?? new Uint8Array(0)} />,
            { title: 'Binary: ' + getFileName(filePath) }
        )
    }
}
