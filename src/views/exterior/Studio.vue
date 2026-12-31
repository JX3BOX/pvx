<!-- 自由试衣间：仿剑网三商城的三栏交互结构（左侧多级分类导航、中间商品/体型/捏脸抽屉、右侧 65%+ 全高 3D 试穿舞台），支持礼盒一键穿戴、多槽位自动替换与遮挡、写意/写实双体系捏脸、体型参数微调、高清 PNG 拍照与分享链接。 -->
<template>
    <div
        ref="studioRootRef"
        class="m-ext-studio"
        :class="{
            'is-fullscreen': isFullscreen,
            'is-viewport-fullscreen': isViewportFullscreen,
            'is-immersive': immersiveMode,
            'is-sidebar-collapsed': sidebarCollapsed,
            'is-drawer-collapsed': drawerCollapsed,
        }"
    >
        <div ref="stageContainerRef" class="m-studio-shell">
            <!-- 左侧分类栏 -->
            <aside v-show="!immersiveMode && !sidebarCollapsed" class="m-studio-nav" :aria-label="$t('exteriorStudio.nav')">
                <button type="button" class="u-nav-back" @click="goBack">
                    <el-icon><ArrowLeft /></el-icon>
                    <span>{{ $t('exteriorStudio.back') }}</span>
                </button>

                <nav class="m-nav-list">
                    <button
                        v-for="item in menuItems"
                        :key="item.id"
                        type="button"
                        class="u-nav-btn"
                        :class="{ 'is-active': activeMenuId === item.id }"
                        :title="activeMenuId === item.id ? (drawerCollapsed ? $t('exteriorStudio.expandList') : $t('exteriorStudio.clickCollapse')) : $t(item.labelKey)"
                        @click="selectMenu(item.id)"
                    >
                        <el-icon class="u-nav-icon"><component :is="item.icon" /></el-icon>
                        <span>{{ navItemLabel(item) }}</span>
                    </button>
                </nav>

                <button
                    type="button"
                    class="u-nav-collapse-btn"
                    :title="$t('exteriorStudio.collapseBoth')"
                    @click="toggleSidebarCollapsed(true)"
                >
                    <el-icon><DArrowLeft /></el-icon>
                    <span>{{ $t('exteriorStudio.collapseSide') }}</span>
                </button>
            </aside>

            <!-- 中间商品格 / 体型 / 捏脸编辑抽屉 -->
            <section
                v-show="!immersiveMode && !sidebarCollapsed && !drawerCollapsed"
                class="m-studio-drawer"
                :aria-label="$t('exteriorStudio.customize')"
            >
                <StudioBodyEditor
                    v-if="activeMenu.editor === 'body'"
                    ref="bodyEditorRef"
                    :preview="preview"
                    :role="activeRole"
                    :ready="stageReady"
                />
                <StudioFaceEditor
                    v-else-if="activeMenu.editor === 'face'"
                    ref="faceEditorRef"
                    :preview="preview"
                    :role="activeRole"
                    :ready="stageReady"
                    :face-style="faceStyle"
                    :switching-face-style="stageLoading"
                    :apply-face-handler="onApplyFaceProfile"
                    :face-progress="actionProgressPercent"
                    @switch-face-style="onSwitchFaceStyle"
                    @apply-face-profile="onApplyFaceProfile"
                    @focus-face="selectCameraView('face')"
                />
                <StudioCatalogGrid
                    v-else
                    :menu-item="activeMenu"
                    :role="activeRole"
                    :worn-keys="wornKeySet"
                    :cached-keys="cachedKeySet"
                    :history-items="historyItems"
                    :busy-key="busyKey"
                    :busy-percent="actionProgressPercent"
                    :teleport-target="popoverTeleportTarget"
                    @select="onToggleCatalogItem"
                    @wear-related="onWearRelatedItem"
                />
            </section>

            <!-- 右侧 3D 实时试穿舞台（占 65%+ 宽度） -->
            <main class="m-studio-stage" :class="`is-bg-${skybox}`" :aria-label="$t('exteriorStudio.stage')">
                <button
                    v-if="!immersiveMode"
                    type="button"
                    class="m-stage-panel-tab"
                    :class="{ 'is-collapsed': sidebarCollapsed || drawerCollapsed, 'is-both-collapsed': sidebarCollapsed }"
                    :title="panelTabTitle"
                    :aria-label="panelTabTitle"
                    @click="onPanelTabClick"
                >
                    <el-icon>
                        <DArrowRight v-if="sidebarCollapsed" />
                        <ArrowRight v-else-if="drawerCollapsed" />
                        <ArrowLeft v-else />
                    </el-icon>
                    <span v-if="sidebarCollapsed" class="u-panel-tab-label">{{ $t('exteriorStudio.expandSide') }}</span>
                </button>

                <!-- 登录门禁 -->
                <div v-if="!loggedIn" class="m-stage-gate">
                    <div class="m-gate-card">
                        <span class="u-gate-pill">{{ $t('exteriorStudio.room') }}</span>
                        <h2>{{ $t('exteriorStudio.loginTitle') }}</h2>
                        <p>{{ $t('exteriorStudio.loginDesc') }}</p>
                        <el-button type="primary" round size="large" @click="login">
                            {{ $t("exterior.modelLogin") }}
                        </el-button>
                    </div>
                </div>

                <!-- 账号认证门禁 -->
                <div v-else-if="verifyRequired" class="m-stage-gate">
                    <div class="m-gate-card">
                        <span class="u-gate-pill">{{ $t('exteriorStudio.verification') }}</span>
                        <h2>{{ $t('exteriorStudio.verifyTitle') }}</h2>
                        <p>{{ $t('exteriorStudio.verifyDesc') }}</p>
                        <div class="m-gate-actions">
                            <el-button type="primary" round size="large" @click="goVerifyAuth">
                                {{ $t('exteriorStudio.verify') }}
                            </el-button>
                            <el-button round size="large" :loading="recheckingVerify" @click="recheckVerifyStatus()">
                                {{ $t('exteriorStudio.recheck') }}
                            </el-button>
                        </div>
                    </div>
                </div>

                <template v-else>
                    <canvas
                        ref="canvasRef"
                        :key="canvasKey"
                        class="m-stage-canvas"
                        :class="{ 'is-ready': stageReady && !stageLoading && !waitingForFrame && !stageError }"
                        :aria-label="$t('exteriorStudio.canvas')"
                    />

                    <button
                        v-if="immersiveMode"
                        type="button"
                        class="m-immersive-exit"
                        @click="toggleImmersive(false)"
                    >
                        {{ $t('exteriorStudio.exitImmersive') }}
                    </button>

                    <!-- 顶部悬浮控制条 -->
                    <header v-show="!immersiveMode" class="m-stage-topbar">
                        <div class="m-role-pills" role="group" :aria-label="$t('exteriorStudio.switchBody')">
                            <button
                                v-for="b in bodyTypes"
                                :key="b.id"
                                type="button"
                                class="u-pill-btn"
                                :class="{ 'is-active': activeRole === b.id }"
                                :disabled="stageLoading"
                                @click="selectRole(b.id)"
                            >
                                {{ $t('exterior.bodyTypes.' + b.key) }}
                            </button>
                        </div>

                        <div class="m-view-pills" role="group" :aria-label="$t('exteriorStudio.camera')">
                            <button
                                v-for="v in viewPresets"
                                :key="v.value"
                                type="button"
                                class="u-pill-btn"
                                :class="{ 'is-active': activeView === v.value }"
                                @click="selectCameraView(v.value)"
                            >
                                {{ $t(v.labelKey) }}
                            </button>
                        </div>

                        <div class="m-stage-playback" role="group" :aria-label="$t('exteriorStudio.playback')">
                            <button type="button" class="u-pill-btn u-stage-play-toggle" @click="togglePlaying">
                                {{ playing ? $t('exteriorStudio.pause') : $t('exteriorStudio.play') }}
                            </button>
                            <el-dropdown
                                trigger="hover"
                                placement="bottom-start"
                                :append-to="popoverTeleportTarget"
                                :disabled="stageLoading"
                                :show-arrow="false"
                                @command="selectLocomotion"
                            >
                                <button
                                    type="button"
                                    class="u-pill-btn u-stage-locomotion"
                                    :aria-label="$t('exteriorStudio.movementNamed', { name: locomotionLabel })"
                                    :disabled="stageLoading"
                                >
                                    <el-icon aria-hidden="true"><ArrowDown /></el-icon>
                                </button>
                                <template #dropdown>
                                    <el-dropdown-menu class="m-stage-locomotion-menu" :aria-label="$t('exteriorStudio.movement')">
                                        <el-dropdown-item
                                            v-for="loc in locomotionModes"
                                            :key="loc.value"
                                            :command="loc.value"
                                            :aria-current="locomotion === loc.value ? 'true' : undefined"
                                        >
                                            {{ $t(loc.labelKey) }}
                                        </el-dropdown-item>
                                    </el-dropdown-menu>
                                </template>
                            </el-dropdown>
                        </div>

                        <div class="m-topbar-actions">
                            <el-popover
                                v-model:visible="stageMoreOpen"
                                trigger="click"
                                placement="bottom-end"
                                width="min(320px, calc(100vw - 32px))"
                                :append-to="popoverTeleportTarget"
                                :show-arrow="false"
                                popper-class="m-studio-more-popper"
                                @after-enter="focusStageMore"
                            >
                                <template #reference>
                                    <span class="m-stage-tooltip-anchor">
                                        <el-tooltip
                                            :content="$t('exteriorStudio.moreSettings')"
                                            :disabled="stageMoreOpen"
                                            :trigger-keys="[]"
                                            :append-to="popoverTeleportTarget"
                                        >
                                            <button
                                                ref="stageMoreButtonRef"
                                                type="button"
                                                class="u-pill-btn u-stage-tool"
                                                :aria-label="$t('exteriorStudio.moreSettings')"
                                                :aria-expanded="stageMoreOpen"
                                            >
                                                <el-icon aria-hidden="true"><MoreFilled /></el-icon>
                                            </button>
                                        </el-tooltip>
                                    </span>
                                </template>

                                <div class="m-stage-more">
                                    <section class="m-stage-more__group">
                                        <h3>{{ $t('exteriorStudio.actions') }}</h3>
                                        <div class="m-stage-more__actions">
                                            <button
                                                ref="stageMoreFirstControlRef"
                                                type="button"
                                                class="u-pill-btn u-skill-teaser-btn"
                                                :title="$t('exteriorStudio.skillsComing')"
                                                @click="onSkillActionTeaser"
                                            >
                                                <el-icon><MagicStick /></el-icon>
                                                <span>{{ $t('exteriorStudio.skillAction') }}</span>
                                            </button>

                                            <button
                                                v-if="equippedExpression"
                                                type="button"
                                                class="u-pill-btn u-expr-replay-btn"
                                                :class="{ 'is-active': faceExpressionLoop }"
                                                :title="
                                                    faceExpressionLoop
                                                        ? $t('exteriorStudio.loopHint')
                                                        : $t('exteriorStudio.replayHint')
                                                "
                                                @click="replayFaceExpression"
                                                @dblclick.prevent="toggleFaceExpressionLoop"
                                            >
                                                <el-icon><RefreshRight /></el-icon>
                                                <span>{{ faceExpressionLoop ? $t('exteriorStudio.replayLoop') : $t('exteriorStudio.replay') }}</span>
                                            </button>
                                        </div>
                                        <div v-if="hasWeaponEquipped" class="m-weapon-pills" role="group" :aria-label="$t('exteriorStudio.weaponPose')">
                                            <button
                                                v-for="st in weaponStances"
                                                :key="st.value"
                                                type="button"
                                                class="u-pill-btn"
                                                :class="{ 'is-active': weaponStance === st.value }"
                                                @click="selectWeaponStance(st.value)"
                                            >
                                                {{ $t(st.labelKey) }}
                                            </button>
                                        </div>
                                    </section>

                                    <section class="m-stage-more__group">
                                        <div class="m-stage-more__settings">
                                            <div class="m-stage-more__setting">
                                                <label for="studio-stage-scene">{{ $t('exteriorStudio.scene') }}</label>
                                                <el-select
                                                    id="studio-stage-scene"
                                                    v-model="skybox"
                                                    size="small"
                                                    class="u-stage-select"
                                                    :aria-label="$t('exteriorStudio.scene')"
                                                    :teleported="false"
                                                    @change="onSkyboxChange"
                                                >
                                                    <el-option
                                                        v-for="bg in skyboxes"
                                                        :key="bg.value"
                                                        :label="$t(bg.labelKey)"
                                                        :value="bg.value"
                                                    />
                                                </el-select>
                                            </div>

                                            <div class="m-stage-more__setting">
                                                <label for="studio-stage-quality">{{ $t('exteriorStudio.quality') }}</label>
                                                <el-select
                                                    id="studio-stage-quality"
                                                    v-model="quality"
                                                    size="small"
                                                    class="u-stage-select"
                                                    :aria-label="$t('exteriorStudio.quality')"
                                                    :teleported="false"
                                                    @change="onQualityChange"
                                                >
                                                    <el-option
                                                        v-for="level in qualityLevels"
                                                        :key="level"
                                                        :label="$t('exteriorStudio.' + level)"
                                                        :value="level"
                                                    />
                                                </el-select>
                                            </div>
                                            <div v-if="stageReady && mallLightingModes.length" class="m-stage-more__setting">
                                                <label for="studio-stage-light">{{ $t("exteriorStudio.mallLighting") }}</label>
                                                <el-select id="studio-stage-light" v-model="mallLighting" size="small" class="u-stage-select"
                                                    :teleported="false" :disabled="stageLoading" @change="changeMallLighting">
                                                    <el-option v-for="mode in mallLightingModes" :key="mode" :value="mode"
                                                        :label="$t('exteriorStudio.lightModes.' + mode)" />
                                                </el-select>
                                            </div>
                                            <div v-if="stageReady && canToggleHairAccessories" class="m-stage-more__setting">
                                                <label for="studio-stage-hair">{{ $t("exteriorStudio.hairAccessories") }}</label>
                                                <el-switch id="studio-stage-hair" v-model="hairAccessoriesVisible"
                                                    :disabled="stageLoading" @change="changeHairAccessories" />
                                            </div>
                                        </div>
                                    </section>

                                    <section class="m-stage-more__group">
                                        <h3>{{ $t('exteriorStudio.look') }}</h3>
                                        <div class="m-stage-more__actions">
                                            <el-button size="small" round @click="copyShareUrl">
                                                <el-icon class="el-icon--left"><Share /></el-icon>
                                                {{ $t("exterior.studio.shareWear") }}
                                            </el-button>

                                            <el-button
                                                v-if="wornCapsules.length"
                                                size="small"
                                                round
                                                @click="clearAllEquipped"
                                            >
                                                <el-icon class="el-icon--left"><Delete /></el-icon>
                                                {{ $t("exterior.studio.clearAll") }}
                                            </el-button>
                                        </div>
                                    </section>
                                </div>
                            </el-popover>
                        </div>
                        <div class="m-topbar-display" role="group" :aria-label="$t('exteriorStudio.display')">
                            <el-tooltip :content="$t('exteriorStudio.immersive')" :trigger-keys="[]" :append-to="popoverTeleportTarget">
                                <button
                                    type="button"
                                    class="u-pill-btn u-stage-tool"
                                    :aria-label="$t('exteriorStudio.immersive')"
                                    @click="toggleImmersive(true)"
                                >
                                    <el-icon aria-hidden="true"><View /></el-icon>
                                </button>
                            </el-tooltip>
                            <el-tooltip
                                :content="isFullscreen ? $t('exteriorStudio.exitFull') : $t('exteriorStudio.full')"
                                :trigger-keys="[]"
                                :append-to="popoverTeleportTarget"
                            >
                                <button
                                    type="button"
                                    class="u-pill-btn u-stage-tool"
                                    :class="{ 'is-active': isFullscreen }"
                                    :aria-label="isFullscreen ? $t('exteriorStudio.exitFull') : $t('exteriorStudio.full')"
                                    @click="toggleFullscreen"
                                >
                                    <el-icon aria-hidden="true"><FullScreen /></el-icon>
                                </button>
                            </el-tooltip>
                        </div>
                    </header>

                    <!-- 加载中 / 错误遮罩 -->
                    <div v-if="(stageLoading || waitingForFrame || !verifyChecked) && !stageError" class="m-stage-overlay" role="status">
                        <div class="m-stage-loader">
                            <div class="m-loader-head">
                                <span class="u-spinner" aria-hidden="true" />
                                <span>{{ stageProgressText }}</span>
                                <span v-if="stageProgressPercent > 0 && !waitingForFrame" class="u-loader-pct">
                                    {{ stageProgressPercent }}%
                                </span>
                            </div>
                            <div v-if="!waitingForFrame" class="u-loader-bar">
                                <div class="u-loader-fill" :style="{ width: `${stageProgressPercent}%` }" />
                            </div>
                        </div>
                    </div>

                    <div v-else-if="!immersiveMode && actionProgressText && !waitingForParts && !stageError" class="m-action-progress">
                        <div class="m-action-head">
                            <span class="u-spinner" aria-hidden="true" />
                            <span>{{ actionProgressText }}</span>
                            <span v-if="actionProgressPercent > 0" class="u-loader-pct">
                                {{ actionProgressPercent }}%
                            </span>
                        </div>
                        <div class="u-loader-bar">
                            <div class="u-loader-fill" :style="{ width: `${actionProgressPercent}%` }" />
                        </div>
                    </div>

                    <ExteriorTextureProgress v-else-if="stageReady && !stageError && !immersiveMode" :frame="submittedFrame" :pending="waitingForParts" />
                    <div v-if="stageError" class="m-stage-overlay is-error">
                        <div class="m-stage-error">
                            <h4>{{ $t('exteriorStudio.stageError') }}</h4>
                            <p>{{ stageError }}</p>
                            <el-button type="primary" round size="small" @click="reloadStage">{{ $t('exteriorStudio.reload') }}</el-button>
                        </div>
                    </div>

                    <div v-if="!immersiveMode && wornCapsules.length" class="m-worn-dock">
                        <button
                            type="button"
                            class="m-worn-dock__toggle"
                            :aria-expanded="wornDockOpen"
                            aria-controls="studio-worn-list"
                            @click="wornDockOpen = !wornDockOpen"
                        >
                            {{ $t('exteriorStudio.wornCount', { count: wornCapsules.length }) }}
                            <el-icon :class="{ 'is-expanded': wornDockOpen }" aria-hidden="true"><ArrowDown /></el-icon>
                        </button>
                        <ul
                            v-show="wornDockOpen"
                            id="studio-worn-list"
                            class="m-worn-dock__list"
                            :aria-label="$t('exteriorStudio.wornList')"
                        >
                            <li v-for="entry in wornCapsules" :key="entry.key" class="u-worn-capsule">
                                <img v-if="entry.cover" :src="entry.cover" alt="" class="u-cap-thumb" />
                                <router-link
                                    v-if="entry.linkable !== false"
                                    :to="{ name: 'exterior-list', query: { id: entry.key } }"
                                    :target="$route.query.__env === 'app' ? undefined : '_blank'"
                                    rel="noopener noreferrer"
                                    class="u-cap-name"
                                    :title="$t('exteriorStudio.detailsNamed', { name: entry.name })"
                                >
                                    {{ entry.name }}
                                </router-link>
                                <span v-else class="u-cap-name" :title="entry.name">{{ entry.name }}</span>
                                <span class="u-cap-tag">{{ entry.badge }}</span>
                                <button
                                    type="button"
                                    class="u-cap-remove"
                                    :aria-label="$t('exteriorStudio.removeNamed', { name: entry.name })"
                                    @click="unequipByKey(entry.key)"
                                >
                                    <el-icon><Close /></el-icon>
                                </button>
                            </li>
                        </ul>
                    </div>

                    <div v-show="!immersiveMode" class="m-stage-footer">
                        <div class="m-stage-footer__left">
                            <div v-if="petBehaviorModes.length > 1" class="m-pet-dock" :aria-label="$t('exteriorStudio.switchPet')">
                                <span class="m-pet-dock__label">{{ $t('exteriorStudio.petPose') }}</span>
                                <div class="m-pet-dock__pills">
                                    <button
                                        v-for="modeObj in petBehaviorModes"
                                        :key="modeObj.mode"
                                        type="button"
                                        class="u-pet-mode-btn"
                                        :class="{ 'is-active': activePetMode === modeObj.mode }"
                                        :disabled="Boolean(busyKey)"
                                        @click="selectPetBehaviorMode(modeObj)"
                                    >
                                        {{ petPoseLabel($t, modeObj.label) }}
                                    </button>
                                </div>
                            </div>
                            <ExteriorStageHint>{{ $t('exteriorStudio.stageHint') }}</ExteriorStageHint>
                        </div>
                        <el-tooltip
                            :content="$t('exterior.studio.capture')"
                            placement="top"
                            :trigger-keys="[]"
                            :append-to="popoverTeleportTarget"
                        >
                            <el-button
                                type="primary"
                                circle
                                class="u-stage-capture"
                                :aria-label="$t('exterior.studio.capture')"
                                :loading="capturing"
                                :disabled="!stageReady"
                                @click="captureSnapshot"
                            >
                                <template #icon><Camera aria-hidden="true" /></template>
                            </el-button>
                        </el-tooltip>
                    </div>
                </template>
            </main>
        </div>
    </div>
</template>

<script>
import {
    ArrowDown,
    ArrowLeft,
    ArrowRight,
    Brush,
    Camera,
    Clock,
    Close,
    DArrowLeft,
    DArrowRight,
    Delete,
    FullScreen,
    MagicStick,
    MoreFilled,
    RefreshRight,
    Scissor,
    Share,
    Star,
    Suitcase,
    Sunny,
    User as UserIcon,
    View,
} from "@element-plus/icons-vue";
import ExteriorStageHint from "@/components/exterior/ExteriorStageHint.vue";
import StudioBodyEditor from "@/components/exterior/studio/StudioBodyEditor.vue";
import StudioCatalogGrid from "@/components/exterior/studio/StudioCatalogGrid.vue";
import StudioFaceEditor from "@/components/exterior/studio/StudioFaceEditor.vue";
import studioOptions from "./shared/studio-options";

export default {
    name: "ExteriorStudio",
    components: {
        ArrowDown,
        ArrowLeft,
        ArrowRight,
        Brush,
        Camera,
        Clock,
        Close,
        DArrowLeft,
        DArrowRight,
        Delete,
        ExteriorStageHint,
        FullScreen,
        MagicStick,
        MoreFilled,
        RefreshRight,
        Scissor,
        Share,
        Star,
        StudioBodyEditor,
        StudioCatalogGrid,
        StudioFaceEditor,
        Suitcase,
        Sunny,
        User: UserIcon,
        View,
    },
    mixins: [studioOptions],
};
</script>

<style lang="less" scoped>
@import (reference) "./shared/studio-scenes.less";
@import (reference) "~@/assets/css/design-system/_tokens.less";

.m-ext-studio {
    width: 100%;

    &.is-viewport-fullscreen {
        position: fixed;
        inset: 0;
        z-index: 2000;
        width: 100vw;
        height: 100vh;
        background: #0f172a;
    }

    &.is-fullscreen {
        width: 100vw;
        height: 100vh;
        background: #0f172a;
    }
}

.m-studio-shell {
    display: flex;
    height: calc(100vh - 96px);
    min-height: 620px;
    border: 1px solid @pvx-border;
    border-radius: 16px;
    overflow: hidden;
    background: #ffffff;
    box-shadow: 0 10px 30px rgba(15, 23, 42, 0.08);

    @media (max-width: @ipad-y) {
        display: grid;
        grid-template-columns: clamp(240px, 32%, 320px) minmax(0, 1fr);
        grid-template-rows: auto minmax(0, 1fr);
    }

    @media (max-width: @phone) {
        grid-template-columns: minmax(0, 1fr);
        grid-template-rows: auto auto auto;
        height: auto;
        min-height: 0;
    }
}

.m-ext-studio.is-fullscreen .m-studio-shell {
    height: 100vh;
    height: 100dvh;
    min-height: 0;
    border: none;
    border-radius: 0;
    box-shadow: none;

    @media (max-width: @phone) {
        overflow-y: auto;
        align-content: start;
    }
}

.m-studio-nav {
    display: flex;
    flex-direction: column;
    width: 102px;
    flex-shrink: 0;
    min-height: 0;
    padding: 12px 8px;
    overflow-y: auto;
    scrollbar-width: thin;
    background: #0f172a;
    color: #cbd5e1;
    gap: @pvx-space-1;

    @media (max-width: @ipad-y) {
        grid-column: 1 / -1;
        width: auto;
        flex-direction: row;
        overflow-x: auto;
        overflow-y: hidden;
        padding: 8px 10px;
    }
}

.u-nav-back {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 4px;
    padding: 7px 6px;
    border: none;
    border-radius: 10px;
    background: rgba(255, 255, 255, 0.08);
    color: #e2e8f0;
    font-size: 12px;
    font-weight: 600;
    flex-shrink: 0;
    cursor: pointer;

    &:hover {
        background: rgba(255, 255, 255, 0.16);
        color: #fff;
    }
}

.m-nav-list {
    display: flex;
    flex-direction: column;
    flex-shrink: 0;
    gap: 4px;

    @media (max-width: @ipad-y) {
        flex-direction: row;
    }
}

.u-nav-btn {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 4px;
    padding: 8px 6px;
    border: none;
    border-radius: 12px;
    background: transparent;
    color: #94a3b8;
    font-size: 12px;
    font-weight: 600;
    cursor: pointer;
    flex-shrink: 0;
    transition: all 0.16s;

    .u-nav-icon {
        font-size: 18px;
    }

    &:hover {
        background: rgba(255, 255, 255, 0.08);
        color: #f8fafc;
    }

    &.is-active {
        background: linear-gradient(135deg, #5b5cf5 0%, #8b5cf6 100%);
        color: #ffffff;
        box-shadow: 0 4px 12px rgba(91, 92, 245, 0.35);
    }
}

.u-nav-collapse-btn {
    margin-top: auto;
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 4px;
    padding: 8px 6px;
    border: 1px solid rgba(255, 255, 255, 0.12);
    border-radius: 10px;
    background: rgba(255, 255, 255, 0.06);
    color: #cbd5e1;
    font-size: 11.5px;
    font-weight: 600;
    cursor: pointer;
    flex-shrink: 0;
    transition: all 0.16s;

    &:hover {
        background: rgba(255, 255, 255, 0.14);
        color: #ffffff;
    }

    @media (max-width: 1024px) {
        display: none;
    }
}

.m-studio-drawer {
    width: clamp(280px, 26vw, 400px);
    flex-shrink: 0;
    border-right: 1px solid @pvx-border;
    background: #ffffff;
    min-height: 0;
    overflow: hidden;

    @media (min-width: 1920px) {
        width: 430px;
    }

    @media (max-width: @ipad-y) {
        width: 100%;
        height: auto;
        min-width: 0;
    }

    @media (max-width: @phone) {
        grid-row: 3;
        height: clamp(360px, 60vh, 560px);
        border-right: none;
        border-bottom: 1px solid @pvx-border;
    }
}

.m-studio-stage {
    position: relative;
    flex: 1;
    min-width: 0;
    min-height: 520px;
    overflow: hidden;

    @media (max-width: @ipad-y) {
        min-height: 0;
    }
    @media (max-width: @phone) {
        grid-row: 2;
        height: clamp(400px, 64vh, 580px);
        height: clamp(400px, 64svh, 580px);
    }

    .studio-scenes();
}

.m-stage-canvas {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    display: block;
    opacity: 0;
    touch-action: none;
    cursor: grab;

    &.is-ready {
        opacity: 1;

        @media (prefers-reduced-motion: no-preference) {
            transition: opacity 160ms ease-out;
        }
    }

    &:active {
        cursor: grabbing;
    }
}

.m-stage-topbar {
    position: absolute;
    top: 12px;
    left: 12px;
    right: 12px;
    z-index: 3;
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 6px;
    pointer-events: none;

    @media (max-width: @phone) {
        top: 8px;
        left: 8px;
        right: 8px;
        gap: 4px;
    }

    > * {
        flex-shrink: 0;
        pointer-events: auto;
    }
}

.m-topbar-actions,
.m-topbar-display,
.m-stage-more__actions {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    max-width: 100%;
    gap: 6px;

    :deep(.el-button) {
        height: 32px;
        padding: 0 13px;
        margin-left: 0;
        font-size: 12px;
        line-height: 1;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        border-radius: @pvx-radius-pill;
    }
}

.m-topbar-display {
    margin-inline-start: auto;
}

.m-stage-playback {
    display: inline-flex;
    align-items: center;
    border-radius: @pvx-radius-pill;
    background: rgba(15, 23, 42, 0.78);
    box-shadow: 0 0 0 1px rgba(255, 255, 255, 0.16) inset;
}

.m-stage-tooltip-anchor {
    display: inline-flex;
}

.m-role-pills,
.m-view-pills,
.m-weapon-pills {
    display: inline-flex;
    align-items: center;
    height: 32px;
    box-sizing: border-box;
    gap: 3px;
    padding: 3px;
    border-radius: @pvx-radius-pill;
    background: rgba(15, 23, 42, 0.78);
}

.u-pill-btn {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    height: 26px;
    padding: 0 11px;
    border: none;
    border-radius: @pvx-radius-pill;
    background: transparent;
    color: #e2e8f0;
    font-size: 12px;
    font-weight: 600;
    line-height: 1;
    white-space: nowrap;
    cursor: pointer;
    transition: all 0.14s;

    &:hover:not(:disabled) {
        background: rgba(255, 255, 255, 0.14);
        color: #fff;
    }

    &.is-active {
        background: @pvx-primary;
        color: #fff;
    }

    &:disabled {
        opacity: 0.55;
        cursor: wait;
    }
}

.u-stage-tool {
    width: 32px;
    height: 32px;
    padding: 0;
    font-size: 16px;
    background: rgba(15, 23, 42, 0.78);
    box-shadow: 0 0 0 1px rgba(255, 255, 255, 0.16) inset;

    &:hover:not(:disabled) {
        background: rgba(30, 41, 59, 0.85);
    }

    &.is-active,
    &[aria-expanded="true"] {
        background: @pvx-primary;
    }
}

.u-stage-play-toggle {
    height: 32px;
    border-start-end-radius: 0;
    border-end-end-radius: 0;
}

.u-stage-locomotion {
    display: grid;
    box-sizing: border-box;
    width: 32px;
    height: 32px;
    padding: 0;
    place-items: center;
    border-start-start-radius: 0;
    border-end-start-radius: 0;
    box-shadow: inset 1px 0 rgba(255, 255, 255, 0.16);
}

.m-stage-locomotion-menu {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    gap: 4px;
    padding: 6px;

    :deep(.el-dropdown-menu__item) {
        min-height: 28px;
        padding: 0 10px;
        border-radius: @pvx-radius-pill;
        background: @pvx-surface-muted;
        font-size: 12px;
        white-space: nowrap;

        &[aria-current="true"],
        &:hover,
        &:focus {
            background: @pvx-primary-soft;
            color: @pvx-primary-hover;
        }

        &[aria-current="true"] {
            font-weight: 600;
        }
    }
}

.u-expr-replay-btn,
.u-skill-teaser-btn {
    gap: 5px;
}

@media (max-width: @phone) {
    .m-role-pills .u-pill-btn,
    .m-view-pills .u-pill-btn {
        padding-inline: 8px;
    }
}

.m-stage-panel-tab {
    position: absolute;
    left: 0;
    top: 50%;
    transform: translateY(-50%);
    z-index: 4;
    display: inline-flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 4px;
    min-width: 24px;
    padding: 12px 5px;
    border: 1px solid rgba(255, 255, 255, 0.18);
    border-left: none;
    border-radius: 0 12px 12px 0;
    background: rgba(15, 23, 42, 0.72);
    color: #e2e8f0;
    font-size: 12px;
    font-weight: 600;
    cursor: pointer;
    box-shadow: 4px 0 14px rgba(15, 23, 42, 0.18);
    transition: background 0.16s, color 0.16s, padding 0.16s;

    &:hover {
        background: rgba(30, 41, 59, 0.92);
        color: #ffffff;
        padding-right: 7px;
    }

    &.is-both-collapsed {
        padding: 12px 7px;
        background: rgba(15, 23, 42, 0.82);

        .u-panel-tab-label {
            writing-mode: vertical-rl;
            letter-spacing: 2px;
            font-size: 11.5px;
            line-height: 1.1;
        }
    }

    @media (max-width: 1024px) {
        display: none;
    }
}

:global(.el-popper.m-studio-more-popper) {
    padding: 12px;
    border-radius: @pvx-radius-control;
    box-shadow: @pvx-shadow-hover;
}

.m-stage-more {
    display: grid;
    gap: @pvx-space-2;

    .u-pill-btn {
        min-height: 32px;
        background: @pvx-surface-muted;
        color: @pvx-text-regular;

        &:hover:not(:disabled),
        &.is-active {
            color: @pvx-primary-hover;
            background: @pvx-primary-soft;
        }
    }

    .m-weapon-pills {
        justify-self: start;
        height: auto;
        background: @pvx-surface-muted;
    }
}

.m-stage-more__group {
    display: grid;
    gap: @pvx-space-1;
    min-width: 0;

    & + & {
        padding-top: @pvx-space-2;
        border-top: 1px solid @pvx-border-light;
    }

    h3 {
        margin: 0;
        color: @pvx-text-secondary;
        font-size: 12px;
        font-weight: 600;
    }
}

.m-stage-more__settings {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    align-items: end;
    gap: @pvx-space-1;

    .m-stage-more__setting {
        display: grid;
        gap: @pvx-space-1;
        min-width: 0;

        label {
            color: @pvx-text-secondary;
            font-size: 12px;
            font-weight: 600;
        }
    }

    .u-stage-select {
        min-width: 0;
    }

    :deep(.el-select__wrapper) {
        min-height: 32px;
        border-radius: @pvx-radius-pill;
    }
}

.m-stage-overlay {
    position: absolute;
    inset: 0;
    z-index: 4;
    display: grid;
    place-items: center;
    background: rgba(15, 23, 42, 0.44);

    &.is-error {
        background: rgba(15, 23, 42, 0.68);
    }
}

.m-stage-loader {
    display: flex;
    flex-direction: column;
    gap: 8px;
    min-width: 240px;
    padding: 12px 18px;
    border-radius: 16px;
    background: rgba(15, 23, 42, 0.88);
    color: #fff;
    font-size: 13px;
    font-weight: 500;
    box-shadow: 0 12px 28px rgba(15, 23, 42, 0.28);

    .m-loader-head {
        display: flex;
        align-items: center;
        gap: 10px;
    }

    .u-spinner {
        width: 16px;
        height: 16px;
        flex-shrink: 0;
        border: 2px solid rgba(255, 255, 255, 0.25);
        border-top-color: #818cf8;
        border-radius: 50%;
        animation: studio-spin 0.8s linear infinite;
    }
}

.m-action-progress {
    position: absolute;
    right: 14px;
    top: 94px;
    z-index: 4;
    display: flex;
    flex-direction: column;
    gap: 6px;
    min-width: 220px;
    padding: 8px 14px;
    border-radius: 14px;
    background: rgba(15, 23, 42, 0.86);
    color: #f8fafc;
    font-size: 12px;
    font-weight: 500;
    box-shadow: 0 8px 20px rgba(15, 23, 42, 0.22);
    pointer-events: none;

    .m-action-head {
        display: flex;
        align-items: center;
        gap: 8px;
    }

    .u-spinner {
        width: 14px;
        height: 14px;
        flex-shrink: 0;
        border: 2px solid rgba(255, 255, 255, 0.25);
        border-top-color: #a5b4fc;
        border-radius: 50%;
        animation: studio-spin 0.8s linear infinite;
    }
}

.u-loader-pct {
    margin-left: auto;
    font-variant-numeric: tabular-nums;
    font-weight: 700;
    color: #a5b4fc;
}

.u-loader-bar {
    width: 100%;
    height: 4px;
    border-radius: @pvx-radius-pill;
    background: rgba(255, 255, 255, 0.16);
    overflow: hidden;
}

.u-loader-fill {
    height: 100%;
    border-radius: @pvx-radius-pill;
    background: linear-gradient(90deg, #6366f1 0%, #38bdf8 100%);
    transition: width 0.18s ease-out;
}

@keyframes studio-spin {
    to {
        transform: rotate(360deg);
    }
}

.m-stage-error,
.m-gate-card {
    max-width: 360px;
    padding: 24px 26px;
    border-radius: 18px;
    background: rgba(255, 255, 255, 0.96);
    text-align: center;
    box-shadow: 0 16px 40px rgba(15, 23, 42, 0.22);

    h2,
    h4 {
        margin: 8px 0 6px;
        color: @pvx-text-primary;
    }

    p {
        margin: 0 0 16px;
        font-size: 13px;
        line-height: 1.6;
        color: @pvx-text-secondary;
    }
}

.m-stage-gate {
    position: relative;
    z-index: 2;
    display: grid;
    place-items: center;
    width: 100%;
    height: 100%;
    padding: 24px;
}

.u-gate-pill {
    display: inline-block;
    padding: 3px 10px;
    border-radius: @pvx-radius-pill;
    background: @pvx-primary-soft;
    color: @pvx-primary-hover;
    font-size: 12px;
    font-weight: 700;
}

.m-gate-actions {
    display: flex;
    flex-wrap: wrap;
    justify-content: center;
    gap: 10px;
}

.m-immersive-exit {
    position: absolute;
    top: 14px;
    right: 14px;
    z-index: 6;
    padding: 7px 14px;
    border: none;
    border-radius: @pvx-radius-pill;
    background: rgba(15, 23, 42, 0.72);
    box-shadow: 0 0 0 1px rgba(255, 255, 255, 0.18) inset;
    color: #f8fafc;
    font-size: 12px;
    font-weight: 600;
    cursor: pointer;
    transition: all 0.15s;

    &:hover {
        background: rgba(15, 23, 42, 0.85);
    }
}

.m-stage-footer {
    position: absolute;
    left: 14px;
    right: 14px;
    bottom: 14px;
    z-index: 3;
    display: flex;
    align-items: flex-end;
    justify-content: space-between;
    gap: @pvx-space-1;
    pointer-events: none;
}

.m-stage-footer__left {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    gap: @pvx-space-1;
    min-width: 0;
    max-width: 560px;
}

.el-button.u-stage-capture {
    flex: none;
    width: 52px;
    height: 52px;
    padding: 0;
    font-size: 24px;
    box-shadow: @pvx-shadow-hover;
    pointer-events: auto;

    @media (max-width: @phone) {
        width: 48px;
        height: 48px;
    }
}

.m-pet-dock {
    max-width: 100%;
    pointer-events: auto;
    display: inline-flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 6px;
    padding: 6px 10px;
    border-radius: 14px;
    background: rgba(15, 23, 42, 0.82);
    color: #f8fafc;

    &__label {
        font-size: 11px;
        font-weight: 700;
        color: #cbd5e1;
        margin-right: 2px;
    }

    &__pills {
        display: inline-flex;
        flex-wrap: wrap;
        gap: 4px;
    }
}

.u-pet-mode-btn {
    padding: 4px 10px;
    border: none;
    border-radius: @pvx-radius-pill;
    background: rgba(255, 255, 255, 0.12);
    color: #e2e8f0;
    font-size: 12px;
    font-weight: 600;
    cursor: pointer;
    transition: all 0.14s;

    &:hover:not(:disabled) {
        background: rgba(255, 255, 255, 0.22);
        color: #ffffff;
    }

    &.is-active {
        background: @pvx-primary;
        color: #ffffff;
    }

    &:disabled {
        opacity: 0.5;
        cursor: wait;
    }
}

.m-worn-dock {
    --worn-dock-top: clamp(80px, 12%, 100px);
    position: absolute;
    top: var(--worn-dock-top);
    right: 14px;
    z-index: 3;
    display: flex;
    flex-direction: column;
    max-width: calc(100% - 28px);
    max-height: calc(100% - var(--worn-dock-top) - 76px);
    overflow: hidden;
    border-radius: 14px;
    background: rgba(15, 23, 42, 0.82);
    color: #f8fafc;

    @media (max-width: @phone) {
        --worn-dock-top: 106px;
        right: 8px;
        max-width: 65%;
    }

    &__toggle {
        display: flex;
        flex: none;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
        min-height: 34px;
        padding: 6px 10px;
        border: 0;
        background: transparent;
        color: inherit;
        font-size: 12px;
        font-weight: 700;
        cursor: pointer;

        &:hover {
            background: rgba(255, 255, 255, 0.12);
        }

        &:focus-visible {
            outline: 2px solid #a5b4fc;
            outline-offset: -3px;
        }

        .is-expanded {
            transform: rotate(180deg);
        }
    }

    &__list {
        display: flex;
        flex-direction: column;
        gap: 6px;
        box-sizing: border-box;
        width: 210px;
        max-width: 100%;
        min-height: 0;
        margin: 0;
        padding: 0 8px 8px;
        overflow-y: auto;
        overscroll-behavior: contain;
        scrollbar-width: thin;
        list-style: none;
    }
}

.u-worn-capsule {
    display: flex;
    flex: none;
    align-items: center;
    gap: 5px;
    padding: 3px 6px 3px 4px;
    border-radius: @pvx-radius-pill;
    background: rgba(255, 255, 255, 0.14);
    line-height: 1.25;

    .u-cap-thumb {
        display: block;
        flex: none;
        width: 20px;
        height: 20px;
        border-radius: 50%;
        object-fit: cover;
        object-position: top center;
    }

    .u-cap-name {
        flex: 1;
        min-width: 0;
        color: #f8fafc;
        font-size: 10px;
        font-weight: 600;
        white-space: normal;
        overflow-wrap: anywhere;

        &:hover {
            color: #a5b4fc;
        }
    }

    .u-cap-tag {
        flex: none;
        max-width: 35%;
        padding: 2px 4px;
        border-radius: 6px;
        background: rgba(255, 255, 255, 0.14);
        font-size: 9px;
        color: #cbd5e1;
        text-align: center;
        overflow-wrap: anywhere;
    }

    .u-cap-remove {
        flex: none;
        display: inline-grid;
        place-items: center;
        width: 16px;
        height: 16px;
        padding: 0;
        border: none;
        border-radius: 50%;
        background: rgba(255, 255, 255, 0.2);
        color: #ffffff;
        font-size: 10px;
        line-height: 1;
        cursor: pointer;

        &:hover {
            background: #ef4444;
        }
    }
}

</style>
