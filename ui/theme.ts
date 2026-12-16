import * as React from 'preact'

// ---------------------------------------------------------------------------
// Theme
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
    primaryHover: '#1d4ed8',
    primarySoft: '#dbeafe',
    danger: '#dc2626',
    dangerSoft: '#fee2e2',
    success: '#16a34a',
    successSoft: '#dcfce7',
    warning: '#d97706',
    warningSoft: '#fef3c7',
    hoverBg: '#f8fafc',
    inputBg: '#ffffff',
    radius: '10px',
    radiusSm: '6px',
    shadow: '0 1px 3px rgba(15,23,42,0.08), 0 1px 2px rgba(15,23,42,0.04)',
    shadowHover: '0 4px 12px rgba(15,23,42,0.12)',
}

export const btnIcon: React.CSSProperties = { width: '14px', height: '14px' }

export function compactIconBtnStyle(bg: string, border: string): React.CSSProperties {
    return {
        display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
        width: '30px', height: '30px', padding: 0,
        background: bg, border: '1px solid ' + border,
        borderRadius: theme.radiusSm, cursor: 'pointer', flexShrink: 0,
    } as any
}

export function btnStyle(bg: string, fg: string, hoverBg: string, filled: boolean = false): React.CSSProperties {
    return {
        display: 'inline-flex', alignItems: 'center', gap: '4px',
        background: bg, color: fg,
        border: filled ? 'none' : '1px solid ' + (bg === '#fff' ? theme.border : bg),
        borderRadius: theme.radiusSm, padding: '5px 10px',
        fontSize: '12px', fontWeight: 600, cursor: 'pointer',
        transition: 'background 0.15s ease',
        whiteSpace: 'nowrap',
    } as any
}

// ---- Shared style helpers ----
export const textInputStyle: React.CSSProperties = {
    width: '100%', boxSizing: 'border-box', padding: '6px 8px',
    border: '1px solid ' + theme.borderStrong, borderRadius: theme.radiusSm,
    fontSize: '13px', outline: 'none',
} as any

export const formLabelStyle: React.CSSProperties = {
    fontSize: '12px', color: theme.textMuted, marginTop: '8px', marginBottom: '4px', fontWeight: 600,
}

export const toggleStyle = (active: boolean): React.CSSProperties => ({
    padding: '4px 12px', fontSize: '12px', fontWeight: 600,
    background: active ? theme.primary : 'transparent',
    color: active ? '#fff' : theme.textMuted,
    borderRadius: theme.radiusSm, border: 'none', cursor: 'pointer',
    textDecoration: 'none',
})

export const primaryBtnStyle: React.CSSProperties = {
    display: 'inline-flex', alignItems: 'center', gap: '6px',
    background: theme.primary, color: '#fff', border: 'none',
    borderRadius: theme.radiusSm, padding: '7px 14px',
    fontSize: '13px', fontWeight: 600, cursor: 'pointer',
}

export const secondaryBtnStyle: React.CSSProperties = {
    display: 'inline-flex', alignItems: 'center', gap: '6px',
    background: '#fff', color: theme.primary,
    border: '1px solid ' + theme.primary,
    borderRadius: theme.radiusSm, padding: '6px 14px',
    fontSize: '13px', fontWeight: 600, cursor: 'pointer',
}

export const ghostBtnStyle: React.CSSProperties = {
    display: 'inline-flex', alignItems: 'center', gap: '6px',
    background: 'transparent', color: theme.textMuted,
    border: '1px solid transparent',
    borderRadius: theme.radiusSm, padding: '6px 10px',
    fontSize: '12px', fontWeight: 500, cursor: 'pointer',
}

export const iconBtnStyle: React.CSSProperties = {
    display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
    background: 'transparent', border: '1px solid ' + theme.border,
    borderRadius: theme.radiusSm, padding: '6px', cursor: 'pointer',
    width: '34px', height: '34px',
}

export const menuItemStyle: React.CSSProperties = {
    display: 'flex', alignItems: 'center', gap: '8px',
    background: 'transparent', border: 'none', borderRadius: theme.radiusSm,
    padding: '9px 10px', fontSize: '13px', color: theme.text,
    cursor: 'pointer', textAlign: 'left', whiteSpace: 'nowrap',
}
