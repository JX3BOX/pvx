<template>
    <el-drawer
        :model-value="modelValue"
        :title="title"
        direction="btt"
        size="auto"
        :show-close="false"
        :class="{ 'is-pulling': dragStartY !== null, 'is-pulled': dragOffset > 0 && modelValue }"
        :style="{ '--ext-filter-offset': dragOffset + 'px' }"
        @close="resetDrag"
        @closed="openDestination"
        append-to-body
        class="m-ext-app-filter-sheet"
        @update:model-value="$emit('update:modelValue', $event)"
    >
        <template #header="{ titleId }">
            <div
                class="m-ext-app-filter-sheet__heading"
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
        <fieldset v-if="mode === 'filter'">
            <legend>{{ $t("exterior.bodyType") }}</legend>
            <p>{{ hint }}</p>
            <div class="m-ext-app-filter-sheet__options">
                <label v-for="body in roleOptions" :key="body.id" :class="{ 'is-selected': draftRole === body.id }">
                    <input
                        type="radio"
                        name="exterior-app-body-type"
                        :value="body.id"
                        :checked="draftRole === body.id"
                        @change="$emit('select', body.id)"
                    />
                    <span class="u-body-icon" :class="`is-${body.key}`" aria-hidden="true"></span>
                    {{ $t(`exterior.bodyTypes.${body.key}`) }}
                </label>
            </div>
        </fieldset>
        <div v-else class="m-ext-app-filter-sheet__links">
            <div>
                <button type="button" @click="chooseDestination('ranking')"><Trophy />{{ $t("exterior.star.ranking") }}</button>
                <button type="button" @click="chooseDestination('favorites')"><Star />{{ $t("exterior.star.favorites") }}</button>
                <button type="button" @click="chooseDestination('house')"><Box />{{ $t("exterior.warehouse.title") }}</button>
                <button v-if="isPro" type="button" @click="chooseDestination('studio')"><MagicStick />{{ $t("exterior.studio.title") }}</button>
            </div>
        </div>
        <template v-if="mode === 'filter'" #footer>
            <button type="button" @click="$emit('reset')">{{ $t("pages.pet.ui.search.reset") }}</button>
            <button type="button" class="u-confirm" :class="{ 'is-changed': draftRole !== selectedRole }" @click="$emit('confirm')">{{ $t("pages.pet.ui.search.close") }}</button>
        </template>
    </el-drawer>
</template>

<script>
import { Box, MagicStick, Star, Trophy } from "@element-plus/icons-vue";

export default {
    name: "ExteriorAppSheet",
    components: { Box, MagicStick, Star, Trophy },
    props: {
        mode: { type: String, required: true },
        isPro: Boolean,
        modelValue: Boolean,
        roleOptions: { type: Array, required: true },
        draftRole: Number,
        selectedRole: Number,
        hint: String,
    },
    emits: ["update:modelValue", "select", "reset", "confirm", "navigate"],
    data() {
        return { dragStartY: null, dragOffset: 0, pointerId: null, destination: "" };
    },
    computed: {
        title() {
            return this.$t(this.mode === "more" ? "exterior.more" : "exterior.filter");
        },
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
        chooseDestination(destination) {
            this.destination = destination;
            this.$emit("update:modelValue", false);
        },
        openDestination() {
            if (!this.destination) return;
            const destination = this.destination;
            this.destination = "";
            this.$emit("navigate", destination);
        },
    },
};
</script>

<style lang="less">
.el-drawer.m-ext-app-filter-sheet {
    @unit: var(--ext-unit);
    max-height: 90vh;
    max-height: 90dvh;
    border-radius: 22px 22px 0 0;
    color: var(--ext-ink);
    background: radial-gradient(ellipse at top left, var(--ext-tint), transparent 55%), var(--ext-page);

    &.is-pulling { transition: none; }
    &.is-pulled { transform: translateY(var(--ext-filter-offset)); }
    .el-drawer__header {
        position: relative;
        align-items: center;
        margin: 0;
        padding: 0;
        color: inherit;
    }
    .m-ext-app-filter-sheet__heading {
        flex: 1;
        position: relative;
        padding: 25px 16px 10px;
        cursor: grab;
        user-select: none;
        &:active { cursor: grabbing; }
        touch-action: none;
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
        h2 { margin: 0; font-size: calc(@unit * .94); line-height: 1.35; font-weight: 700; }
    }
    .el-drawer__body { padding: 6px 16px 18px; overflow-y: auto; }
    fieldset {
        min-width: 0;
        margin: 0;
        padding: calc(@unit * .78);
        border: 1px solid var(--ext-line);
        border-radius: 16px;
        background: var(--ext-surface);
    }
    legend { float: left; width: 100%; margin-bottom: 4px; padding: 0; font-weight: 700; font-size: calc(@unit * .61); color: var(--ext-secondary); letter-spacing: .08em; }
    p { clear: both; margin: 0 0 12px; font-size: calc(@unit * .61); line-height: 1.5; color: var(--ext-secondary); }
    .m-ext-app-filter-sheet__options {
        display: grid;
        grid-template-columns: repeat(3, minmax(0, 1fr));
        gap: 6px;
        label {
            position: relative;
            display: flex;
            align-items: center;
            justify-content: center;
            gap: calc(@unit * .36);
            min-height: calc(@unit * 2.125);
            padding: 4px;
            border: 1px solid var(--ext-line);
            border-radius: 14px;
            background: var(--ext-muted);
            color: var(--ext-secondary);
            font-size: calc(@unit * .8125);
            font-weight: 600;
            text-align: center;
            overflow-wrap: anywhere;
            cursor: pointer;
            &.is-selected { color: var(--ext-accent); border-color: var(--ext-accent); background: var(--ext-tint); }
            &:focus-within { outline: 2px solid var(--ext-accent); outline-offset: 1px; }
        }
        .u-body-icon {
            flex: none;
            width: calc(@unit * .88);
            height: calc(@unit * .88);
            background: currentColor;
            each(man woman boy girl, {
                &.is-@{value} {
                    -webkit-mask: url("~@/assets/img/pvxsuspension/@{value}.svg") center / contain no-repeat;
                    mask: url("~@/assets/img/pvxsuspension/@{value}.svg") center / contain no-repeat;
                }
            });
        }
        input { position: absolute; width: 1px; height: 1px; opacity: 0; }
    }
    .m-ext-app-filter-sheet__links {
        padding-bottom: env(safe-area-inset-bottom, 0px);
        > div { clear: both; display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 6px; }
        button {
            display: flex;
            align-items: center;
            gap: calc(@unit * .5);
            min-height: 40px;
            padding: 6px 10px;
            border: 1px solid var(--ext-line);
            border-radius: 12px;
            background: var(--ext-muted);
            color: var(--ext-ink);
            font: inherit;
            font-size: calc(@unit * .8125);
            font-weight: 600;
            text-align: start;
            cursor: pointer;
            &:active { background: var(--ext-tint); }
        }
        svg { width: 1.15em; height: 1.15em; flex: none; color: var(--ext-accent); }
    }
    .el-drawer__footer {
        display: grid;
        grid-template-columns: auto 1fr;
        gap: 10px;
        padding: 10px 16px calc(12px + env(safe-area-inset-bottom, 0px));
        border-top: 1px solid var(--ext-line);
        button {
            min-height: calc(@unit * 2.5);
            padding-inline: calc(@unit * .89);
            border: 1px solid var(--ext-line);
            border-radius: 14px;
            color: var(--ext-ink);
            background: var(--ext-surface);
            font: inherit;
            font-size: calc(@unit * .83);
            font-weight: 700;
            cursor: pointer;
        }
        .u-confirm {
            color: var(--ext-accent);
            background: var(--ext-tint);
            &.is-changed { background: var(--ext-confirm); color: var(--ext-confirm-ink); }
        }
    }
}
</style>
