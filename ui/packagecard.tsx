import * as React from 'preact'
import { css } from 'partic2/pComponentUi/domui'
import { requirejs } from 'partic2/jsutils1/base'
import { getResourceManager } from 'partic2/jsutils1/webutils'
import { getIconUrl } from 'partic2/pxseedMedia1/index1'
import type * as registryModType from 'partic2/packageManager/registry'
import type { PxseedConfig } from 'pxseedBuildScript/buildlib'
import { i18n } from './i18n'
import { theme, btnIcon, compactIconBtnStyle, btnStyle } from './theme'

//Local copies of the values webui.tsx keeps module scoped, so this module does
//not import webui.tsx (a circular import would deadlock the AMD loader).
//This file lives in the same directory, so resource urls resolve identically.
let __name__ = requirejs.getLocalRequireModule(require)
let resourceManager = getResourceManager(__name__)
const registryModuleName = 'partic2/packageManager/registry'

// ---------------------------------------------------------------------------
// Package card
// ---------------------------------------------------------------------------
export interface PackageCardProps {
    pkg: PxseedConfig
    onLaunch: () => void
    onUpgrade: () => void
    onUninstall: () => void
}

export class PackageCard extends React.Component<PackageCardProps & { compact?: boolean }, { hover: boolean }> {
    constructor(props: PackageCardProps & { compact?: boolean }, ctx: any) {
        super(props, ctx)
        this.setState({ hover: false })
    }
    get pmopt(): registryModType.PackageManagerConfig | undefined {
        return this.props.pkg.extra?.[registryModuleName]
    }
    hasWebui(): boolean {
        return this.pmopt?.webui != undefined
    }
    iconUrl(): string {
        let icon = this.pmopt?.webui?.icon
        if (icon == undefined || icon == '') {
            return getIconUrl('package.svg')
        }
        return resourceManager.getUrl(icon)
    }
    label(): string {
        return this.pmopt?.webui?.label ?? this.props.pkg.name
    }
    render() {
        let pkg = this.props.pkg
        let hasWebui = this.hasWebui()
        let desc = pkg.description ?? ''
        if (this.props.compact) {
            return (
                <div style={{
                    background: theme.cardBg,
                    border: '1px solid ' + theme.border,
                    borderRadius: theme.radius,
                    padding: '8px 10px',
                    margin: '4px 0',
                    width: '100%',
                    boxSizing: 'border-box',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '10px',
                    boxShadow: theme.shadow,
                }}>
                    <div style={{
                        width: '34px', height: '34px', borderRadius: theme.radiusSm,
                        background: theme.primarySoft, display: 'flex', alignItems: 'center', justifyContent: 'center',
                        flexShrink: 0,
                    }}>
                        <img src={this.iconUrl()} style={{ width: '20px', height: '20px' }} />
                    </div>
                    <div style={{ flexGrow: 1, minWidth: 0 }}>
                        <div style={{
                            fontWeight: 600, fontSize: '13px', color: theme.text,
                            overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
                        }}>{this.label()}</div>
                        <div style={{
                            fontSize: '10px', color: theme.textFaint,
                            overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
                        }}>{pkg.name}</div>
                        {desc != '' && (
                            <div style={{
                                fontSize: '11px', color: theme.textMuted,
                                overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
                            }}>{desc}</div>
                        )}
                    </div>
                    <div className={css.flexRow} style={{ gap: '4px', flexShrink: 0 }}>
                        {hasWebui && (
                            <button onClick={() => this.props.onLaunch()} title={i18n.launch}
                                style={compactIconBtnStyle(theme.primary, 'transparent')}>
                                <img src={getIconUrl('play.svg')} style={{ width: '15px', height: '15px', filter: 'brightness(0) invert(1)' }} />
                            </button>
                        )}
                        <button onClick={() => this.props.onUpgrade()} title={i18n.upgrade}
                            style={compactIconBtnStyle('#fff', theme.border)}>
                            <img src={getIconUrl('refresh-cw.svg')} style={{ width: '15px', height: '15px' }} />
                        </button>
                        <button onClick={() => this.props.onUninstall()} title={i18n.uninstall}
                            style={compactIconBtnStyle('#fff', theme.border)}>
                            <img src={getIconUrl('trash-2.svg')} style={{ width: '15px', height: '15px' }} />
                        </button>
                    </div>
                </div>
            )
        }
        return (
            <div
                className={css.simpleCard}
                style={{
                    background: theme.cardBg,
                    border: '1px solid ' + theme.border,
                    borderRadius: theme.radius,
                    padding: '14px',
                    margin: '6px',
                    width: '240px',
                    minHeight: '150px',
                    display: 'flex',
                    flexDirection: 'column',
                    boxShadow: this.state.hover ? theme.shadowHover : theme.shadow,
                    transition: 'box-shadow 0.15s ease, transform 0.15s ease',
                    transform: this.state.hover ? 'translateY(-2px)' : 'none',
                    cursor: 'default',
                }}
                onPointerEnter={() => this.setState({ hover: true })}
                onPointerLeave={() => this.setState({ hover: false })}
            >
                {/* Header: icon + label */}
                <div className={css.flexRow} style={{ alignItems: 'flex-start', gap: '10px', marginBottom: '8px' }}>
                    <div style={{
                        width: '44px', height: '44px', borderRadius: theme.radiusSm,
                        background: theme.primarySoft, display: 'flex', alignItems: 'center', justifyContent: 'center',
                        flexShrink: 0,
                    }}>
                        <img src={this.iconUrl()} style={{ width: '28px', height: '28px' }} />
                    </div>
                    <div style={{ flexGrow: 1, minWidth: 0 }}>
                        <div style={{
                            fontWeight: 600, fontSize: '14px', color: theme.text,
                            wordBreak: 'break-all', lineHeight: '1.3',
                        }}>{this.label()}</div>
                        <div style={{ fontSize: '11px', color: theme.textFaint, wordBreak: 'break-all', marginTop: '2px' }}>{pkg.name}</div>
                    </div>
                </div>

                {/* Description */}
                {desc != '' && (
                    <div style={{
                        fontSize: '12px', color: theme.textMuted, lineHeight: '1.4',
                        marginBottom: '10px', overflow: 'hidden',
                        display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical',
                    }}>{desc}</div>
                )}

                {/* Tags */}
                <div className={css.flexRow} style={{ flexWrap: 'wrap', gap: '4px', marginBottom: '10px' }}>
                    {hasWebui && (
                        <span style={{
                            fontSize: '10px', padding: '2px 6px', borderRadius: '10px',
                            background: theme.primarySoft, color: theme.primary, fontWeight: 600,
                        }}>WebUI</span>
                    )}
                </div>

                {/* Actions */}
                <div className={css.flexRow} style={{ marginTop: 'auto', gap: '6px' }}>
                    {hasWebui && (
                        <button
                            onClick={() => this.props.onLaunch()}
                            style={btnStyle(theme.primary, '#fff', theme.primaryHover, true)}
                            title={i18n.launch}
                        >
                            <img src={getIconUrl('play.svg')} style={btnIcon} />
                            <span>{i18n.launch}</span>
                        </button>
                    )}
                    <button
                        onClick={() => this.props.onUpgrade()}
                        style={btnStyle('#fff', theme.primary, theme.primarySoft)}
                        title={i18n.upgrade}
                    >
                        <img src={getIconUrl('refresh-cw.svg')} style={btnIcon} />
                    </button>
                    <button
                        onClick={() => this.props.onUninstall()}
                        style={btnStyle('#fff', theme.danger, theme.dangerSoft)}
                        title={i18n.uninstall}
                    >
                        <img src={getIconUrl('trash-2.svg')} style={btnIcon} />
                    </button>
                </div>
            </div>
        )
    }
}
