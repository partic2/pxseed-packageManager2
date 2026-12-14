
import * as React from 'preact'
import { css as cssBase, ReactRefEx } from 'partic2/pComponentUi/domui';
import { css as windowCss, dialogBoxProvider, language, rootWindowGroup, WindowGroup } from 'partic2/pComponentUi/window';
import { openNewWindow, WorkspaceWindowComponent } from 'partic2/pComponentUi/workspace'
import type { NewWindowHandle } from 'partic2/pComponentUi/workspace'
import { getIconUrl } from 'partic2/pxseedMedia1/index1'
import { future, requirejs } from 'partic2/jsutils1/base';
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
    dialogOverlay:cssPrefix+'-dialogOverlay',
    dialogCard:cssPrefix+'-dialogCard',
    dialogHeader:cssPrefix+'-dialogHeader',
    dialogTitle:cssPrefix+'-dialogTitle',
    dialogCloseButton:cssPrefix+'-dialogCloseButton',
    dialogBody:cssPrefix+'-dialogBody',
    dialogMessage:cssPrefix+'-dialogMessage',
    dialogFooter:cssPrefix+'-dialogFooter',
    dialogButton:cssPrefix+'-dialogButton',
    dialogButtonPrimary:cssPrefix+'-dialogButtonPrimary',
    dialogButtonSecondary:cssPrefix+'-dialogButtonSecondary',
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
    //Dialog modal: dim the workspace so the dialog reads as a blocking task.
    DynamicPageCSSManager.PutCss('.'+css.dialogOverlay,[
        'position:relative','width:100%','height:100%','box-sizing:border-box',
        'display:flex','padding:16px','overflow:auto',
        'background-color:rgba(15,23,42,0.36)',
        'backdrop-filter:blur(2px)','-webkit-backdrop-filter:blur(2px)'
    ]);
    DynamicPageCSSManager.PutCss('.'+css.dialogCard,[
        'margin:auto','width:100%','max-width:520px','max-height:calc(100vh - 32px)',
        'display:flex','flex-direction:column','box-sizing:border-box',
        'background-color:#ffffff','border:1px solid rgba(0,0,0,0.08)','border-radius:10px',
        'box-shadow:0 24px 64px rgba(0,0,0,0.28),0 4px 12px rgba(0,0,0,0.10)',
        'overflow:hidden','pointer-events:auto'
    ]);
    DynamicPageCSSManager.PutCss('.'+css.dialogHeader,[
        'flex-shrink:0','display:flex','flex-direction:row','align-items:center',
        'padding:13px 16px','border-bottom:1px solid rgba(0,0,0,0.07)',
        'background:linear-gradient(to bottom,#fbfbfc,#f5f6f8)'
    ]);
    DynamicPageCSSManager.PutCss('.'+css.dialogTitle,[
        'flex:1 1 auto','min-width:0',
        'font-family:'+titleFontStack,
        'font-size:14px','font-weight:600','color:#1f2937',
        'white-space:nowrap','overflow:hidden','text-overflow:ellipsis','user-select:none'
    ]);
    DynamicPageCSSManager.PutCss('.'+css.dialogCloseButton,[
        'flex-shrink:0','width:26px','height:26px','margin-left:8px',
        'display:flex','align-items:center','justify-content:center',
        'border-radius:6px','color:#6b7280',
        'font-family:'+titleFontStack,'font-size:19px','line-height:1',
        'cursor:pointer','user-select:none',
        'transition:background-color 0.12s ease,color 0.12s ease'
    ]);
    DynamicPageCSSManager.PutCss('.'+css.dialogCloseButton+':hover',[
        'background-color:rgba(0,0,0,0.07)','color:#111827'
    ]);
    DynamicPageCSSManager.PutCss('.'+css.dialogBody,[
        'flex:1 1 auto','min-height:0','overflow:auto','box-sizing:border-box',
        'padding:16px','font-family:'+titleFontStack,'font-size:13px',
        'line-height:1.55','color:#374151'
    ]);
    DynamicPageCSSManager.PutCss('.'+css.dialogMessage,[
        'white-space:pre-wrap','overflow-wrap:anywhere'
    ]);
    DynamicPageCSSManager.PutCss('.'+css.dialogFooter,[
        'flex-shrink:0','display:flex','flex-direction:row','justify-content:flex-end',
        'gap:8px','padding:12px 16px',
        'border-top:1px solid rgba(0,0,0,0.07)','background-color:#fafafa'
    ]);
    DynamicPageCSSManager.PutCss('.'+css.dialogButton,[
        'min-width:84px','padding:7px 16px','box-sizing:border-box',
        'font-family:'+titleFontStack,'font-size:13px','font-weight:600',
        'border-radius:6px','cursor:pointer',
        'transition:background-color 0.12s ease,border-color 0.12s ease'
    ]);
    DynamicPageCSSManager.PutCss('.'+css.dialogButtonPrimary,[
        'background-color:#2563eb','border:1px solid #2563eb','color:#ffffff'
    ]);
    DynamicPageCSSManager.PutCss('.'+css.dialogButtonPrimary+':hover',[
        'background-color:#1d4ed8','border-color:#1d4ed8'
    ]);
    DynamicPageCSSManager.PutCss('.'+css.dialogButtonPrimary+':active',[
        'background-color:#1e40af','border-color:#1e40af'
    ]);
    DynamicPageCSSManager.PutCss('.'+css.dialogButtonSecondary,[
        'background-color:#ffffff','border:1px solid #d1d5db','color:#374151'
    ]);
    DynamicPageCSSManager.PutCss('.'+css.dialogButtonSecondary+':hover',[
        'background-color:#f3f4f6','border-color:#cbd5e1'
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

// ---------------------------------------------------------------------------
// Friendly modal dialogs.
// Replaces the library default (partic2/pComponentUi/workspace) for this app:
// a masked full-screen backdrop, a centered card, consistent buttons and
// Enter/Escape shortcuts. Dialogs are children of a zero-size owner window so
// they stay out of the taskbar list and close together.
// ---------------------------------------------------------------------------
let dialogLabels={ok:'OK',cancel:'Cancel',caution:'Caution',dialogBox:'Dialog'};

function updateDialogLabels(){
    if(language.get().split('-').includes('zh')){
        dialogLabels.ok='确认';
        dialogLabels.cancel='取消';
        dialogLabels.caution='提醒';
        dialogLabels.dialogBox='对话框';
    }else{
        dialogLabels.ok='OK';
        dialogLabels.cancel='Cancel';
        dialogLabels.caution='Caution';
        dialogLabels.dialogBox='Dialog';
    }
}
language.watch(()=>updateDialogLabels());
updateDialogLabels();

interface DialogKeyboardControl{
    onEscape:()=>void,
    onEnter?:()=>void
}
let dialogKeyboardStack=new Array<DialogKeyboardControl>();
let dialogKeyboardListenerInstalled=false;
const dialogKeydownHandler=(ev:KeyboardEvent)=>{
    let top=dialogKeyboardStack[dialogKeyboardStack.length-1];
    if(top==null)return;
    if(ev.key=='Escape'){
        ev.preventDefault();
        ev.stopPropagation();
        top.onEscape();
    }else if(ev.key=='Enter' && top.onEnter!=null){
        let target=ev.target as HTMLElement|null;
        let tagName=target?.tagName;
        //Let focused textareas and controls keep their native behaviour.
        if(tagName=='TEXTAREA' || tagName=='BUTTON' || tagName=='A' || target?.isContentEditable)return;
        ev.preventDefault();
        ev.stopPropagation();
        top.onEnter();
    }
};

let dialogContainerWindow:NewWindowHandle|null=null;
let dialogContainerTask:Promise<NewWindowHandle>|null=null;
let openDialogHandles=new Set<NewWindowHandle>();
let pendingDialogAcquire=0;
let dialogTracerSeq=0;

function maybeCloseDialogContainer(){
    if(openDialogHandles.size==0 && pendingDialogAcquire==0 && dialogContainerWindow!=null){
        let handle=dialogContainerWindow;
        dialogContainerWindow=null;
        handle.close();
    }
}

async function acquireDialogContainer():Promise<NewWindowHandle>{
    if(dialogContainerWindow!=null)return dialogContainerWindow;
    if(dialogContainerTask==null){
        dialogContainerTask=(async ()=>{
            try{
                let handle=await openNewWindow(<div></div>,{
                    title:dialogLabels.dialogBox,
                    windowOptions:{borderless:true,disableUserInputActivate:true}
                });
                let windowComp=await handle.windowRef.waitValid();
                await windowComp.layout({left:0,top:0,width:0,height:0});
                dialogContainerWindow=handle;
                handle.waitClose().then(()=>{
                    if(dialogContainerWindow===handle)dialogContainerWindow=null;
                    dialogContainerTask=null;
                });
                return handle;
            }catch(err:any){
                dialogContainerTask=null;
                throw err;
            }
        })();
    }
    return dialogContainerTask;
}

interface ShowDialogOptions{
    title:string,
    content:React.ComponentChild,
    buttons:'ok'|'okcancel'|'none',
    preWrap?:boolean,
    maxWidth?:number,
    onButtonClick?:(clicked:'ok'|'cancel')=>void
}
interface ShowDialogResult{
    response:future<'ok'|'cancel'|'closed'>,
    close:()=>void
}

async function showDialog(options:ShowDialogOptions):Promise<ShowDialogResult>{
    let response=new future<'ok'|'cancel'|'closed'>();
    let closed=false;
    let cardRef=new ReactRefEx<HTMLDivElement>();
    let closeWindow=()=>{};
    let clickButton=(clicked:'ok'|'cancel')=>{
        if(response.done)return;
        response.setResult(clicked);
        options.onButtonClick?.(clicked);
    };
    let dialogVNode=<div className={css.dialogOverlay}>
        <div className={css.dialogCard} style={{maxWidth:(options.maxWidth??520)+'px'}} ref={cardRef}>
            <div className={css.dialogHeader}>
                <div className={css.dialogTitle}>{options.title}</div>
                <div className={css.dialogCloseButton} onClick={()=>closeWindow()}>{'\u00d7'}</div>
            </div>
            <div className={css.dialogBody}>
                {options.preWrap?<div className={css.dialogMessage}>{options.content}</div>:options.content}
            </div>
            {options.buttons!=='none'?<div className={css.dialogFooter}>
                {options.buttons==='okcancel'?<button className={[css.dialogButton,css.dialogButtonSecondary].join(' ')}
                    onClick={()=>clickButton('cancel')}>{dialogLabels.cancel}</button>:null}
                <button className={[css.dialogButton,css.dialogButtonPrimary].join(' ')}
                    onClick={()=>clickButton('ok')}>{dialogLabels.ok}</button>
            </div>:null}
        </div>
    </div>;
    pendingDialogAcquire++;
    let handle:NewWindowHandle|null=null;
    try{
        let container=await acquireDialogContainer();
        handle=await openNewWindow(dialogVNode,{
            title:options.title,parentWindow:container,
            windowOptions:{borderless:true,disableUserInputActivate:true}
        });
        openDialogHandles.add(handle);
    }finally{
        pendingDialogAcquire--;
        maybeCloseDialogContainer();
    }
    if(handle==null)throw new Error(__name__+'.showDialog: dialog window was not created');
    const dialogHandle:NewWindowHandle=handle;
    closeWindow=()=>dialogHandle.close();
    let windowGroup=await rootWindowGroup.waitValid();
    let windowComp=await dialogHandle.windowRef.waitValid();
    let applyLayout=()=>{
        if(closed)return;
        let size=windowGroup.getSize();
        let width=size.width>0?size.width:globalThis.innerWidth;
        let height=size.height>0?size.height:globalThis.innerHeight;
        if(width<=0||height<=0)return;
        windowComp.layout({left:0,top:0,width:width,height:height});
    };
    applyLayout();
    requestAnimationFrame(applyLayout);
    let tracer=__name__+'.dialogLayoutTracer'+(dialogTracerSeq++);
    windowGroup.resizeEvent.setListener(tracer,applyLayout);
    dialogHandle.waitClose().then(()=>windowGroup.resizeEvent.deleteListener(tracer));
    let control:DialogKeyboardControl={
        onEscape:()=>dialogHandle.close(),
        onEnter:options.buttons!=='none'?()=>clickButton('ok'):undefined
    };
    dialogKeyboardStack.push(control);
    if(!dialogKeyboardListenerInstalled){
        globalThis.document.addEventListener('keydown',dialogKeydownHandler,true);
        dialogKeyboardListenerInstalled=true;
    }
    dialogHandle.waitClose().then(()=>{
        closed=true;
        response.setResult('closed');
        let at=dialogKeyboardStack.indexOf(control);
        if(at>=0)dialogKeyboardStack.splice(at,1);
        if(dialogKeyboardStack.length==0 && dialogKeyboardListenerInstalled){
            globalThis.document.removeEventListener('keydown',dialogKeydownHandler,true);
            dialogKeyboardListenerInstalled=false;
        }
        openDialogHandles.delete(dialogHandle);
        maybeCloseDialogContainer();
    });
    //Focus the first field, falling back to the primary button.
    try{
        let card=await cardRef.waitValid();
        requestAnimationFrame(()=>{
            let target=card.querySelector<HTMLElement>(
                    'input:not([type="button"]):not([type="submit"]):not([type="reset"]):not([type="checkbox"]):not([type="radio"]),textarea,select')
                ?? card.querySelector<HTMLElement>('.'+css.dialogButtonPrimary);
            target?.focus();
        });
    }catch(err){}
    return {response,close:()=>dialogHandle.close()};
}

export let friendlyDialogBoxImplementation={
    async alertImpl(message:React.ComponentChild,title?:string):Promise<void>{
        let dialog=await showDialog({
            title:title??dialogLabels.caution,content:message,buttons:'ok',preWrap:true,maxWidth:480
        });
        await dialog.response.get();
        dialog.close();
    },
    alert(message:React.ComponentChild,title?:string):Promise<void>{
        return friendlyDialogBoxImplementation.alertImpl(message,title);
    },
    async confirmImpl(message:React.ComponentChild,title?:string):Promise<'ok'|'cancel'>{
        let dialog=await showDialog({
            title:title??dialogLabels.caution,content:message,buttons:'okcancel',preWrap:true,maxWidth:480
        });
        let r=await dialog.response.get();
        dialog.close();
        return r==='ok'?'ok':'cancel';
    },
    confirm(message:React.ComponentChild,title?:string):Promise<'ok'|'cancel'>{
        return friendlyDialogBoxImplementation.confirmImpl(message,title);
    },
    async promptImpl(form:React.ComponentChild,opt?:{
        onButtonClick?:(clicked:'ok'|'cancel')=>void,
        title?:string,
        noButton?:boolean
    }|string):Promise<{response:future<'ok'|'cancel'>,close:()=>void}>{
        if(typeof opt==='string')opt={title:opt};
        if(opt==null)opt={};
        let dialog=await showDialog({
            title:opt.title??dialogLabels.caution,content:form,
            buttons:opt.noButton===true?'none':'okcancel',maxWidth:560,
            onButtonClick:opt.onButtonClick
        });
        let response=new future<'ok'|'cancel'>();
        dialog.response.get().then((r)=>response.setResult(r==='ok'?'ok':'cancel'));
        return {response,close:()=>dialog.close()};
    },
    prompt(form:React.ComponentChild,opt?:{
        onButtonClick?:(clicked:'ok'|'cancel')=>void,
        title?:string,
        noButton?:boolean
    }|string):Promise<{response:future<'ok'|'cancel'>,close:()=>void}>{
        return friendlyDialogBoxImplementation.promptImpl(form,opt);
    }
};

dialogBoxProvider.alert=friendlyDialogBoxImplementation.alert;
dialogBoxProvider.confirm=friendlyDialogBoxImplementation.confirm;
dialogBoxProvider.prompt=friendlyDialogBoxImplementation.prompt;
