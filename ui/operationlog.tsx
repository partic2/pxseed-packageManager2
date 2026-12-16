import * as React from 'preact'
import { ReactRefEx, css } from 'partic2/pComponentUi/domui'
import { LogHandlerArg0 } from 'partic2/jsutils1/base'
import { i18n } from './i18n'
import { theme, secondaryBtnStyle } from './theme'

// ---------------------------------------------------------------------------
// Operation log
// ---------------------------------------------------------------------------
export interface PackageLogEntry {
    level: LogHandlerArg0['level']
    label: string
    message: string
    time: number
}

//Keeps the whole session log client side, so the log window can be opened
//at any time (even after an operation finished) without losing entries.
export class PackageLogStore {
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

export function describeRemoteSkipReason(reason: string) {
    switch (reason) {
        case 'not a git repository': return i18n.remoteSkipNotGit
        case 'no repository registered': return i18n.remoteSkipNoRepo
        default: return reason
    }
}

export class PackageLogWindow extends React.Component<{ store: PackageLogStore }, { version: number }> {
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
