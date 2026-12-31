<template>
    <span v-if="pending || frame?.phase === 'refining'" class="m-exterior-texture-progress" role="status">
        {{ pending ? $t("exteriorPreview.rendering") : $t("exteriorPreview.refining", { completed: frame.completed, total: frame.total }) }}
    </span>
</template>

<script>
export default {
    name: "ExteriorTextureProgress",
    props: { frame: { type: Object, default: null }, pending: Boolean },
};
</script>

<style scoped>
.m-exterior-texture-progress {
    position: absolute;
    top: 12px;
    left: 50%;
    z-index: 3;
    transform: translateX(-50%);
    max-width: calc(100% - 96px);
    padding: 4px 10px;
    border-radius: 12px;
    background: rgba(15, 23, 42, 0.72);
    color: #fff;
    font-size: 12px;
    line-height: 1.4;
    text-align: center;
    pointer-events: none;
}
</style>
