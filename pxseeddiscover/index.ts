import { GenerateRandomString, GetCurrentTime, mutex, requirejs } from 'partic2/jsutils1/base'
import { GetPersistentConfig, SavePersistentConfig } from 'partic2/jsutils1/webutils'

//Pairing state and paired peers live in ServerHostWorker1. Browser callers should invoke
//stateful functions through importRemoteModule(ServerHostWorker1Rpc, thisModule).
//discoverPxseedServices and connectPxseed are client helpers that can also run directly.

let __name__=requirejs.getLocalRequireModule(require)

const PACKAGE_NAME='partic2/packageManager2'
const SERVICE_NAME='pxseeddiscover'
const PROTOCOL='pxseeddiscover.v1'
const SERVICE_PATH_SUFFIX='/api/'+PACKAGE_NAME+'/'+SERVICE_NAME

export interface PxseedPublicInfo{
    protocol:'pxseeddiscover.v1'
    serverId:string
    name:string
    pxseedBase:string
    pxprpcPath:string
    servicePath:string
    keyRequired:boolean
}

export interface PxseedDiscoveredService extends PxseedPublicInfo{
    host:string
    port:number
    origin:string
    serviceUrl:string
    pxprpcUrl:string
}

export interface PxseedConnectionTarget{
    host:string
    port:number
    pxseedBase?:string
    pxprpcKey?:string|null
}

export interface PxseedConnection{
    client:any
    wsUrl:string
    host:string
    port:number
    pxseedBase:string
    close:()=>Promise<void>
}

export interface PairedPeer{
    serverId:string
    name:string
    pxseedBase:string
    pxprpcKey:string|null
    pairedAt:number
    originHint?:string
    serviceUrlHint?:string
}

interface StoredDiscoveryConfig{
    serverId?:string
    name?:string
    enabled?:boolean
    peers?:Record<string,PairedPeer>
}

interface LocalRuntimeInfo{
    pxseedBase:string
    pxprpcKey:string|null
}

interface PairingRequester{
    serverId:string
    name:string
    pxseedBase:string
    origin?:string
}

type IncomingPairingStatus='pending'|'approved'|'rejected'|'paired'

interface IncomingPairingSession{
    sessionId:string
    token:string
    requester:PairingRequester
    status:IncomingPairingStatus
    createdAt:number
    pairedAt?:number
    requesterPxprpcKey?:string|null
}

export interface IncomingPairingView{
    sessionId:string
    requester:PairingRequester
    status:IncomingPairingStatus
    createdAt:number
    pairedAt?:number
}

export interface OutgoingPairingView{
    sessionId:string
    targetUrl:string
    targetOrigin:string
    targetServerId?:string
    status:'requested'|'approved'|'paired'|'rejected'|'failed'
    createdAt:number
    responder?:PxseedPublicInfo
    peer?:PairedPeer
    error?:string
}

interface OutgoingPairingSession{
    sessionId:string
    token:string
    targetUrl:string
    targetOrigin:string
    targetServerId?:string
    status:'requested'|'approved'|'paired'|'rejected'|'failed'
    createdAt:number
    responder?:PxseedPublicInfo
    peer?:PairedPeer
    error?:string
}

let configMutex=new mutex()
let cachedLocalRuntime:LocalRuntimeInfo|null=null
let incomingSessions=new Map<string,IncomingPairingSession>()
let outgoingSessions=new Map<string,OutgoingPairingSession>()
let discoverServiceRegistered=false
let discoveryToggleMutex=new mutex()
const maxIncomingSessions=100
const pairingRequestTimeoutMs=5000

function normalizePxseedBase(raw:any){
    let base=typeof raw==='string'?raw.trim():'/pxseed'
    if(base===''||base==='/')return ''
    if(base.includes('\\')||base.includes('?')||base.includes('#')){
        throw new Error('Invalid pxseedBase "'+raw+'".')
    }
    if(!base.startsWith('/'))base='/'+base
    while(base.length>1&&base.endsWith('/'))base=base.slice(0,-1)
    return base
}

function normalizeOriginHint(raw:any){
    if(typeof raw!=='string')return undefined
    let value=raw.trim()
    if(value==='')return undefined
    try{
        let url=new URL(value)
        if(url.protocol!=='http:'&&url.protocol!=='https:')return undefined
        return url.origin
    }catch(err){
        return undefined
    }
}

function formatUrlHost(host:string){
    return host.includes(':')&&!host.startsWith('[')?'['+host+']':host
}

function getBrowserOriginHint(){
    let loc:any=(globalThis as any).location
    if(loc!=null&&typeof loc.origin==='string'&&loc.origin.startsWith('http')){
        return normalizeOriginHint(loc.origin)
    }
    return undefined
}

async function getLocalRuntimeInfo():Promise<LocalRuntimeInfo>{
    if(cachedLocalRuntime!=null)return cachedLocalRuntime
    let {defaultPxseedServer2023Invoker}=await import('pxseedServer2023/clientFunction')
    await defaultPxseedServer2023Invoker.init()
    let cfg=await defaultPxseedServer2023Invoker.getConfig()
    let pxseedBase=normalizePxseedBase(cfg?.pxseedBase)
    let pxprpcKey=cfg?.pxprpcKey
    if(typeof pxprpcKey!=='string')pxprpcKey=null
    cachedLocalRuntime={pxseedBase,pxprpcKey}
    return cachedLocalRuntime
}

async function loadConfigInternal(){
    let raw=await GetPersistentConfig(__name__) as any
    let cfg:StoredDiscoveryConfig=(raw!=null&&typeof raw==='object'&&!Array.isArray(raw))?raw:{}
    let changed=false
    if(typeof cfg.serverId!=='string'||cfg.serverId===''){
        cfg.serverId=GenerateRandomString(32)
        changed=true
    }
    if(typeof cfg.name!=='string'){
        cfg.name=''
        changed=true
    }
    if(typeof cfg.enabled!=='boolean'){
        cfg.enabled=false
        changed=true
    }
    if(cfg.peers==null||typeof cfg.peers!=='object'||Array.isArray(cfg.peers)){
        cfg.peers={}
        changed=true
    }
    if(changed)await SavePersistentConfig(__name__,cfg)
    return cfg
}

async function readStoredConfig(){
    return await configMutex.exec(async()=>await loadConfigInternal())
}

async function updateStoredConfig<T>(updater:(cfg:StoredDiscoveryConfig)=>T|Promise<T>):Promise<T>{
    return await configMutex.exec(async()=>{
        let cfg=await loadConfigInternal()
        let result=await updater(cfg)
        await SavePersistentConfig(__name__,cfg)
        return result
    })
}

function clonePairedPeer(raw:any):PairedPeer|null{
    if(raw==null||typeof raw!=='object')return null
    if(typeof raw.serverId!=='string'||raw.serverId==='')return null
    let pxseedBase:string
    try{
        pxseedBase=normalizePxseedBase(raw.pxseedBase)
    }catch(err){
        return null
    }
    let pxprpcKey:string|null=null
    if(typeof raw.pxprpcKey==='string')pxprpcKey=raw.pxprpcKey
    let peer:PairedPeer={
        serverId:raw.serverId,
        name:typeof raw.name==='string'?raw.name:'',
        pxseedBase,
        pxprpcKey,
        pairedAt:typeof raw.pairedAt==='number'?raw.pairedAt:0,
    }
    if(typeof raw.originHint==='string'&&raw.originHint!=='')peer.originHint=raw.originHint
    if(typeof raw.serviceUrlHint==='string'&&raw.serviceUrlHint!=='')peer.serviceUrlHint=raw.serviceUrlHint
    return peer
}

async function savePairedPeer(peer:PairedPeer){
    return await updateStoredConfig((cfg)=>{
        cfg.peers![peer.serverId]=peer
        return peer
    })
}

async function getLocalIdentity(){
    let cfg=await readStoredConfig()
    let runtime=await getLocalRuntimeInfo()
    return {
        serverId:cfg.serverId!,
        name:cfg.name??'',
        pxseedBase:runtime.pxseedBase,
        pxprpcKey:runtime.pxprpcKey,
    }
}

function makeCorsHeaders(){
    return new Headers({
        'access-control-allow-origin':'*',
        'access-control-allow-methods':'GET, POST, OPTIONS',
        'access-control-allow-headers':'Content-Type',
        'cache-control':'no-store',
    })
}

function jsonResponse(body:any,status=200){
    let headers=makeCorsHeaders()
    headers.set('content-type','application/json; charset=utf-8')
    return new Response(JSON.stringify(body),{status,headers})
}

function errorResponse(status:number,error:string){
    return jsonResponse({error},status)
}

function publicInfoFromIdentity(identity:{serverId:string,name:string,pxseedBase:string,pxprpcKey:string|null},servicePath?:string):PxseedPublicInfo{
    let base=identity.pxseedBase
    return {
        protocol:PROTOCOL,
        serverId:identity.serverId,
        name:identity.name,
        pxseedBase:base,
        pxprpcPath:base+'/pxprpc/0',
        servicePath:servicePath??(base+SERVICE_PATH_SUFFIX),
        keyRequired:identity.pxprpcKey!=null,
    }
}

function parsePublicInfo(raw:any):PxseedPublicInfo|null{
    if(raw==null||typeof raw!=='object'||Array.isArray(raw))return null
    if(raw.protocol!==PROTOCOL)return null
    if(typeof raw.serverId!=='string'||raw.serverId===''||raw.serverId.length>256)return null
    let name=typeof raw.name==='string'?raw.name.slice(0,256):''
    let pxseedBase:string
    try{
        pxseedBase=normalizePxseedBase(raw.pxseedBase)
    }catch(err){
        return null
    }
    return {
        protocol:PROTOCOL,
        serverId:raw.serverId,
        name,
        pxseedBase,
        pxprpcPath:pxseedBase+'/pxprpc/0',
        servicePath:pxseedBase+SERVICE_PATH_SUFFIX,
        keyRequired:raw.keyRequired===true,
    }
}

function parseRequester(raw:any):PairingRequester|null{
    if(raw==null||typeof raw!=='object'||Array.isArray(raw))return null
    if(typeof raw.serverId!=='string'||raw.serverId.trim()===''||raw.serverId.length>256)return null
    let pxseedBase:string
    try{
        pxseedBase=normalizePxseedBase(raw.pxseedBase)
    }catch(err){
        return null
    }
    let requester:PairingRequester={
        serverId:raw.serverId.trim(),
        name:typeof raw.name==='string'?raw.name.trim().slice(0,256):'',
        pxseedBase,
    }
    let origin=normalizeOriginHint(raw.origin)
    if(origin!=null)requester.origin=origin
    return requester
}

function isValidSessionToken(raw:any){
    return typeof raw==='string'&&raw.length>=8&&raw.length<=256&&!/[\x00-\x1f\x7f]/.test(raw)
}

async function readJsonBody(request:Request){
    try{
        let data=await request.json()
        if(data==null||typeof data!=='object'||Array.isArray(data))return null
        return data as Record<string,any>
    }catch(err){
        return null
    }
}

function pruneIncomingSessions(){
    if(incomingSessions.size<maxIncomingSessions)return
    let cutoff=GetCurrentTime().getTime()-30*60*1000
    for(let [key,session] of incomingSessions){
        if(session.status!=='approved'&&session.status!=='paired'&&session.createdAt<cutoff){
            incomingSessions.delete(key)
        }
    }
}

function incomingSessionView(session:IncomingPairingSession):IncomingPairingView{
    let view:IncomingPairingView={
        sessionId:session.sessionId,
        requester:{...session.requester},
        status:session.status,
        createdAt:session.createdAt,
    }
    if(session.pairedAt!=null)view.pairedAt=session.pairedAt
    return view
}

function outgoingSessionView(session:OutgoingPairingSession):OutgoingPairingView{
    let view:OutgoingPairingView={
        sessionId:session.sessionId,
        targetUrl:session.targetUrl,
        targetOrigin:session.targetOrigin,
        status:session.status,
        createdAt:session.createdAt,
    }
    if(session.targetServerId!=null)view.targetServerId=session.targetServerId
    if(session.responder!=null)view.responder={...session.responder}
    if(session.peer!=null)view.peer={...session.peer}
    if(session.error!=null)view.error=session.error
    return view
}

async function handleHttpRequest(request:Request){
    if(request.method==='OPTIONS'){
        return new Response(null,{status:204,headers:makeCorsHeaders()})
    }
    if(request.method!=='POST'){
        return errorResponse(405,'Method not allowed.')
    }
    let body=await readJsonBody(request)
    if(body==null)return errorResponse(400,'Invalid JSON body.')
    let runtime=await getLocalRuntimeInfo()
    let servicePath=runtime.pxseedBase+SERVICE_PATH_SUFFIX
    let action=body.action
    if(action==='info'){
        let identity=await getLocalIdentity()
        return jsonResponse(publicInfoFromIdentity(identity,servicePath))
    }
    if(action==='pair.request'){
        let sessionId=body.sessionId
        let token=body.token
        if(!isValidSessionToken(sessionId)||!isValidSessionToken(token)){
            return errorResponse(400,'Invalid sessionId or token.')
        }
        let requester=parseRequester(body.requester)
        if(requester==null)return errorResponse(400,'Invalid requester info.')
        let identity=await getLocalIdentity()
        if(requester.serverId===identity.serverId){
            return errorResponse(400,'Cannot pair with self.')
        }
        pruneIncomingSessions()
        let existing=incomingSessions.get(sessionId)
        if(existing!=null){
            if(existing.token===token&&existing.requester.serverId===requester.serverId){
                return jsonResponse({status:existing.status,sessionId,responder:publicInfoFromIdentity(identity,servicePath)})
            }
            return errorResponse(409,'Pairing session already exists.')
        }
        if(incomingSessions.size>=maxIncomingSessions){
            return errorResponse(429,'Too many pending pairing requests.')
        }
        let session:IncomingPairingSession={
            sessionId,
            token,
            requester,
            status:'pending',
            createdAt:GetCurrentTime().getTime(),
        }
        incomingSessions.set(sessionId,session)
        return jsonResponse({
            status:'pending',
            sessionId,
            responder:publicInfoFromIdentity(identity,servicePath),
        })
    }
    if(action==='pair.status'){
        let sessionId=body.sessionId
        let token=body.token
        if(typeof sessionId!=='string'||typeof token!=='string'){
            return errorResponse(400,'Invalid sessionId or token.')
        }
        let session=incomingSessions.get(sessionId)
        if(session==null)return errorResponse(404,'Pairing session not found.')
        if(session.token!==token)return errorResponse(403,'Invalid pairing token.')
        if(session.status==='pending')return jsonResponse({status:'pending'})
        if(session.status==='rejected')return jsonResponse({status:'rejected'})
        let identity=await getLocalIdentity()
        return jsonResponse({
            status:session.status,
            responder:publicInfoFromIdentity(identity,servicePath),
            pxprpcKey:identity.pxprpcKey,
        })
    }
    if(action==='pair.confirm'){
        let sessionId=body.sessionId
        let token=body.token
        if(typeof sessionId!=='string'||typeof token!=='string'){
            return errorResponse(400,'Invalid sessionId or token.')
        }
        let session=incomingSessions.get(sessionId)
        if(session==null)return errorResponse(404,'Pairing session not found.')
        if(session.token!==token)return errorResponse(403,'Invalid pairing token.')
        if(session.status!=='approved'&&session.status!=='paired'){
            return errorResponse(409,'Pairing request has not been approved.')
        }
        let requesterKey=body.pxprpcKey
        if(requesterKey!==null&&requesterKey!==undefined&&typeof requesterKey!=='string'){
            return errorResponse(400,'Invalid pxprpcKey.')
        }
        if(requesterKey===undefined)requesterKey=null
        if(session.status==='paired'){
            if(session.requesterPxprpcKey===requesterKey){
                let identity=await getLocalIdentity()
                return jsonResponse({status:'paired',responder:publicInfoFromIdentity(identity,servicePath)})
            }
            return errorResponse(409,'Pairing session already completed.')
        }
        session.status='paired'
        session.pairedAt=GetCurrentTime().getTime()
        session.requesterPxprpcKey=requesterKey
        let serviceUrlHint: string|undefined
        if(session.requester.origin!=null){
            serviceUrlHint=session.requester.origin+session.requester.pxseedBase+SERVICE_PATH_SUFFIX
        }
        let peer:PairedPeer={
            serverId:session.requester.serverId,
            name:session.requester.name,
            pxseedBase:session.requester.pxseedBase,
            pxprpcKey:requesterKey,
            pairedAt:session.pairedAt,
        }
        if(session.requester.origin!=null)peer.originHint=session.requester.origin
        if(serviceUrlHint!=null)peer.serviceUrlHint=serviceUrlHint
        await savePairedPeer(peer)
        let identity=await getLocalIdentity()
        return jsonResponse({
            status:'paired',
            responder:publicInfoFromIdentity(identity,servicePath),
        })
    }
    return errorResponse(400,'Unknown action.')
}

export async function getLocalPxseedInfo():Promise<PxseedPublicInfo>{
    let identity=await getLocalIdentity()
    return publicInfoFromIdentity(identity)
}

export async function setPxseedDisplayName(name:string){
    if(typeof name!=='string')throw new Error('name must be a string.')
    let clean=name.trim().slice(0,256)
    await updateStoredConfig((cfg)=>{
        cfg.name=clean
    })
}

export async function listPairingSessions(){
    pruneIncomingSessions()
    return {
        incoming:Array.from(incomingSessions.values()).map(incomingSessionView),
        outgoing:Array.from(outgoingSessions.values()).map(outgoingSessionView),
    }
}

export async function approveIncomingPairing(sessionId:string){
    if(typeof sessionId!=='string')throw new Error('Invalid sessionId.')
    let session=incomingSessions.get(sessionId)
    if(session==null)throw new Error('Pairing request not found.')
    if(session.status!=='pending')throw new Error('Pairing request is not pending.')
    session.status='approved'
    return incomingSessionView(session)
}

export async function rejectIncomingPairing(sessionId:string){
    if(typeof sessionId!=='string')throw new Error('Invalid sessionId.')
    let session=incomingSessions.get(sessionId)
    if(session==null)throw new Error('Pairing request not found.')
    if(session.status==='paired')throw new Error('Pairing is already completed.')
    session.status='rejected'
    return incomingSessionView(session)
}

export async function listPairedPeers():Promise<PairedPeer[]>{
    let cfg=await readStoredConfig()
    let result:PairedPeer[]=[]
    for(let key of Object.keys(cfg.peers??{})){
        let peer=clonePairedPeer(cfg.peers![key])
        if(peer!=null)result.push(peer)
    }
    result.sort((a,b)=>{
        if(a.name!==b.name)return a.name<b.name?-1:1
        return a.serverId<b.serverId?-1:(a.serverId>b.serverId?1:0)
    })
    return result
}

export async function removePairedPeer(serverId:string){
    if(typeof serverId!=='string'||serverId==='')throw new Error('Invalid serverId.')
    return await updateStoredConfig((cfg)=>{
        let existed=cfg.peers!=null&&cfg.peers[serverId]!=null
        if(cfg.peers!=null)delete cfg.peers[serverId]
        return existed
    })
}

function normalizeServiceUrl(target:any){
    let raw:string
    if(typeof target==='string'){
        raw=target
    }else if(target!=null&&typeof target==='object'&&typeof target.serviceUrl==='string'){
        raw=target.serviceUrl
    }else{
        throw new Error('Invalid pairing target; provide a serviceUrl or a discovered pxseed service.')
    }
    let url:URL
    try{
        url=new URL(raw)
    }catch(err){
        throw new Error('Invalid pxseeddiscover service URL.')
    }
    if(url.protocol!=='http:'&&url.protocol!=='https:'){
        throw new Error('Unsupported pxseeddiscover service URL protocol.')
    }
    if(!url.pathname.endsWith(SERVICE_PATH_SUFFIX)){
        throw new Error('Invalid pxseeddiscover service URL path.')
    }
    url.search=''
    url.hash=''
    return {serviceUrl:url.origin+url.pathname,origin:url.origin}
}

async function postJson(url:string,body:any,timeoutMs=pairingRequestTimeoutMs){
    let controller=new AbortController()
    let timer=setTimeout(()=>controller.abort(),timeoutMs)
    try{
        let response=await fetch(url,{
            method:'POST',
            headers:{
                'content-type':'application/json',
                'accept':'application/json',
            },
            body:JSON.stringify(body),
            signal:controller.signal,
        })
        let data:any=null
        try{
            data=await response.json()
        }catch(err){}
        if(!response.ok){
            let message=(data!=null&&typeof data==='object'&&typeof data.error==='string')?data.error:('HTTP '+response.status)
            throw new Error('Request '+url+' failed: '+message)
        }
        if(data==null||typeof data!=='object'||Array.isArray(data)){
            throw new Error('Invalid response from '+url)
        }
        return data as Record<string,any>
    }finally{
        clearTimeout(timer)
    }
}

export async function requestPairing(target:string|PxseedDiscoveredService,options?:{originHint?:string}){
    let {serviceUrl,origin:targetOrigin}=normalizeServiceUrl(target)
    let targetServerId=typeof target==='string'?undefined:target.serverId
    let identity=await getLocalIdentity()
    let sessionId=GenerateRandomString(24)
    let token=GenerateRandomString(32)
    let requester:PairingRequester={
        serverId:identity.serverId,
        name:identity.name,
        pxseedBase:identity.pxseedBase,
    }
    let originHint=normalizeOriginHint(options?.originHint)??getBrowserOriginHint()
    if(originHint!=null)requester.origin=originHint
    let data=await postJson(serviceUrl,{
        action:'pair.request',
        sessionId,
        token,
        requester,
    })
    if(data.status!=='pending'){
        throw new Error('Pairing request was not accepted: '+String(data.status))
    }
    let responder=parsePublicInfo(data.responder)
    let session:OutgoingPairingSession={
        sessionId,
        token,
        targetUrl:serviceUrl,
        targetOrigin,
        status:'requested',
        createdAt:GetCurrentTime().getTime(),
    }
    if(targetServerId!=null)session.targetServerId=targetServerId
    else if(responder!=null)session.targetServerId=responder.serverId
    if(responder!=null)session.responder=responder
    outgoingSessions.set(sessionId,session)
    return outgoingSessionView(session)
}

export async function pollOutgoingPairing(sessionId:string):Promise<OutgoingPairingView>{
    let session=outgoingSessions.get(sessionId)
    if(session==null)throw new Error('Outgoing pairing session not found.')
    if(session.status==='paired'||session.status==='rejected'||session.status==='failed'){
        return outgoingSessionView(session)
    }
    try{
        let statusData=await postJson(session.targetUrl,{
            action:'pair.status',
            sessionId:session.sessionId,
            token:session.token,
        })
        let status=statusData.status
        if(status==='pending'){
            session.status='requested'
            delete session.error
            return outgoingSessionView(session)
        }
        if(status==='rejected'){
            session.status='rejected'
            delete session.error
            return outgoingSessionView(session)
        }
        if(status!=='approved'&&status!=='paired'){
            throw new Error('Unknown pairing status: '+String(status))
        }
        let responder=parsePublicInfo(statusData.responder)
        if(responder==null)throw new Error('Invalid responder info in pairing response.')
        if(!('pxprpcKey' in statusData)||(statusData.pxprpcKey!==null&&typeof statusData.pxprpcKey!=='string')){
            throw new Error('Invalid pxprpcKey in pairing response.')
        }
        let responderKey=statusData.pxprpcKey as string|null
        if(status!=='paired'){
            let identity=await getLocalIdentity()
            let confirmData=await postJson(session.targetUrl,{
                action:'pair.confirm',
                sessionId:session.sessionId,
                token:session.token,
                pxprpcKey:identity.pxprpcKey,
            })
            if(confirmData.status!=='paired'){
                throw new Error('Pairing confirmation was not accepted.')
            }
        }
        let peer:PairedPeer={
            serverId:responder.serverId,
            name:responder.name,
            pxseedBase:responder.pxseedBase,
            pxprpcKey:responderKey,
            pairedAt:GetCurrentTime().getTime(),
            originHint:session.targetOrigin,
            serviceUrlHint:session.targetUrl,
        }
        await savePairedPeer(peer)
        session.status='paired'
        session.responder=responder
        session.peer=peer
        delete session.error
        return outgoingSessionView(session)
    }catch(err:any){
        session.error=err?.message??String(err)
        throw err
    }
}

export async function waitOutgoingPairing(sessionId:string,timeoutMs=60000,pollIntervalMs=1000):Promise<OutgoingPairingView>{
    let start=GetCurrentTime().getTime()
    let deadline=start+Math.max(0,timeoutMs)
    let interval=Math.max(100,pollIntervalMs)
    while(true){
        let view=await pollOutgoingPairing(sessionId)
        if(view.status==='paired'||view.status==='rejected'||view.status==='failed'){
            return view
        }
        if(GetCurrentTime().getTime()>=deadline){
            throw new Error('Timed out waiting for pairing approval.')
        }
        await new Promise<void>((resolve)=>setTimeout(resolve,interval))
    }
}

export async function discoverPxseedServices(options?:{waitSecond?:number}):Promise<PxseedDiscoveredService[]>{
    let {discoverServices}=await import('partic2/packageManager2/networkServiceRegistry')
    let discovered=await discoverServices({
        packageName:PACKAGE_NAME,
        serviceName:SERVICE_NAME,
        waitSecond:options?.waitSecond,
    })
    if(discovered.length===0)return []
    let results=await Promise.all(discovered.map(async (service)=>{
        let info=await fetchPublicInfo(service.url)
        if(info==null)return null
        if(!service.path.endsWith(SERVICE_PATH_SUFFIX))return null
        let pathBase=service.path.substring(0,service.path.length-SERVICE_PATH_SUFFIX.length)
        if(pathBase!==info.pxseedBase)return null
        let origin=service.origin
        let wsOrigin=origin.replace(/^http/,'ws')
        let pxprpcUrl=wsOrigin+info.pxseedBase+'/pxprpc/0'
        let result:PxseedDiscoveredService={
            ...info,
            host:service.host,
            port:service.port,
            origin,
            serviceUrl:service.url,
            pxprpcUrl,
        }
        return result
    }))
    let filtered=results.filter((t1):t1 is PxseedDiscoveredService=>t1!=null)
    filtered.sort((a,b)=>{
        let ka=a.serverId+'|'+a.serviceUrl
        let kb=b.serverId+'|'+b.serviceUrl
        return ka<kb?-1:(ka>kb?1:0)
    })
    return filtered
}

async function fetchPublicInfo(serviceUrl:string):Promise<PxseedPublicInfo|null>{
    let controller=new AbortController()
    let timer=setTimeout(()=>controller.abort(),3000)
    try{
        let response=await fetch(serviceUrl,{
            method:'POST',
            headers:{
                'content-type':'application/json',
                'accept':'application/json',
            },
            body:JSON.stringify({action:'info'}),
            signal:controller.signal,
        })
        if(!response.ok)return null
        return parsePublicInfo(await response.json())
    }catch(err){
        return null
    }finally{
        clearTimeout(timer)
    }
}

export async function connectPxseed(target:PxseedConnectionTarget|PxseedDiscoveredService,pxprpcKey?:string|null):Promise<PxseedConnection>{
    if(target==null||typeof target!=='object'){
        throw new Error('Invalid connection target.')
    }
    if(typeof target.host!=='string'||target.host===''||typeof target.port!=='number'||!Number.isInteger(target.port)||target.port<=0||target.port>65535){
        throw new Error('Invalid host or port.')
    }
    let pxseedBase=normalizePxseedBase(target.pxseedBase)
    let key:string|null
    if(pxprpcKey!==undefined){
        key=pxprpcKey
    }else if(typeof (target as any).pxprpcKey==='string'){
        key=(target as any).pxprpcKey
    }else{
        key=null
    }
    let wsUrl:string
    let discovered=target as PxseedDiscoveredService
    if(typeof discovered.pxprpcUrl==='string'&&discovered.pxprpcUrl!==''){
        wsUrl=discovered.pxprpcUrl
        if(!wsUrl.startsWith('ws://')&&!wsUrl.startsWith('wss://')){
            wsUrl=wsUrl.replace(/^http/,'ws')
        }
    }else{
        wsUrl='ws://'+formatUrlHost(target.host)+':'+target.port+pxseedBase+'/pxprpc/0'
    }
    if(key!=null&&key!==''){
        wsUrl+=(wsUrl.includes('?')?'&':'?')+'key='+encodeURIComponent(key)
    }
    let {WebSocketIo}=await import('pxprpc/backend')
    let {Client}=await import('pxprpc/base')
    let {RpcExtendClient1}=await import('pxprpc/extend')
    let io=await new WebSocketIo().connect(wsUrl)
    let client=new RpcExtendClient1(new Client(io))
    try{
        await client.init()
    }catch(err){
        try{
            await client.close()
        }catch(err2){}
        try{
            (io as any).close?.()
        }catch(err3){}
        throw err
    }
    return {
        client,
        wsUrl,
        host:target.host,
        port:target.port,
        pxseedBase,
        close:async ()=>{
            await client.close()
        },
    }
}

export async function connectPairedPeer(serverId:string,options?:{waitSecond?:number,refresh?:boolean}){
    if(typeof serverId!=='string'||serverId==='')throw new Error('Invalid serverId.')
    let cfg=await readStoredConfig()
    let peer=clonePairedPeer(cfg.peers?.[serverId])
    if(peer==null)throw new Error('Paired peer not found: '+serverId)
    let hintTarget:{host:string,port:number,pxseedBase:string}|null=null
    if(!options?.refresh){
        let hintUrl=peer.serviceUrlHint
        if(hintUrl==null&&peer.originHint!=null){
            hintUrl=peer.originHint+peer.pxseedBase+SERVICE_PATH_SUFFIX
        }
        if(hintUrl!=null){
            try{
                let url=new URL(hintUrl)
                let parsedPort=url.port===''?(url.protocol==='https:'?443:80):Number(url.port)
                if(url.pathname.endsWith(SERVICE_PATH_SUFFIX)){
                    let base=url.pathname.substring(0,url.pathname.length-SERVICE_PATH_SUFFIX.length)
                    hintTarget={host:url.hostname,port:parsedPort,pxseedBase:normalizePxseedBase(base)}
                }
            }catch(err){}
        }
    }
    if(hintTarget!=null){
        try{
            let conn=await connectPxseed({...hintTarget,pxprpcKey:peer.pxprpcKey})
            return {...conn,peer}
        }catch(err){}
    }
    let discovered=await discoverPxseedServices({waitSecond:options?.waitSecond??1})
    let matched=discovered.find(t1=>t1.serverId===serverId)
    if(matched==null)throw new Error('Paired pxseed server is not currently discoverable: '+serverId)
    let conn=await connectPxseed(matched,peer.pxprpcKey)
    return {...conn,peer}
}

async function registerPxseedDiscoverService(){
    if(discoverServiceRegistered)return
    let {registerService}=await import('partic2/packageManager2/networkServiceRegistry')
    await registerService({
        packageName:PACKAGE_NAME,
        serviceName:SERVICE_NAME,
        description:'Discover pxseed servers and exchange pxprpcKey through active pairing.',
        handler:{
            fetch:handleHttpRequest,
        },
    })
    discoverServiceRegistered=true
}

async function unregisterPxseedDiscoverService(){
    if(!discoverServiceRegistered)return
    let {unregisterService}=await import('partic2/packageManager2/networkServiceRegistry')
    await unregisterService(PACKAGE_NAME,SERVICE_NAME)
    discoverServiceRegistered=false
}

export async function isDiscoveryEnabled():Promise<boolean>{
    let cfg=await readStoredConfig()
    return cfg.enabled===true
}

export async function setDiscoveryEnabled(enabled:boolean){
    if(typeof enabled!=='boolean')throw new Error('enabled must be a boolean.')
    return await discoveryToggleMutex.exec(async()=>{
        if(enabled){
            await registerPxseedDiscoverService()
        }else{
            await unregisterPxseedDiscoverService()
        }
        await updateStoredConfig((cfg)=>{
            cfg.enabled=enabled
        })
        return enabled
    })
}

export async function initPxseedDiscoverService(){
    return await discoveryToggleMutex.exec(async()=>{
        let cfg=await readStoredConfig()
        if(cfg.enabled===true){
            await registerPxseedDiscoverService()
        }
    })
}
