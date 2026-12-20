import * as React from 'preact'
import { JsxClassComponent, css } from 'partic2/pComponentUi/domui'
import { getPersistentRegistered, importRemoteModule, ServerHostWorker1RpcName } from 'partic2/pxprpcClient/registry'
import { Singleton } from 'partic2/CodeRunner/jsutils2'
import { getIconUrl } from 'partic2/pxseedMedia1/index1'
import { i18n } from './i18n'
import { theme, secondaryBtnStyle, toggleStyle } from './theme'
import { describeRemoteSkipReason } from './operationlog'

//Same remote module singleton as webui.tsx, kept local so this module does not
//import webui.tsx (a circular import would deadlock the AMD loader).
let remoteModule = {
    pm2Registry: new Singleton(async () => {
        return await importRemoteModule(
            await (await getPersistentRegistered(ServerHostWorker1RpcName))!.ensureConnected(),
            'partic2/packageManager2/registry'
        ) as typeof import('../registry')
    })
}

// ---------------------------------------------------------------------------
// Git status preview
// ---------------------------------------------------------------------------
type GitStatusResult = import('../registry').PackageGitStatusResult

function gitStatusColor(code: string) {
    if (code === '??') return theme.textMuted
    if (code.includes('D')) return theme.danger
    if (code.includes('A')) return theme.success
    if (code.includes('M')) return theme.warning
    return theme.text
}

//Read only preview of the git status of every package source repository.
export class GitStatusWindow extends JsxClassComponent<{ getPackageNames: () => string[] }> {
    loading = true
    error: string | null = null
    results: GitStatusResult[] = []
    expanded: Record<string, boolean> = {}
    filter = ''
    onlyChanged = false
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
        let q = this.filter.trim().toLowerCase()
        let visible = this.results.filter(t1 => {
            if (this.onlyChanged && !(t1.skipped == undefined && t1.changes.length > 0)) return false
            if (q !== '' && t1.packageName.toLowerCase().indexOf(q) < 0 && t1.dir.toLowerCase().indexOf(q) < 0) return false
            return true
        })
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
            <div className={css.flexRow} style={{
                flexShrink: 0, alignItems: 'center', gap: '8px', padding: '6px 10px',
                background: theme.cardBg, borderBottom: '1px solid ' + theme.border,
            }}>
                <div className={css.flexRow} style={{
                    alignItems: 'center', flexGrow: 1, minWidth: 0,
                    background: theme.inputBg, border: '1px solid ' + theme.borderStrong,
                    borderRadius: theme.radiusSm, padding: '0 8px',
                }}>
                    <img src={getIconUrl('search.svg')} style={{ width: '14px', height: '14px', opacity: 0.5, flexShrink: 0 }} />
                    <input value={this.filter}
                        onInput={(e: any) => { this.filter = e.currentTarget.value; this.setState({}) }}
                        placeholder={i18n.gitStatusFilterPlaceholder}
                        style={{
                            border: 'none', outline: 'none', flexGrow: 1, minWidth: 0,
                            padding: '4px 6px', fontSize: '12px', background: 'transparent', color: theme.text,
                        }} />
                    {this.filter !== '' && (
                        <a href="javascript:;" onClick={() => { this.filter = ''; this.setState({}) }}
                            style={{ opacity: 0.5, flexShrink: 0 }}>
                            <img src={getIconUrl('x.svg')} style={{ width: '12px', height: '12px' }} />
                        </a>
                    )}
                </div>
                <a href="javascript:;" onClick={() => { this.onlyChanged = !this.onlyChanged; this.setState({}) }}
                    style={toggleStyle(this.onlyChanged)}>{i18n.gitStatusOnlyChanged}</a>
            </div>
            <div style={{ flexGrow: 1, overflow: 'auto', padding: '8px' }}>
                {this.loading ? (
                    <div style={{ fontSize: '12px', color: theme.textMuted }}>{i18n.gitStatusLoading}</div>
                ) : this.error != null ? (
                    <div style={{ fontSize: '12px', color: theme.danger, wordBreak: 'break-all' }}>{this.error}</div>
                ) : total === 0 ? (
                    <div style={{ fontSize: '12px', color: theme.textMuted }}>{i18n.gitStatusNoRepos}</div>
                ) : visible.length === 0 ? (
                    <div style={{ fontSize: '12px', color: theme.textMuted }}>{i18n.gitStatusFilterEmpty}</div>
                ) : visible.map(t1 => this.renderRepo(t1))}
            </div>
            <div style={{
                flexShrink: 0, padding: '5px 10px', fontSize: '11px', color: theme.textFaint,
                background: theme.cardBg, borderTop: '1px solid ' + theme.border,
            }}>{i18n.gitLegend}</div>
        </div>
    }
}
