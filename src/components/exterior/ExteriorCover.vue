<template>
    <img v-if="src && !failed" :src="src" :alt="alt" loading="lazy" @error="failed = true" />
    <img v-else-if="iconOnly" src="@/assets/img/exterior/null.png" :alt="$t('exterior.imageUnavailable')" loading="lazy" />
    <span v-else class="m-ext-empty-cover" :style="{ '--cover-size': size + 'px' }">
        <img src="@/assets/img/exterior/null.png" alt="" loading="lazy" />
        <span>{{ $t("exterior.imageUnavailable") }}</span>
    </span>
</template>

<script>
export default {
    name: "ExteriorCover",
    props: {
        src: String,
        alt: { type: String, default: "" },
        size: { type: Number, default: 96 },
        iconOnly: Boolean,
    },
    data() {
        return { failed: false };
    },
    watch: {
        src() {
            this.failed = false;
        },
    },
};
</script>

<style scoped>
.m-ext-empty-cover {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 8px;
    width: 100%;
    height: 100%;
    font-size: 12px;
    color: #64748b;
}
.m-ext-empty-cover > img {
    width: var(--cover-size);
    max-width: 80%;
    height: auto;
    aspect-ratio: 1;
    border-radius: 22%;
    box-shadow: 0 8px 20px rgba(15, 23, 42, 0.14);
}
</style>
