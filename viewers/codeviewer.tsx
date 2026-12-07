import * as React from 'preact'
import { ReactRefEx, css, JsxClassComponent } from 'partic2/pComponentUi/domui'
import { openNewWindow } from 'partic2/pComponentUi/workspace'
import { alert } from 'partic2/pComponentUi/window'
import { getIconUrl } from 'partic2/pxseedMedia1/index1'
import { sleep } from 'partic2/jsutils1/base'
import { utf8conv } from 'partic2/CodeRunner/jsutils2'
import { SimpleFileSystem } from 'partic2/CodeRunner/JsEnviron'

import * as cms from 'partic2/codemirror2026/prebuilt/@codemirror-state'
import * as cmv from 'partic2/codemirror2026/prebuilt/@codemirror-view'
import * as cmjs from 'partic2/codemirror2026/prebuilt/@codemirror-lang-javascript'
import * as codemirror from 'partic2/codemirror2026/prebuilt/codemirror'
import { CodeMirrorEditor } from 'partic2/codemirror2026/preact'

import { FileHandler, FileHandlerContext, ViewerHeader, theme, getFileName, getExt, formatSize, viewerButtonStyle } from '../fileviewerlib'

// JS/TS 使用内置的 javascript 语法解析，其余语言以纯文本方式展示
const JAVASCRIPT_EXT = ['.js', '.jsx', '.ts', '.tsx', '.mjs', '.cjs', '.json']

export class FileCodeMirrorEditor extends CodeMirrorEditor<{ language?: 'javascript' | 'plain' }> {
    language: 'javascript' | 'plain' = 'plain'
    constructor(props: any, ctx: any) {
        super(props, ctx)
        // 在构造阶段同步，确保首次创建 EditorView 时已拿到正确的语言与布局
        this.language = props?.language === 'javascript' ? 'javascript' : 'plain'
        this.layoutHeight = props?.layoutHeight ?? 'fill parent'
    }
    override async getCodemirrorExtendsions(): Promise<cms.Extension[]> {
        let extensions: cms.Extension[] = [
            codemirror.basicSetup,
            cms.EditorState.tabSize.of(4),
            this.keymapCompartment.of(cms.Prec.high(cmv.keymap.of(this.codemirrorKeybinding))),
            cmv.EditorView.updateListener.of((update) => {
                if (update.docChanged) {
                    this.onDocumentChangeInClass(update)
                }
            }),
        ]
        if (this.language === 'javascript') {
            extensions.push(cmjs.javascript({ typescript: true, jsx: true }))
        }
        return extensions
    }
}

// ---------------------------------------------------------------------------
// 代码查看/编辑器
// ---------------------------------------------------------------------------
export class CodeViewer extends JsxClassComponent<{
    fs: SimpleFileSystem
    filePath: string
    text: string
    byteLength: number
}> {
    fs!: SimpleFileSystem
    filePath!: string
    text!: string
    byteLength!: number

    dirty = false
    saving = false
    ready = false
    editor = new ReactRefEx<FileCodeMirrorEditor>()
    private loading = true

    async componentDidMount() {
        let editor = await this.editor.waitValid()
        // 等待 CodeMirror EditorView 创建完成
        for (let i = 0; i < 500 && editor.codemirrorEditorView == null; i++) await sleep(10)
        editor.onDocumentChange = () => {
            if (!this.loading && !this.dirty) this.setState({ dirty: true })
        }
        await editor.setCurrentDocumentText(this.props.text)
        this.loading = false
        await editor.addKeybinding({
            key: 'Mod-s', preventDefault: true,
            run: () => { this.doSave(); return true },
        })
        this.setState({ ready: true })
    }
    componentWillUnmount() {
        try { this.editor.current?.codemirrorEditorView?.destroy() } catch { }
    }
    async doSave() {
        if (this.saving || !this.dirty) return
        this.setState({ saving: true })
        try {
            let editor = await this.editor.waitValid()
            await this.fs.writeAll(this.filePath, utf8conv(editor.getCurrentDocumentText()))
            this.setState({ dirty: false })
        } catch (err: any) {
            await alert('Save failed: ' + (err?.message ?? String(err)))
        }
        this.setState({ saving: false })
    }
    jsx() {
        let ext = getExt(this.filePath)
        let jsMode = JAVASCRIPT_EXT.includes(ext)
        return (
            <div className={css.flexColumn} style={{ height: '100%', background: theme.pageBg }}>
                <ViewerHeader
                    icon='code.svg'
                    title={getFileName(this.filePath)}
                    subtitle={this.filePath}
                >
                    <span style={{ fontSize: '11px', color: theme.textFaint, flexShrink: 0 }}>
                        {jsMode ? 'JavaScript / TypeScript' : 'Plain text'}
                    </span>
                    {this.dirty && (
                        <span style={{ fontSize: '11px', color: theme.warning, flexShrink: 0 }}>● Unsaved</span>
                    )}
                    <button
                        onClick={() => this.doSave()}
                        disabled={!this.dirty || this.saving}
                        style={{ ...viewerButtonStyle, opacity: (!this.dirty || this.saving) ? 0.45 : 1 }}
                    >
                        <img src={getIconUrl('save.svg')} style={{ width: '14px', height: '14px' }} />Save
                    </button>
                </ViewerHeader>
                <div style={{ flexGrow: 1, minHeight: 0, position: 'relative' }}>
                    <FileCodeMirrorEditor
                        ref={this.editor}
                        language={jsMode ? 'javascript' : 'plain'}
                        layoutHeight='fill parent'
                        divStyle={{ background: '#fff' }}
                    />
                </div>
                <div style={{
                    padding: '4px 12px', fontSize: '11px', color: theme.textMuted, flexShrink: 0,
                    background: theme.cardBg, borderTop: '1px solid ' + theme.border,
                }}>
                    {formatSize(this.byteLength)} · {this.text.split('\n').length} lines
                </div>
            </div>
        )
    }
}

export class CodeFileHandler extends FileHandler {
    title = 'Code Viewer'
    priority = 10
    extension = [
        '.js', '.jsx', '.ts', '.tsx', '.mjs', '.cjs', '.json',
        '.css', '.scss', '.less', '.html', '.htm', '.xml',
        '.py', '.java', '.c', '.h', '.cpp', '.hpp', '.cs',
        '.go', '.rs', '.sh', '.bash', '.bat', '.ps1', '.sql',
        '.yaml', '.yml', '.toml', '.kt', '.swift', '.php', '.rb',
        '.lua', '.dart', '.gradle',
    ]
    async open(ctx: FileHandlerContext, filePath: string) {
        let data = await ctx.fs.readAll(filePath)
        let text = data != null ? new TextDecoder().decode(data) : ''
        // CodeMirror 采用 100% 高度布局，若窗口按内容自适应会得到 0 高度，
        // 因此这里为窗口指定初始尺寸。
        let width = Math.max(320, Math.min(900, window.innerWidth - 40))
        let height = Math.max(240, Math.min(640, window.innerHeight - 40))
        let left = Math.max(0, Math.floor((window.innerWidth - width) / 2))
        let top = Math.max(0, Math.floor((window.innerHeight - height) / 2))
        await openNewWindow(
            <CodeViewer fs={ctx.fs} filePath={filePath} text={text} byteLength={data?.byteLength ?? 0} />,
            { title: 'Code: ' + getFileName(filePath), initialLayout: { left, top, width, height } }
        )
    }
}
