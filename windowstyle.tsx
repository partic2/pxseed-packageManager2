
import * as React from 'preact'
import { css as cssBase } from 'partic2/pComponentUi/domui';
import { css as windowCss, WindowGroup } from 'partic2/pComponentUi/window';
import { WorkspaceWindowComponent } from 'partic2/pComponentUi/workspace'
import { getIconUrl } from 'partic2/pxseedMedia1/index1'
import { requirejs } from 'partic2/jsutils1/base';
import { DynamicPageCSSManager } from 'partic2/jsutils1/webutils';

let __name__=requirejs.getLocalRequireModule(require);
let cssPrefix=__name__.replace(/\//g,'-');

export let css={
    window:cssPrefix+'-window',
    titleBar:cssPrefix+'-titleBar',
    titleText:cssPrefix+'-titleText',
    titleControls:cssPrefix+'-titleControls',
    ctrlButton:cssPrefix+'-ctrlButton',
    ctrlButtonClose:cssPrefix+'-ctrlButtonClose',
    content:cssPrefix+'-content',
    resizeHandle:cssPrefix+'-resizeHandle',
}

let titleFontStack='-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,"PingFang SC","Microsoft YaHei",sans-serif';

if(globalThis.document!=undefined){
    //Outer frame: rounded corner, subtle border, drop shadow.
    DynamicPageCSSManager.PutCss('.'+css.window,[
        'background-color:#ffffff',
        'border:1px solid rgba(0,0,0,0.10)',
        'border-radius:8px',
        'box-shadow:0 12px 32px rgba(0,0,0,0.16),0 2px 6px rgba(0,0,0,0.08)',
        'overflow:hidden'
    ]);
    //Title bar.
    DynamicPageCSSManager.PutCss('.'+css.titleBar,[
        'height:36px','flex-shrink:0','box-sizing:border-box',
        'background:linear-gradient(to bottom,#fbfbfc,#f3f4f6)',
        'border-bottom:1px solid rgba(0,0,0,0.08)',
        'user-select:none'
    ]);
    DynamicPageCSSManager.PutCss('.'+css.titleText,[
        'flex:1 1 auto','min-width:0','padding:0 12px','box-sizing:border-box',
        'display:flex','align-items:center',
        'font-family:'+titleFontStack,
        'font-size:13px','font-weight:600','color:#1f2937',
        'white-space:nowrap','overflow:hidden','text-overflow:ellipsis',
        'cursor:move','user-select:none','touch-action:none'
    ]);
    DynamicPageCSSManager.PutCss('.'+css.titleControls,[
        'display:flex','flex-direction:row','align-items:center',
        'padding-right:6px','flex-shrink:0'
    ]);
    //Caption buttons(minimize / maximize / custom).
    DynamicPageCSSManager.PutCss('.'+css.ctrlButton,[
        'width:28px','height:28px','margin:0 1px','box-sizing:border-box',
        'display:inline-flex','align-items:center','justify-content:center',
        'border-radius:6px','color:#4b5563','cursor:default',
        'font-family:'+titleFontStack,'font-size:13px','user-select:none',
        'transition:background-color 0.12s ease,color 0.12s ease'
    ]);
    DynamicPageCSSManager.PutCss('.'+css.ctrlButton+' img',[
        'width:14px','height:14px','display:block','pointer-events:none'
    ]);
    DynamicPageCSSManager.PutCss('.'+css.ctrlButton+':hover',[
        'background-color:rgba(0,0,0,0.07)'
    ]);
    DynamicPageCSSManager.PutCss('.'+css.ctrlButton+':active',[
        'background-color:rgba(0,0,0,0.12)'
    ]);
    //Close button: red hover, like modern desktop windows.
    DynamicPageCSSManager.PutCss('.'+css.ctrlButtonClose,[
        'color:#4b5563'
    ]);
    DynamicPageCSSManager.PutCss('.'+css.ctrlButtonClose+':hover',[
        'background-color:#e81123','color:#ffffff'
    ]);
    DynamicPageCSSManager.PutCss('.'+css.ctrlButtonClose+':active',[
        'background-color:rgba(232,17,35,0.85)','color:#ffffff'
    ]);
    DynamicPageCSSManager.PutCss('.'+css.ctrlButtonClose+':hover img',[
        'filter:brightness(0) invert(1)'
    ]);
    DynamicPageCSSManager.PutCss('.'+css.ctrlButtonClose+':active img',[
        'filter:brightness(0) invert(1)'
    ]);
    //Content area(no black border, the outer frame provides the border).
    DynamicPageCSSManager.PutCss('.'+css.content,[
        'flex-grow:1','min-height:0px','min-width:0px','box-sizing:border-box',
        'background-color:#ffffff','overflow:auto'
    ]);
    //Resize grip.
    DynamicPageCSSManager.PutCss('.'+css.resizeHandle,[
        'position:absolute','right:0px','bottom:0px',
        'width:16px','height:16px','padding:0px','box-sizing:border-box',
        'display:flex','align-items:flex-end','justify-content:flex-end',
        'cursor:nwse-resize','touch-action:none',
        'opacity:0.4','transition:opacity 0.12s ease'
    ]);
    DynamicPageCSSManager.PutCss('.'+css.resizeHandle+' img',[
        'width:12px','height:12px','display:block','pointer-events:none'
    ]);
    DynamicPageCSSManager.PutCss('.'+css.resizeHandle+':hover',[
        'opacity:0.9'
    ]);
}

export class StyledWindow<Props> extends WorkspaceWindowComponent<Props>{
    /**
     * Render a caption button. Keeps the base contract:
     * url containing ':' is treated as an image url, otherwise rendered as text.
     */
    renderCaptionButton(url:string|null,onClick:()=>void,closeVariant:boolean=false){
        if(url==null){
            return null;
        }
        let className=closeVariant?[css.ctrlButton,css.ctrlButtonClose].join(' '):css.ctrlButton;
        if(url.indexOf(':')>=0){
            return <div className={className} onClick={onClick}>
                <img src={url}/>
            </div>
        }
        return <div className={className} onClick={onClick} style={{userSelect:'none'}}>{url}</div>;
    }
    renderTitleIcons(){
        return [
            ...(this.titleBarButton??[]).map(t1=>this.renderCaptionButton(t1.icon,t1.onClick)),
            this.renderCaptionButton(
                this.getMaximized()?getIconUrl('minimize-2.svg'):getIconUrl('maximize-2.svg'),
                ()=>this.onMaximizeClick()),
            this.renderCaptionButton(this.closeIcon!,()=>this.onCloseClick(),true)
        ]
    }
    renderTitle(){
        let titleString=this.title;
        if(typeof titleString!=='string'){
            titleString=''
        }
        return <div className={[cssBase.flexRow,css.titleBar].join(' ')}>
            <div className={css.titleText}
                onPointerDown={this.__onTitleMouseDownHandler}
                onDblClick={()=>this.onMaximizeClick()}>
                {titleString.replace(/ /g,String.fromCharCode(160))}
            </div>
            <div className={css.titleControls}>{this.renderTitleIcons()}</div>
        </div>
    }
    renderContent(){
        return <div
            className={this.borderless?windowCss.borderlessWindowContentDiv:css.content}
            ref={this.rref.contentDiv}>
                {this.errorOccured==null?this.children:<pre style={{backgroundColor:'white',color:'black'}}>
                    {this.errorOccured.message}
                    {this.errorOccured.stack}
                </pre>}
        </div>
    }
    renderResizeHandler(){
        return <div className={css.resizeHandle} onPointerDown={this.__onResizeIconMouseDownHandler}>
            <img src={getIconUrl('arrow-down-right.svg')}/>
        </div>
    }
    renderWindowMain(){
        try{
            if(!this.borderless){
                if((this.currentLayout.width==undefined||this.currentLayout.height==undefined)&&!this.sizeMeasuring.get()){
                    let windowGroup=this.getAncestorJsxClassComponents({clazz:WindowGroup,count:1}).at(0);
                    if(windowGroup!=null){
                        this.sizeToContent();
                    }
                }else if(this.currentLayout.width!=undefined && this.currentLayout.height!=undefined && this.sizeMeasuring.get()){
                    this.sizeMeasuring.set(false);
                }
            }
            let windowDivStyle:React.CSSProperties={
                position:'absolute',
                left:this.currentLayout.left+'px',
                top:this.currentLayout.top+'px',
                touchAction:'none'
            };
            if(this.currentLayout.width!=undefined){
                windowDivStyle.width=this.currentLayout.width+'px';
            }
            if(this.currentLayout.height!=undefined){
                windowDivStyle.height=this.currentLayout.height+'px';
            }
            if(!this.borderless && this.getMaximized()){
                windowDivStyle.borderRadius='0px';
            }
            return <div className={[
                    cssBase.flexColumn,
                    windowCss.defaultWindowDiv,
                    this.borderless?null:css.window
                ].filter(v=>v!=null).join(' ')}
                style={windowDivStyle}
                ref={this.rref.container}
                onPointerDown={()=>{
                    if(this.activateTime>=0 && !this.disableUserInputActivate)
                        this.activate()
                }}>
                    {this.borderless?null:this.renderTitle()}
                    {[
                        this.renderContent(),
                        (this.borderless)?null:this.renderResizeHandler()
                    ]}
            </div>
        }catch(err:any){
            return <div>{err.message+err.stack}</div>
        }
    }
}
