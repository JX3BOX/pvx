// 详情和试衣间共用模块，预热的 Worker 只属于发起本次加载的画布。
// 查询失败或被下一次请求替代时由 signal 回收。兼容只提供 createWorkerPreview 的 SDK。
let workerModulePromise = null;
const pendingLoads = new WeakMap();

// 已交给 Worker 的装配不能由下一次接口查询的 AbortSignal 中断。同一查看器串行换装，
// 只让仍然有效的请求进入引擎，避免快速切体型时并发调用 load。
export async function replacePreviewModel(preview, modelUrl, options, signal) {
    const previous = pendingLoads.get(preview);
    const load = (async () => {
        if (previous) await previous.catch(() => {});
        signal.throwIfAborted();
        await preview.load(modelUrl, options);
    })();
    pendingLoads.set(preview, load);
    try {
        await load;
    } finally {
        if (pendingLoads.get(preview) === load) pendingLoads.delete(preview);
    }
}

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
