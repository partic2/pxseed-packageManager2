import * as React from 'preact'
import { css } from 'partic2/pComponentUi/domui'
import { SimpleReactForm1 } from 'partic2/pComponentUi/input'
import { i18n } from './i18n'
import { formLabelStyle, textInputStyle, secondaryBtnStyle } from './theme'

//Proxy dialog fields. HTTP proxy needs username/password while websocket proxy needs key,
//so the fields below the type selector are switched when the type changes.
export class ProxySettingsFormFields extends React.Component<{
    form1: SimpleReactForm1
    initialType: string
    onTest: () => void
}, { type: string }> {
    constructor(props: { form1: SimpleReactForm1, initialType: string, onTest: () => void }) {
        super(props)
        this.state = { type: props.initialType }
    }
    render() {
        let form1 = this.props.form1
        let isWebSocket = this.state.type === 'websocket'
        return <div style={{ padding: '8px', minWidth: '380px' }}>
            <div style={formLabelStyle}>{i18n.proxyEnable}:</div>
            <select style={textInputStyle} ref={form1.getRefForInput('enabled')}>
                <option value='off'>{i18n.off}</option>
                <option value='on'>{i18n.on}</option>
            </select>
            <div style={formLabelStyle}>{i18n.proxyType}:</div>
            <select style={textInputStyle} ref={form1.getRefForInput('type')} value={this.state.type}
                onChange={(e: any) => this.setState({ type: e.currentTarget.value })}>
                <option value='http'>HTTP</option>
                <option value='websocket'>WebSocket</option>
            </select>
            <div style={formLabelStyle}>{i18n.proxyUrl}:</div>
            <div><input style={textInputStyle} ref={form1.getRefForInput('url')} type='text'
                placeholder='http://127.0.0.1:7890 / ws://127.0.0.1:2081/wsproxy' /></div>
            {/*Keep the hidden fields mounted, so switching type does not lose edited values.*/}
            <div style={{ display: isWebSocket ? 'none' : 'block' }}>
                <div style={formLabelStyle}>{i18n.proxyUsername}:</div>
                <div><input style={textInputStyle} ref={form1.getRefForInput('username')} type='text' /></div>
                <div style={formLabelStyle}>{i18n.proxyPassword}:</div>
                <div><input style={textInputStyle} ref={form1.getRefForInput('password')} type='password' /></div>
            </div>
            <div style={{ display: isWebSocket ? 'block' : 'none' }}>
                <div style={formLabelStyle}>{i18n.proxyKey}:</div>
                <div><input style={textInputStyle} ref={form1.getRefForInput('key')} type='password' /></div>
            </div>
            <div className={css.flexRow} style={{ marginTop: '10px' }}>
                <button style={secondaryBtnStyle} onClick={() => this.props.onTest()}>{i18n.testProxy}</button>
            </div>
        </div>
    }
}
