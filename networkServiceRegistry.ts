import { GenerateRandomString, mutex, requirejs } from 'partic2/jsutils1/base'
import { ServerHostWorker1RpcName } from 'partic2/pxprpcClient/registry'
import type { WebSocketServerConnection } from 'partic2/tjshelper/httpprot'

let __name__=requirejs.getLocalRequireModule(require)

export type ServiceProtocol='http'|'websocket'

export interface ServiceWebsocketController{
    request:Request
    accept:()=>Promise<WebSocketServerConnection>
}

export interface ServiceHandler{
    fetch?:(request:Request)=>Response|Promise<Response>
    websocket?:(controller:ServiceWebsocketController)=>void|Promise<void>
}

export interface ServiceInfo{
    packageName:string
    serviceName:string
    path:string
    protocols:ServiceProtocol[]
    description?:string
    version?:string
    metadata?:Record<string,any>
}

export interface RegisterServiceInput{
    packageName:string
    serviceName:string
    handler:ServiceHandler
    description?:string
    version?:string
    metadata?:Record<string,any>
}

export interface DiscoveredService extends ServiceInfo{
    host:string
    port:number
    origin:string
    url:string
}

export interface DiscoverServicesOptions{
    waitSecond?:number
    packageName?:string
    serviceName?:string
}

interface ServerRuntimeInfo{
    pxseedBase:string
    port?:number
    host?:string
}

const registryServiceName='networkServiceRegistry'
const registryServiceKey=getThisPackageName()+'/'+registryServiceName
const registryInstanceId=GenerateRandomString(32)
const nameSegmentRegExp=/^[A-Za-z0-9_@.-]+$/
const queryTimeoutMs=1500

interface ServiceRecord{
    info:ServiceInfo
    handler:ServiceHandler
}

let services=new Map<string,ServiceRecord>()
let stateMutex=new mutex()
let forwardRegisteredPrefix:string|null=null
let serverRuntimeInfo:ServerRuntimeInfo|null=null
let builtinRegistered=false

function getThisPackageName(){
    let idx=__name__.lastIndexOf('/')
    return idx>0?__name__.substring(0,idx):__name__
}

function normalizePackageName(raw:any){
    if(typeof raw!=='string')throw new Error('packageName must be a string.')
    let pkg=raw.trim()
    if(pkg==='')throw new Error('packageName is required.')
    if(pkg.includes('\\')||pkg.includes('?')||pkg.includes('#')||pkg.includes('%')){
        throw new Error('Invalid packageName "'+raw+'".')
    }
    let segments=pkg.split('/')
    for(let seg of segments){
        if(seg===''||seg==='.'||seg==='..'||!nameSegmentRegExp.test(seg)){
            throw new Error('Invalid packageName "'+raw+'".')
        }
    }
    return segments.join('/')
}

function normalizeServiceName(raw:any){
    if(typeof raw!=='string')throw new Error('serviceName must be a string.')
    let name=raw.trim()
    if(name===''||name==='.'||name==='..'||!nameSegmentRegExp.test(name)){
        throw new Error('Invalid serviceName "'+raw+'"; it must be a single URL-safe path segment.')
    }
    return name
}

function normalizeOptionalString(raw:any,fieldName:string){
    if(raw===undefined||raw===null)return undefined
    if(typeof raw!=='string')throw new Error(fieldName+' must be a string.')
    let value=raw.trim()
    return value===''?undefined:value
}

function normalizeMetadata(raw:any){
    if(raw===undefined||raw===null)return undefined
    if(typeof raw!=='object'||Array.isArray(raw))throw new Error('metadata must be a plain object.')
    let cloned:any
    try{
        cloned=JSON.parse(JSON.stringify(raw))
    }catch(err){
        throw new Error('metadata must be JSON-serializable.')
    }
    if(cloned==null||typeof cloned!=='object'||Array.isArray(cloned)){
        throw new Error('metadata must be a plain object.')
    }
    return cloned as Record<string,any>
}

function validateHandler(handler:any):ServiceHandler{
    if(handler==null||typeof handler!=='object'){
        throw new Error('handler must be an object.')
    }
    if(handler.fetch!==undefined&&typeof handler.fetch!=='function'){
        throw new Error('handler.fetch must be a function.')
    }
    if(handler.websocket!==undefined&&typeof handler.websocket!=='function'){
        throw new Error('handler.websocket must be a function.')
    }
    if(handler.fetch===undefined&&handler.websocket===undefined){
        throw new Error('handler must provide fetch and/or websocket.')
    }
    return {
        fetch:handler.fetch,
        websocket:handler.websocket,
    }
}

function cloneServiceInfo(info:ServiceInfo):ServiceInfo{
    let result:ServiceInfo={
        packageName:info.packageName,
        serviceName:info.serviceName,
        path:info.path,
        protocols:info.protocols.slice(),
    }
    if(info.description!==undefined)result.description=info.description
    if(info.version!==undefined)result.version=info.version
    if(info.metadata!==undefined)result.metadata=JSON.parse(JSON.stringify(info.metadata))
    return result
}

function normalizePxseedBase(raw:string|undefined){
    let base=typeof raw==='string'?raw.trim():'/pxseed'
    if(base===''||base==='/')return ''
    if(base.includes('\\')||base.includes('?')||base.includes('#')){
        throw new Error('Invalid pxseedBase "'+raw+'".')
    }
    if(!base.startsWith('/'))base='/'+base
    while(base.length>1&&base.endsWith('/'))base=base.slice(0,-1)
    return base
}

function isSafeServicePath(path:any,packageName:string,serviceName:string){
    if(typeof path!=='string'||!path.startsWith('/'))return false
    if(path.includes('\\')||path.includes('?')||path.includes('#')||/(^|\/)\.\.?(\/|$)/.test(path)){
        return false
    }
    let suffix='/api/'+packageName+'/'+serviceName
    if(!path.endsWith(suffix))return false
    let basePart=path.substring(0,path.length-suffix.length)
    return basePart===''||basePart.startsWith('/')
}

async function getServerRuntimeInfo(){
    if(serverRuntimeInfo!=null)return serverRuntimeInfo
    let {defaultPxseedServer2023Invoker}=await import('pxseedServer2023/clientFunction')
    await defaultPxseedServer2023Invoker.init()
    let cfg=await defaultPxseedServer2023Invoker.getConfig()
    let pxseedBase=normalizePxseedBase(cfg?.pxseedBase)
    let port=cfg?.listenOn?.port
    if(typeof port!=='number'||!Number.isFinite(port)||port<=0)port=undefined
    let host=typeof cfg?.listenOn?.host==='string'?cfg.listenOn.host:undefined
    serverRuntimeInfo={pxseedBase,port,host}
    return serverRuntimeInfo
}

function getRegistryPath(runtime:ServerRuntimeInfo){
    return runtime.pxseedBase+'/api/'+registryServiceKey
}

function isRegistryBroadcastLine(line:string){
    return line.startsWith(registryServiceKey+'=')
}

async function publishRegistryBroadcast(runtime:ServerRuntimeInfo,enabled:boolean){
    let {getServerInformation,setServerInformation}=await import('pxseedServer2023/clientFunction')
    let current=await getServerInformation()
    let list:any[]=Array.isArray(current)?current:[]
    let kept=list.map(t1=>String(t1)).filter(t1=>!isRegistryBroadcastLine(t1))
    if(enabled){
        kept.push(registryServiceKey+'='+getRegistryPath(runtime))
    }
    await setServerInformation(kept)
}

function wrapHandler(handler:ServiceHandler,label:string){
    let wrapped:{
        fetch?:(request:Request)=>Promise<Response>
        websocket?:(controller:ServiceWebsocketController)=>Promise<void>
    }={}
    if(handler.fetch!==undefined){
        let fetchHandler=handler.fetch
        wrapped.fetch=async (request:Request):Promise<Response>=>{
            try{
                return await fetchHandler(request)
            }catch(err:any){
                console.error('Service '+label+' fetch handler failed:',err)
                return new Response('Internal service error: '+(err?.message??String(err)),{
                    status:500,
                    headers:{'content-type':'text/plain; charset=utf-8'},
                })
            }
        }
    }
    if(handler.websocket!==undefined){
        let websocketHandler=handler.websocket
        wrapped.websocket=async (controller:ServiceWebsocketController):Promise<void>=>{
            try{
                await websocketHandler(controller)
            }catch(err){
                console.error('Service '+label+' websocket handler failed:',err)
            }
        }
    }
    return wrapped
}

async function ensureMainRouterForward(runtime:ServerRuntimeInfo){
    let prefix=runtime.pxseedBase+'/api'
    if(forwardRegisteredPrefix===prefix)return
    let { forwardHttpRequestToRpcWorker }=await import('pxseedServer2023/httpforward')
    await forwardHttpRequestToRpcWorker(prefix,ServerHostWorker1RpcName)
    forwardRegisteredPrefix=prefix
}

async function removeMainRouterForward(){
    if(forwardRegisteredPrefix==null)return
    let prefix=forwardRegisteredPrefix
    forwardRegisteredPrefix=null
    try{
        let { forwardHttpRequestToRpcWorker }=await import('pxseedServer2023/httpforward')
        await forwardHttpRequestToRpcWorker(prefix,null)
    }catch(err){
        console.warn('Failed to remove service API forward route:',err)
    }
}

export async function registerService(input:RegisterServiceInput):Promise<ServiceInfo>{
    return await stateMutex.exec(async ()=>{
        if(input==null||typeof input!=='object'){
            throw new Error('Service registration input is required.')
        }
        let packageName=normalizePackageName(input.packageName)
        let serviceName=normalizeServiceName(input.serviceName)
        let description=normalizeOptionalString(input.description,'description')
        let version=normalizeOptionalString(input.version,'version')
        let metadata=normalizeMetadata(input.metadata)
        let handler=validateHandler(input.handler)
        let key=packageName+'/'+serviceName
        if(services.has(key)){
            throw new Error('Service is already registered: '+key)
        }
        let runtime=await getServerRuntimeInfo()
        let path=runtime.pxseedBase+'/api/'+key
        let protocols:ServiceProtocol[]=[]
        if(handler.fetch!==undefined)protocols.push('http')
        if(handler.websocket!==undefined)protocols.push('websocket')
        let info:ServiceInfo={
            packageName,
            serviceName,
            path,
            protocols,
        }
        if(description!==undefined)info.description=description
        if(version!==undefined)info.version=version
        if(metadata!==undefined)info.metadata=metadata
        let { defaultRouter }=await import('pxseedServer2023/pxseedhttpserver')
        services.set(key,{info,handler})
        let handlerSet=false
        let forwardTouched=false
        try{
            defaultRouter.setHandler(path,wrapHandler(handler,key))
            handlerSet=true
            let wasForwarded=forwardRegisteredPrefix===runtime.pxseedBase+'/api'
            await ensureMainRouterForward(runtime)
            forwardTouched=!wasForwarded&&forwardRegisteredPrefix!=null
            if(key===registryServiceKey){
                await publishRegistryBroadcast(runtime,true)
            }
        }catch(err){
            services.delete(key)
            if(handlerSet){
                try{
                    defaultRouter.setHandler(path,null)
                }catch(err2){}
            }
            if(forwardTouched&&services.size===0){
                await removeMainRouterForward()
            }
            throw err
        }
        return cloneServiceInfo(info)
    })
}

export async function unregisterService(packageName:string,serviceName:string):Promise<boolean>{
    return await stateMutex.exec(async ()=>{
        let pkg=normalizePackageName(packageName)
        let svc=normalizeServiceName(serviceName)
        let key=pkg+'/'+svc
        let record=services.get(key)
        if(record==null)return false
        let runtime=await getServerRuntimeInfo()
        let { defaultRouter }=await import('pxseedServer2023/pxseedhttpserver')
        defaultRouter.setHandler(record.info.path,null)
        services.delete(key)
        try{
            if(key===registryServiceKey){
                await publishRegistryBroadcast(runtime,false)
            }
        }finally{
            if(services.size===0){
                await removeMainRouterForward()
            }
        }
        return true
    })
}

export async function listLocalServices():Promise<ServiceInfo[]>{
    let result:ServiceInfo[]=[]
    for(let record of services.values()){
        result.push(cloneServiceInfo(record.info))
    }
    return result
}

function parseBroadcastSource(source:string){
    if(!source.startsWith('udp://'))return null
    let rest=source.substring('udp://'.length)
    let host=''
    let portText=''
    if(rest.startsWith('[')){
        let end=rest.indexOf(']')
        if(end<0)return null
        host=rest.substring(1,end)
        if(rest.charAt(end+1)!==':')return null
        portText=rest.substring(end+2)
    }else{
        let idx=rest.lastIndexOf(':')
        if(idx<0)return null
        host=rest.substring(0,idx)
        portText=rest.substring(idx+1)
    }
    let port=Number(portText)
    if(host===''||!Number.isInteger(port)||port<=0||port>65535)return null
    return {host,port}
}

function formatUrlHost(host:string){
    return host.includes(':')&&!host.startsWith('[')?'['+host+']':host
}

function parseRegistryBroadcast(message:any){
    if(typeof message!=='string')return null
    let prefix=registryServiceKey+'='
    if(!message.startsWith(prefix))return null
    let path=message.substring(prefix.length).trim()
    if(!isSafeServicePath(path,getThisPackageName(),registryServiceName))return null
    return path
}

function parseServiceInfo(raw:any):ServiceInfo|null{
    if(raw==null||typeof raw!=='object'||Array.isArray(raw))return null
    let packageName:string
    let serviceName:string
    try{
        packageName=normalizePackageName(raw.packageName)
        serviceName=normalizeServiceName(raw.serviceName)
    }catch(err){
        return null
    }
    if(!isSafeServicePath(raw.path,packageName,serviceName))return null
    let protocols:ServiceProtocol[]=[]
    if(Array.isArray(raw.protocols)){
        for(let item of raw.protocols){
            if((item==='http'||item==='websocket')&&!protocols.includes(item))protocols.push(item)
        }
    }
    if(protocols.length===0)protocols.push('http')
    let info:ServiceInfo={
        packageName,
        serviceName,
        path:raw.path,
        protocols,
    }
    if(typeof raw.description==='string'&&raw.description.trim()!==''){
        info.description=raw.description.trim()
    }
    if(typeof raw.version==='string'&&raw.version.trim()!==''){
        info.version=raw.version.trim()
    }
    if(raw.metadata!=null&&typeof raw.metadata==='object'&&!Array.isArray(raw.metadata)){
        info.metadata=raw.metadata
    }
    return info
}

async function fetchJsonWithTimeout(url:string,timeoutMs:number){
    let controller=new AbortController()
    let timer=setTimeout(()=>controller.abort(),timeoutMs)
    try{
        let response=await fetch(url,{
            method:'GET',
            headers:{'accept':'application/json'},
            signal:controller.signal,
        })
        if(!response.ok)return null
        return await response.json()
    }catch(err){
        return null
    }finally{
        clearTimeout(timer)
    }
}

function getLocalRegistryOrigins(runtime:ServerRuntimeInfo|null){
    let origins:string[]=[]
    let loc:any=(globalThis as any).location
    if(loc!=null&&typeof loc.origin==='string'&&loc.origin.startsWith('http')){
        origins.push(loc.origin)
    }
    if(runtime!=null&&runtime.port!=null&&origins.length===0){
        origins.push('http://127.0.0.1:'+runtime.port)
        if(typeof runtime.host==='string'&&runtime.host!==''&&runtime.host!=='0.0.0.0'&&runtime.host!=='::'&&runtime.host!=='[::]'){
            origins.push('http://'+formatUrlHost(runtime.host)+':'+runtime.port)
        }
    }
    return Array.from(new Set(origins))
}

export async function discoverServices(options?:DiscoverServicesOptions):Promise<DiscoveredService[]>{
    let waitSecond=options?.waitSecond??1
    if(typeof waitSecond!=='number'||!Number.isFinite(waitSecond)||waitSecond<=0){
        waitSecond=1
    }
    let raw:any
    try{
        let { broadcastToQueryServerInformation }=await import('pxseedServer2023/clientFunction')
        raw=await broadcastToQueryServerInformation(waitSecond)
    }catch(err:any){
        throw new Error('LAN service discovery failed: '+(err?.message??String(err)))
    }
    if(raw==null||typeof raw!=='object')return []
    let runtime:ServerRuntimeInfo|null=null
    try{
        runtime=await getServerRuntimeInfo()
    }catch(err){}
    let localOrigins=getLocalRegistryOrigins(runtime)
    let localInstanceId:string|null=null
    if(runtime!=null){
        let localPath=getRegistryPath(runtime)
        for(let origin of localOrigins){
            let data=await fetchJsonWithTimeout(origin+localPath,1000)
            if(data!=null&&typeof data==='object'&&typeof data.instanceId==='string'&&data.instanceId!==''){
                localInstanceId=data.instanceId
                break
            }
        }
    }
    let candidates=new Map<string,{host:string,port:number,origin:string,registryPath:string}>()
    for(let source of Object.keys(raw)){
        let endpoint=parseBroadcastSource(source)
        if(endpoint==null)continue
        let messages=raw[source]
        if(!Array.isArray(messages))continue
        for(let message of messages){
            let path=parseRegistryBroadcast(message)
            if(path==null)continue
            let origin='http://'+formatUrlHost(endpoint.host)+':'+endpoint.port
            let url=origin+path
            if(!candidates.has(url)){
                candidates.set(url,{host:endpoint.host,port:endpoint.port,origin,registryPath:path})
            }
        }
    }
    let queryParts:string[]=[]
    if(options?.packageName!=null)queryParts.push('packageName='+encodeURIComponent(options.packageName))
    if(options?.serviceName!=null)queryParts.push('serviceName='+encodeURIComponent(options.serviceName))
    let query=queryParts.length>0?'?'+queryParts.join('&'):''
    let candidateList=Array.from(candidates.values())
    let fetched=await Promise.all(candidateList.map(async (candidate)=>{
        let data=await fetchJsonWithTimeout(candidate.origin+candidate.registryPath+query,queryTimeoutMs)
        return {candidate,data}
    }))
    let results:DiscoveredService[]=[]
    let seenServers=new Set<string>()
    let seenServices=new Set<string>()
    for(let {candidate,data} of fetched){
        if(data==null||typeof data!=='object')continue
        if(localOrigins.includes(candidate.origin))continue
        let instanceId=typeof data.instanceId==='string'&&data.instanceId!==''?data.instanceId:null
        if(localInstanceId!=null&&instanceId!=null&&instanceId===localInstanceId)continue
        let serverKey=instanceId??candidate.origin
        if(seenServers.has(serverKey))continue
        seenServers.add(serverKey)
        let services=Array.isArray(data.services)?data.services:[]
        for(let rawService of services){
            let info=parseServiceInfo(rawService)
            if(info==null)continue
            if(options?.packageName!=null&&info.packageName!==options.packageName)continue
            if(options?.serviceName!=null&&info.serviceName!==options.serviceName)continue
            let dedupeKey=serverKey+'|'+info.packageName+'/'+info.serviceName
            if(seenServices.has(dedupeKey))continue
            seenServices.add(dedupeKey)
            results.push({
                ...info,
                host:candidate.host,
                port:candidate.port,
                origin:candidate.origin,
                url:candidate.origin+info.path,
            })
        }
    }
    results.sort((a,b)=>{
        let ka=a.origin+a.path
        let kb=b.origin+b.path
        return ka<kb?-1:(ka>kb?1:0)
    })
    return results
}

export async function onServerStartup(){
    if(builtinRegistered)return
    builtinRegistered=true
    try{
        await registerService({
            packageName:getThisPackageName(),
            serviceName:registryServiceName,
            description:'Discover the services currently registered on this server.',
            handler:{
                fetch:async (request:Request)=>{
                    let headers=new Headers({
                        'content-type':'application/json; charset=utf-8',
                        'cache-control':'no-store',
                        'access-control-allow-origin':'*',
                    })
                    if(request.method==='OPTIONS'){
                        headers.set('access-control-allow-methods','GET, HEAD, OPTIONS')
                        return new Response(null,{status:204,headers})
                    }
                    if(request.method!=='GET'&&request.method!=='HEAD'){
                        return new Response(JSON.stringify({error:'Method not allowed'}),{status:405,headers})
                    }
                    let url=new URL(request.url)
                    let packageName=url.searchParams.get('packageName')
                    let serviceName=url.searchParams.get('serviceName')
                    let list=await listLocalServices()
                    if(packageName!=null)list=list.filter(t1=>t1.packageName===packageName)
                    if(serviceName!=null)list=list.filter(t1=>t1.serviceName===serviceName)
                    let body=JSON.stringify({instanceId:registryInstanceId,services:list},null,2)
                    return new Response(request.method==='HEAD'?null:body,{status:200,headers})
                },
            },
        })
    }catch(err){
        builtinRegistered=false
        console.error('Failed to register built-in network service registry:',err)
    }
}
