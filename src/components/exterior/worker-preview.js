// 详情和试衣间共用模块，预热的 Worker 只属于发起本次加载的画布。
// 查询失败或被下一次请求替代时由 signal 回收。兼容只提供 createWorkerPreview 的 SDK。
let workerModulePromise = null;
function loadWorkerModule() {
    if (!workerModulePromise) {
        workerModulePromise = import("@jx3box/jx3box-exterior/worker").catch((error) => {
            workerModulePromise = null;
            throw error;
        });
    }
    return workerModulePromise;
}

export async function loadPreviewWorker(signal, prepare) {
    const sdk = await loadWorkerModule();
    signal.throwIfAborted();
    const pending = prepare ? sdk.prepareWorkerPreview?.({ signal }) : null;
    return {
        open: pending?.open ?? sdk.createWorkerPreview,
        create: sdk.createWorkerPreview,
    };
}
