import * as React from 'preact'
import { JsxClassComponent, css } from 'partic2/pComponentUi/domui'
import { getPersistentRegistered, importRemoteModule, ServerHostWorker1RpcName } from 'partic2/pxprpcClient/registry'
import { Singleton } from 'partic2/CodeRunner/jsutils2'
import { getIconUrl } from 'partic2/pxseedMedia1/index1'
import { i18n } from './i18n'
import { theme, btnIcon, ghostBtnStyle, iconBtnStyle, primaryBtnStyle, secondaryBtnStyle, textInputStyle } from './theme'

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

type ScopeRepoConfig = import('../registry').ScopeRepoConfig
type RepoHostProbeResult = import('../registry').RepoHostProbeResult

// ---------------------------------------------------------------------------
// PackageDatabases repository scope management
// ---------------------------------------------------------------------------
//Edits the repository url templates of each scope, the order of the list is the
//priority used when a package is resolved.
export class ReposManagerWindow extends JsxClassComponent {
    loading = true
    error: string | null = null
    scopes: ScopeRepoConfig[] = []
    //Draft repository list of each scope, saved to the server by the save action.
    drafts: Record<string, string[]> = {}
    //Last probe result of each scope, keyed by repository url template.
    probes: Record<string, Record<string, RepoHostProbeResult>> = {}
    busyScope: string | null = null
    busyKind: 'save' | 'optimize' | null = null
    notice: { scope: string | null, text: string, kind: 'success' | 'error' } | null = null
    newScope = ''
    componentDidMount() {
        this.reload()
    }
    async reload() {
        this.loading = true
        this.error = null
        this.notice = null
        this.setState({})
        try {
            let pm2Registry = await remoteModule.pm2Registry.get()
            let scopes = await pm2Registry.listRepoScopes()
            this.scopes = scopes
            this.drafts = {}
            this.probes = {}
            for (let t1 of scopes) this.drafts[t1.scope] = t1.repos.slice()
            this.loading = false
            this.setState({})
        } catch (err: any) {
            this.loading = false
            this.error = err?.message ?? String(err)
            this.setState({})
        }
    }
    setRepo(scope: string, idx: number, value: string) {
        let draft = this.drafts[scope]
        if (draft == undefined) return
        draft[idx] = value
        this.setState({})
    }
    addRepo(scope: string) {
        let draft = this.drafts[scope]
        if (draft == undefined) return
        draft.push('')
        this.setState({})
    }
    removeRepo(scope: string, idx: number) {
        let draft = this.drafts[scope]
        if (draft == undefined) return
        draft.splice(idx, 1)
        this.setState({})
    }
    moveRepo(scope: string, idx: number, delta: number) {
        let draft = this.drafts[scope]
        if (draft == undefined) return
        let target = idx + delta
        if (target < 0 || target >= draft.length) return
        let tmp = draft[idx]
        draft[idx] = draft[target]
        draft[target] = tmp
        this.setState({})
    }
    addScope() {
        let name = this.newScope.trim()
        if (name === '' || this.drafts[name] != undefined) {
            if (name !== '') this.notice = { scope: null, text: i18n.reposScopeExists, kind: 'error' }
            this.setState({})
            return
        }
        this.scopes = this.scopes.concat([{ scope: name, repos: [] }])
            .sort((a, b) => a.scope < b.scope ? -1 : (a.scope > b.scope ? 1 : 0))
        this.drafts[name] = []
        this.newScope = ''
        this.notice = null
        this.setState({})
    }
    async save(scope: string) {
        if (this.busyScope != null) return
        this.busyScope = scope
        this.busyKind = 'save'
        this.notice = null
        this.setState({})
        try {
            let pm2Registry = await remoteModule.pm2Registry.get()
            let scopes = await pm2Registry.setScopeRepos(scope, this.drafts[scope] ?? [])
            this.scopes = scopes
            let stored = scopes.find(t1 => t1.scope === scope)
            this.drafts[scope] = stored != undefined ? stored.repos.slice() : []
            delete this.probes[scope]
            this.notice = { scope, text: i18n.reposSaved, kind: 'success' }
        } catch (err: any) {
            this.notice = { scope, text: err?.message ?? String(err), kind: 'error' }
        } finally {
            this.busyScope = null
            this.busyKind = null
            this.setState({})
        }
    }
    //Test each distinct repository host, then persist the repositories ordered by
    //reachable latency.
    async optimize(scope: string) {
        if (this.busyScope != null) return
        this.busyScope = scope
        this.busyKind = 'optimize'
        this.notice = null
        this.setState({})
        try {
            let pm2Registry = await remoteModule.pm2Registry.get()
            let result = await pm2Registry.optimizeScopeRepoOrder(scope, this.drafts[scope] ?? [])
            let probeMap: Record<string, RepoHostProbeResult> = {}
            for (let t1 of result.probes) probeMap[t1.template] = t1
            this.probes[scope] = probeMap
            this.drafts[scope] = result.suggested.slice()
            this.scopes = await pm2Registry.listRepoScopes()
            this.notice = { scope, text: i18n.reposOptimized, kind: 'success' }
        } catch (err: any) {
            this.notice = { scope, text: err?.message ?? String(err), kind: 'error' }
        } finally {
            this.busyScope = null
            this.busyKind = null
            this.setState({})
        }
    }
    private probeLabel(probe: RepoHostProbeResult | undefined) {
        if (probe == undefined) return ''
        if (!probe.ok) return probe.error === 'invalid-repository-url' ? i18n.reposProbeInvalid : i18n.reposProbeFailed
        return probe.latencyMs != undefined ? probe.latencyMs + ' ms' : i18n.reposProbeOk
    }
    private renderRepo(scope: string, repo: string, idx: number, busy: boolean, count: number) {
        let probe = this.probes[scope]?.[repo]
        let smallIconBtn = { ...iconBtnStyle, width: '26px', height: '26px', padding: '3px' }
        return <div key={idx} className={css.flexRow} style={{ alignItems: 'center', gap: '5px', marginTop: '5px' }}>
            <span style={{
                width: '18px', flexShrink: 0, fontSize: '11px', textAlign: 'right',
                color: theme.textFaint,
            }}>{idx + 1}</span>
            <input value={repo} disabled={busy}
                onInput={(e: any) => this.setRepo(scope, idx, e.currentTarget.value)}
                placeholder={i18n.reposRepoPlaceholder}
                style={{ ...textInputStyle, width: 'auto', flexGrow: 1, minWidth: 0 } as any} />
            <span title={probe?.error ?? ''} style={{
                width: '68px', flexShrink: 0, fontSize: '11px', whiteSpace: 'nowrap',
                overflow: 'hidden', textOverflow: 'ellipsis',
                color: probe == undefined ? theme.textFaint : (probe.ok ? theme.success : theme.danger),
            }}>{this.probeLabel(probe)}</span>
            <button style={smallIconBtn} title={i18n.reposMoveUp}
                disabled={busy || idx === 0} onClick={() => this.moveRepo(scope, idx, -1)}>
                <img src={getIconUrl('arrow-up.svg')} style={btnIcon} />
            </button>
            <button style={smallIconBtn} title={i18n.reposMoveDown}
                disabled={busy || idx >= count - 1} onClick={() => this.moveRepo(scope, idx, 1)}>
                <img src={getIconUrl('arrow-down.svg')} style={btnIcon} />
            </button>
            <button style={{ ...smallIconBtn, color: theme.danger }} title={i18n.reposRemove}
                disabled={busy} onClick={() => this.removeRepo(scope, idx)}>
                <img src={getIconUrl('x.svg')} style={btnIcon} />
            </button>
        </div>
    }
    private renderScope(cfg: ScopeRepoConfig) {
        let scope = cfg.scope
        let draft = this.drafts[scope] ?? []
        let busy = this.busyScope === scope
        let optimizing = busy && this.busyKind === 'optimize'
        let notice = this.notice?.scope === scope ? this.notice : null
        return <div key={scope} style={{
            marginBottom: '10px', border: '1px solid ' + theme.border,
            borderRadius: theme.radius, background: theme.cardBg, overflow: 'hidden',
            boxShadow: theme.shadow,
        }}>
            <div className={css.flexRow} style={{
                alignItems: 'center', gap: '8px', padding: '8px 10px',
                borderBottom: '1px solid ' + theme.border,
            }}>
                <img src={getIconUrl('git-branch.svg')} style={{ width: '14px', height: '14px', opacity: 0.7, flexShrink: 0 }} />
                <div style={{
                    fontSize: '13px', fontWeight: 600, flexGrow: 1, minWidth: 0,
                    overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
                }}>{scope}</div>
                <span style={{ fontSize: '11px', color: theme.textFaint, flexShrink: 0 }}>
                    {draft.length} {i18n.reposCount}
                </span>
                <button style={secondaryBtnStyle} disabled={busy} onClick={() => this.optimize(scope)}>
                    <img src={getIconUrl('activity.svg')} style={btnIcon} />
                    {optimizing ? i18n.reposOptimizing : i18n.reposOptimize}
                </button>
                <button style={primaryBtnStyle} disabled={busy} onClick={() => this.save(scope)}>
                    <img src={getIconUrl('save.svg')} style={btnIcon} />{i18n.reposSave}
                </button>
            </div>
            <div style={{ padding: '6px 10px 10px' }}>
                {draft.length === 0 ? (
                    <div style={{ fontSize: '12px', color: theme.textMuted, padding: '6px 0' }}>{i18n.reposEmpty}</div>
                ) : draft.map((t1, idx) => this.renderRepo(scope, t1, idx, busy, draft.length))}
                <button style={{ ...ghostBtnStyle, marginTop: '6px' }} disabled={busy}
                    onClick={() => this.addRepo(scope)}>
                    <img src={getIconUrl('plus.svg')} style={btnIcon} />{i18n.reposAddRepo}
                </button>
                {notice != null && (
                    <div style={{
                        fontSize: '11px', marginTop: '6px', wordBreak: 'break-all',
                        color: notice.kind === 'error' ? theme.danger : theme.success,
                    }}>{notice.text}</div>
                )}
            </div>
        </div>
    }
    jsx() {
        let busy = this.busyScope != null
        return <div className={css.flexColumn} style={{
            height: '100%', minWidth: '560px', minHeight: '360px', background: theme.pageBg,
        }}>
            <div style={{ flexShrink: 0, padding: '8px 10px', background: theme.cardBg, borderBottom: '1px solid ' + theme.border }}>
                <div className={css.flexRow} style={{ alignItems: 'center', gap: '8px' }}>
                    <div style={{ fontSize: '13px', fontWeight: 600, flexGrow: 1 }}>{i18n.reposManagerTitle}</div>
                    <button style={ghostBtnStyle} disabled={this.loading || busy} onClick={() => this.reload()}>
                        <img src={getIconUrl('refresh-cw.svg')} style={btnIcon} />{i18n.reposRefresh}
                    </button>
                </div>
                <div style={{ fontSize: '11px', color: theme.textMuted, lineHeight: '1.5', marginTop: '2px' }}>
                    {i18n.reposHint}
                </div>
            </div>
            <div className={css.flexRow} style={{
                flexShrink: 0, alignItems: 'center', gap: '6px', padding: '8px 10px',
                background: theme.cardBg, borderBottom: '1px solid ' + theme.border,
            }}>
                <input value={this.newScope} disabled={busy}
                    onInput={(e: any) => { this.newScope = e.currentTarget.value; this.setState({}) }}
                    placeholder={i18n.reposScopePlaceholder}
                    style={{ ...textInputStyle, maxWidth: '240px' } as any} />
                <button style={secondaryBtnStyle} disabled={busy} onClick={() => this.addScope()}>
                    <img src={getIconUrl('plus.svg')} style={btnIcon} />{i18n.reposAddScope}
                </button>
                <span style={{ flexGrow: 1 }} />
                {this.notice != null && this.notice.scope == null && (
                    <span style={{ fontSize: '11px', color: theme.danger }}>{this.notice.text}</span>
                )}
            </div>
            <div style={{ flexGrow: 1, overflow: 'auto', padding: '8px' }}>
                {this.loading ? (
                    <div style={{ fontSize: '12px', color: theme.textMuted }}>{i18n.reposLoading}</div>
                ) : this.error != null ? (
                    <div style={{ fontSize: '12px', color: theme.danger, wordBreak: 'break-all' }}>{this.error}</div>
                ) : this.scopes.length === 0 ? (
                    <div style={{ fontSize: '12px', color: theme.textMuted }}>{i18n.reposNoScopes}</div>
                ) : this.scopes.map(t1 => this.renderScope(t1))}
            </div>
        </div>
    }
}
