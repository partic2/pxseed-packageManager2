import * as React from 'preact'
import { css, JsxClassComponent } from 'partic2/pComponentUi/domui'
import { openNewWindow } from 'partic2/pComponentUi/workspace'
import { getIconUrl } from 'partic2/pxseedMedia1/index1'
import { FileHandler, FileHandlerContext, ViewerHeader, theme, getFileName, formatSize, viewerButtonStyle } from '../fileviewerlib'

const MIN_SCALE = 0.1
const MAX_SCALE = 10

// ---------------------------------------------------------------------------
// 图片查看器：缩放 / 旋转 / 拖拽平移
// ---------------------------------------------------------------------------
export class ImageViewer extends JsxClassComponent<{
    url: string
    name: string
    filePath: string
    byteLength: number
}> {
    url!: string
    name!: string
    filePath!: string
    byteLength!: number

    scale = 1
    rotate = 0
    tx = 0
    ty = 0
    dragging = false
    naturalW = 0
    naturalH = 0

    private dragStart: { x: number; y: number; tx: number; ty: number; pointerId: number } | null = null
    zoom(factor: number) {
        let scale = Math.min(MAX_SCALE, Math.max(MIN_SCALE, this.scale * factor))
        this.setState({ scale })
    }
    reset() {
        this.setState({ scale: 1, rotate: 0, tx: 0, ty: 0 })
    }
    onPointerDown = (e: any) => {
        let el = e.currentTarget as HTMLElement
        try { el.setPointerCapture(e.pointerId) } catch { }
        this.dragStart = { x: e.clientX, y: e.clientY, tx: this.tx, ty: this.ty, pointerId: e.pointerId }
        this.setState({ dragging: true })
    }
    onPointerMove = (e: any) => {
        let d = this.dragStart
        if (d == null || e.pointerId !== d.pointerId) return
        this.setState({ tx: d.tx + (e.clientX - d.x), ty: d.ty + (e.clientY - d.y) })
    }
    onPointerUp = (e: any) => {
        let el = e.currentTarget as HTMLElement
        try { el.releasePointerCapture(e.pointerId) } catch { }
        this.dragStart = null
        this.setState({ dragging: false })
    }
    jsx() {
        let percent = Math.round(this.scale * 100)
        return (
            <div className={css.flexColumn} style={{ height: '100%', background: theme.pageBg }}>
                <ViewerHeader icon='image.svg' title={this.name} subtitle={this.filePath}>
                    <button onClick={() => this.zoom(1 / 1.25)} style={viewerButtonStyle} title='Zoom out'>
                        <img src={getIconUrl('zoom-out.svg')} style={{ width: '14px', height: '14px' }} />
                    </button>
                    <button onClick={() => this.reset()} style={{ ...viewerButtonStyle, minWidth: '56px', justifyContent: 'center' }} title='Reset'>
                        {percent}%
                    </button>
                    <button onClick={() => this.zoom(1.25)} style={viewerButtonStyle} title='Zoom in'>
                        <img src={getIconUrl('zoom-in.svg')} style={{ width: '14px', height: '14px' }} />
                    </button>
                    <button onClick={() => this.setState({ rotate: this.rotate - 90 })} style={viewerButtonStyle} title='Rotate left'>
                        <img src={getIconUrl('rotate-ccw.svg')} style={{ width: '14px', height: '14px' }} />
                    </button>
                    <button onClick={() => this.setState({ rotate: this.rotate + 90 })} style={viewerButtonStyle} title='Rotate right'>
                        <img src={getIconUrl('rotate-cw.svg')} style={{ width: '14px', height: '14px' }} />
                    </button>
                </ViewerHeader>
                <div
                    style={{
                        flexGrow: 1, minHeight: 0, position: 'relative', overflow: 'hidden',
                        display: 'flex', alignItems: 'center', justifyContent: 'center',
                        touchAction: 'none', userSelect: 'none',
                        cursor: this.dragging ? 'grabbing' : 'grab',
                        backgroundColor: '#0f172a',
                        backgroundImage: 'linear-gradient(45deg, #1e293b 25%, transparent 25%),'
                            + 'linear-gradient(-45deg, #1e293b 25%, transparent 25%),'
                            + 'linear-gradient(45deg, transparent 75%, #1e293b 75%),'
                            + 'linear-gradient(-45deg, transparent 75%, #1e293b 75%)',
                        backgroundSize: '20px 20px',
                        backgroundPosition: '0 0, 0 10px, 10px -10px, -10px 0px',
                    }}
                    onWheel={(e: any) => {
                        e.preventDefault()
                        this.zoom(e.deltaY < 0 ? 1.15 : 1 / 1.15)
                    }}
                    onPointerDown={this.onPointerDown}
                    onPointerMove={this.onPointerMove}
                    onPointerUp={this.onPointerUp}
                    onPointerCancel={this.onPointerUp}
                    onDblClick={() => this.reset()}
                >
                    <img
                        src={this.url}
                        draggable={false}
                        onLoad={(e: any) => {
                            this.setState({
                                naturalW: e.currentTarget.naturalWidth,
                                naturalH: e.currentTarget.naturalHeight,
                            })
                        }}
                        style={{
                            maxWidth: '100%', maxHeight: '100%',
                            transform: `translate(${this.tx}px, ${this.ty}px) scale(${this.scale}) rotate(${this.rotate}deg)`,
                            transition: this.dragging ? 'none' : 'transform 0.12s ease-out',
                            pointerEvents: 'none',
                        }}
                    />
                </div>
                <div style={{
                    padding: '4px 12px', fontSize: '11px', color: theme.textMuted, flexShrink: 0,
                    background: theme.cardBg, borderTop: '1px solid ' + theme.border,
                }}>
                    {this.naturalW > 0 ? `${this.naturalW} × ${this.naturalH}` : '...'} · {percent}%
                    {this.rotate !== 0 ? ` · ${this.rotate}°` : ''} · {formatSize(this.byteLength)}
                </div>
            </div>
        )
    }
}

export class ImageFileHandler extends FileHandler {
    title = 'Image Viewer'
    extension = ['.png', '.jpg', '.jpeg', '.gif', '.webp', '.bmp', '.svg', '.ico', '.avif']
    async open(ctx: FileHandlerContext, filePath: string) {
        let data = await ctx.fs.readAll(filePath)
        if (data == null) return
        let url = URL.createObjectURL(new Blob([data]))
        await openNewWindow(
            <ImageViewer
                url={url}
                name={getFileName(filePath)}
                filePath={filePath}
                byteLength={data.byteLength}
            />,
            { title: 'Image: ' + getFileName(filePath) }
        )
    }
}
