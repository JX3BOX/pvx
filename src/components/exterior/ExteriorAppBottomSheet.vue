<template>
    <el-drawer
        :model-value="modelValue"
        :title="title"
        direction="btt"
        size="auto"
        :show-close="false"
        class="m-ext-app-bottom-sheet"
        :class="{ 'is-pulling': dragStartY !== null, 'is-pulled': dragOffset > 0 && modelValue }"
        :style="{ '--ext-sheet-offset': dragOffset + 'px' }"
        append-to-body
        @update:model-value="$emit('update:modelValue', $event)"
        @close="resetDrag"
        @closed="$emit('closed')"
    >
        <template #header="{ titleId }">
            <div
                class="m-ext-app-bottom-sheet__heading"
                @touchstart="startDrag($event.touches[0].clientY)"
                @touchmove.prevent="moveDrag($event.touches[0].clientY)"
                @touchend="finishDrag($event.changedTouches[0].clientY)"
                @touchcancel="resetDrag"
                @pointerdown="startPointerDrag"
                @pointermove="movePointerDrag"
                @pointerup="endPointerDrag"
                @lostpointercapture="resetPointerDrag"
                @pointercancel="resetPointerDrag"
            >
                <h2 :id="titleId">{{ title }}</h2>
            </div>
        </template>
        <slot />
        <template v-if="$slots.footer" #footer>
            <slot name="footer" />
        </template>
    </el-drawer>
</template>

<script>
export default {
    name: "ExteriorAppBottomSheet",
    props: {
        modelValue: Boolean,
        title: { type: String, required: true },
    },
    emits: ["update:modelValue", "closed"],
    data() {
        return { dragStartY: null, dragOffset: 0, pointerId: null };
    },
    methods: {
        startDrag(y) {
            this.dragStartY = y;
            this.dragOffset = 0;
        },
        moveDrag(y) {
            if (this.dragStartY !== null) this.dragOffset = Math.max(0, y - this.dragStartY);
        },
        finishDrag(y) {
            if (this.dragStartY !== null && y - this.dragStartY >= 48) {
                this.$emit("update:modelValue", false);
            }
            this.resetDrag();
        },
        resetDrag() {
            this.dragStartY = null;
            this.dragOffset = 0;
            this.pointerId = null;
        },
        startPointerDrag(event) {
            // 触屏使用 touch 事件，也覆盖没有 Pointer Events 的 iOS WebView。
            if (event.pointerType === "touch" || !event.isPrimary || event.button !== 0) return;
            this.pointerId = event.pointerId;
            event.currentTarget.setPointerCapture(event.pointerId);
            this.startDrag(event.clientY);
        },
        movePointerDrag(event) {
            if (event.pointerId === this.pointerId) this.moveDrag(event.clientY);
        },
        endPointerDrag(event) {
            if (event.pointerId === this.pointerId) this.finishDrag(event.clientY);
        },
        resetPointerDrag(event) {
            if (event.pointerId === this.pointerId) this.resetDrag();
        },
    },
};
</script>

<style lang="less">
.el-drawer.m-ext-app-bottom-sheet {
    &.is-pulling { transition: none; }
    &.is-pulled { transform: translateY(var(--ext-sheet-offset)); }

    .el-drawer__header {
        position: relative;
        align-items: center;
        margin: 0;
        padding: 0;
        color: inherit;
    }
    .m-ext-app-bottom-sheet__heading {
        flex: 1;
        position: relative;
        min-width: 0;
        padding: 25px 16px 10px;
        cursor: grab;
        user-select: none;
        touch-action: none;

        &:active { cursor: grabbing; }
        &::before {
            position: absolute;
            top: 9px;
            left: 50%;
            width: 36px;
            height: 4px;
            border-radius: 4px;
            background: var(--ext-secondary);
            opacity: .4;
            transform: translateX(-50%);
            content: "";
        }
        h2 {
            margin: 0;
            font-size: calc(var(--ext-unit) * .94);
            font-weight: 700;
            line-height: 1.35;
            overflow-wrap: anywhere;
        }
    }
}
</style>
