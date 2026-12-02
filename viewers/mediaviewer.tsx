import * as React from 'preact'
import { css } from 'partic2/pComponentUi/domui'
import { openNewWindow } from 'partic2/pComponentUi/workspace'
import { getIconUrl } from 'partic2/pxseedMedia1/index1'
import { FileHandler, FileHandlerContext, theme, getFileName, getExt, formatSize } from '../fileviewerlib'

const VIDEO_EXT = ['.mp4', '.webm', '.avi', '.mov', '.mkv', '.ogv', '.m4v']

// ---------------------------------------------------------------------------
// 音视频查看器
// ---------------------------------------------------------------------------
export class MediaViewer extends React.Component<{
    url: string
    name: string
    isVideo: boolean
    byteLength: number
}, { error: string | null }> {
    constructor(props: any, ctx: any) {
        super(props, ctx)
        this.setState({ error: null })
    }
    render() {
        let p = this.props
        return (
            <div className={css.flexColumn} style={{ height: '100%', background: '#0b1220' }}>
                <div className={css.flexRow} style={{
                    alignItems: 'center', gap: '10px', padding: '8px 12px', flexShrink: 0,
                    background: '#111a2e', borderBottom: '1px solid #1e293b',
                }}>
                    <div style={{
                        width: '26px', height: '26px', borderRadius: theme.radiusSm,
                        background: '#1d4ed8', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0,
                    }}>
                        <img
                            src={getIconUrl(p.isVideo ? 'film.svg' : 'music.svg')}
                            style={{ width: '16px', height: '16px', filter: 'brightness(0) invert(1)' }}
                        />
                    </div>
                    <div style={{ minWidth: 0 }}>
                        <div style={{
                            fontSize: '13px', fontWeight: 600, color: '#e2e8f0',
                            overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
                        }}>{p.name}</div>
                        <div style={{ fontSize: '11px', color: '#94a3b8' }}>
                            {p.isVideo ? 'Video' : 'Audio'} · {formatSize(p.byteLength)}
                        </div>
                    </div>
                </div>
                <div style={{
                    flexGrow: 1, minHeight: 0, display: 'flex', position: 'relative',
                    alignItems: 'center', justifyContent: 'center', overflow: 'hidden',
                }}>
                    {p.isVideo ? (
                        <video
                            src={p.url}
                            controls
                            autoPlay
                            playsInline
                            onError={() => this.setState({ error: 'Unsupported video format.' })}
                            style={{ maxWidth: '100%', maxHeight: '100%', background: '#000' }}
                        />
                    ) : (
                        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '18px', padding: '24px', width: '100%' }}>
                            <img
                                src={getIconUrl('music.svg')}
                                style={{ width: '64px', height: '64px', opacity: 0.85, filter: 'brightness(0) invert(1)' }}
                            />
                            <div style={{
                                color: '#e2e8f0', fontSize: '14px', textAlign: 'center',
                                maxWidth: '100%', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
                            }}>{p.name}</div>
                            <audio
                                src={p.url}
                                controls
                                autoPlay
                                onError={() => this.setState({ error: 'Unsupported audio format.' })}
                                style={{ width: '90%', maxWidth: '480px' }}
                            />
                        </div>
                    )}
                    {this.state.error != null && (
                        <div style={{
                            position: 'absolute', left: 0, right: 0, bottom: '16px',
                            textAlign: 'center', color: '#fca5a5', fontSize: '12px',
                        }}>{this.state.error}</div>
                    )}
                </div>
            </div>
        )
    }
}

export class MediaFileHandler extends FileHandler {
    title = 'Media Player'
    extension = ['.mp4', '.webm', '.avi', '.mov', '.mkv', '.ogv', '.m4v', '.mp3', '.wav', '.ogg', '.flac', '.m4a', '.aac']
    async open(ctx: FileHandlerContext, filePath: string) {
        let data = await ctx.fs.readAll(filePath)
        if (data == null) return
        let url = URL.createObjectURL(new Blob([data]))
        let isVideo = VIDEO_EXT.includes(getExt(filePath))
        await openNewWindow(
            <MediaViewer url={url} name={getFileName(filePath)} isVideo={isVideo} byteLength={data.byteLength} />,
            { title: (isVideo ? 'Video: ' : 'Audio: ') + getFileName(filePath) }
        )
    }
}
