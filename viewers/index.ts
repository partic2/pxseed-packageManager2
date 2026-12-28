import { fileHandlerRegistry } from './fileviewerlib'
import { TextFileHandler } from './textviewer'
import { CodeFileHandler } from './codeviewer'
import { ImageFileHandler } from './imageviewer'
import { MediaFileHandler } from './mediaviewer'
import { BinaryFileHandler } from './binaryviewer'
import { DownloadFileHandler } from './downloadfile'
import {
    ensureFileOpenHandlersLoaded, invalidateFileOpenHandlersCache, refreshFileOpenHandlers,
} from './externalhandlers'

export {
    ensureFileOpenHandlersLoaded, invalidateFileOpenHandlersCache, refreshFileOpenHandlers,
}

let registered = false

/**
 * Register built-in file handlers.
 * External handlers are loaded from the persistent file-open-method registry
 * maintained through package lifecycle hooks and the WebUI.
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
}
