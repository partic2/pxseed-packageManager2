import { requirejs } from 'partic2/jsutils1/base'
import { GetPersistentConfig, SavePersistentConfig } from 'partic2/jsutils1/webutils'

let __name__ = requirejs.getLocalRequireModule(require)

export interface FileOpenHandlerRegistration {
    id: string
    title: string
    extension: string[]
    priority: number
    module: string
    exportName?: string
    enabled: boolean
    source: 'installed' | 'manual'
    ownerPackage?: string
}

export interface FileOpenHandlerInput {
    id?: string
    title?: string
    extension?: string[] | string
    priority?: number
    module: string
    exportName?: string
    enabled?: boolean
    source?: 'installed' | 'manual'
    ownerPackage?: string
}

interface RegistryConfig {
    handlers?: FileOpenHandlerRegistration[]
}

//Serialize all read-modify-write operations so concurrent onInstalled calls and
//WebUI edits do not overwrite each other.
let opQueue: Promise<any> = Promise.resolve()

function serialize<T>(fn: () => Promise<T>): Promise<T> {
    let result = opQueue.then(fn, fn)
    opQueue = result.then(() => { }, () => { })
    return result
}

function normalizeExtensions(raw: any): string[] {
    let values: string[] = []
    if (typeof raw === 'string') {
        values = raw.split(/[,;\s]+/)
    } else if (Array.isArray(raw)) {
        values = raw.map(t1 => String(t1))
    }
    let result: string[] = []
    for (let value of values) {
        let ext = value.trim().toLowerCase()
        if (ext === '') continue
        if (ext !== '*' && !ext.startsWith('.')) ext = '.' + ext
        if (!result.includes(ext)) result.push(ext)
    }
    return result
}

function normalizeRegistration(raw: any, fallback?: Partial<FileOpenHandlerRegistration>): FileOpenHandlerRegistration {
    let module = typeof raw?.module === 'string' ? raw.module.trim() : ''
    if (module === '') throw new Error('Module ID is required.')
    let extension = normalizeExtensions(raw?.extension ?? raw?.extensions ?? fallback?.extension)
    if (extension.length === 0) throw new Error('At least one file extension is required.')
    let title = typeof raw?.title === 'string' && raw.title.trim() !== ''
        ? raw.title.trim()
        : (fallback?.title ?? module.split('/').pop() ?? module)
    let priorityValue = raw?.priority !== undefined ? Number(raw.priority) : (fallback?.priority ?? 0)
    if (!Number.isFinite(priorityValue)) priorityValue = 0
    let priority = Math.trunc(priorityValue)
    let exportName = raw?.exportName !== undefined
        ? String(raw.exportName).trim()
        : (fallback?.exportName ?? '')
    let enabled = raw?.enabled !== undefined
        ? raw.enabled !== false
        : (fallback?.enabled ?? true)
    let source: 'installed' | 'manual' = raw?.source === 'installed'
        ? 'installed'
        : (raw?.source === 'manual' ? 'manual' : (fallback?.source ?? 'manual'))
    let ownerPackage = raw?.ownerPackage !== undefined
        ? String(raw.ownerPackage).trim()
        : (fallback?.ownerPackage ?? '')
    let id = raw?.id !== undefined && String(raw.id).trim() !== ''
        ? String(raw.id).trim()
        : fallback?.id
    if (id == null) {
        id = 'manual:' + Date.now().toString(36) + ':' + Math.random().toString(36).substring(2, 8)
    }
    let result: FileOpenHandlerRegistration = {
        id, title, extension, priority, module, enabled, source,
    }
    if (exportName !== '') result.exportName = exportName
    if (ownerPackage !== '') result.ownerPackage = ownerPackage
    return result
}

async function readList(): Promise<FileOpenHandlerRegistration[]> {
    let cfg = await GetPersistentConfig(__name__) as RegistryConfig
    let raw = cfg?.handlers
    let list: FileOpenHandlerRegistration[] = []
    if (Array.isArray(raw)) {
        for (let item of raw) {
            try {
                list.push(normalizeRegistration(item))
            } catch { }
        }
    }
    return list
}

async function writeList(list: FileOpenHandlerRegistration[]): Promise<void> {
    let cfg = await GetPersistentConfig(__name__) as RegistryConfig
    cfg = cfg ?? {}
    cfg.handlers = list
    await SavePersistentConfig(__name__, cfg)
}

export async function listFileOpenHandlers(): Promise<FileOpenHandlerRegistration[]> {
    return await serialize(async () => await readList())
}

/** Add a new registration or update an existing one by id. */
export async function saveFileOpenHandler(input: FileOpenHandlerInput): Promise<FileOpenHandlerRegistration> {
    return await serialize(async () => {
        let list = await readList()
        let index = input?.id != null && input.id !== ''
            ? list.findIndex(t1 => t1.id === input.id)
            : -1
        let registered: FileOpenHandlerRegistration
        if (index >= 0) {
            let existing = list[index]
            registered = normalizeRegistration({
                ...existing,
                ...input,
                id: existing.id,
                source: existing.source,
                ownerPackage: existing.ownerPackage,
            }, existing)
            list[index] = registered
        } else {
            registered = normalizeRegistration(input)
            let usedIds = new Set(list.map(t1 => t1.id))
            if (usedIds.has(registered.id)) {
                let baseId = registered.id
                let suffix = 2
                while (usedIds.has(baseId + ':' + suffix)) suffix++
                registered = { ...registered, id: baseId + ':' + suffix }
            }
            list.push(registered)
        }
        await writeList(list)
        return registered
    })
}

export async function removeFileOpenHandler(id: string): Promise<boolean> {
    return await serialize(async () => {
        let list = await readList()
        let next = list.filter(t1 => t1.id !== id)
        if (next.length === list.length) return false
        await writeList(next)
        return true
    })
}

export async function setFileOpenHandlerEnabled(id: string, enabled: boolean): Promise<FileOpenHandlerRegistration | null> {
    return await serialize(async () => {
        let list = await readList()
        let index = list.findIndex(t1 => t1.id === id)
        if (index < 0) return null
        let next: FileOpenHandlerRegistration = { ...list[index], enabled: enabled === true }
        list[index] = next
        await writeList(list)
        return next
    })
}

/**
 * Replace all registrations owned by an installed package (for example during
 * its onInstalled lifecycle listener). Manual registrations are preserved.
 */
export async function registerPackageFileOpenHandlers(
    pkgName: string,
    entries: FileOpenHandlerInput[]
): Promise<FileOpenHandlerRegistration[]> {
    return await serialize(async () => {
        let list = await readList()
        let filtered = list.filter(t1 => t1.ownerPackage !== pkgName)
        let usedIds = new Set(filtered.map(t1 => t1.id))
        let added: FileOpenHandlerRegistration[] = []
        let idx = 0
        if (Array.isArray(entries)) {
            for (let entry of entries) {
                let registered = normalizeRegistration({
                    ...entry,
                    source: 'installed',
                    ownerPackage: pkgName,
                })
                if (registered.source !== 'installed' || registered.ownerPackage !== pkgName) {
                    registered = { ...registered, source: 'installed', ownerPackage: pkgName }
                }
                if (usedIds.has(registered.id)) {
                    let baseId = registered.id
                    let suffix = 2
                    while (usedIds.has(baseId + ':' + suffix)) suffix++
                    registered = { ...registered, id: baseId + ':' + suffix }
                }
                usedIds.add(registered.id)
                added.push(registered)
                idx++
            }
        }
        await writeList(filtered.concat(added))
        return added
    })
}

export async function removePackageFileOpenHandlers(pkgName: string): Promise<number> {
    return await serialize(async () => {
        let list = await readList()
        let next = list.filter(t1 => t1.ownerPackage !== pkgName)
        let removed = list.length - next.length
        if (removed > 0) await writeList(next)
        return removed
    })
}

/** Package lifecycle hook: clean registrations owned by an uninstalled package. */
export async function onPackageUninstalled(pkgName: string) {
    if (typeof pkgName !== 'string' || pkgName === '') return
    await removePackageFileOpenHandlers(pkgName)
}
