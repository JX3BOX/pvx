import ExteriorTextureProgress from "./ExteriorTextureProgress.vue";

// 装配和出画来自两个回调。先缓冲已提交的帧，用同一查看器的序号过滤旧装配的迟到消息。
export default {
    components: { ExteriorTextureProgress },
    data() {
        return { assembledSequence: null, submittedFrame: null, partsSequence: 0 };
    },
    computed: {
        waitingForParts() {
            return this.partsSequence > (this.submittedFrame?.sequence ?? 0);
        },
        waitingForFrame() {
            return this.assembledSequence !== null && !this.submittedFrame;
        },
    },
    methods: {
        resetFrameProgress() {
            this.assembledSequence = null;
            this.partsSequence = 0;
            this.submittedFrame = null;
        },
        onAssemblyProgress(progress) {
            if (progress?.phase !== "ready") return;
            // 0.5.1 有出画事件，但装配事件尚未携带序号。
            this.assembledSequence = progress.sequence ?? 0;
            if (this.submittedFrame?.sequence < this.assembledSequence) this.submittedFrame = null;
        },
        onRenderProgress(frame) {
            if (frame.sequence < (this.assembledSequence ?? 0) ||
                frame.sequence < (this.submittedFrame?.sequence ?? 0)) return;
            this.submittedFrame = frame;
        },
    },
};
