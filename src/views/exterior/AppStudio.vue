<template>
    <div ref="studioRootRef" class="m-ext-app-studio" :class="[appThemeClass, { 'is-immersive': immersiveMode }]">
        <header v-show="!immersiveMode" class="m-ext-app-page-nav">
            <button type="button" class="u-ext-app-page-nav-button" :aria-label="$t('exteriorStudio.back')" @click="goAppBack">
                <ArrowLeft />
            </button>
            <h1 class="u-ext-app-page-nav-title">{{ $t("exteriorStudio.room") }}</h1>
            <button type="button" class="u-ext-app-page-nav-button is-more" :aria-label="$t('exterior.studio.capture')"
                :disabled="!stageReady || capturing" @click="captureSnapshot">
                <Camera />
            </button>
        </header>

        <main class="m-app-studio-stage" :class="`is-bg-${skybox}`" :aria-label="$t('exteriorStudio.stage')">
            <div v-if="!loggedIn || verifyRequired" class="m-app-studio-notice">
                <h2>{{ $t(loggedIn ? "exteriorStudio.verifyTitle" : "exteriorStudio.loginTitle") }}</h2>
                <p>{{ $t(loggedIn ? "exteriorStudio.verifyDesc" : "exteriorStudio.loginDesc") }}</p>
                <button v-if="!loggedIn" type="button" @click="login">{{ $t("exterior.modelLogin") }}</button>
                <template v-else>
                    <button type="button" @click="goVerifyAuth">{{ $t("exteriorStudio.verify") }}</button>
                    <button type="button" :disabled="recheckingVerify" @click="recheckVerifyStatus()">{{ $t("exteriorStudio.recheck") }}</button>
                </template>
            </div>
            <template v-else>
                <canvas ref="canvasRef" :key="canvasKey" class="u-app-studio-canvas" :aria-label="$t('exteriorStudio.canvas')" />
                <div v-if="stageError" class="m-app-studio-notice" role="alert">
                    <h2>{{ $t("exteriorStudio.stageError") }}</h2>
                    <p>{{ stageError }}</p>
                    <button type="button" @click="reloadStage">{{ $t("exteriorStudio.reload") }}</button>
                </div>
                <div v-else-if="stageLoading || waitingForFrame || !verifyChecked" class="m-app-studio-notice" role="status">
                    <span>{{ stageProgressText }}</span>
                    <progress v-if="!waitingForFrame" max="100" :value="stageProgressPercent" />
                    <progress v-else />
                </div>
                <p v-else-if="actionProgressText && !waitingForParts" class="u-studio-progress" role="status">
                    {{ actionProgressText }} {{ actionProgressPercent }}%
                </p>
                <ExteriorTextureProgress v-else-if="stageReady && !immersiveMode" :frame="submittedFrame" :pending="waitingForParts" />

                <div v-if="verifyChecked && !verifyCheckError && !immersiveMode" class="m-app-studio-stage-tools">
                    <button type="button" :disabled="!stageReady" :aria-label="$t('exteriorStudio.immersive')" @click="toggleImmersive(true)"><FullScreen /></button>
                    <button type="button" :aria-label="$t('exteriorStudio.moreSettings')" @click="sheet = 'settings'"><Setting /></button>
                </div>
                <button v-if="immersiveMode" class="u-exit-preview" type="button" :aria-label="$t('exteriorStudio.back')" @click="toggleImmersive(false)">
                    <ArrowLeft />
                </button>
                <button v-if="!immersiveMode && wornCapsules.length" type="button" class="u-studio-worn" aria-haspopup="dialog" @click="sheet = 'worn'">
                    <Suitcase aria-hidden="true" />{{ $t("exteriorStudio.wornCount", { count: wornCapsules.length }) }}
                </button>
            </template>
        </main>

        <section v-if="loggedIn && !verifyRequired" v-show="!immersiveMode" class="m-app-studio-tray" :aria-label="$t('exteriorStudio.customize')">
            <div class="m-app-studio-roles" role="group" :aria-label="$t('exteriorStudio.switchBody')">
                <button v-for="body in bodyTypes" :key="body.id" type="button" :aria-pressed="activeRole === body.id"
                    :disabled="stageLoading" @click="selectRole(body.id)">{{ $t('exterior.bodyTypes.' + body.key) }}</button>
            </div>
            <div class="m-app-studio-category-bar">
                <nav class="m-app-studio-categories" :aria-label="$t('exteriorStudio.nav')">
                    <button v-for="item in menuItems" :key="item.id" type="button" :aria-expanded="!drawerCollapsed && activeMenuId === item.id"
                        aria-controls="app-studio-catalog" @click="selectMenu(item.id)">
                        <component :is="item.icon" aria-hidden="true" />{{ navItemLabel(item) }}
                    </button>
                </nav>
                <button v-if="!drawerCollapsed" class="u-collapse-catalog" type="button" aria-controls="app-studio-catalog"
                    :aria-label="$t('exteriorStudio.collapseListPanel')" @click="drawerCollapsed = true">
                    <ArrowDown aria-hidden="true" />{{ $t("exteriorPreview.collapse") }}
                </button>
            </div>
            <div id="app-studio-catalog" v-show="!drawerCollapsed" class="m-app-studio-panel">
                <template v-if="catalogOpened">
                    <StudioBodyEditor v-if="activeMenu.editor === 'body'" ref="bodyEditorRef" :preview="preview" :role="activeRole" :ready="stageReady" />
                    <StudioFaceEditor v-else-if="activeMenu.editor === 'face'" ref="faceEditorRef" :preview="preview" :role="activeRole"
                        :ready="stageReady" :face-style="faceStyle" :switching-face-style="stageLoading" :apply-face-handler="onApplyFaceProfile"
                        :face-progress="actionProgressPercent" @switch-face-style="onSwitchFaceStyle" @apply-face-profile="onApplyFaceProfile"
                        @focus-face="selectCameraView('face')" />
                    <StudioCatalogGrid v-else :menu-item="activeMenu" :role="activeRole" :worn-keys="wornKeySet" :cached-keys="cachedKeySet"
                        :history-items="historyItems" :busy-key="busyKey" :busy-percent="actionProgressPercent" :teleport-target="popoverTeleportTarget"
                        @select="onToggleCatalogItem" @wear-related="onWearRelatedItem" />
                </template>
            </div>
        </section>

        <ExteriorAppBottomSheet :model-value="Boolean(sheet)" :title="$t(sheet === 'worn' ? 'exteriorStudio.wornList' : 'exteriorStudio.moreSettings')"
            class="m-app-studio-sheet" :class="appThemeClass" @update:model-value="sheet = ''">
            <ul v-if="sheet === 'worn'" class="m-app-studio-worn-list">
                <li v-for="item in wornCapsules" :key="item.key" class="m-app-studio-worn-row">
                    <span class="u-worn-thumb" aria-hidden="true">
                        <img v-if="item.cover" :src="item.cover" alt="" />
                        <Suitcase v-else />
                    </span>
                    <div class="u-worn-item">
                        <router-link v-if="item.linkable !== false" :to="{ name: 'exterior-list', query: { id: item.key } }">{{ item.name }}</router-link>
                        <span v-else>{{ item.name }}</span>
                        <small v-if="item.badge">{{ item.badge }}</small>
                    </div>
                    <button type="button" :aria-label="$t('exteriorStudio.removeNamed', { name: item.name })" :disabled="!!busyKey"
                        @click="unequipByKey(item.key)"><Close aria-hidden="true" /></button>
                </li>
            </ul>
            <div v-else class="m-app-studio-settings">
                <div class="m-studio-setting">
                    <span id="studio-camera-label">{{ $t("exteriorStudio.camera") }}</span>
                    <el-radio-group :model-value="activeView" aria-labelledby="studio-camera-label" @change="selectCameraView">
                        <el-radio-button v-for="view in viewPresets" :key="view.value" :value="view.value">{{ $t(view.labelKey) }}</el-radio-button>
                    </el-radio-group>
                </div>
                <label class="m-studio-setting">
                    <span>{{ $t("exteriorStudio.scene") }}</span>
                    <span class="u-setting-picker">
                        <select v-model="skybox" @change="onSkyboxChange(skybox)">
                            <option v-for="bg in skyboxes" :key="bg.value" :value="bg.value">{{ $t(bg.labelKey) }}</option>
                        </select>
                        <ArrowDown aria-hidden="true" />
                    </span>
                </label>
                <div class="m-studio-setting">
                    <span id="studio-quality-label">{{ $t("exteriorStudio.quality") }}</span>
                    <el-radio-group v-model="quality" aria-labelledby="studio-quality-label" :disabled="stageLoading" @change="onQualityChange">
                        <el-radio-button v-for="level in qualityLevels" :key="level" :value="level">{{ $t('exteriorStudio.' + level) }}</el-radio-button>
                    </el-radio-group>
                </div>
                <div v-if="stageReady && mallLightingModes.length" class="m-studio-setting">
                    <span id="studio-light-label">{{ $t("exteriorStudio.mallLighting") }}</span>
                    <el-radio-group v-model="mallLighting" aria-labelledby="studio-light-label" :disabled="stageLoading" @change="changeMallLighting">
                        <el-radio-button v-for="mode in mallLightingModes" :key="mode" :value="mode">{{ $t("exteriorStudio.lightModes." + mode) }}</el-radio-button>
                    </el-radio-group>
                </div>
                <div v-if="stageReady && canToggleHairAccessories" class="m-studio-setting">
                    <label for="studio-hair">{{ $t("exteriorStudio.hairAccessories") }}</label>
                    <el-switch id="studio-hair" v-model="hairAccessoriesVisible" :disabled="stageLoading" @change="changeHairAccessories" />
                </div>
                <div class="m-studio-setting">
                    <span id="studio-movement-label">{{ $t("exteriorStudio.movement") }}</span>
                    <el-radio-group :model-value="locomotion" aria-labelledby="studio-movement-label" :disabled="!stageReady" @change="selectLocomotion">
                        <el-radio-button v-for="mode in locomotionModes" :key="mode.value" :value="mode.value">{{ $t(mode.labelKey) }}</el-radio-button>
                    </el-radio-group>
                </div>
                <label v-if="hasWeaponEquipped" class="m-studio-setting">
                    <span>{{ $t("exteriorStudio.weaponPose") }}</span>
                    <span class="u-setting-picker">
                        <select :value="weaponStance" :disabled="!!busyKey" @change="selectWeaponStance($event.target.value)">
                            <option v-for="st in weaponStances" :key="st.value" :value="st.value">{{ $t(st.labelKey) }}</option>
                        </select>
                        <ArrowDown aria-hidden="true" />
                    </span>
                </label>
                <label v-if="petBehaviorModes.length > 1" class="m-studio-setting">
                    <span>{{ $t("exteriorStudio.petPose") }}</span>
                    <span class="u-setting-picker">
                        <select :value="activePetMode" :disabled="!!busyKey" @change="selectPetBehaviorMode(petBehaviorModes[$event.target.selectedIndex])">
                            <option v-for="pet in petBehaviorModes" :key="pet.mode" :value="pet.mode">{{ petPoseLabel($t, pet.label) }}</option>
                        </select>
                        <ArrowDown aria-hidden="true" />
                    </span>
                </label>
            </div>
            <template v-if="sheet" #footer>
                <button v-if="sheet === 'worn'" type="button" class="u-clear-worn" :disabled="!!busyKey" @click="clearAllEquipped">
                    {{ $t("exterior.studio.clearAll") }}
                </button>
                <div v-else class="m-app-studio-sheet-actions">
                    <button type="button" :disabled="!stageReady" @click="togglePlaying">
                        <component :is="playing ? 'VideoPause' : 'VideoPlay'" aria-hidden="true" />
                        {{ $t(playing ? "exteriorStudio.pause" : "exteriorStudio.play") }}
                    </button>
                    <button type="button" class="u-share-wear" @click="copyShareUrl"><Share aria-hidden="true" />{{ $t("exterior.studio.shareWear") }}</button>
                    <template v-if="equippedExpression">
                        <button type="button" @click="replayFaceExpression">{{ $t("exteriorStudio.replay") }}</button>
                        <button type="button" :aria-pressed="faceExpressionLoop" @click="toggleFaceExpressionLoop">{{ $t("exteriorStudio.replayLoop") }}</button>
                    </template>
                </div>
            </template>
        </ExteriorAppBottomSheet>
    </div>
</template>

<script>
import { ArrowDown, ArrowLeft, Camera, Close, FullScreen, Setting, Share, Suitcase, VideoPause, VideoPlay } from "@element-plus/icons-vue";
import ExteriorAppBottomSheet from "@/components/exterior/ExteriorAppBottomSheet.vue";
import StudioBodyEditor from "@/components/exterior/studio/StudioBodyEditor.vue";
import StudioCatalogGrid from "@/components/exterior/studio/StudioCatalogGrid.vue";
import StudioFaceEditor from "@/components/exterior/studio/StudioFaceEditor.vue";
import studioOptions from "./shared/studio-options";
import appThemeOptions from "./shared/app-theme-options";

export default {
    name: "ExteriorAppStudio",
    components: { ArrowDown, ArrowLeft, Camera, Close, FullScreen, Setting, Share, Suitcase, VideoPause, VideoPlay, ExteriorAppBottomSheet, StudioBodyEditor, StudioCatalogGrid, StudioFaceEditor },
    mixins: [studioOptions, appThemeOptions],
    data() {
        return { drawerCollapsed: true, catalogOpened: false, sheet: "" };
    },
    watch: {
        drawerCollapsed(collapsed) {
            if (!collapsed) this.catalogOpened = true;
        },
        wornCapsules(items) {
            if (!items.length && this.sheet === "worn") this.sheet = "";
        },
    },
    methods: {
        goAppBack() {
            if (!this.$router.options.history.state.back && window.parent !== window) {
                window.parent.postMessage({ type: "jx3box:webview-close" }, "*");
                return;
            }
            this.goBack();
        },
    },
};
</script>

<style lang="less" src="@/assets/css/modules/exterior-app-studio.less"></style>
