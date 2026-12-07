import { fileHandlerRegistry } from '../fileviewerlib'
import { TextFileHandler } from './textviewer'
import { CodeFileHandler } from './codeviewer'
import { ImageFileHandler } from './imageviewer'
import { MediaFileHandler } from './mediaviewer'
import { BinaryFileHandler } from './binaryviewer'
import { DownloadFileHandler } from './downloadfile'

let registered = false

/**
 * 注册内置的文件查看处理器。
 * 开放 API：外部可通过 fileHandlerRegistry.register() 注册自定义处理器。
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
