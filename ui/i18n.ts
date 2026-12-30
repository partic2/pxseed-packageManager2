import { language } from 'partic2/pComponentUi/window'

// ---------------------------------------------------------------------------
// i18n
// ---------------------------------------------------------------------------
export let i18n = {
    packageManager: 'Package Manager',
    searchPlaceholder: 'Search packages by name or description...',
    searchPlaceholderMobile: 'Search packages...',
    install: 'Install',
    installHint: 'URL or package name (e.g. partic2/xxx or https://...)',
    installBtn: 'Install',
    uninstall: 'Uninstall',
    upgrade: 'Upgrade',
    launch: 'Launch',
    createPackage: 'Create Package',
    exportPackageArchive: 'Export package archive',
    importPackageArchive: 'Import package archive',
    exportPackagesHint: 'Select packages to include.',
    addPackages: 'Add packages',
    selectedPackages: 'Selected packages',
    noSelectedPackages: 'No packages selected.',
    pickPackages: 'Select packages',
    filterPackages: 'Filter packages...',
    removePackage: 'Remove',
    alreadySelected: 'selected',
    importPackagesHint: 'Choose a package archive (.pxpack) from the server or upload one from the browser, then install offline.',
    saveFilePath: 'Save to server file path',
    importFilePath: 'Load from server file path',
    browserDownload: 'Use browser download',
    browserUpload: 'Use browser upload',
    filePathHint: 'Absolute path in the server file system, e.g. /D:/path/archive.pxpack. Selecting a folder saves with an auto-generated archive name.',
    browse: 'Browse',
    pickArchiveFolder: 'Select output folder',
    pickArchiveFile: 'Select package archive',
    packageNamesRequired: 'Please select at least one package.',
    filePathRequired: 'Please enter a file path or choose browser transfer.',
    exporting: 'Exporting...',
    importing: 'Importing...',
    exportDone: 'Packages exported',
    importDone: 'Packages imported',
    upgradeCorePackages: 'Upgrade Core',
    cleanPackageInstallCache: 'Clean Cache',
    updatePackageIndex: 'Update Index',
    openNotebook: 'Notebook',
    refresh: 'Refresh',
    allPackages: 'All',
    webuiOnly: 'WebUI only',
    showing: 'Showing',
    packages: 'packages',
    noPackages: 'No packages found.',
    ready: 'Ready',
    installing: 'Installing...',
    uninstalling: 'Uninstalling...',
    upgrading: 'Upgrading...',
    cleaning: 'Cleaning...',
    updating: 'Updating index...',
    upgradingCore: 'Upgrading core packages...',
    done: 'Done',
    error: 'Error',
    confirmUninstall: 'Uninstall package',
    confirmUpgradeCore: 'Upgrade pxseed core packages?',
    description: 'Description',
    name: 'Name',
    loaders: 'Loaders',
    dependencies: 'Dependencies',
    webuiEntry: 'WebUI entry',
    webuiLabel: 'WebUI label',
    webuiIcon: 'WebUI icon',
    clean: 'Clean',
    repositories: 'Repositories',
    packageName: 'Package name',
    urlOrPackageName: 'URL / package name',
    backToV1:'Back to v1.0',
    fileManager: 'Files',
    windowList: 'Windows',
    noWindows: 'No open windows',
    scanQr: 'Scan QR',
    more: 'More',
    proxySettings: 'Proxy',
    proxyEnable: 'Enable proxy',
    proxyType: 'Proxy type',
    proxyUrl: 'Proxy URL',
    proxyUsername: 'Username (optional)',
    proxyPassword: 'Password (optional)',
    proxyKey: 'Key (optional)',
    testProxy: 'Test',
    proxyTestOk: 'Proxy connection OK.',
    proxySaved: 'Saved.',
    on: 'On',
    off: 'Off',
    viewLog: 'Logs',
    logTitle: 'Operation Log',
    clearLog: 'Clear',
    logEmpty: 'No log output yet.',
    installDone: 'Installation finished',
    uninstallDone: 'Uninstall finished',
    upgradeDone: 'Upgrade finished',
    upgradeCoreDone: 'Core packages upgraded',
    cleanDone: 'Cache cleaned',
    updateIndexDone: 'Package index updated',
    restartServer: 'Restart Server',
    confirmRestartServer: 'Restart the server process and reload the page?',
    restartingServer: 'Restarting server...',
    serverControl: 'Server',
    exitServer: 'Exit Server',
    confirmExitServer: 'Exit the server process? The page will lose connection.',
    exitingServer: 'Exiting server...',
    serverExited: 'Server exited',
    syncRemotes: 'Sync Git Remotes',
    syncRemotesHint: 'Set the git remotes of each selected package repository to match the repositories registered for its scope in PackageDatabases. Remotes that are not registered will be removed.',
    syncingRemotes: 'Syncing git remotes...',
    checkingRemotes: 'Checking git remotes...',
    syncRemotesNone: 'No package git repository with registered repositories was found.',
    syncRemotesAllInSync: 'All git remotes are already in sync.',
    remoteInSync: 'in sync',
    syncRemotesDone: 'Git remotes synced',
    syncRemotesSkipped: 'skipped',
    remoteSkipNotGit: 'not a git repository',
    remoteSkipNoRepo: 'no repository registered',
    gitStatus: 'Preview Changes',
    gitStatusTitle: 'Git Status',
    gitStatusLoading: 'Reading git status...',
    gitStatusChanged: 'repositories changed',
    gitStatusClean: 'No changes',
    gitStatusSkippedLabel: 'skipped',
    gitStatusNoRepos: 'No package repository found.',
    gitStatusFiles: 'files',
    gitStatusRefresh: 'Refresh',
    gitStatusFilterPlaceholder: 'Filter package name or path',
    gitStatusOnlyChanged: 'Only changed',
    gitStatusFilterEmpty: 'No matching repository.',
    gitLegend: 'M modified · A added · D deleted · ?? untracked',
    manageRepos: 'Manage Repositories',
    reposManagerTitle: 'Repositories',
    reposHint: 'Repository url templates of each scope, the earlier one has higher priority. ${scope} and ${subname} are expanded from the package name.',
    reposAddScope: 'Add scope',
    reposScopePlaceholder: 'scope name, e.g. partic2',
    reposRepoPlaceholder: 'Repository url template, e.g. https://github.com/partic2/pxseed-${subname}.git',
    reposAddRepo: 'Add repository',
    reposSave: 'Save',
    reposSaved: 'Saved.',
    reposOptimize: 'Test & Optimize',
    reposOptimizing: 'Testing...',
    reposOptimized: 'Priority updated by network test.',
    reposProbeOk: 'ok',
    reposProbeFailed: 'unreachable',
    reposProbeInvalid: 'invalid url',
    reposEmpty: 'No repository registered.',
    reposNoScopes: 'No scope found.',
    reposRefresh: 'Refresh',
    reposLoading: 'Loading repositories...',
    reposMoveUp: 'Move up',
    reposMoveDown: 'Move down',
    reposRemove: 'Remove',
    reposScopeExists: 'Scope already exists.',
    reposCount: 'repositories',
    confirmUpgrade: 'Local changes that have notbeen pushed will be overwritten. Continue with the upgrade ',
    pxseedDiscover: 'Discovery',
    pxseedDiscoverTitle: 'pxseed discovery',
    pxseedDiscoverEnable: 'Enable discovery',
    pxseedDiscoverDisable: 'Disable discovery',
    pxseedDiscoverOn: 'Discoverable',
    pxseedDiscoverOff: 'Not discoverable',
    pxseedDiscoverEnabledHint: 'The pxseeddiscover service is advertised and other pxseed nodes can discover and pair with this server.',
    pxseedDiscoverDisabledHint: 'Discovery is off. This server is not advertised for pxseed discovery until enabled here.',
    pxseedDiscoverWorking: 'Working...',
    pxseedDiscoverName: 'Display name',
    pxseedDiscoverSaveName: 'Save name',
    pxseedDiscoverServicePath: 'Service path',
    pxseedDiscoverServers: 'Discovered pxseed servers',
    pxseedDiscoverScan: 'Scan',
    pxseedDiscoverScanning: 'Scanning...',
    pxseedDiscoverNoServers: 'No other pxseed servers are currently discoverable.',
    pxseedDiscoverPair: 'Pair',
    pxseedDiscoverIncoming: 'Incoming pairing requests',
    pxseedDiscoverOutgoing: 'Outgoing pairing requests',
    pxseedDiscoverPeers: 'Paired peers',
    pxseedDiscoverNoIncoming: 'No incoming pairing requests.',
    pxseedDiscoverNoOutgoing: 'No outgoing pairing requests.',
    pxseedDiscoverNoPeers: 'No paired peers yet.',
    pxseedDiscoverApprove: 'Approve',
    pxseedDiscoverReject: 'Reject',
    pxseedDiscoverConnect: 'Test connection',
    pxseedDiscoverRemove: 'Delete',
    pxseedDiscoverPending: 'Pending',
    pxseedDiscoverApproved: 'Approved',
    pxseedDiscoverRejected: 'Rejected',
    pxseedDiscoverPaired: 'Paired',
    pxseedDiscoverRequested: 'Requested',
    pxseedDiscoverFailed: 'Failed',
    pxseedDiscoverPairRequestSent: 'Pairing request sent. Waiting for approval on the other side.',
    pxseedDiscoverApprovedNotice: 'Pairing request approved.',
    pxseedDiscoverRejectedNotice: 'Pairing request rejected.',
    pxseedDiscoverPeerRemoved: 'Peer removed.',
    pxseedDiscoverNameSaved: 'Display name saved.',
    pxseedDiscoverEnabledNotice: 'Discovery enabled.',
    pxseedDiscoverDisabledNotice: 'Discovery disabled.',
    pxseedDiscoverConnectOk: 'Connection established with pxprpcKey.',
    pxseedDiscoverConnectFailed: 'Connection test failed.',
    pxseedDiscoverPeerNotReachable: 'Peer address is not available; enable discovery on the peer or scan again.',
    pxseedDiscoverScanFailed: 'Scan failed',
    pxseedDiscoverActionFailed: 'Operation failed',
    pxseedDiscoverKey: 'pxprpcKey',
    pxseedDiscoverNoKey: '(no key required)',
}

if (language.get().split('-').includes('zh')) {
    i18n.packageManager = '包管理'
    i18n.searchPlaceholder = '按名称或描述搜索包...'
    i18n.searchPlaceholderMobile = '搜索包...'
    i18n.install = '安装'
    i18n.installHint = 'URL 或包名（如 partic2/xxx 或 https://...）'
    i18n.installBtn = '安装'
    i18n.uninstall = '卸载'
    i18n.upgrade = '升级'
    i18n.launch = '启动'
    i18n.createPackage = '创建包'
    i18n.exportPackageArchive = '导出包归档'
    i18n.importPackageArchive = '导入包归档'
    i18n.exportPackagesHint = '选择要导出的包。'
    i18n.addPackages = '添加包'
    i18n.selectedPackages = '已选择的包'
    i18n.noSelectedPackages = '尚未选择包。'
    i18n.pickPackages = '选择包'
    i18n.filterPackages = '筛选包名或描述...'
    i18n.removePackage = '移除'
    i18n.alreadySelected = '已选择'
    i18n.importPackagesHint = '从服务器选择包归档（.pxpack），或从浏览器上传，然后离线安装。'
    i18n.saveFilePath = '保存到服务器文件路径'
    i18n.importFilePath = '从服务器文件路径导入'
    i18n.browserDownload = '使用浏览器下载'
    i18n.browserUpload = '使用浏览器上传'
    i18n.filePathHint = '服务器文件系统中的绝对路径，例如 /D:/path/archive.pxpack。选择文件夹时自动生成归档文件名。'
    i18n.browse = '浏览'
    i18n.pickArchiveFolder = '选择输出文件夹'
    i18n.pickArchiveFile = '选择包归档文件'
    i18n.packageNamesRequired = '请至少选择一个包。'
    i18n.filePathRequired = '请输入文件路径，或选择使用浏览器传输。'
    i18n.exporting = '正在导出...'
    i18n.importing = '正在导入...'
    i18n.exportDone = '导出完成'
    i18n.importDone = '导入完成'
    i18n.upgradeCorePackages = '升级核心'
    i18n.cleanPackageInstallCache = '清理缓存'
    i18n.updatePackageIndex = '更新索引'
    i18n.openNotebook = '笔记本'
    i18n.refresh = '刷新'
    i18n.allPackages = '全部'
    i18n.webuiOnly = '仅WebUI'
    i18n.showing = '显示'
    i18n.packages = '个包'
    i18n.noPackages = '未找到匹配的包。'
    i18n.ready = '就绪'
    i18n.installing = '正在安装...'
    i18n.uninstalling = '正在卸载...'
    i18n.upgrading = '正在升级...'
    i18n.cleaning = '正在清理...'
    i18n.updating = '正在更新索引...'
    i18n.upgradingCore = '正在升级核心包...'
    i18n.done = '完成'
    i18n.error = '错误'
    i18n.confirmUninstall = '卸载包'
    i18n.confirmUpgradeCore = '升级 pxseed 核心包？'
    i18n.description = '描述'
    i18n.name = '名称'
    i18n.loaders = '加载器'
    i18n.dependencies = '依赖'
    i18n.webuiEntry = 'WebUI 入口'
    i18n.webuiLabel = 'WebUI 标签'
    i18n.webuiIcon = 'WebUI 图标'
    i18n.clean = '清理'
    i18n.repositories = '仓库'
    i18n.packageName = '包名'
    i18n.urlOrPackageName = 'URL / 包名'
    i18n.backToV1='返回 v1.0 版本'
    i18n.fileManager = '文件管理'
    i18n.windowList = '窗口'
    i18n.noWindows = '暂无打开的窗口'
    i18n.scanQr = '扫描二维码'
    i18n.more = '更多'
    i18n.proxySettings = '代理'
    i18n.proxyEnable = '启用代理'
    i18n.proxyType = '代理类型'
    i18n.proxyUrl = '代理地址'
    i18n.proxyUsername = '用户名（可选）'
    i18n.proxyPassword = '密码（可选）'
    i18n.proxyKey = '密钥（可选）'
    i18n.testProxy = '测试'
    i18n.proxyTestOk = '代理连接正常。'
    i18n.proxySaved = '已保存。'
    i18n.on = '启用'
    i18n.off = '关闭'
    i18n.viewLog = '日志'
    i18n.logTitle = '操作日志'
    i18n.clearLog = '清空'
    i18n.logEmpty = '暂无日志输出。'
    i18n.installDone = '安装完成'
    i18n.uninstallDone = '卸载完成'
    i18n.upgradeDone = '升级完成'
    i18n.upgradeCoreDone = '核心包升级完成'
    i18n.cleanDone = '缓存清理完成'
    i18n.updateIndexDone = '索引更新完成'
    i18n.restartServer = '重启服务端'
    i18n.confirmRestartServer = '确定重启服务端进程并刷新页面？'
    i18n.restartingServer = '正在重启服务端...'
    i18n.serverControl = '服务端'
    i18n.exitServer = '退出服务端'
    i18n.confirmExitServer = '确定退出服务端进程？页面将无法再连接。'
    i18n.exitingServer = '正在退出服务端...'
    i18n.serverExited = '服务端已退出'
    i18n.syncRemotes = '同步 Git Remote'
    i18n.syncRemotesHint = '将所选包源码仓库的 git remote 调整为当前 PackageDatabases 中该包所属 scope 的仓库地址，未在其中的 remote 会被删除。'
    i18n.syncingRemotes = '正在同步 git remote...'
    i18n.checkingRemotes = '正在检查 git remote...'
    i18n.syncRemotesNone = '没有找到可同步的包（需要是 git 仓库且所属 scope 已登记仓库）。'
    i18n.syncRemotesAllInSync = '所有 git remote 均已一致。'
    i18n.remoteInSync = '已一致'
    i18n.syncRemotesDone = 'Git remote 同步完成'
    i18n.syncRemotesSkipped = '已跳过'
    i18n.remoteSkipNotGit = '不是 git 仓库'
    i18n.remoteSkipNoRepo = '未登记仓库'
    i18n.gitStatus = '查看修改'
    i18n.gitStatusTitle = 'Git 状态'
    i18n.gitStatusLoading = '正在读取 git 状态...'
    i18n.gitStatusChanged = '个仓库有修改'
    i18n.gitStatusClean = '无修改'
    i18n.gitStatusSkippedLabel = '已跳过'
    i18n.gitStatusNoRepos = '没有找到包仓库。'
    i18n.gitStatusFiles = '个文件'
    i18n.gitStatusRefresh = '刷新'
    i18n.gitStatusFilterPlaceholder = '筛选包名或路径'
    i18n.gitStatusOnlyChanged = '仅有修改'
    i18n.gitStatusFilterEmpty = '没有匹配的仓库。'
    i18n.gitLegend = 'M 修改 · A 新增 · D 删除 · ?? 未跟踪'
    i18n.manageRepos = '管理仓库'
    i18n.reposManagerTitle = '仓库管理'
    i18n.reposHint = '各 scope 的仓库地址模板，越靠前优先级越高。${scope} 和 ${subname} 会按包名展开。'
    i18n.reposAddScope = '新增 scope'
    i18n.reposScopePlaceholder = 'scope 名称，如 partic2'
    i18n.reposRepoPlaceholder = '仓库地址模板，如 https://github.com/partic2/pxseed-${subname}.git'
    i18n.reposAddRepo = '添加仓库'
    i18n.reposSave = '保存'
    i18n.reposSaved = '已保存。'
    i18n.reposOptimize = '测试并优化'
    i18n.reposOptimizing = '测试中...'
    i18n.reposOptimized = '已按网络状况调整优先级。'
    i18n.reposProbeOk = '可用'
    i18n.reposProbeFailed = '不可访问'
    i18n.reposProbeInvalid = '地址无效'
    i18n.reposEmpty = '尚未登记仓库。'
    i18n.reposNoScopes = '没有找到 scope。'
    i18n.reposRefresh = '刷新'
    i18n.reposLoading = '正在读取仓库配置...'
    i18n.reposMoveUp = '上移'
    i18n.reposMoveDown = '下移'
    i18n.reposRemove = '删除'
    i18n.reposScopeExists = 'scope 已存在。'
    i18n.reposCount = '个仓库'
    i18n.confirmUpgrade = '未推送的本地修改将被覆盖，是否继续升级'
    i18n.pxseedDiscover = '发现'
    i18n.pxseedDiscoverTitle = 'pxseed 发现'
    i18n.pxseedDiscoverEnable = '开启发现'
    i18n.pxseedDiscoverDisable = '关闭发现'
    i18n.pxseedDiscoverOn = '可被探测'
    i18n.pxseedDiscoverOff = '未开启'
    i18n.pxseedDiscoverEnabledHint = '已广播 pxseeddiscover 服务，其他 pxseed 节点可以发现、探测并配对连接本机。'
    i18n.pxseedDiscoverDisabledHint = '发现功能未开启，本机不会注册 pxseeddiscover 服务，其他节点无法探测本机。'
    i18n.pxseedDiscoverWorking = '处理中...'
    i18n.pxseedDiscoverName = '显示名称'
    i18n.pxseedDiscoverSaveName = '保存名称'
    i18n.pxseedDiscoverServicePath = '服务路径'
    i18n.pxseedDiscoverServers = '发现的 pxseed 服务'
    i18n.pxseedDiscoverScan = '扫描'
    i18n.pxseedDiscoverScanning = '扫描中...'
    i18n.pxseedDiscoverNoServers = '当前没有发现其他可连接的 pxseed 服务。'
    i18n.pxseedDiscoverPair = '配对'
    i18n.pxseedDiscoverIncoming = '收到的配对请求'
    i18n.pxseedDiscoverOutgoing = '发起的配对请求'
    i18n.pxseedDiscoverPeers = '已配对节点'
    i18n.pxseedDiscoverNoIncoming = '暂无收到的配对请求。'
    i18n.pxseedDiscoverNoOutgoing = '暂无发起的配对请求。'
    i18n.pxseedDiscoverNoPeers = '暂无已配对节点。'
    i18n.pxseedDiscoverApprove = '同意'
    i18n.pxseedDiscoverReject = '拒绝'
    i18n.pxseedDiscoverConnect = '测试连接'
    i18n.pxseedDiscoverRemove = '删除'
    i18n.pxseedDiscoverPending = '等待批准'
    i18n.pxseedDiscoverApproved = '已批准'
    i18n.pxseedDiscoverRejected = '已拒绝'
    i18n.pxseedDiscoverPaired = '已配对'
    i18n.pxseedDiscoverRequested = '等待对方批准'
    i18n.pxseedDiscoverFailed = '失败'
    i18n.pxseedDiscoverPairRequestSent = '已发送配对请求，等待对方批准。'
    i18n.pxseedDiscoverApprovedNotice = '已批准配对请求。'
    i18n.pxseedDiscoverRejectedNotice = '已拒绝配对请求。'
    i18n.pxseedDiscoverPeerRemoved = '已移除配对节点。'
    i18n.pxseedDiscoverNameSaved = '显示名称已保存。'
    i18n.pxseedDiscoverEnabledNotice = '发现功能已开启。'
    i18n.pxseedDiscoverDisabledNotice = '发现功能已关闭。'
    i18n.pxseedDiscoverConnectOk = '已通过 pxprpcKey 成功建立连接。'
    i18n.pxseedDiscoverConnectFailed = '连接测试失败。'
    i18n.pxseedDiscoverPeerNotReachable = '无法获取对端地址，请确认对端已开启发现或重新扫描。'
    i18n.pxseedDiscoverScanFailed = '扫描失败'
    i18n.pxseedDiscoverActionFailed = '操作失败'
    i18n.pxseedDiscoverKey = 'pxprpcKey'
    i18n.pxseedDiscoverNoKey = '（无需密钥）'
}
