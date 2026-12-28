import { FileHandler, FileHandlerContext, fileHandlerRegistry } from './fileviewerlib'
import { getPersistentRegistered, importRemoteModule, ServerHostWorker1RpcName } from 'partic2/pxprpcClient/registry'
import type { FileOpenHandlerRegistration } from '../fileopenregistry'

const SYNC_TTL_MS = 1500

let registeredHandlers = new Map<string, FileHandler>()
let lastSyncAt = 0
let syncTask: Promise<void> | null = null

async function loadModule(moduleId: string): Promise<any> {
    return await import(moduleId)
}

class RegisteredFileHandler extends FileHandler {
    registration: FileOpenHandlerRegistration

    constructor(registration: FileOpenHandlerRegistration) {
        super()
        this.registration = registration
        this.title = registration.title
        this.extension = registration.extension.slice()
        this.priority = registration.priority
    }
    async open(ctx: FileHandlerContext, filePath: string) {
        let handler = await this.resolveHandler()
        await handler.open(ctx, filePath)
    }
    private async resolveHandler(): Promise<{ open: (ctx: FileHandlerContext, filePath: string) => Promise<void> }> {
        let reg = this.registration
        let mod: any
        try {
            mod = await loadModule(reg.module)
        } catch (err: any) {
            throw new Error('Failed to load file handler module "' + reg.module + '": ' + (err?.message ?? String(err)))
        }
        if (mod == null) throw new Error('File handler module not found: ' + reg.module)
        let exportName = reg.exportName?.trim() ?? ''
        let target: any
        if (exportName !== '') {
            target = mod[exportName]
            if (target == null) {
                throw new Error('Export "' + exportName + '" not found in module ' + reg.module)
            }
        } else {
            target = mod.default ?? mod.fileHandler ?? mod.handler ?? mod.createFileHandler ?? mod
        }
        if (typeof target === 'function') {
            let isClass = false
            try {
                isClass = target.prototype != null && typeof target.prototype.open === 'function'
            } catch { }
            if (isClass) {
                target = new target()
            } else {
                target = await target()
            }
        }
        if (target == null || typeof target.open !== 'function') {
            throw new Error('Registered handler is invalid: ' + reg.module + (exportName !== '' ? '#' + exportName : ''))
        }
        return target
    }
}

function applyRegistrations(list: FileOpenHandlerRegistration[]) {
    for (let handler of registeredHandlers.values()) {
        fileHandlerRegistry.unregister(handler)
    }
    registeredHandlers = new Map()
    for (let reg of list) {
        if (reg == null || reg.enabled === false) continue
        if (!Array.isArray(reg.extension) || reg.extension.length === 0) continue
        let handler = new RegisteredFileHandler(reg)
        registeredHandlers.set(reg.id, handler)
        fileHandlerRegistry.register(handler)
    }
}

async function fetchRegistrations(): Promise<FileOpenHandlerRegistration[] | null> {
    try {
        let rpc = await getPersistentRegistered(ServerHostWorker1RpcName)
        if (rpc == null) return null
        let conn = await rpc.ensureConnected()
        let registry: any = await importRemoteModule(conn, 'partic2/packageManager2/fileopenregistry')
        let list = await registry.listFileOpenHandlers()
        return Array.isArray(list) ? list : []
    } catch (err) {
        return null
    }
}

async function doSync() {
    let list = await fetchRegistrations()
    if (list != null) applyRegistrations(list)
    lastSyncAt = Date.now()
}

export function invalidateFileOpenHandlersCache() {
    lastSyncAt = 0
}

export async function ensureFileOpenHandlersLoaded(force: boolean = false): Promise<void> {
    if (!force && syncTask == null && lastSyncAt > 0 && Date.now() - lastSyncAt < SYNC_TTL_MS) return
    if (syncTask != null) {
        await syncTask
        if (!force) return
    }
    syncTask = doSync()
    try {
        await syncTask
    } finally {
        syncTask = null
    }
}

export async function refreshFileOpenHandlers(): Promise<void> {
    invalidateFileOpenHandlersCache()
    await ensureFileOpenHandlersLoaded(true)
}
