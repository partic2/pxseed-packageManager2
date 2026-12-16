import * as React from 'preact'
import { ReactRefEx, css } from 'partic2/pComponentUi/domui'
import { requirejs } from 'partic2/jsutils1/base'
import { appendFloatWindow, removeFloatWindow, WindowComponent } from 'partic2/pComponentUi/window'
import { NewWindowHandleLists } from 'partic2/pComponentUi/workspace'
import { ReactDragController } from 'partic2/pComponentUi/transform'
import { getIconUrl } from 'partic2/pxseedMedia1/index1'
import { i18n } from './i18n'
import { theme } from './theme'

//Own module name, used as the listener key (the same listener is always removed
//with this value). Kept local so this module does not import webui.tsx.
let __name__ = requirejs.getLocalRequireModule(require)

// ---------------------------------------------------------------------------
// Window management (floating window list)
// ---------------------------------------------------------------------------
interface WindowListEntry {
    title: string
    visible: boolean
    index: number
}

class WindowListIcon extends React.Component<{}, {
    hideList: boolean
    listWidth: number
    listHeight: number
    windows: WindowListEntry[]
}> {
    drag = new ReactDragController()
    constructor(props: any, ctx: any) {
        super(props, ctx)
        this.setState({ hideList: true, listWidth: 250, listHeight: 320, windows: [] })
    }
    async updateWindowList() {
        let windows: WindowListEntry[] = []
        for (let i = 0; i < NewWindowHandleLists.value.length; i++) {
            let handle = NewWindowHandleLists.value[i]
            if (handle.parentWindow == undefined) {
                windows.push({ title: handle.title ?? 'Untitle', visible: !(await handle.isHidden()), index: i })
            }
        }
        this.setState({ windows })
    }
    async toggleList() {
        if (this.drag.checkIsMovedSinceLastCheck()) return
        if (this.state.hideList) await this.updateWindowList()
        this.setState({ hideList: !this.state.hideList })
    }
    onWindowListChange = async () => { await this.updateWindowList() }
    componentDidMount() {
        this.setState({
            listWidth: Math.min(250, window.innerWidth),
            listHeight: Math.min(320, window.innerHeight - 32),
        })
        NewWindowHandleLists.onChange.setListener(__name__ + '.WindowListIcon', this.onWindowListChange)
        this.updateWindowList()
    }
    componentWillUnmount() {
        NewWindowHandleLists.onChange.deleteListener(__name__ + '.WindowListIcon')
    }
    render() {
        return <div style={{ position: 'absolute', pointerEvents: 'none' }}
            ref={this.drag.draggedRef({ left: window.innerWidth - this.state.listWidth - 10, top: window.innerHeight - this.state.listHeight - 40 })}>
            <div style={{ width: this.state.listWidth + 'px', height: this.state.listHeight + 'px', display: 'flex', flexDirection: 'column-reverse' }}>
                {this.state.hideList ? null : (
                    <div style={{
                        pointerEvents: 'auto', display: 'flex', flexDirection: 'column', gap: '4px',
                        background: theme.cardBg, border: '1px solid ' + theme.border,
                        borderRadius: theme.radius, boxShadow: theme.shadow, padding: '6px',
                        marginBottom: '8px', overflow: 'auto', maxHeight: '100%',
                    }}>
                        <div style={{ fontSize: '12px', fontWeight: 600, color: theme.textMuted, padding: '2px 6px' }}>{i18n.windowList}</div>
                        {this.state.windows.length === 0 ? (
                            <div style={{ fontSize: '12px', color: theme.textFaint, padding: '4px 6px' }}>{i18n.noWindows}</div>
                        ) : this.state.windows.map(t1 => (
                            <div className={css.flexRow} style={{
                                alignItems: 'center', gap: '6px', padding: '4px 6px',
                                borderRadius: theme.radiusSm, background: t1.visible ? theme.hoverBg : 'transparent',
                            }}>
                                <div style={{
                                    flexGrow: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis',
                                    whiteSpace: 'nowrap', fontSize: '12px', cursor: 'pointer',
                                    color: t1.visible ? theme.text : theme.textMuted,
                                }} onClick={() => NewWindowHandleLists.value[t1.index].activate()}>{t1.title}</div>
                                <img draggable={false} src={t1.visible ? getIconUrl('eye.svg') : getIconUrl('eye-off.svg')}
                                    style={{ width: '14px', height: '14px', cursor: 'pointer', opacity: t1.visible ? 1 : 0.5 }}
                                    onClick={() => {
                                        if (t1.visible) NewWindowHandleLists.value[t1.index].hide()
                                        else NewWindowHandleLists.value[t1.index].activate()
                                    }} />
                            </div>
                        ))}
                    </div>
                )}
            </div>
            <div className={css.flexRow}>
                <div style={{ flexGrow: 1 }} />
                <div draggable={false} style={{
                    pointerEvents: 'auto', touchAction: 'none', width: '40px', height: '40px',
                    borderRadius: '50%', background: theme.primary, display: 'flex',
                    alignItems: 'center', justifyContent: 'center',
                    boxShadow: theme.shadow, margin: '0 8px 8px 0', cursor: 'pointer',
                }} {...this.drag.trigger} onPointerUp={() => this.toggleList()}>
                    <img draggable={false} src={getIconUrl('layers.svg')}
                        style={{ width: '20px', height: '20px', filter: 'brightness(0) invert(1)', touchAction: 'none' }} />
                </div>
            </div>
        </div>
    }
}

export let floatTaskListView = {
    ref: new ReactRefEx() as ReactRefEx<WindowComponent> | null,
    component: null as React.VNode | null,
    windowListIconRef: new ReactRefEx<WindowListIcon>(),
    setHideList(hide: boolean) {
        this.windowListIconRef.current?.setState({ hideList: hide })
    }
}

export function enableFloatTaskListView() {
    if (floatTaskListView.component != null) return
    floatTaskListView.component = <WindowComponent keepTop={true} ref={floatTaskListView.ref} borderless={true} initialLayout={{ left: 0, top: 0, width: 0, height: 0 }}>
        <WindowListIcon ref={floatTaskListView.windowListIconRef} />
    </WindowComponent>
    appendFloatWindow(floatTaskListView.component)
}

export function disableFloatTaskListView() {
    if (floatTaskListView.component != null) {
        removeFloatWindow(floatTaskListView.component)
    }
    floatTaskListView.ref = null
    floatTaskListView.component = null
}
