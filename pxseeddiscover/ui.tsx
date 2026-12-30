import * as React from 'preact'
import { css } from 'partic2/pComponentUi/domui'
import { getPersistentRegistered, importRemoteModule, ServerHostWorker1RpcName } from 'partic2/pxprpcClient/registry'
import { Singleton } from 'partic2/CodeRunner/jsutils2'
import { i18n } from '../ui/i18n'
import { theme, primaryBtnStyle, secondaryBtnStyle, textInputStyle } from '../ui/theme'
import { connectPxseed } from './index'
import type { PairedPeer, PxseedDiscoveredService, PxseedPublicInfo, IncomingPairingView, OutgoingPairingView } from './index'

let remoteModule = new Singleton(async () => {
    return await importRemoteModule(
        await (await getPersistentRegistered(ServerHostWorker1RpcName))!.ensureConnected(),
        'partic2/packageManager2/pxseeddiscover/index'
    ) as typeof import('./index')
})

interface PxseedDiscoverState {
    loading: boolean
    error: string | null
    notice: { text: string, kind: 'success' | 'error' } | null
    enabled: boolean
    localInfo: PxseedPublicInfo | null
    nameInput: string
    discovered: PxseedDiscoveredService[]
    incoming: IncomingPairingView[]
    outgoing: OutgoingPairingView[]
    peers: PairedPeer[]
    scanning: boolean
    busy: string | null
}

const cardStyle: React.CSSProperties = {
    background: theme.cardBg,
    border: '1px solid ' + theme.border,
    borderRadius: theme.radius,
    padding: '10px 12px',
    boxShadow: theme.shadow,
} as any

const hintStyle: React.CSSProperties = {
    fontSize: '12px',
    color: theme.textMuted,
    lineHeight: '1.45',
} as any

const monoStyle: React.CSSProperties = {
    fontFamily: 'Consolas, Menlo, monospace',
    fontSize: '12px',
    wordBreak: 'break-all',
} as any

const rowBtnStyle: React.CSSProperties = {
    ...secondaryBtnStyle,
    flexShrink: 0,
    whiteSpace: 'nowrap',
} as any

const dangerBtnStyle: React.CSSProperties = {
    ...rowBtnStyle,
    color: theme.danger,
    borderColor: theme.danger,
} as any

function statusLabel(status: string) {
    switch (status) {
        case 'pending': return i18n.pxseedDiscoverPending
        case 'approved': return i18n.pxseedDiscoverApproved
        case 'rejected': return i18n.pxseedDiscoverRejected
        case 'paired': return i18n.pxseedDiscoverPaired
        case 'requested': return i18n.pxseedDiscoverRequested
        case 'failed': return i18n.pxseedDiscoverFailed
        default: return status
    }
}

function statusColor(status: string) {
    if (status === 'paired' || status === 'approved') return theme.success
    if (status === 'rejected' || status === 'failed') return theme.danger
    return theme.warning
}

export class PxseedDiscoverWindow extends React.Component<{}, PxseedDiscoverState> {
    state: PxseedDiscoverState = {
        loading: true,
        error: null,
        notice: null,
        enabled: false,
        localInfo: null,
        nameInput: '',
        discovered: [],
        incoming: [],
        outgoing: [],
        peers: [],
        scanning: false,
        busy: null,
    }
    private timer: any = null
    private polling = false
    private mounted = false
    private nameInitialized = false

    componentDidMount() {
        this.mounted = true
        this.refreshAll()
        this.scan()
        this.timer = setInterval(() => { this.tick() }, 1500)
    }

    componentWillUnmount() {
        this.mounted = false
        if (this.timer != null) {
            clearInterval(this.timer)
            this.timer = null
        }
    }

    private applyState(patch: Partial<PxseedDiscoverState>) {
        if (this.mounted) this.setState(patch as any)
    }

    private errorText(err: any) {
        return err?.message ?? String(err)
    }

    async refreshAll() {
        try {
            let remote = await remoteModule.get()
            let [enabled, localInfo, sessions, peers] = await Promise.all([
                remote.isDiscoveryEnabled(),
                remote.getLocalPxseedInfo(),
                remote.listPairingSessions(),
                remote.listPairedPeers(),
            ])
            let patch: Partial<PxseedDiscoverState> = {
                loading: false,
                error: null,
                enabled,
                localInfo,
                incoming: sessions.incoming,
                outgoing: sessions.outgoing,
                peers,
            }
            if (!this.nameInitialized) {
                patch.nameInput = localInfo.name
                this.nameInitialized = true
            }
            this.applyState(patch)
        } catch (err: any) {
            this.applyState({ loading: false, error: this.errorText(err) })
        }
    }

    async tick() {
        if (this.polling || !this.mounted) return
        this.polling = true
        try {
            let remote = await remoteModule.get()
            for (let session of this.state.outgoing) {
                if (session.status === 'requested' || session.status === 'approved') {
                    try {
                        await remote.pollOutgoingPairing(session.sessionId)
                    } catch (err) { }
                }
            }
            let [sessions, peers] = await Promise.all([
                remote.listPairingSessions(),
                remote.listPairedPeers(),
            ])
            this.applyState({
                incoming: sessions.incoming,
                outgoing: sessions.outgoing,
                peers,
            })
        } catch (err) {
            //Automatic refresh is best effort; explicit actions surface errors.
        } finally {
            this.polling = false
        }
    }

    async scan() {
        if (this.state.scanning) return
        this.applyState({ scanning: true })
        try {
            let remote = await remoteModule.get()
            let discovered = await remote.discoverPxseedServices({ waitSecond: 1.5 })
            this.applyState({ discovered, scanning: false })
        } catch (err: any) {
            this.applyState({
                scanning: false,
                notice: { text: i18n.pxseedDiscoverScanFailed + ': ' + this.errorText(err), kind: 'error' },
            })
        }
    }

    async toggleDiscovery() {
        if (this.state.busy != null) return
        this.applyState({ busy: 'toggle', notice: null })
        try {
            let remote = await remoteModule.get()
            let enabled = await remote.setDiscoveryEnabled(!this.state.enabled)
            await this.refreshAll()
            this.applyState({
                busy: null,
                notice: {
                    text: enabled ? i18n.pxseedDiscoverEnabledNotice : i18n.pxseedDiscoverDisabledNotice,
                    kind: 'success',
                },
            })
        } catch (err: any) {
            this.applyState({
                busy: null,
                notice: { text: i18n.pxseedDiscoverActionFailed + ': ' + this.errorText(err), kind: 'error' },
            })
        }
    }

    async saveName() {
        if (this.state.busy != null) return
        this.applyState({ busy: 'name', notice: null })
        try {
            let remote = await remoteModule.get()
            await remote.setPxseedDisplayName(this.state.nameInput)
            await this.refreshAll()
            this.applyState({
                busy: null,
                notice: { text: i18n.pxseedDiscoverNameSaved, kind: 'success' },
            })
        } catch (err: any) {
            this.applyState({
                busy: null,
                notice: { text: i18n.pxseedDiscoverActionFailed + ': ' + this.errorText(err), kind: 'error' },
            })
        }
    }

    async pairWith(service: PxseedDiscoveredService) {
        if (this.state.busy != null) return
        this.applyState({ busy: 'pair:' + service.serverId, notice: null })
        try {
            let remote = await remoteModule.get()
            let loc: any = (globalThis as any).location
            let originHint = loc != null && typeof loc.origin === 'string' ? loc.origin : undefined
            await remote.requestPairing(service, { originHint })
            await this.refreshAll()
            this.applyState({
                busy: null,
                notice: { text: i18n.pxseedDiscoverPairRequestSent, kind: 'success' },
            })
        } catch (err: any) {
            this.applyState({
                busy: null,
                notice: { text: i18n.pxseedDiscoverActionFailed + ': ' + this.errorText(err), kind: 'error' },
            })
        }
    }

    async approve(sessionId: string) {
        if (this.state.busy != null) return
        this.applyState({ busy: 'approve:' + sessionId, notice: null })
        try {
            let remote = await remoteModule.get()
            await remote.approveIncomingPairing(sessionId)
            await this.refreshAll()
            this.applyState({
                busy: null,
                notice: { text: i18n.pxseedDiscoverApprovedNotice, kind: 'success' },
            })
        } catch (err: any) {
            this.applyState({
                busy: null,
                notice: { text: i18n.pxseedDiscoverActionFailed + ': ' + this.errorText(err), kind: 'error' },
            })
        }
    }

    async reject(sessionId: string) {
        if (this.state.busy != null) return
        this.applyState({ busy: 'reject:' + sessionId, notice: null })
        try {
            let remote = await remoteModule.get()
            await remote.rejectIncomingPairing(sessionId)
            await this.refreshAll()
            this.applyState({
                busy: null,
                notice: { text: i18n.pxseedDiscoverRejectedNotice, kind: 'success' },
            })
        } catch (err: any) {
            this.applyState({
                busy: null,
                notice: { text: i18n.pxseedDiscoverActionFailed + ': ' + this.errorText(err), kind: 'error' },
            })
        }
    }

    async removePeer(serverId: string) {
        if (this.state.busy != null) return
        this.applyState({ busy: 'remove:' + serverId, notice: null })
        try {
            let remote = await remoteModule.get()
            await remote.removePairedPeer(serverId)
            await this.refreshAll()
            this.applyState({
                busy: null,
                notice: { text: i18n.pxseedDiscoverPeerRemoved, kind: 'success' },
            })
        } catch (err: any) {
            this.applyState({
                busy: null,
                notice: { text: i18n.pxseedDiscoverActionFailed + ': ' + this.errorText(err), kind: 'error' },
            })
        }
    }

    private targetFromHint(peer: PairedPeer): any {
        let hint = peer.serviceUrlHint
        if (hint == null && peer.originHint != null) {
            hint = peer.originHint.replace(/\/+$/, '') + peer.pxseedBase + '/api/partic2/packageManager2/pxseeddiscover'
        }
        if (hint == null) return null
        try {
            let url = new URL(hint)
            let port = url.port === '' ? (url.protocol === 'https:' ? 443 : 80) : Number(url.port)
            let suffix = '/api/partic2/packageManager2/pxseeddiscover'
            let base = url.pathname.endsWith(suffix) ? url.pathname.substring(0, url.pathname.length - suffix.length) : peer.pxseedBase
            if (base === '') base = ''
            return { host: url.hostname, port, pxseedBase: base }
        } catch (err) {
            return null
        }
    }

    async connectPeer(peer: PairedPeer) {
        if (this.state.busy != null) return
        this.applyState({ busy: 'connect:' + peer.serverId, notice: null })
        try {
            let target: any = this.state.discovered.find((t1) => t1.serverId === peer.serverId)
            if (target == null) {
                let remote = await remoteModule.get()
                let discovered = await remote.discoverPxseedServices({ waitSecond: 1 })
                this.applyState({ discovered })
                target = discovered.find((t1) => t1.serverId === peer.serverId)
            }
            if (target == null) target = this.targetFromHint(peer)
            if (target == null) throw new Error(i18n.pxseedDiscoverPeerNotReachable)
            let conn = await connectPxseed(target, peer.pxprpcKey)
            let running = conn.client?.baseClient?.isRunning?.() === true
            await conn.close()
            if (!running) throw new Error(i18n.pxseedDiscoverConnectFailed)
            this.applyState({
                busy: null,
                notice: { text: i18n.pxseedDiscoverConnectOk, kind: 'success' },
            })
        } catch (err: any) {
            this.applyState({
                busy: null,
                notice: { text: i18n.pxseedDiscoverActionFailed + ': ' + this.errorText(err), kind: 'error' },
            })
        }
    }

    render() {
        let s = this.state
        return <div className={css.flexColumn} style={{
            height: '100%', minWidth: '520px', minHeight: '420px', boxSizing: 'border-box',
            padding: '12px', gap: '12px', overflow: 'auto', background: theme.pageBg,
            color: theme.text, fontSize: '13px',
        }}>
            {s.error != null && <div style={{
                background: theme.dangerSoft, color: theme.danger, border: '1px solid ' + theme.danger,
                borderRadius: theme.radiusSm, padding: '8px 10px',
            }}>{i18n.error}: {s.error}</div>}
            {s.notice != null && <div style={{
                background: s.notice.kind === 'error' ? theme.dangerSoft : theme.successSoft,
                color: s.notice.kind === 'error' ? theme.danger : theme.success,
                border: '1px solid ' + (s.notice.kind === 'error' ? theme.danger : theme.success),
                borderRadius: theme.radiusSm, padding: '8px 10px',
            }}>{s.notice.text}</div>}

            <div style={cardStyle}>
                <div className={css.flexRow} style={{ alignItems: 'center', gap: '10px' }}>
                    <div style={{ fontWeight: 700, fontSize: '14px' }}>{i18n.pxseedDiscoverTitle}</div>
                    <span style={{ flexGrow: 1 }} />
                    <span style={{ fontSize: '12px', fontWeight: 600, color: s.enabled ? theme.success : theme.textMuted }}>
                        {s.enabled ? i18n.pxseedDiscoverOn : i18n.pxseedDiscoverOff}
                    </span>
                    <button style={s.enabled ? secondaryBtnStyle : primaryBtnStyle}
                        disabled={s.busy != null || s.loading} onClick={() => this.toggleDiscovery()}>
                        {s.busy === 'toggle' ? i18n.pxseedDiscoverWorking : (s.enabled ? i18n.pxseedDiscoverDisable : i18n.pxseedDiscoverEnable)}
                    </button>
                </div>
                <div style={{ ...hintStyle, marginTop: '6px' }}>
                    {s.enabled ? i18n.pxseedDiscoverEnabledHint : i18n.pxseedDiscoverDisabledHint}
                </div>
                {s.localInfo != null && <div style={{ marginTop: '8px', display: 'flex', flexDirection: 'column', gap: '4px' }}>
                    <div style={{ ...hintStyle, ...monoStyle }}>serverId: {s.localInfo.serverId}</div>
                    <div className={css.flexRow} style={{ alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                        <span style={{ fontSize: '12px', color: theme.textMuted, fontWeight: 600 }}>{i18n.pxseedDiscoverName}</span>
                        <input style={{ ...textInputStyle, width: '200px' }} value={s.nameInput}
                            onChange={(ev: any) => this.setState({ nameInput: ev.target.value } as any)} />
                        <button style={secondaryBtnStyle} disabled={s.busy != null}
                            onClick={() => this.saveName()}>{i18n.pxseedDiscoverSaveName}</button>
                    </div>
                    <div style={{ ...hintStyle, ...monoStyle }}>{i18n.pxseedDiscoverServicePath}: {s.localInfo.servicePath}</div>
                </div>}
            </div>

            <div style={cardStyle}>
                <div className={css.flexRow} style={{ alignItems: 'center', gap: '10px' }}>
                    <div style={{ fontWeight: 700 }}>{i18n.pxseedDiscoverServers}</div>
                    <span style={{ flexGrow: 1 }} />
                    <button style={secondaryBtnStyle} disabled={s.scanning}
                        onClick={() => this.scan()}>{s.scanning ? i18n.pxseedDiscoverScanning : i18n.pxseedDiscoverScan}</button>
                </div>
                <div style={{ marginTop: '8px', display: 'flex', flexDirection: 'column', gap: '6px' }}>
                    {s.discovered.length === 0 ? <div style={hintStyle}>{i18n.pxseedDiscoverNoServers}</div> :
                        s.discovered.map((service) => (
                            <div key={service.serverId + '|' + service.serviceUrl}
                                className={css.flexRow} style={{
                                    alignItems: 'center', gap: '8px', padding: '6px 8px',
                                    border: '1px solid ' + theme.border, borderRadius: theme.radiusSm,
                                }}>
                                <div style={{ flexGrow: 1, minWidth: 0 }}>
                                    <div style={{ fontWeight: 600 }}>{service.name || service.serverId}</div>
                                    <div style={{ ...hintStyle, ...monoStyle }}>{service.origin}{service.pxseedBase} · {service.serverId}</div>
                                </div>
                                <button style={primaryBtnStyle} disabled={s.busy != null}
                                    onClick={() => this.pairWith(service)}>{i18n.pxseedDiscoverPair}</button>
                            </div>
                        ))}
                </div>
            </div>

            <div style={cardStyle}>
                <div style={{ fontWeight: 700 }}>{i18n.pxseedDiscoverIncoming}</div>
                <div style={{ marginTop: '8px', display: 'flex', flexDirection: 'column', gap: '6px' }}>
                    {s.incoming.length === 0 ? <div style={hintStyle}>{i18n.pxseedDiscoverNoIncoming}</div> :
                        s.incoming.map((req) => (
                            <div key={req.sessionId} style={{
                                padding: '6px 8px', border: '1px solid ' + theme.border, borderRadius: theme.radiusSm,
                            }}>
                                <div className={css.flexRow} style={{ alignItems: 'center', gap: '8px' }}>
                                    <div style={{ flexGrow: 1, minWidth: 0 }}>
                                        <div style={{ fontWeight: 600 }}>{req.requester.name || req.requester.serverId}</div>
                                        <div style={{ ...hintStyle, ...monoStyle }}>{req.requester.serverId} · {req.requester.pxseedBase}</div>
                                    </div>
                                    <span style={{ fontSize: '12px', fontWeight: 600, color: statusColor(req.status) }}>
                                        {statusLabel(req.status)}
                                    </span>
                                    {req.status === 'pending' && <React.Fragment>
                                        <button style={primaryBtnStyle} disabled={s.busy != null}
                                            onClick={() => this.approve(req.sessionId)}>{i18n.pxseedDiscoverApprove}</button>
                                        <button style={secondaryBtnStyle} disabled={s.busy != null}
                                            onClick={() => this.reject(req.sessionId)}>{i18n.pxseedDiscoverReject}</button>
                                    </React.Fragment>}
                                </div>
                            </div>
                        ))}
                </div>
            </div>

            <div style={cardStyle}>
                <div style={{ fontWeight: 700 }}>{i18n.pxseedDiscoverOutgoing}</div>
                <div style={{ marginTop: '8px', display: 'flex', flexDirection: 'column', gap: '6px' }}>
                    {s.outgoing.length === 0 ? <div style={hintStyle}>{i18n.pxseedDiscoverNoOutgoing}</div> :
                        s.outgoing.map((req) => (
                            <div key={req.sessionId} style={{
                                padding: '6px 8px', border: '1px solid ' + theme.border, borderRadius: theme.radiusSm,
                            }}>
                                <div className={css.flexRow} style={{ alignItems: 'center', gap: '8px' }}>
                                    <div style={{ flexGrow: 1, minWidth: 0 }}>
                                        <div style={{ fontWeight: 600 }}>{req.responder?.name || req.targetServerId || req.targetOrigin}</div>
                                        <div style={{ ...hintStyle, ...monoStyle }}>{req.targetUrl}</div>
                                        {req.error != null && <div style={{ ...hintStyle, color: theme.danger }}>{req.error}</div>}
                                    </div>
                                    <span style={{ fontSize: '12px', fontWeight: 600, color: statusColor(req.status) }}>
                                        {statusLabel(req.status)}
                                    </span>
                                </div>
                            </div>
                        ))}
                </div>
            </div>

            <div style={cardStyle}>
                <div style={{ fontWeight: 700 }}>{i18n.pxseedDiscoverPeers}</div>
                <div style={{ marginTop: '8px', display: 'flex', flexDirection: 'column', gap: '6px' }}>
                    {s.peers.length === 0 ? <div style={hintStyle}>{i18n.pxseedDiscoverNoPeers}</div> :
                        s.peers.map((peer) => (
                            <div key={peer.serverId} style={{
                                padding: '6px 8px', border: '1px solid ' + theme.border, borderRadius: theme.radiusSm,
                            }}>
                                <div className={css.flexRow} style={{ alignItems: 'center', gap: '8px' }}>
                                    <div style={{ flexGrow: 1, minWidth: 0 }}>
                                        <div style={{ fontWeight: 600 }}>{peer.name || peer.serverId}</div>
                                        <div style={{ ...hintStyle, ...monoStyle }}>{peer.originHint ?? ''}{peer.pxseedBase} · {peer.serverId}</div>
                                        <div style={{ ...hintStyle, ...monoStyle }}>
                                            {i18n.pxseedDiscoverKey}: {peer.pxprpcKey != null ? peer.pxprpcKey : i18n.pxseedDiscoverNoKey}
                                        </div>
                                    </div>
                                    <button style={rowBtnStyle} disabled={s.busy != null}
                                        onClick={() => this.connectPeer(peer)}>{i18n.pxseedDiscoverConnect}</button>
                                    <button style={dangerBtnStyle} disabled={s.busy != null}
                                        onClick={() => this.removePeer(peer.serverId)}>{i18n.pxseedDiscoverRemove}</button>
                                </div>
                            </div>
                        ))}
                </div>
            </div>
        </div>
    }
}
