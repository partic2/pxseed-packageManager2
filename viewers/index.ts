import { fileHandlerRegistry, FileHandler, FileHandlerContext } from './fileviewerlib'
import { TextFileHandler } from './textviewer'
import { CodeFileHandler } from './codeviewer'
import { ImageFileHandler } from './imageviewer'
import { MediaFileHandler } from './mediaviewer'
import { BinaryFileHandler } from './binaryviewer'
import { DownloadFileHandler } from './downloadfile'
import { requirejs } from '../../jsutils1/base'

let registered = false
let optionalHandlersLoading: Promise<void> | null = null

class ToolkitFileHandler extends FileHandler {
    title: string
    extension: string[]
    private impl: any

    constructor(impl: any) {
        super()
        this.impl = impl
        this.title = typeof impl.title === 'string' && impl.title !== '' ? impl.title : 'Viewer'
        this.extension = Array.isArray(impl.extension) ? impl.extension.slice() : []
        this.priority = typeof impl.priority === 'number' ? impl.priority : 0
        if (typeof impl.match === 'function') {
            this.match = (filePath: string) => !!impl.match(filePath)
        }
    }
    async open(ctx: FileHandlerContext, filePath: string) {
        await this.impl.open(ctx, filePath)
    }
}

async function registerOptionalToolkitHandlers(): Promise<void> {
    try {
        // Dynamically detect the optional file format toolkit; it is intentionally
        // not declared as a package dependency so packageManager2 stays standalone.
        let mod: any = await import('partic2/CommonFileFormatToolkit1/viewers/index' as any)
        if (mod == null || typeof mod.createToolkitFileHandlers !== 'function') return
        let list = mod.createToolkitFileHandlers()
        if (!Array.isArray(list)) return
        for (let impl of list) {
            if (impl == null || typeof impl.open !== 'function') continue
            fileHandlerRegistry.register(new ToolkitFileHandler(impl))
        }
    } catch (err) {
        await requirejs.clearFailed();
        // Toolkit is not installed or the viewer module is unavailable; ignore.
    }
}

/**
 * Register built-in file handlers.
 * Custom handlers can also be registered through the public fileHandlerRegistry API.
 * Optional toolkit viewers are detected and registered asynchronously.
 */
export function registerBuiltinFileHandlers() {
    if (registered) return
    registered = true
    fileHandlerRegistry.register(new CodeFileHandler())
    fileHandlerRegistry.register(new TextFileHandler())
    fileHandlerRegistry.register(new ImageFileHandler())
    fileHandlerRegistry.register(new MediaFileHandler())
    fileHandlerRegistry.register(new BinaryFileHandler())
    fileHandlerRegistry.register(new DownloadFileHandler())
    optionalHandlersLoading = registerOptionalToolkitHandlers()
}

/** Wait until optional external viewer handlers have been probed and registered. */
export function ensureOptionalFileHandlersLoaded(): Promise<void> {
    if (!registered) registerBuiltinFileHandlers()
    return optionalHandlersLoading ?? Promise.resolve()
}
