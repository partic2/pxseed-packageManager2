import * as React from 'preact'
import { ReactRefEx, css } from 'partic2/pComponentUi/domui'
import { TextEditor } from 'partic2/pComponentUi/texteditor'
import { openNewWindow } from 'partic2/pComponentUi/workspace'
import { alert } from 'partic2/pComponentUi/window'
import { getIconUrl } from 'partic2/pxseedMedia1/index1'
import { utf8conv } from 'partic2/CodeRunner/jsutils2'
import { SimpleFileSystem } from 'partic2/CodeRunner/JsEnviron'
import { FileHandler, FileHandlerContext, ViewerHeader, theme, getFileName, formatSize, viewerButtonStyle } from '../fileviewerlib'

// ---------------------------------------------------------------------------
// 纯文本查看/编辑器
// ---------------------------------------------------------------------------
export class TextViewer extends React.Component<{
    fs: SimpleFileSystem
    filePath: string
    text: string
    byteLength: number
}, { dirty: boolean; saving: boolean }> {
    editor = new ReactRefEx<TextEditor>()
    constructor(props: any, ctx: any) {
        super(props, ctx)
        this.setState({ dirty: false, saving: false })
    }
    async componentDidMount() {
        let editor = await this.editor.waitValid()
        await editor.setPlainText(this.props.text)
    }
    async doSave() {
        if (this.state.saving || !this.state.dirty) return
        this.setState({ saving: true })
        try {
            let editor = await this.editor.waitValid()
            await this.props.fs.writeAll(this.props.filePath, utf8conv(editor.getPlainText()))
            this.setState({ dirty: false })
        } catch (err: any) {
            await alert('Save failed: ' + (err?.message ?? String(err)))
        }
        this.setState({ saving: false })
    }
    render() {
        let p = this.props
        return (
            <div className={css.flexColumn} style={{ height: '100%', background: theme.pageBg }}>
                <ViewerHeader icon='file-text.svg' title={getFileName(p.filePath)} subtitle={p.filePath}>
                    {this.state.dirty && (
                        <span style={{ fontSize: '11px', color: theme.warning, flexShrink: 0 }}>● Unsaved</span>
                    )}
                    <button
                        onClick={() => this.doSave()}
                        disabled={!this.state.dirty || this.state.saving}
                        style={{ ...viewerButtonStyle, opacity: (!this.state.dirty || this.state.saving) ? 0.45 : 1 }}
                    >
                        <img src={getIconUrl('save.svg')} style={{ width: '14px', height: '14px' }} />Save
                    </button>
                </ViewerHeader>
                <div style={{ flexGrow: 1, minHeight: 0, display: 'flex', flexDirection: 'column', padding: '8px' }}>
                    <TextEditor
                        ref={this.editor}
                        divClass={[css.simpleCard]}
                        divStyle={{ flexGrow: 1, overflow: 'auto', minHeight: 0 }}
                        onInput={() => { if (!this.state.dirty) this.setState({ dirty: true }) }}
                    />
                </div>
                <div style={{
                    padding: '4px 12px', fontSize: '11px', color: theme.textMuted, flexShrink: 0,
                    background: theme.cardBg, borderTop: '1px solid ' + theme.border,
                }}>
                    {formatSize(p.byteLength)} · {p.text.length} chars
                </div>
            </div>
        )
    }
}

export class TextFileHandler extends FileHandler {
    title = 'Text Editor'
    extension = [
        '.txt', '.log', '.md', '.csv', '.tsv', '.ini', '.conf', '.cfg', '.properties',
        '.gitignore', '.license', '.env',
    ]
    async open(ctx: FileHandlerContext, filePath: string) {
        let data = await ctx.fs.readAll(filePath)
        let text = data != null ? new TextDecoder().decode(data) : ''
        await openNewWindow(
            <TextViewer fs={ctx.fs} filePath={filePath} text={text} byteLength={data?.byteLength ?? 0} />,
            { title: 'Text: ' + getFileName(filePath) }
        )
    }
}
