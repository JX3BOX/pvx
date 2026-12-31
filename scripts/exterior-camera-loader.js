// 旧版 SDK 先绘制默认镜头，下一帧才按角色边界构图。仅对旧入口补齐首帧取景，
// 支持 fitToViewport 后由 SDK 在姿态更新后执行一次，保留相机交互和布料复核。
module.exports = function frameExteriorCamera(source) {
    if (source.includes("fitToViewport") && source.includes("pendingFraming")) return source;
    const method = "updateSceneCamera(){";
    if (source.split(method).length !== 2) {
        throw new Error("外观 SDK 镜头实现已变更，请复核首帧构图适配");
    }
    return source.replace(method, method + `
        if (this.viewportInitialized && this.rig?.bounds.size && !this.focusFace &&
            !this.framingTarget && !this.captureRecords) {
            this.fitToFrame(this.canvas);
        }
    `);
};
