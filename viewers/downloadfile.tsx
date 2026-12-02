import { RequestDownload } from 'partic2/jsutils1/webutils'
import { FileHandler, FileHandlerContext, getFileName } from '../fileviewerlib'

/**
 * 保底处理器：没有更合适的查看器时，直接把文件下载到本地。
 */
export class DownloadFileHandler extends FileHandler {
    title = 'Download'
    extension = ['*']
    priority = -100
    async open(ctx: FileHandlerContext, filePath: string) {
        let data = await ctx.fs.readAll(filePath)
        if (data == null) return
        RequestDownload(data, getFileName(filePath))
    }
}
