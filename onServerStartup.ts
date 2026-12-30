import { onServerStartup as initNetworkServiceRegistry } from 'partic2/packageManager2/networkServiceRegistry'
import { initPxseedDiscoverService } from './pxseeddiscover/index'

interface StartupService{
    name:string
    run:()=>Promise<void>|void
}

//Services provided by this package that need initialization on server startup.
const startupServices:StartupService[]=[
    {name:'networkServiceRegistry',run:initNetworkServiceRegistry},
    {name:'pxseeddiscover',run:initPxseedDiscoverService},
]

export async function onServerStartup(){
    for(let service of startupServices){
        try{
            await service.run()
        }catch(err){
            console.error('Failed to initialize startup service "'+service.name+'":',err)
        }
    }
}
