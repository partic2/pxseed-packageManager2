import * as React from 'preact'
import { SimpleFileSystem } from 'partic2/CodeRunner/JsEnviron'
import { css, JsxClassComponent } from 'partic2/pComponentUi/domui'
import { getIconUrl } from 'partic2/pxseedMedia1/index1'

// ---------------------------------------------------------------------------
// 共享主题（与 webui.tsx 视觉风格保持一致）
// ---------------------------------------------------------------------------
export const theme = {
    pageBg: '#f1f5f9',
    cardBg: '#ffffff',
    border: '#e2e8f0',
    borderStrong: '#cbd5e1',
    text: '#0f172a',
    textMuted: '#64748b',
    textFaint: '#94a3b8',
    primary: '#2563eb',
    primarySoft: '#dbeafe',
    danger: '#dc2626',
    dangerSoft: '#fee2e2',
    success: '#16a34a',
    warning: '#d97706',
    hoverBg: '#f8fafc',
    selectedBg: '#dbeafe',
    radius: '10px',
    radiusSm: '6px',
}

// ---------------------------------------------------------------------------
// 文件类型辅助
// ---------------------------------------------------------------------------
export function getExt(name: string): string {
    let i = name.lastIndexOf('.')
    if (i < 0) return ''
    return name.substring(i).toLowerCase()
}

export function getFileName(filePath: string): string {
    return filePath.substring(filePath.lastIndexOf('/') + 1)
}

export function getFileKindIcon(name: string, type: 'dir' | 'file'): string {
    if (type === 'dir') return getIconUrl('folder.svg')
    let ext = getExt(name)
    if (['.png', '.jpg', '.jpeg', '.gif', '.webp', '.bmp', '.svg', '.ico'].includes(ext)) return getIconUrl('image.svg')
    if (['.mp4', '.webm', '.avi', '.mov', '.mkv'].includes(ext)) return getIconUrl('film.svg')
    if (['.mp3', '.wav', '.ogg', '.flac', '.m4a'].includes(ext)) return getIconUrl('music.svg')
    if (['.txt', '.md', '.log', '.json', '.ts', '.tsx', '.js', '.jsx', '.css', '.html', '.xml', '.csv', '.py', '.java', '.c', '.cpp', '.go', '.rs', '.sh', '.bat'].includes(ext)) return getIconUrl('file-text.svg')
    if (['.zip', '.rar', '.7z', '.tar', '.gz', '.jar', '.apk', '.ipa'].includes(ext)) return getIconUrl('archive.svg')
    if (['.xlsx', '.xls', '.xlsm', '.xlsb', '.ods'].includes(ext)) return getIconUrl('grid.svg')
    if (['.pdf', '.docx'].includes(ext)) return getIconUrl('file-text.svg')
    return getIconUrl('file.svg')
}

export function formatSize(bytes: number): string {
    if (bytes < 1024) return bytes + ' B'
    if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB'
    if (bytes < 1024 * 1024 * 1024) return (bytes / (1024 * 1024)).toFixed(1) + ' MB'
    return (bytes / (1024 * 1024 * 1024)).toFixed(1) + ' GB'
}

export function formatDate(d: Date): string {
    let pad = (n: number) => n < 10 ? '0' + n : '' + n
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`
}

// ---------------------------------------------------------------------------
// 文件打开处理器注册表（动态注册）
// ---------------------------------------------------------------------------
export interface FileHandlerContext {
    fs: SimpleFileSystem
}

export abstract class FileHandler {
    /** 处理器名称，例如 "Text Editor" */
    title: string = ''
    /** 支持的文件后缀，例如 ['.txt', '.md']，使用 ['*'] 表示全部 */
    extension: string[] = []
    /** 优先级，多个处理器匹配时值更大者优先，默认 0 */
    priority: number = 0
    /** 返回 true 时强制匹配 */
    match?: (filePath: string) => boolean
    /** 打开指定路径的文件 */
    abstract open(ctx: FileHandlerContext, filePath: string): Promise<void>
}

export class FileHandlerRegistry {
    handlers: FileHandler[] = []
    register(handler: FileHandler) {
        this.handlers.push(handler)
    }
    unregister(handler: FileHandler) {
        let i = this.handlers.indexOf(handler)
        if (i >= 0) this.handlers.splice(i, 1)
    }
    /** 查找最匹配的处理器 */
    findHandler(filePath: string): FileHandler | null {
        let best: { h: FileHandler; score: number } | null = null
        let lower = filePath.toLowerCase()
        for (let h of this.handlers) {
            let score = -1
            if (h.match && h.match(filePath)) {
                score = 1000 + h.priority
            } else {
                for (let ext of h.extension) {
                    let e = ext.toLowerCase()
                    if (e === '*') {
                        score = Math.max(score, 1 + h.priority)
                    } else if (lower.endsWith(e)) {
                        // 更长的后缀更精确
                        score = Math.max(score, 100 + e.length + h.priority)
                    }
                }
            }
            if (score >= 0 && (best == null || score > best.score)) {
                best = { h, score }
            }
        }
        return best?.h ?? null
    }
    /** 返回所有匹配的处理器，按分值降序 */
    findAllHandlers(filePath: string): FileHandler[] {
        let lower = filePath.toLowerCase()
        let scored: { h: FileHandler; score: number }[] = []
        for (let h of this.handlers) {
            let score = -1
            if (h.match && h.match(filePath)) {
                score = 1000 + h.priority
            } else {
                for (let ext of h.extension) {
                    let e = ext.toLowerCase()
                    if (e === '*') score = Math.max(score, 1 + h.priority)
                    else if (lower.endsWith(e)) score = Math.max(score, 100 + e.length + h.priority)
                }
            }
            if (score >= 0) scored.push({ h, score })
        }
        scored.sort((a, b) => b.score - a.score)
        return scored.map(s => s.h)
    }
}

export let fileHandlerRegistry = new FileHandlerRegistry()

// ---------------------------------------------------------------------------
// 查看器通用 UI 片段
// ---------------------------------------------------------------------------
export const viewerButtonStyle: React.CSSProperties = {
    display: 'inline-flex', alignItems: 'center', gap: '5px',
    padding: '5px 10px', fontSize: '12px', fontWeight: 600,
    background: '#fff', border: '1px solid ' + theme.borderStrong,
    borderRadius: theme.radiusSm, color: theme.text, cursor: 'pointer',
    flexShrink: 0,
} as any

export class ViewerHeader extends JsxClassComponent<{
    icon: string
    title: string
    subtitle?: string
    children?: React.ComponentChildren
}> {
    icon!: string
    title!: string
    subtitle?: string
    jsx() {
        return (
            <div className={css.flexRow} style={{
                alignItems: 'center', gap: '10px', padding: '8px 12px',
                background: theme.cardBg, borderBottom: '1px solid ' + theme.border,
                flexShrink: 0,
            }}>
                <div style={{
                    width: '26px', height: '26px', borderRadius: theme.radiusSm,
                    background: theme.primarySoft, display: 'flex',
                    alignItems: 'center', justifyContent: 'center', flexShrink: 0,
                }}>
                    <img src={getIconUrl(this.icon as any)} style={{ width: '16px', height: '16px' }} />
                </div>
                <div style={{ minWidth: 0 }}>
                    <div style={{
                        fontSize: '13px', fontWeight: 600, color: theme.text,
                        overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
                    }}>{this.title}</div>
                    {this.subtitle != undefined && (
                        <div style={{
                            fontSize: '11px', color: theme.textFaint,
                            overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
                        }}>{this.subtitle}</div>
                    )}
                </div>
                <div style={{ flexGrow: 1 }} />
                {this.props.children}
            </div>
        )
    }
}
