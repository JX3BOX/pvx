import { ElMessage } from "element-plus";
import User from "@jx3box/jx3box-common/js/user";
import { loadPreviewWorker, replacePreviewModel } from "@/components/exterior/worker-preview";
import renderProgress from "@/components/exterior/render-progress";
import { mallSettings } from "@/components/exterior/mall-settings";
import { extractStudioGraphRelations } from "@/components/exterior/studio/StudioItemHoverPopover.vue";
import { expressionLabel, petPoseLabel } from "@/components/exterior/studio/studio-labels";
import { STUDIO_MENU, STUDIO_SKYBOXES } from "@/components/exterior/studio/studio-menu";
import { localizedExteriorLabel, BODY_LABEL_MAP, BODY_TYPES, DOMAIN_META, EXTERIOR_QUALITIES, pickExteriorCover } from "@/components/exterior/meta";
import {
    getCachedUserVerifyStatus,
    getCharacterBaseModel,
    getDefaultFaceStyleForRole,
    getExteriorGraphCached,
    getExteriorModel,
    getExteriorsDetail,
    getFaceExpressionUrl,
    getFaceExpressionsManifest,
    getMetaBaseModelUrl,
    getPetBehaviorsManifest,
    getStylizedBaseModelUrl,
    getUserVerifyStatus,
    getWeaponStanceClipUrl,
    getWeaponStancesManifest,
    hasPendingVerifyWindow,
    isVerifyAuthError,
    openVerifyAuthPage,
    resolvePetBehaviorClipUrl,
} from "@/service/exterior";

const QUALITY_STORAGE_KEY = "jx3box_exterior_quality";
const BG_STORAGE_KEY = "jx3box_exterior_bg";
const HISTORY_STORAGE_KEY = "jx3box_exterior_studio_history_v1";
const CACHED_STORAGE_KEY = "jx3box_exterior_studio_cached_v1";
const MAX_HISTORY_ITEMS = 60;
const MAX_CACHED_KEYS = 200;
const VALID_ROLES = [1, 2, 5, 6];
const EQUIPABLE_DOMAINS = new Set(["outfit", "part", "hair", "pendant", "weapon", "effect", "posture", "bundle"]);
const STUDIO_IMAGE_PARAMS = { image_mode: "studio" };

function loadStoredValue(key, fallback, allowed) {
    try {
        const val = localStorage.getItem(key);
        if (val && (!allowed || allowed.includes(val))) return val;
    } catch {
        // ignore storage errors
    }
    return fallback;
}

function loadStoredJson(key, fallback) {
    try {
        const raw = localStorage.getItem(key);
        if (!raw) return fallback;
        const parsed = JSON.parse(raw);
        return parsed && typeof parsed === "object" ? parsed : fallback;
    } catch {
        return fallback;
    }
}

function saveStoredJson(key, value) {
    try {
        localStorage.setItem(key, JSON.stringify(value));
    } catch {
        // ignore quota errors
    }
}

function calcProgressPercent(p, base = 8) {
    if (!p) return base;
    if (p.phase === "ready") return 100;
    if (Number.isFinite(p.total) && p.total > 0) {
        const ratio = Math.max(0, Math.min(1, (Number(p.completed) || 0) / p.total));
        return Math.max(base, Math.min(99, Math.round(ratio * 100)));
    }
    if (p.phase === "catalog") return Math.max(base, 12);
    if (p.phase === "finalizing") return Math.max(base, 92);
    if (p.phase === "face") return Math.max(base, 25);
    return base;
}

export default {
    mixins: [renderProgress, mallSettings((vm) => vm.preview)],
    data() {
        const routeRole = Number(this.$route.query.role);
        const initRole = VALID_ROLES.includes(routeRole) ? routeRole : null;
        const routeFace = this.$route.query.face;
        const hasExplicitFace = routeFace === "meta" || routeFace === "stylized";
        const initialRole = initRole || this.$store.state.preferredRole || 2;
        const storedHistory = loadStoredJson(HISTORY_STORAGE_KEY, []);
        const storedCached = loadStoredJson(CACHED_STORAGE_KEY, {});
        return {
            loggedIn: User.isLogin(),
            verifyChecked: false,
            verifyRequired: false,
            verifyCheckError: false,
            recheckingVerify: false,
            lastAutoRecheckAt: 0,
            leftTabWhileVerifyRequired: false,
            immersiveMode: false,
            stageMoreOpen: false,
            wornDockOpen: !window.matchMedia("(max-width: 720px)").matches,
            menuItems: STUDIO_MENU,
            activeMenuId: "outfit",
            bodyTypes: BODY_TYPES,
            skyboxes: STUDIO_SKYBOXES,
            viewPresets: [
                { value: "front", labelKey: "exteriorStudio.front" },
                { value: "back", labelKey: "exteriorStudio.backView" },
                { value: "face", labelKey: "exteriorStudio.faceView" },
            ],
            locomotionModes: [
                { value: "idle", labelKey: "exteriorStudio.idle" },
                { value: "walk", labelKey: "exteriorStudio.walk" },
                { value: "run", labelKey: "exteriorStudio.run" },
            ],
            weaponStances: [
                { value: "sheathed", labelKey: "exteriorStudio.sheathed" },
                { value: "unsheathed", labelKey: "exteriorStudio.unsheathed" },
                { value: "fight", labelKey: "exteriorStudio.fight" },
            ],
            explicitRole: initRole,
            preserveCatalogRole: this.$router.options.history.state.preserveCatalogRole === true,
            explicitFaceStyle: hasExplicitFace,
            faceStyle: hasExplicitFace ? routeFace : getDefaultFaceStyleForRole(initialRole),
            activeView: "front",
            locomotion: "idle",
            playing: true,
            weaponStance: "unsheathed",
            qualityLevels: EXTERIOR_QUALITIES,
            quality: loadStoredValue(QUALITY_STORAGE_KEY, "auto", EXTERIOR_QUALITIES),
            skybox: loadStoredValue(
                BG_STORAGE_KEY,
                "pavilion",
                STUDIO_SKYBOXES.map((s) => s.value)
            ),
            isNativeFullscreen: false,
            isViewportFullscreen: false,
            sidebarCollapsed: false,
            drawerCollapsed: false,
            canvasKey: 0,
            needsFreshCanvas: false,

            preview: null,
            baseParts: [],
            stageLoading: false,
            stageReady: false,
            stageError: "",
            stageProgressText: this.$t('exteriorStudio.initStage'),
            stageProgressPercent: 0,
            actionProgressText: "",
            actionProgressPercent: 0,
            capturing: false,
            busyKey: "",
            stageSeq: 0,
            stageAbort: null,

            equippedItems: [],
            equippedPosture: null,
            equippedEffect: null,
            equippedExpression: null,
            faceExpressionLoop: false,
            petBehaviorsManifest: null,
            faceExpressionsManifest: null,
            activePetMode: "wear",
            pendingFaceApply: null,
            initialWearApplied: false,
            historyItems: Array.isArray(storedHistory) ? storedHistory : [],
            cachedRoleKeys: storedCached && !Array.isArray(storedCached) ? storedCached : {},
        };
    },
    computed: {
        locomotionLabel() {
            return this.$t('exteriorStudio.' + this.locomotion);
        },
        isFullscreen() {
            return this.isNativeFullscreen || this.isViewportFullscreen;
        },
        popoverTeleportTarget() {
            return this.isNativeFullscreen && this.$refs.studioRootRef ? this.$refs.studioRootRef : "body";
        },
        panelTabTitle() {
            if (this.sidebarCollapsed) return this.$t('exteriorStudio.expandNavList');
            return this.drawerCollapsed ? this.$t('exteriorStudio.expandListPanel') : this.$t('exteriorStudio.collapseListPanel');
        },
        activeRole() {
            return this.explicitRole || this.$store.state.preferredRole || 2;
        },
        activeMenu() {
            return this.menuItems.find((m) => m.id === this.activeMenuId) || this.menuItems[0];
        },
        hasWeaponEquipped() {
            return this.equippedItems.some(
                (item) => item.domain === "weapon" || item.parts?.some((p) => p.weaponMount)
            );
        },
        wornCapsules() {
            const list = this.equippedItems.map((entry) => ({
                key: entry.key,
                name: entry.name,
                cover: entry.cover,
                badge: localizedExteriorLabel(this.$t, DOMAIN_META[entry.domain]?.label || entry.domain),
            }));
            if (this.equippedPosture) {
                list.push({
                    key: this.equippedPosture.key,
                    name: this.equippedPosture.name,
                    cover: this.equippedPosture.cover,
                    badge: this.$t('exterior.domains.posture'),
                });
            }
            if (this.equippedEffect) {
                list.push({
                    key: this.equippedEffect.key,
                    name: this.equippedEffect.name,
                    cover: this.equippedEffect.cover,
                    badge: this.$t('exterior.domains.effect'),
                });
            }
            if (this.equippedExpression) {
                list.push({
                    key: this.equippedExpression.key,
                    name: expressionLabel(this.$t, this.equippedExpression.exprKey, this.equippedExpression.name),
                    cover: "",
                    badge: this.$t('exteriorStudio.expression'),
                    linkable: false,
                });
            }
            return list;
        },
        equippedPetEntry() {
            const petsMap = this.petBehaviorsManifest?.pets;
            if (!petsMap) return null;
            return (
                this.equippedItems.find(
                    (item) =>
                        String(item.key || "").startsWith("pendant_") && Boolean(petsMap[item.key])
                ) || null
            );
        },
        petBehaviorModes() {
            if (!this.equippedPetEntry || !this.petBehaviorsManifest?.pets) return [];
            const roleData = this.petBehaviorsManifest.pets[this.equippedPetEntry.key]?.roles?.[String(this.activeRole)];
            return Array.isArray(roleData?.modes) ? roleData.modes : [];
        },
        wornKeySet() {
            return new Set(this.wornCapsules.map((e) => e.key));
        },
        cachedKeySet() {
            const list = this.cachedRoleKeys?.[this.activeRole] || [];
            return new Set(list);
        },
    },
    watch: {
        "$route.query.wear"(rawWear) {
            if (rawWear && this.loggedIn && this.stageReady) {
                this.equipKeysFromQuery(String(rawWear));
            }
        },
    },
    created() {
        this._faceSeq = 0;
        this._actionSeq = 0;
        if (this.explicitRole && !this.preserveCatalogRole) {
            this.$store.commit("setPreferredRole", { role: this.explicitRole, persist: true });
        }
    },
    async mounted() {
        document.addEventListener("fullscreenchange", this.onFullscreenChange);
        document.addEventListener("keydown", this.onStageKeydown);
        document.addEventListener("visibilitychange", this.onVisibilityChange);
        window.addEventListener("focus", this.onWindowReturn);
        if (!this.explicitRole) {
            const role = await this.$store.dispatch("initPreferredRole").catch(() => null);
            if (!this.explicitRole && VALID_ROLES.includes(Number(role))) {
                this.explicitRole = Number(role);
            }
        }
        if (!this.explicitFaceStyle) {
            this.faceStyle = getDefaultFaceStyleForRole(this.activeRole);
        }
        getPetBehaviorsManifest()
            .then((manifest) => {
                this.petBehaviorsManifest = manifest;
            })
            .catch(() => {});
        getFaceExpressionsManifest()
            .then((manifest) => {
                this.faceExpressionsManifest = manifest;
            })
            .catch(() => {});
        if (this.loggedIn) {
            await this.ensureVerifiedAndStart();
        }
    },
    beforeUnmount() {
        document.removeEventListener("fullscreenchange", this.onFullscreenChange);
        document.removeEventListener("keydown", this.onStageKeydown);
        document.removeEventListener("visibilitychange", this.onVisibilityChange);
        window.removeEventListener("focus", this.onWindowReturn);
        this.disposePreview();
    },
    methods: {
        petPoseLabel,
        navItemLabel(item) {
            const key = `exteriorStudio.navLabels.${item.id}`;
            return this.$te(key) ? this.$t(key) : this.$t(item.labelKey);
        },
        goBack() {
            const { back } = this.$router.options.history.state;
            const previousRoute = typeof back === "string" ? this.$router.resolve(back) : null;
            if (previousRoute?.matched.length && previousRoute.name !== "exterior-studio") {
                this.$router.back();
                return;
            }
            this.$router.replace({ name: "exterior-list" });
        },
        login() {
            User.toLogin();
        },
        goVerifyAuth() {
            this.leftTabWhileVerifyRequired = true;
            openVerifyAuthPage();
        },
        applyVerifyStatus(status, { silent = false, isRecheck = false } = {}) {
            if (!status?.loggedIn) {
                this.loggedIn = false;
                this.verifyChecked = true;
                this.verifyRequired = false;
                this.verifyCheckError = false;
                this.stageError = "";
                return false;
            }
            if (status.checkFailed) {
                this.verifyChecked = true;
                this.verifyCheckError = true;
                if (!isRecheck) {
                    this.verifyRequired = false;
                    this.stageError = status.errorMessage || this.$t("exteriorStudio.initFailed");
                } else if (!silent) {
                    ElMessage.warning(status.errorMessage || this.$t("exterior.service.userInfoFailed"));
                }
                return false;
            }
            if (!status.verified) {
                this.verifyChecked = true;
                this.verifyRequired = true;
                this.verifyCheckError = false;
                this.stageError = "";
                if (isRecheck && !silent) {
                    ElMessage.warning(this.$t("exteriorStudio.unverified"));
                }
                return false;
            }
            this.verifyChecked = true;
            this.verifyRequired = false;
            this.verifyCheckError = false;
            this.leftTabWhileVerifyRequired = false;
            this.stageError = "";
            return true;
        },
        async recheckVerifyStatus({ silent = false } = {}) {
            if (this.recheckingVerify || !this.loggedIn) return;
            this.recheckingVerify = true;
            try {
                const status = await getUserVerifyStatus(true);
                if (this.applyVerifyStatus(status, { silent, isRecheck: true })) {
                    this.loadBaseStage();
                }
            } finally {
                this.recheckingVerify = false;
            }
        },
        async ensureVerifiedAndStart(force = false) {
            this.stageError = "";
            this.verifyCheckError = false;
            const status = await getUserVerifyStatus(force);
            if (this.applyVerifyStatus(status)) {
                this.loadBaseStage();
            }
        },
        onVisibilityChange() {
            if (document.hidden) {
                if (this.verifyRequired) {
                    this.leftTabWhileVerifyRequired = true;
                }
                return;
            }
            this.onWindowReturn();
        },
        onWindowReturn() {
            if (!this.loggedIn || !this.verifyRequired || this.recheckingVerify || document.hidden) return;
            const pending = hasPendingVerifyWindow();
            if (!this.leftTabWhileVerifyRequired && !pending) return;
            const cached = getCachedUserVerifyStatus();
            if (cached?.verified) {
                this.applyVerifyStatus(cached, { silent: true, isRecheck: true });
                this.loadBaseStage();
                return;
            }
            const now = Date.now();
            const minGap = pending ? 3000 : 15000;
            if (now - this.lastAutoRecheckAt < minGap) return;
            this.lastAutoRecheckAt = now;
            this.leftTabWhileVerifyRequired = false;
            this.recheckVerifyStatus({ silent: true });
        },
        toggleImmersive(active) {
            this.stageMoreOpen = false;
            this.immersiveMode = Boolean(active);
        },
        focusStageMore() {
            if (this.stageMoreOpen) this.$refs.stageMoreFirstControlRef?.focus({ preventScroll: true });
        },
        closeStageMore() {
            this.stageMoreOpen = false;
            this.$refs.stageMoreButtonRef?.focus({ preventScroll: true });
        },
        onStageKeydown(event) {
            if (event.key !== "Escape") return;
            if (this.stageMoreOpen) {
                this.closeStageMore();
                return;
            }
            if (this.immersiveMode) {
                this.immersiveMode = false;
                return;
            }
            if (this.isViewportFullscreen) {
                this.isViewportFullscreen = false;
            }
        },
        selectMenu(id) {
            if (this.activeMenuId === id) {
                this.drawerCollapsed = !this.drawerCollapsed;
                return;
            }
            this.activeMenuId = id;
            this.drawerCollapsed = false;
        },
        toggleSidebarCollapsed(force) {
            const next = typeof force === "boolean" ? force : !this.sidebarCollapsed;
            this.sidebarCollapsed = next;
            if (!next) this.drawerCollapsed = false;
        },
        onPanelTabClick() {
            if (this.sidebarCollapsed) {
                this.sidebarCollapsed = false;
                this.drawerCollapsed = false;
            } else {
                this.drawerCollapsed = !this.drawerCollapsed;
            }
        },
        onFullscreenChange() {
            this.isNativeFullscreen = document.fullscreenElement === this.$refs.studioRootRef;
            if (this.isNativeFullscreen) this.isViewportFullscreen = false;
        },
        async toggleFullscreen() {
            this.stageMoreOpen = false;
            const el = this.$refs.studioRootRef;
            if (!el) return;
            if (this.isNativeFullscreen) {
                try {
                    await document.exitFullscreen();
                } catch {
                    this.isNativeFullscreen = false;
                }
                return;
            }
            if (this.isViewportFullscreen) {
                this.isViewportFullscreen = false;
                return;
            }
            if (typeof el.requestFullscreen === "function") {
                try {
                    await el.requestFullscreen();
                    return;
                } catch {
                    // 原生全屏被浏览器拦截时无缝回退到整窗铺满模式。
                }
            }
            this.isViewportFullscreen = true;
        },
        onSkyboxChange(val) {
            try {
                localStorage.setItem(BG_STORAGE_KEY, val);
            } catch {
                // ignore
            }
        },
        onQualityChange(val) {
            try {
                localStorage.setItem(QUALITY_STORAGE_KEY, val);
            } catch {
                // ignore
            }
            this.disposePreview();
            if (!this.verifyChecked || this.verifyCheckError) {
                this.ensureVerifiedAndStart(true);
                return;
            }
            this.loadBaseStage();
        },
        selectCameraView(view) {
            this.activeView = view;
            this.preview?.setView(view);
        },
        togglePlaying() {
            this.playing = !this.playing;
            this.preview?.setPlaying(this.playing);
        },
        async resolveWeaponStanceSpec(weaponKey) {
            const fallback = { weaponType: 0, school: 0, sheathAni: 30, unsheathAni: 31, fightAni: 47 };
            const wid = String(weaponKey || "").replace(/^weapon_/, "");
            if (!wid) return fallback;
            try {
                const manifest = await getWeaponStancesManifest();
                const wt = manifest?.byWeaponId?.[wid];
                return wt && manifest?.weaponTypes?.[wt]
                    ? { weaponType: Number(wt), ...manifest.weaponTypes[wt] }
                    : fallback;
            } catch {
                return fallback;
            }
        },
        async applyWeaponStance(stance, { keepPosture = false } = {}) {
            if (!this.preview) return;
            const validStance = ["sheathed", "unsheathed", "fight"].includes(stance) ? stance : "unsheathed";
            this.weaponStance = validStance;
            const weaponItem = this.equippedItems.find(
                (item) => item.domain === "weapon" || item.parts?.some((p) => p.weaponMount)
            );
            if (!weaponItem) return;

            const actionSeq = ++this._actionSeq;
            const spec = await this.resolveWeaponStanceSpec(weaponItem.key);
            if (!this.preview || actionSeq !== this._actionSeq) return;

            const sheathed = validStance === "sheathed";
            let pose = validStance === "fight" ? 1 : 0;
            if (!sheathed) {
                if (spec.weaponType === 13) pose = validStance === "fight" ? 3 : 0;
                else if (spec.weaponType === 20) pose = 1;
            }
            this.preview.setWeaponState({ sheathed, school: spec.school || 0, pose });

            if (keepPosture && this.equippedPosture && sheathed) {
                return;
            }
            if (!sheathed) {
                this.equippedPosture = null;
            }

            const locomotionActive = this.locomotion === "walk" || this.locomotion === "run";
            const aniId = locomotionActive
                ? this.resolveLocomotionAniId(this.locomotion, sheathed, spec)
                : sheathed
                  ? spec.sheathAni
                  : validStance === "fight"
                    ? spec.fightAni
                    : spec.unsheathAni;
            const clipUrl =
                !locomotionActive && sheathed && aniId === 30
                    ? null
                    : getWeaponStanceClipUrl(this.activeRole, aniId);

            this.actionProgressText = locomotionActive
                ? this.$t('exteriorStudio.switchWeaponMove', { name: this.locomotionLabel })
                : this.$t('exteriorStudio.switchWeapon', { name: this.$t('exteriorStudio.' + validStance) });
            this.actionProgressPercent = clipUrl ? 40 : 80;
            try {
                await this.preview.loadAnimation(clipUrl);
                if (locomotionActive) {
                    await this.preview.setLocomotion(this.locomotion);
                }
                if (actionSeq === this._actionSeq) {
                    this.actionProgressPercent = 100;
                }
            } catch (err) {
                if (err?.name !== "AbortError") {
                    ElMessage.error(err?.message || this.$t('exteriorStudio.weaponFailed'));
                }
            } finally {
                if (actionSeq === this._actionSeq) {
                    this.actionProgressText = "";
                    this.actionProgressPercent = 0;
                }
            }
        },
        selectWeaponStance(stance) {
            void this.applyWeaponStance(stance);
        },
        resolveLocomotionAniId(mode, sheathed, spec) {
            if (mode === "walk") {
                return spec ? (sheathed ? spec.walkSheathAni || 9 : spec.walkHandAni || 9) : 9;
            }
            if (mode === "run") {
                return spec ? (sheathed ? spec.runSheathAni || 16 : spec.runHandAni || 16) : 16;
            }
            return null;
        },
        async applyLocomotion(mode, { keepPosture = false } = {}) {
            if (!this.preview) return;
            const validMode = ["idle", "walk", "run"].includes(mode) ? mode : "idle";
            this.locomotion = validMode;
            if (validMode === "idle") {
                await this.preview.setLocomotion("idle");
                if (this.hasWeaponEquipped) {
                    await this.applyWeaponStance(this.weaponStance, { keepPosture });
                } else if (!keepPosture && !this.equippedPosture) {
                    await this.preview.loadAnimation(null);
                }
                return;
            }
            if (!this.playing) {
                this.playing = true;
                this.preview.setPlaying(true);
            }
            this.equippedPosture = null;

            const actionSeq = ++this._actionSeq;
            let aniId = validMode === "run" ? 16 : 9;
            const weaponItem = this.equippedItems.find(
                (item) => item.domain === "weapon" || item.parts?.some((p) => p.weaponMount)
            );
            if (weaponItem) {
                const spec = await this.resolveWeaponStanceSpec(weaponItem.key);
                if (!this.preview || actionSeq !== this._actionSeq) return;
                const sheathed = this.weaponStance === "sheathed";
                let pose = this.weaponStance === "fight" ? 1 : 0;
                if (!sheathed) {
                    if (spec.weaponType === 13) pose = this.weaponStance === "fight" ? 3 : 0;
                    else if (spec.weaponType === 20) pose = 1;
                }
                await this.preview.setWeaponState({ sheathed, school: spec.school || 0, pose });
                aniId = this.resolveLocomotionAniId(validMode, sheathed, spec);
            } else {
                const manifest = await getWeaponStancesManifest().catch(() => null);
                if (!this.preview || actionSeq !== this._actionSeq) return;
                if (manifest?.locomotion?.[validMode]) aniId = manifest.locomotion[validMode];
            }

            const clipUrl = getWeaponStanceClipUrl(this.activeRole, aniId);
            this.actionProgressText = this.$t('exteriorStudio.moveNamed', { name: this.$t('exteriorStudio.' + validMode) });
            this.actionProgressPercent = 40;
            try {
                await this.preview.loadAnimation(clipUrl);
                await this.preview.setLocomotion(validMode);
                if (actionSeq === this._actionSeq) {
                    this.actionProgressPercent = 100;
                }
            } catch (err) {
                if (err?.name !== "AbortError") {
                    ElMessage.error(err?.message || this.$t('exteriorStudio.moveFailed'));
                }
            } finally {
                if (actionSeq === this._actionSeq) {
                    this.actionProgressText = "";
                    this.actionProgressPercent = 0;
                }
            }
        },
        selectLocomotion(mode) {
            void this.applyLocomotion(mode);
        },
        onSkillActionTeaser() {
            ElMessage.info(this.$t('exteriorStudio.skillsNotice'));
        },
        async replayFaceExpression() {
            if (!this.preview || !this.equippedExpression) return;
            if (!this.playing) {
                this.playing = true;
                await this.preview.setPlaying(true);
            }
            await this.preview.replayFaceExpression();
        },
        async toggleFaceExpressionLoop() {
            if (!this.preview || !this.equippedExpression) return;
            this.faceExpressionLoop = !this.faceExpressionLoop;
            if (this.faceExpressionLoop && !this.playing) {
                this.playing = true;
                await this.preview.setPlaying(true);
            }
            await this.preview.setFaceExpressionLoop(this.faceExpressionLoop);
            ElMessage.success(
                this.faceExpressionLoop
                    ? this.$t('exteriorStudio.loopEnabled')
                    : this.$t('exteriorStudio.loopDisabled')
            );
        },
        recordCachedAndHistory(item) {
            if (!item?.key) return;
            const roleKey = String(this.activeRole);
            const prevList = Array.isArray(this.cachedRoleKeys?.[roleKey]) ? this.cachedRoleKeys[roleKey] : [];
            const nextCached = [item.key, ...prevList.filter((k) => k !== item.key)].slice(0, MAX_CACHED_KEYS);
            this.cachedRoleKeys = { ...this.cachedRoleKeys, [roleKey]: nextCached };
            saveStoredJson(CACHED_STORAGE_KEY, this.cachedRoleKeys);

            const domain = item.domain || String(item.key).split("_")[0];
            if (!EQUIPABLE_DOMAINS.has(domain) || domain === "bundle") return;
            const snap = {
                key: item.key,
                name: item.name || item.game_name || item.key,
                game_name: item.game_name || item.name || item.key,
                domain,
                slot: item.slot || null,
                icon_id: item.icon_id || 0,
                roles: Array.isArray(item.roles) ? item.roles : null,
                has_model: true,
                images: item.images || item.rawImages || null,
            };
            const nextHistory = [snap, ...this.historyItems.filter((h) => h.key !== item.key)].slice(
                0,
                MAX_HISTORY_ITEMS
            );
            this.historyItems = nextHistory;
            saveStoredJson(HISTORY_STORAGE_KEY, nextHistory);
        },
        disposePreview() {
            this.stageSeq++;
            this.resetFrameProgress();
            this.stageAbort?.abort();
            this.stageAbort = null;
            this.stageLoading = false;
            this.stageProgressPercent = 0;
            if (this.preview) {
                const inst = this.preview;
                this.preview = null;
                this.stageReady = false;
                inst.dispose().catch(() => {});
            }
        },
        reloadStage() {
            this.disposePreview();
            if (!this.verifyChecked || this.verifyCheckError) {
                this.ensureVerifiedAndStart(true);
                return;
            }
            this.loadBaseStage();
        },
        async resolveBaseModelUrl() {
            if (this.faceStyle === "meta") {
                return getMetaBaseModelUrl(this.activeRole);
            }
            if (this.activeRole === 6) {
                return getStylizedBaseModelUrl(6);
            }
            const res = await getCharacterBaseModel(this.activeRole);
            if (!res?.modelUrl) throw new Error(this.$t('exteriorStudio.missingBase'));
            return res.modelUrl;
        },
        async loadBaseStage() {
            if (!this.loggedIn || !this.verifyChecked || this.verifyRequired || this.verifyCheckError) return;
            const seq = ++this.stageSeq;
            this.stageAbort?.abort();
            const opening = (this.stageAbort = new AbortController());
            this.resetFrameProgress();
            this.stageLoading = true;
            this.stageReady = false;
            this.stageError = "";
            this.stageProgressPercent = 6;
            this.stageProgressText =
                this.faceStyle === "meta"
                    ? this.$t('exteriorStudio.prepReal', { body: localizedExteriorLabel(this.$t, BODY_LABEL_MAP[this.activeRole]) })
                    : this.$t('exteriorStudio.prepBody', { body: localizedExteriorLabel(this.$t, BODY_LABEL_MAP[this.activeRole]) });

            try {
                if (!this.preview && this.needsFreshCanvas) {
                    this.canvasKey += 1;
                    await this.$nextTick();
                    if (seq !== this.stageSeq) return;
                    this.needsFreshCanvas = false;
                }
                if (!this.$refs.canvasRef) {
                    await this.$nextTick();
                    if (seq !== this.stageSeq || !this.$refs.canvasRef) return;
                }

                const rawWear =
                    !this.preview && !this.initialWearApplied && this.$route.query.wear
                        ? String(this.$route.query.wear)
                        : "";
                const [baseUrl, initialPlan, worker] = await Promise.all([
                    this.resolveBaseModelUrl(),
                    rawWear ? this.resolveInitialWearPlan(rawWear) : Promise.resolve(null),
                    loadPreviewWorker(opening.signal, !this.preview),
                ]);
                if (seq !== this.stageSeq) return;
                this.stageProgressPercent = Math.max(this.stageProgressPercent, 14);

                const onProgress = (p) => {
                    if (seq !== this.stageSeq) return;
                    this.onAssemblyProgress(p);
                    if (p?.phase === "parts") this.stageProgressText = this.$t('exteriorStudio.loadTextures');
                    else if (p?.phase === "finalizing") this.stageProgressText = this.$t('exteriorStudio.applyEffects');
                    else if (p?.phase === "ready") this.stageProgressText = this.$t("exteriorPreview.rendering");
                    this.stageProgressPercent = Math.max(
                        this.stageProgressPercent,
                        Math.min(95, calcProgressPercent(p, 14))
                    );
                };

                let directWearApplied = false;
                const directMeshItems = initialPlan?.meshItems || [];
                if (this.preview) {
                    await replacePreviewModel(this.preview, baseUrl, {
                        view: this.activeView,
                        playing: this.playing,
                        onProgress,
                    }, opening.signal);
                } else {
                    const createOptions = (useDirectWear) => {
                        // 体型切换复用同一画布，后续出画和错误回调不能绑死在首次加载的序号上。
                        const canvas = this.$refs.canvasRef;
                        const current = () => !opening.signal.aborted && this.$refs.canvasRef === canvas;
                        const opts = {
                            modelUrl: useDirectWear ? directMeshItems[0].modelUrl : baseUrl,
                            signal: opening.signal,
                            quality: this.quality,
                            preserveHighlights: true,
                            mallLighting: this.mallLighting,
                            meshCloth: true,
                            view: this.activeView,
                            playing: this.playing,
                            transparent: true,
                            background: null,
                            onProgress,
                            onRenderProgress: (frame) => {
                                if (current()) this.onRenderProgress(frame);
                            },
                            onError: (err) => {
                                if (current()) {
                                    this.resetFrameProgress();
                                    this.preview = null;
                                    this.stageReady = false;
                                    this.stageError = err?.message || this.$t('exteriorStudio.renderFailed');
                                    this.stageLoading = false;
                                }
                            },
                        };
                        if (useDirectWear) {
                            opts.baseUrl = baseUrl;
                            if (directMeshItems.length > 1) {
                                opts.attachments = directMeshItems.slice(1).map((entry) => entry.modelUrl);
                            }
                        }
                        return opts;
                    };
                    // 每次重建挂载全新的 OffscreenCanvas 所有权，避免切换画质二次转移报错。
                    this.needsFreshCanvas = true;
                    let preview;
                    if (directMeshItems.length) {
                        try {
                            preview = await worker.open(this.$refs.canvasRef, createOptions(true));
                            directWearApplied = true;
                        } catch (wearErr) {
                            if (
                                seq !== this.stageSeq ||
                                Number(wearErr?.code) === 40100 ||
                                Number(wearErr?.status) === 401 ||
                                isVerifyAuthError(wearErr)
                            ) {
                                throw wearErr;
                            }
                            // 初始指定外观加载失败时回退到基础模型，避免首屏阻塞。
                            this.canvasKey += 1;
                            await this.$nextTick();
                            if (seq !== this.stageSeq || !this.$refs.canvasRef) return;
                            // 预热实例已消费，回退需要新的 Worker。
                            this.resetFrameProgress();
                            preview = await worker.create(this.$refs.canvasRef, createOptions(false));
                        }
                    } else {
                        preview = await worker.open(this.$refs.canvasRef, createOptions(false));
                    }
                    if (seq !== this.stageSeq) {
                        preview.dispose().catch(() => {});
                        return;
                    }
                    this.preview = preview;
                    // 后续切换体型复用引擎，不再由本次查询控制其生命周期。
                    this.stageAbort = null;
                }
                if (seq !== this.stageSeq) return;

                this.baseParts = await this.preview.getBaseParts();
                if (seq !== this.stageSeq) return;
                this.stageReady = true;

                if (this.pendingFaceApply) {
                    const req = this.pendingFaceApply;
                    this.pendingFaceApply = null;
                    await this.executeApplyFaceProfile(req);
                }

                // 若 URL 携带初始 wear 参数且尚未解析，优先直载入身；否则重新装配现有搭配。
                const pendingRawWear = !this.initialWearApplied && this.$route.query.wear ? String(this.$route.query.wear) : "";
                this.initialWearApplied = true;
                if (directWearApplied && initialPlan) {
                    await this.finalizeDirectInitialWear(initialPlan);
                } else if (pendingRawWear) {
                    await this.equipKeysFromQuery(pendingRawWear);
                } else if (
                    this.equippedItems.length ||
                    this.equippedPosture ||
                    this.equippedEffect ||
                    this.locomotion !== "idle"
                ) {
                    await this.rehydrateEquippedOnBase();
                }

                await this.syncMallSettings();
                if (seq !== this.stageSeq) return;
                this.$refs.bodyEditorRef?.refreshControls?.();
                this.$refs.faceEditorRef?.refreshControls?.();
            } catch (err) {
                if (seq !== this.stageSeq) return;
                if (Number(err?.code) === 40100 || Number(err?.status) === 401) {
                    this.loggedIn = false;
                    this.disposePreview();
                    return;
                }
                if (isVerifyAuthError(err)) {
                    this.verifyChecked = true;
                    this.verifyRequired = true;
                    this.verifyCheckError = false;
                    this.disposePreview();
                    return;
                }
                this.stageError = err?.message || this.$t('exteriorStudio.initFailed');
            } finally {
                if (seq === this.stageSeq) {
                    this.stageAbort?.abort();
                    this.stageAbort = null;
                    this.stageLoading = false;
                    this.stageProgressPercent = 0;
                }
            }
        },
        async selectRole(nextRole) {
            if (nextRole === this.activeRole || this.stageLoading) return;
            this.explicitRole = nextRole;
            if (!this.explicitFaceStyle) {
                this.faceStyle = getDefaultFaceStyleForRole(nextRole);
            }
            if (!this.preserveCatalogRole) {
                this.$store.commit("setPreferredRole", { role: nextRole, persist: true });
            }
            await this.loadBaseStage();
        },
        async onSwitchFaceStyle(nextStyle) {
            if (nextStyle === this.faceStyle || this.stageLoading) return;
            this.explicitFaceStyle = true;
            this.faceStyle = nextStyle;
            await this.loadBaseStage();
        },
        async onApplyFaceProfile(req) {
            this.explicitFaceStyle = true;
            const targetStyle = req.profile.kind === "realistic-face" ? "meta" : "stylized";
            if (targetStyle !== this.faceStyle) {
                this.pendingFaceApply = req;
                this.faceStyle = targetStyle;
                await this.loadBaseStage();
                return true;
            }
            return this.executeApplyFaceProfile(req);
        },
        async executeApplyFaceProfile(req) {
            if (!this.preview) return false;
            const seq = ++this._faceSeq;
            const actionSeq = ++this._actionSeq;
            this.actionProgressText = this.$t('exteriorStudio.applyingNamed', { name: req.label || this.$t('exteriorStudio.facePreset') });
            this.actionProgressPercent = 12;
            try {
                const res = await this.preview.applyProfile(req.profile, {
                    textureDefinitionUrl: req.textureDefinitionUrl,
                    onProgress: (p) => {
                        if (actionSeq !== this._actionSeq) return;
                        this.actionProgressPercent = Math.max(
                            this.actionProgressPercent,
                            calcProgressPercent(p, 15)
                        );
                    },
                });
                if (seq !== this._faceSeq) return false;
                await this.$refs.faceEditorRef?.refreshControls?.();
                const unapplied = res?.unappliedFaceParts?.length || 0;
                if (unapplied > 0) {
                    ElMessage.info(this.$t('exteriorStudio.partialFace', { name: req.label || this.$t('exteriorStudio.facePreset'), count: unapplied }));
                } else {
                    ElMessage.success(this.$t('exteriorStudio.appliedNamed', { name: req.label || this.$t('exteriorStudio.facePreset') }));
                }
                return true;
            } catch (err) {
                if (err?.name === "AbortError" || seq !== this._faceSeq) return false;
                ElMessage.error(err?.message || this.$t('exteriorStudio.applyFaceFailed'));
                return false;
            } finally {
                if (actionSeq === this._actionSeq) {
                    this.actionProgressText = "";
                    this.actionProgressPercent = 0;
                }
            }
        },
        async rehydrateEquippedOnBase() {
            if (!this.preview) return;
            const prevItems = [...this.equippedItems];
            const prevPosture = this.equippedPosture;
            const prevEffect = this.equippedEffect;
            const prevExpression = this.equippedExpression;
            this.activePetMode = "wear";
            const nextEquipped = [];

            for (const item of prevItems) {
                try {
                    const { modelUrl } = await getExteriorModel(item.key, this.activeRole);
                    const reg = await this.preview.registerProduct(modelUrl);
                    nextEquipped.push({
                        ...item,
                        cover: item.rawImages ? pickExteriorCover(item.rawImages, this.activeRole) : item.cover,
                        modelUrl,
                        parts: reg.parts,
                    });
                    this.recordCachedAndHistory(item);
                } catch {
                    // 目标体型不适用此件外观时自动跳过。
                }
            }
            await this.syncPartsToViewer(undefined, nextEquipped);

            if (prevPosture && this.locomotion === "idle") {
                try {
                    const { modelUrl } = await getExteriorModel(prevPosture.key, this.activeRole);
                    if (this.hasWeaponEquipped) {
                        await this.applyWeaponStance("sheathed", { keepPosture: true });
                    }
                    await this.preview.loadPosture(modelUrl);
                    this.equippedPosture = { ...prevPosture, modelUrl };
                } catch {
                    this.equippedPosture = null;
                }
            } else if (this.locomotion !== "idle") {
                await this.applyLocomotion(this.locomotion);
            } else if (this.hasWeaponEquipped) {
                await this.applyWeaponStance(this.weaponStance);
            }
            if (prevEffect) {
                try {
                    const { modelUrl } = await getExteriorModel(prevEffect.key, this.activeRole);
                    await this.preview.loadProductEffect(modelUrl);
                    this.equippedEffect = { ...prevEffect, modelUrl };
                } catch {
                    this.equippedEffect = null;
                }
            }
            if (prevExpression) {
                const exprMeta = this.faceExpressionsManifest?.expressions?.find(
                    (e) => e.key === prevExpression.exprKey
                );
                const roleSupported =
                    !exprMeta || (Array.isArray(exprMeta.roles) && exprMeta.roles.includes(this.activeRole));
                if (roleSupported) {
                    const nextUrl = getFaceExpressionUrl(this.activeRole, prevExpression.exprKey);
                    try {
                        await this.preview.loadFaceExpression(nextUrl, { loop: this.faceExpressionLoop });
                        this.equippedExpression = { ...prevExpression, url: nextUrl };
                    } catch {
                        this.equippedExpression = null;
                        this.faceExpressionLoop = false;
                    }
                } else {
                    await this.preview.loadFaceExpression(null).catch(() => {});
                    this.equippedExpression = null;
                    this.faceExpressionLoop = false;
                }
            }
        },
        computeResolvedPartNames(items) {
            const slotWinner = new Map();
            const userWinner = new Map();

            for (const bp of this.baseParts) {
                const list = slotWinner.get(bp.slot) || [];
                list.push(bp);
                slotWinner.set(bp.slot, list);
            }
            for (const item of items) {
                const grouped = new Map();
                for (const p of item.parts || []) {
                    if (!grouped.has(p.slot)) grouped.set(p.slot, []);
                    grouped.get(p.slot).push(p);
                }
                for (const [slot, slotParts] of grouped) {
                    slotWinner.set(slot, slotParts);
                    userWinner.set(slot, item.key);
                }
            }
            const worn = [...slotWinner.values()].flat();
            const candidates = worn.some((p) => p.slot !== "hat" && (p.hide || []).includes("hat"))
                ? worn.filter((p) => p.slot !== "hat")
                : worn;
            const hidden = new Set(candidates.flatMap((p) => p.hide || []));
            const partNames = candidates
                .filter((p) => !hidden.has(String(p.slot || "").replaceAll("_", "")))
                .map((p) => p.name);
            const visibleSet = new Set(partNames);
            const keptItems = items.filter((item) =>
                (item.parts || []).some((p) => userWinner.get(p.slot) === item.key && visibleSet.has(p.name))
            );

            return { partNames, keptItems };
        },
        async syncPartsToViewer(onProgress, candidateItems = this.equippedItems) {
            if (!this.preview) return;
            const { partNames, keptItems } = this.computeResolvedPartNames(candidateItems);
            const preview = this.preview;
            const seq = this.stageSeq;
            const current = () => preview === this.preview && seq === this.stageSeq;
            await preview.setParts(partNames, {
                onProgress: (progress) => {
                    if (!current()) return;
                    // 换装期间保留上一帧，等新部件真正提交后再切换到高清计数。
                    if (progress.phase === "ready" && progress.sequence) this.partsSequence = progress.sequence;
                    onProgress?.(progress);
                },
            });
            if (!current()) return;
            this.equippedItems = keptItems;
            await this.syncMallSettings();
        },
        async onWearRelatedItem(item) {
            return this.onToggleCatalogItem(item);
        },
        async onToggleCatalogItem(item) {
            if (!this.preview || !this.stageReady || this.busyKey) return;
            if (this.wornKeySet.has(item.key)) {
                await this.unequipByKey(item.key);
                return;
            }
            this.busyKey = item.key;
            try {
                await this.equipSingleOrBundle(item);
            } catch (err) {
                ElMessage.error(err?.message || this.$t('exteriorStudio.wearFailed', { name: item.name || item.key }));
            } finally {
                this.busyKey = "";
            }
        },
        extractBundleTargetSpecs(bundleKey, detail, graph) {
            const edges = [];
            const seen = new Set();
            for (const edge of [...(detail?.relations || []), ...(graph?.edges || [])]) {
                if (!edge?.from_key || !edge?.to_key) continue;
                const sig = `${edge.from_key}|${edge.to_key}|${edge.kind || ""}`;
                if (seen.has(sig)) continue;
                seen.add(sig);
                edges.push(edge);
            }
            const directKeys = [];
            const directSet = new Set();
            for (const edge of edges) {
                if (!["contains", "package_link", "wrapped_outfit"].includes(edge.kind)) continue;
                let other = "";
                if (edge.from_key === bundleKey) other = edge.to_key;
                else if (edge.to_key === bundleKey) other = edge.from_key;
                if (!other || other === bundleKey || directSet.has(other)) continue;
                const domain = String(other).split("_")[0];
                if (domain !== "bundle" && EQUIPABLE_DOMAINS.has(domain)) {
                    directSet.add(other);
                    directKeys.push(other);
                }
            }
            const hasDirectOutfit = directKeys.some((k) => k.startsWith("outfit_"));
            const specs = [];
            const pushedKeys = new Set();
            const pushSpec = (key, fallbackKey = "") => {
                if (!key || pushedKeys.has(key)) return;
                pushedKeys.add(key);
                specs.push({ key, fallbackKey });
            };
            // 礼盒常通过 package_link -> part <- contains -- outfit 关联成衣；无直连成衣时优先还原完整成衣模型，失败再回退散件。
            for (const key of directKeys) {
                if (!hasDirectOutfit && key.startsWith("part_")) {
                    const parentOutfit = edges.find(
                        (e) =>
                            e.kind === "contains" &&
                            e.to_key === key &&
                            String(e.from_key).startsWith("outfit_")
                    )?.from_key;
                    if (parentOutfit) {
                        pushSpec(parentOutfit, key);
                        continue;
                    }
                }
                pushSpec(key);
            }
            const priority = { outfit: 0, hair: 1, part: 2, pendant: 3, weapon: 4, posture: 5, effect: 6 };
            specs.sort((a, b) => (priority[a.key.split("_")[0]] ?? 9) - (priority[b.key.split("_")[0]] ?? 9));
            return specs;
        },
        async resolveInitialWearPlan(rawWear) {
            const keys = rawWear
                .split(",")
                .map((s) => s.trim())
                .filter((s) => /^(bundle|outfit|part|hair|pendant|weapon|effect|posture)_\d+$/.test(s));
            if (!keys.length) return null;
            const role = this.activeRole;
            const isAuthError = (err) =>
                Number(err?.code) === 40100 || Number(err?.status) === 401 || isVerifyAuthError(err);
            const hasExplicitHair = keys.some((k) => k.startsWith("hair_"));
            const meshDomains = new Set(["outfit", "part", "hair", "pendant", "weapon"]);

            // 并行拉取商品详情、模型地址与套装配套关系，将初始直载收敛至最少网络往返。
            const rawResults = await Promise.all(
                keys.map(async (key) => {
                    const domain = key.split("_")[0];
                    const detailPromise = getExteriorsDetail(key, undefined, STUDIO_IMAGE_PARAMS).catch((err) => {
                        if (isAuthError(err)) throw err;
                        return null;
                    });
                    const modelPromise = meshDomains.has(domain)
                        ? getExteriorModel(key, role).catch((err) => {
                              if (isAuthError(err)) throw err;
                              return null;
                          })
                        : Promise.resolve(null);
                    const graphPromise =
                        domain === "bundle" || (domain === "outfit" && !hasExplicitHair)
                            ? getExteriorGraphCached(key, undefined, STUDIO_IMAGE_PARAMS).catch(() => null)
                            : Promise.resolve(null);
                    const [detail, model, graph] = await Promise.all([detailPromise, modelPromise, graphPromise]);
                    return { key, domain, detail, model, graph };
                })
            );

            const atomicEntries = [];
            for (const res of rawResults) {
                if (!res.detail && res.domain !== "bundle") continue;
                const domain = res.detail?.domain || res.domain;
                if (domain === "bundle") {
                    const targetSpecs = this.extractBundleTargetSpecs(res.key, res.detail, res.graph);
                    const children = await Promise.all(
                        targetSpecs.map(async ({ key: childKey, fallbackKey }) => {
                            const resolveOne = async (targetKey) => {
                                const targetDomain = targetKey.split("_")[0];
                                const [childDetail, childModel] = await Promise.all([
                                    getExteriorsDetail(targetKey, undefined, STUDIO_IMAGE_PARAMS).catch((err) => {
                                        if (isAuthError(err)) throw err;
                                        return null;
                                    }),
                                    meshDomains.has(targetDomain)
                                        ? getExteriorModel(targetKey, role).catch((err) => {
                                              if (isAuthError(err)) throw err;
                                              return null;
                                          })
                                        : Promise.resolve(null),
                                ]);
                                if (!childDetail) return null;
                                if (meshDomains.has(targetDomain) && !childModel?.modelUrl) return null;
                                return {
                                    item: childDetail,
                                    domain: childDetail.domain || targetDomain,
                                    modelUrl: childModel?.modelUrl || "",
                                    skipAutoHair: true,
                                    graph: null,
                                };
                            };
                            return (await resolveOne(childKey)) || (fallbackKey ? await resolveOne(fallbackKey) : null);
                        })
                    );
                    for (const child of children) {
                        if (child) atomicEntries.push(child);
                    }
                } else {
                    atomicEntries.push({
                        item: res.detail,
                        domain,
                        modelUrl: res.model?.modelUrl || "",
                        skipAutoHair: false,
                        graph: res.graph,
                    });
                }
            }

            let meshItems = [];
            const postItems = [];
            for (const entry of atomicEntries) {
                if (entry.domain === "posture" || entry.domain === "effect") {
                    postItems.push(entry.item);
                    continue;
                }
                if (!meshDomains.has(entry.domain) || !entry.modelUrl) continue;
                meshItems = meshItems.filter(
                    (prev) =>
                        prev.item.key !== entry.item.key &&
                        !(entry.domain === "outfit" && prev.domain === "outfit") &&
                        !(entry.domain === "hair" && prev.domain === "hair") &&
                        !(entry.domain === "weapon" && prev.domain === "weapon")
                );
                meshItems.push(entry);
            }

            const outfitEntry = meshItems.find((e) => e.domain === "outfit" && !e.skipAutoHair);
            const alreadyHasHair = meshItems.some((e) => e.domain === "hair");
            if (outfitEntry && !alreadyHasHair) {
                const graph =
                    outfitEntry.graph ||
                    (await getExteriorGraphCached(outfitEntry.item.key, undefined, STUDIO_IMAGE_PARAMS).catch(() => null));
                if (graph) {
                    const { pairedHairs } = extractStudioGraphRelations(graph, outfitEntry.item.key);
                    for (const hair of pairedHairs) {
                        try {
                            const { modelUrl } = await getExteriorModel(hair.key, role);
                            if (modelUrl) {
                                const images = hair.covers
                                    ? { cover: hair.covers }
                                    : hair.cover
                                      ? { cover: { all: hair.cover } }
                                      : null;
                                meshItems.push({
                                    item: { ...hair, images },
                                    domain: "hair",
                                    modelUrl,
                                    skipAutoHair: true,
                                    graph: null,
                                });
                                break;
                            }
                        } catch (err) {
                            if (isAuthError(err)) throw err;
                        }
                    }
                }
            }

            return { meshItems, postItems };
        },
        async finalizeDirectInitialWear(plan) {
            if (!this.preview || !plan) return;
            const registrations = await Promise.all(
                plan.meshItems.map(async (entry) => {
                    try {
                        const reg = await this.preview.registerProduct(entry.modelUrl);
                        return { entry, reg };
                    } catch {
                        return null;
                    }
                })
            );
            const equipped = [];
            const seenSlots = new Set();
            let hasSlotCollision = false;
            for (const pair of registrations) {
                if (!pair) continue;
                const { entry, reg } = pair;
                const item = entry.item;
                const rawImages =
                    item.images ||
                    (item.covers ? { cover: item.covers } : item.cover ? { cover: { all: item.cover } } : null);
                const cover = pickExteriorCover(rawImages, this.activeRole);
                const name = item.name || item.game_name || item.key;
                for (const p of reg.parts || []) {
                    if (seenSlots.has(p.slot)) hasSlotCollision = true;
                    seenSlots.add(p.slot);
                }
                equipped.push({
                    key: item.key,
                    name,
                    domain: entry.domain,
                    cover,
                    rawImages,
                    modelUrl: entry.modelUrl,
                    parts: reg.parts,
                });
                this.recordCachedAndHistory({ ...item, images: rawImages });
            }

            if (hasSlotCollision) {
                await this.syncPartsToViewer(undefined, equipped);
            } else {
                const { keptItems } = this.computeResolvedPartNames(equipped);
                this.equippedItems = keptItems;
            }

            const hasPosture = plan.postItems.some((it) => (it.domain || String(it.key).split("_")[0]) === "posture");
            if (this.hasWeaponEquipped && !hasPosture) {
                await this.applyWeaponStance(this.weaponStance);
            }
            if (
                this.equippedItems.some(
                    (e) => (e.parts || []).some((p) => p.petMount) || String(e.key || "").startsWith("pendant_")
                )
            ) {
                this.activePetMode = "wear";
                if (!this.petBehaviorsManifest) {
                    getPetBehaviorsManifest()
                        .then((manifest) => {
                            this.petBehaviorsManifest = manifest;
                        })
                        .catch(() => {});
                }
            }
            for (const postItem of plan.postItems) {
                try {
                    await this.equipAtomicItem(postItem);
                } catch {
                    // ignore invalid post item
                }
            }
        },
        async equipKeysFromQuery(rawWear) {
            const keys = rawWear
                .split(",")
                .map((s) => s.trim())
                .filter((s) => /^(bundle|outfit|part|hair|pendant|weapon|effect|posture)_\d+$/.test(s));
            for (const key of keys) {
                try {
                    const item = await getExteriorsDetail(key, undefined, STUDIO_IMAGE_PARAMS);
                    if (item) await this.equipSingleOrBundle(item);
                } catch {
                    // ignore invalid query item
                }
            }
        },
        async equipSingleOrBundle(item, options = {}) {
            if (!this.preview || !item?.key) return;
            const domain = item.domain || String(item.key).split("_")[0];
            if (domain === "bundle") {
                const [detail, graph] = await Promise.all([
                    item.relations
                        ? Promise.resolve(item)
                        : getExteriorsDetail(item.key, undefined, STUDIO_IMAGE_PARAMS).catch(() => item),
                    getExteriorGraphCached(item.key, undefined, STUDIO_IMAGE_PARAMS).catch(() => null),
                ]);
                const targetSpecs = this.extractBundleTargetSpecs(item.key, detail, graph);
                if (!targetSpecs.length) throw new Error(this.$t('exteriorStudio.emptyBundle'));
                const children = await Promise.all(
                    targetSpecs.map(async ({ key, fallbackKey }) => ({
                        primary: await getExteriorsDetail(key, undefined, STUDIO_IMAGE_PARAMS).catch(() => null),
                        fallback: fallbackKey
                            ? await getExteriorsDetail(fallbackKey, undefined, STUDIO_IMAGE_PARAMS).catch(() => null)
                            : null,
                    }))
                );
                let equippedCount = 0;
                for (const { primary, fallback } of children) {
                    if (primary) {
                        try {
                            await this.equipAtomicItem(primary, { ...options, skipAutoHair: true });
                            equippedCount++;
                            continue;
                        } catch (err) {
                            if (!fallback) throw err;
                        }
                    }
                    if (fallback) {
                        await this.equipAtomicItem(fallback, { ...options, skipAutoHair: true });
                        equippedCount++;
                    }
                }
                if (!equippedCount) throw new Error(this.$t('exteriorStudio.incompatibleBundle'));
                ElMessage.success(this.$t('exteriorStudio.bundleWorn', { name: item.name || item.key }));
                return;
            }
            await this.equipAtomicItem(item, options);
        },
        async resolvePairedHairForOutfit(outfitKey, occupiedItems) {
            const hasHair = occupiedItems.some(
                (entry) => entry.domain === "hair" || (entry.parts || []).some((p) => p.slot === "hair")
            );
            if (hasHair) return null;
            const graph = await getExteriorGraphCached(outfitKey, undefined, STUDIO_IMAGE_PARAMS).catch(() => null);
            if (!graph) return null;
            const { pairedHairs } = extractStudioGraphRelations(graph, outfitKey);
            for (const hair of pairedHairs) {
                try {
                    const { modelUrl } = await getExteriorModel(hair.key, this.activeRole);
                    const reg = await this.preview.registerProduct(modelUrl);
                    const images =
                        hair.covers ? { cover: hair.covers } : hair.cover ? { cover: { all: hair.cover } } : null;
                    return {
                        item: { ...hair, images },
                        entry: {
                            key: hair.key,
                            name: hair.name || hair.game_name || hair.key,
                            domain: "hair",
                            cover: pickExteriorCover(images, this.activeRole),
                            rawImages: images,
                            modelUrl,
                            parts: reg.parts,
                        },
                    };
                } catch (err) {
                    if (Number(err?.code) === 40100 || Number(err?.status) === 401 || isVerifyAuthError(err)) {
                        throw err;
                    }
                    // 尝试下一个候选配套发型。
                }
            }
            return null;
        },
        async equipAtomicItem(item, options = {}) {
            const domain = item.domain || String(item.key).split("_")[0];
            const rawImages = item.images || (item.covers ? { cover: item.covers } : item.cover ? { cover: { all: item.cover } } : null);
            const cover = pickExteriorCover(rawImages, this.activeRole);
            const name = item.name || item.game_name || item.key;

            const actionSeq = ++this._actionSeq;
            this.actionProgressText = this.$t('exteriorStudio.equipNamed', {
                name: domain === 'expression' ? expressionLabel(this.$t, item.exprKey, name) : name,
            });
            this.actionProgressPercent = 12;

            try {
                if (domain === "expression") {
                    const url = item.url || getFaceExpressionUrl(this.activeRole, item.exprKey);
                    this.actionProgressPercent = 60;
                    this.faceExpressionLoop = false;
                    await this.preview.loadFaceExpression(url, { loop: false });
                    this.equippedExpression = { key: item.key, exprKey: item.exprKey, name, url };
                    return;
                }
                if (domain === "posture") {
                    const { modelUrl } = await getExteriorModel(item.key, this.activeRole);
                    this.actionProgressPercent = 55;
                    if (this.locomotion !== "idle") {
                        this.locomotion = "idle";
                        await this.preview.setLocomotion("idle");
                    }
                    if (this.hasWeaponEquipped && this.weaponStance !== "sheathed") {
                        await this.applyWeaponStance("sheathed", { keepPosture: true });
                    }
                    await this.preview.loadPosture(modelUrl);
                    this.equippedPosture = { key: item.key, name, cover, modelUrl };
                    this.recordCachedAndHistory({ ...item, images: rawImages });
                    return;
                }
                if (domain === "effect") {
                    const { modelUrl } = await getExteriorModel(item.key, this.activeRole);
                    this.actionProgressPercent = 55;
                    const effectInfo = await this.preview.loadProductEffect(modelUrl);
                    this.equippedEffect = { key: item.key, name, cover, modelUrl };
                    this.recordCachedAndHistory({ ...item, images: rawImages });
                    if (effectInfo?.hasFootprint && this.locomotion === "idle") {
                        await this.applyLocomotion("walk");
                    }
                    return;
                }

                const { modelUrl } = await getExteriorModel(item.key, this.activeRole);
                this.actionProgressPercent = 30;
                const reg = await this.preview.registerProduct(modelUrl);

                // 检查散件是否会被当前已穿戴整套成衣完全遮挡，避免用户点击后毫无反应。
                if (domain === "part" && reg.parts?.length) {
                    const activeOutfit = this.equippedItems.find((e) => e.domain === "outfit");
                    if (activeOutfit) {
                        const outfitSlots = new Set((activeOutfit.parts || []).map((p) => p.slot));
                        const outfitHidden = new Set((activeOutfit.parts || []).flatMap((p) => p.hide || []));
                        const anyVisible = reg.parts.some((p) => {
                            const normSlot = String(p.slot || "").replaceAll("_", "");
                            return outfitSlots.has(p.slot) || !outfitHidden.has(normSlot);
                        });
                        if (!anyVisible) {
                            ElMessage.warning(
                                this.$t('exteriorStudio.occluded', { name, outfit: activeOutfit.name })
                            );
                            return;
                        }
                    }
                }

                this.actionProgressPercent = 48;
                const filtered = this.equippedItems.filter(
                    (entry) =>
                        entry.key !== item.key &&
                        !(domain === "outfit" && entry.domain === "outfit") &&
                        !(domain === "hair" && entry.domain === "hair") &&
                        !(domain === "weapon" && entry.domain === "weapon")
                );
                const mainEntry = {
                    key: item.key,
                    name,
                    domain,
                    cover,
                    rawImages,
                    modelUrl,
                    parts: reg.parts,
                };
                filtered.push(mainEntry);

                // 穿戴整套成衣且当前未自选发型时，自动为玩家搭配同款原配发型。
                let pairedHair = null;
                if (domain === "outfit" && !options.skipAutoHair) {
                    pairedHair = await this.resolvePairedHairForOutfit(item.key, filtered);
                    if (pairedHair?.entry) {
                        filtered.push(pairedHair.entry);
                    }
                }

                await this.syncPartsToViewer((p) => {
                    if (actionSeq !== this._actionSeq) return;
                    this.actionProgressPercent = Math.max(
                        this.actionProgressPercent,
                        Math.min(95, calcProgressPercent(p, 50))
                    );
                }, filtered);

                this.recordCachedAndHistory({ ...item, images: rawImages });
                if (pairedHair) {
                    this.recordCachedAndHistory(pairedHair.item);
                }

                if (domain === "weapon") {
                    const nextStance = this.equippedPosture ? "sheathed" : this.weaponStance;
                    await this.applyWeaponStance(nextStance, { keepPosture: Boolean(this.equippedPosture) });
                }
                if (reg.parts?.some((p) => p.petMount) || String(item.key || "").startsWith("pendant_")) {
                    this.activePetMode = "wear";
                    if (!this.petBehaviorsManifest) {
                        getPetBehaviorsManifest()
                            .then((manifest) => {
                                this.petBehaviorsManifest = manifest;
                            })
                            .catch(() => {});
                    }
                }
            } catch (err) {
                if (Number(err?.code) === 40100 || Number(err?.status) === 401) {
                    this.loggedIn = false;
                    this.disposePreview();
                    return;
                }
                if (isVerifyAuthError(err)) {
                    this.verifyChecked = true;
                    this.verifyRequired = true;
                    this.verifyCheckError = false;
                    this.disposePreview();
                    return;
                }
                throw err;
            } finally {
                if (actionSeq === this._actionSeq) {
                    this.actionProgressText = "";
                    this.actionProgressPercent = 0;
                }
            }
        },
        async selectPetBehaviorMode(modeObj) {
            if (!this.preview || !modeObj) return;
            const prevMode = this.activePetMode;
            this.activePetMode = modeObj.mode;
            try {
                if (modeObj.mode === "wear") {
                    await this.preview.setPetPose({ mode: "wear" });
                } else {
                    await this.preview.setPetPose({
                        mode: modeObj.mode,
                        socket: modeObj.socket ?? null,
                        ground: Boolean(modeObj.ground),
                        scale: modeObj.scale ?? null,
                        clipUrl: resolvePetBehaviorClipUrl(modeObj.clip),
                    });
                }
            } catch (err) {
                this.activePetMode = prevMode;
                if (err?.name !== "AbortError") {
                    ElMessage.error(err?.message || this.$t('exteriorStudio.petFailed'));
                }
            }
        },
        async unequipByKey(key) {
            if (!this.preview || this.busyKey) return;
            this.busyKey = key;
            try {
                if (this.equippedExpression?.key === key) {
                    await this.preview.loadFaceExpression(null);
                    this.equippedExpression = null;
                    this.faceExpressionLoop = false;
                    return;
                }
                if (this.equippedPosture?.key === key) {
                    await this.preview.loadPosture(null);
                    this.equippedPosture = null;
                    if (this.hasWeaponEquipped && this.weaponStance !== "sheathed") {
                        await this.applyWeaponStance(this.weaponStance);
                    }
                    return;
                }
                if (this.equippedEffect?.key === key) {
                    await this.preview.loadProductEffect(null);
                    this.equippedEffect = null;
                    return;
                }
                const wasWeapon = this.equippedItems.some(
                    (entry) =>
                        entry.key === key && (entry.domain === "weapon" || entry.parts?.some((p) => p.weaponMount))
                );
                const wasPet = this.equippedItems.some(
                    (entry) =>
                        entry.key === key &&
                        (entry.parts?.some((p) => p.petMount) || String(entry.key || "").startsWith("pendant_"))
                );
                const remaining = this.equippedItems.filter((entry) => entry.key !== key);
                await this.syncPartsToViewer(undefined, remaining);
                if (wasPet) {
                    this.activePetMode = "wear";
                    await this.preview.setPetPose(null).catch(() => {});
                }
                if (wasWeapon && !this.hasWeaponEquipped) {
                    if (this.locomotion !== "idle") {
                        await this.applyLocomotion(this.locomotion);
                    } else if (!this.equippedPosture) {
                        await this.preview.loadAnimation(null).catch(() => {});
                    }
                }
            } finally {
                this.busyKey = "";
            }
        },
        async clearAllEquipped() {
            if (!this.preview || this.busyKey) return;
            this.busyKey = "__clear_all__";
            try {
                if (this.equippedExpression) {
                    await this.preview.loadFaceExpression(null).catch(() => {});
                    this.equippedExpression = null;
                    this.faceExpressionLoop = false;
                }
                if (this.equippedPosture) {
                    await this.preview.loadPosture(null);
                    this.equippedPosture = null;
                }
                if (this.equippedEffect) {
                    await this.preview.loadProductEffect(null);
                    this.equippedEffect = null;
                }
                this.locomotion = "idle";
                await this.preview.setLocomotion("idle").catch(() => {});
                this.activePetMode = "wear";
                await this.preview.setPetPose(null).catch(() => {});
                await this.preview.loadAnimation(null).catch(() => {});
                await this.syncPartsToViewer(undefined, []);
            } finally {
                this.busyKey = "";
            }
        },
        async captureSnapshot() {
            if (!this.preview || !this.stageReady || this.capturing) return;
            this.capturing = true;
            try {
                const blob = await this.preview.capture({ width: 1200, height: 1600 });
                const url = URL.createObjectURL(blob);
                const link = document.createElement("a");
                link.href = url;
                link.download = `jx3box-studio-${this.activeRole}-${Date.now()}.png`;
                document.body.appendChild(link);
                link.click();
                link.remove();
                setTimeout(() => URL.revokeObjectURL(url), 5000);
                ElMessage.success(this.$t('exteriorStudio.photoSaved'));
            } catch (err) {
                ElMessage.error(err?.message || this.$t('exteriorStudio.photoFailed'));
            } finally {
                this.capturing = false;
            }
        },
        async copyShareUrl() {
            const url = new URL(window.location.href);
            url.searchParams.delete("__env");
            url.searchParams.delete("__theme");
            url.searchParams.delete("__token");
            url.searchParams.set("role", String(this.activeRole));
            if (this.faceStyle !== getDefaultFaceStyleForRole(this.activeRole)) {
                url.searchParams.set("face", this.faceStyle);
            } else {
                url.searchParams.delete("face");
            }
            if (this.wornCapsules.length) {
                url.searchParams.set("wear", this.wornCapsules.map((c) => c.key).join(","));
            } else {
                url.searchParams.delete("wear");
            }
            const href = url.toString();
            try {
                await navigator.clipboard.writeText(href);
                ElMessage.success(this.$t('exteriorStudio.linkCopied'));
            } catch {
                ElMessage.info(href);
            }
        },
    },
};
