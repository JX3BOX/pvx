<template>
    <CommonNav :force-show="true" />
    <CommonHeader />
    <PvxPageShell class="p-adventure-treasure-portrait p-pvx-treasure" full-height>
        <main class="m-body m-pvx-treasure-layout" v-loading="loading">
            <PvxSurface v-if="!isLogin" class="m-pvx-treasure-state" padding="none">
                <PvxEmptyState
                    :title="$t('pages.adventure.treasure.ui.loginRequired')"
                    :description="$t('pages.adventure.treasure.ui.loginDescription')"
                >
                    <template #icon><UserFilled /></template>
                    <template #action>
                        <PvxActionButton @click="goLogin">
                            {{ $t("pages.adventure.treasure.ui.goLogin") }}
                            <ArrowRight />
                        </PvxActionButton>
                    </template>
                </PvxEmptyState>
            </PvxSurface>

            <PvxSurface
                v-else-if="roleStatus === 'loading'"
                class="min-h-48"
                padding="none"
                v-loading="true"
                aria-busy="true"
            />

            <PvxSurface v-else-if="roleStatus === 'error'" class="m-pvx-treasure-state" padding="none">
                <PvxEmptyState :title="$t('pages.adventure.treasure.ui.roleLoadFailed')">
                    <template #icon><WarningFilled /></template>
                    <template #action>
                        <PvxActionButton @click="loadRoles">
                            {{ $t("pages.adventure.treasure.ui.roleRetry") }}
                        </PvxActionButton>
                    </template>
                </PvxEmptyState>
            </PvxSurface>

            <PvxSurface v-else-if="roleStatus === 'empty'" class="m-pvx-treasure-state" padding="none">
                <PvxEmptyState
                    :title="$t('pages.adventure.treasure.ui.noRole')"
                    :description="$t('pages.adventure.treasure.ui.noRoleDescription')"
                >
                    <template #icon><UserFilled /></template>
                    <template #action>
                        <PvxActionButton href="/team/role/bind">
                            {{ $t("pages.adventure.treasure.ui.bindRole") }}
                            <ArrowRight />
                        </PvxActionButton>
                    </template>
                </PvxEmptyState>
            </PvxSurface>

            <template v-else>
                <TreasureControlBar
                    variant="portrait"
                    :role-list="roleList"
                    :role="currentRole"
                    :camp="currentCamp"
                    :refreshing="refreshing"
                    :saving="saving"
                    :can-save="isOver"
                    :show-sync-hint="!isVirtual() && !isSync"
                    :show-sync-action="false"
                    @update:role="currentRole = $event"
                    @update:camp="currentCamp = $event"
                    @refresh="onRefresh"
                    @role-setting="onRoleSet"
                    @save="saveAsImage"
                />

                <div ref="stageScroll" class="m-pvx-treasure-art-scroll">
                    <div class="m-pvx-treasure-art-stage">
                        <div id="capture" ref="capture">
                            <PortraitContent
                                :__img-root="__imgRoot"
                                :user-achievement="userAchievement"
                                :role-info="roleInfo"
                                :add-class="addClass"
                                :is-over="isOver"
                                :content-zoom="contentZoom"
                                :current-camp="currentCamp"
                                enable-detail-links
                            />
                        </div>
                    </div>
                </div>
            </template>
        </main>
    </PvxPageShell>
    <CommonFooter />
</template>

<script>
import { getBoundTreasureRoles, refreshAchievementsTask } from "@/service/adventure/treasure/index.js";
import getData from "@/assets/js/treasure/index.js";
import User from "@jx3box/jx3box-common/js/user";
import { __Links, __Root } from "@/utils/config";
import { saveElementAsImage } from "@/utils/saveElementAsImage";
import PortraitContent from "./miniprogram/PortraitContent.vue";
import CommonNav from "@/components/Nav_v5.vue";
import PvxActionButton from "@/components/design/PvxActionButton.vue";
import PvxEmptyState from "@/components/design/PvxEmptyState.vue";
import PvxPageShell from "@/components/design/PvxPageShell.vue";
import PvxSurface from "@/components/design/PvxSurface.vue";
import TreasureControlBar from "@/components/adventure/TreasureControlBar.vue";
import { ArrowRight, UserFilled, WarningFilled } from "@element-plus/icons-vue";
export default {
    name: "portrait",
    inject: ["__imgRoot", "__imgPath"],
    components: {
        ArrowRight,
        CommonNav,
        PortraitContent,
        PvxActionButton,
        PvxEmptyState,
        PvxPageShell,
        PvxSurface,
        TreasureControlBar,
        UserFilled,
        WarningFilled,
    },
    data: () => ({
        addClass: false,
        isOver: false,
        contentZoom: "",
        userAchievement: false,
        roleList: [],
        roleStatus: "loading",
        currentRole: "",
        currentCamp: "hq",
        roleInfo: {},
        isLogin: User.isLogin(),
        virtualRole: {
            ...User.getInfo(),
            jx3id: 0,
            ID: ~~User.getInfo().uid,
        },
        isSync: false,
        loading: false,
        refreshing: false,
        saving: false,
        finishTimer: null,
        login_url: __Links.account.login + "?redirect=" + location.href,
    }),
    computed: {
        client: function () {
            return this.$store.state.client;
        },
    },
    watch: {
        currentRole: {
            deep: true,
            handler(val) {
                this.roleInfo = val;
                if (val.jx3id) {
                    this.loadRole(val.jx3id);
                }
            },
        },
        virtualRole: {
            immediate: true,
            deep: true,
            handler(virtualRole) {
                this.currentRole = virtualRole;
            },
        },
    },
    mounted() {
        window.addEventListener("resize", this.handleScreenWidthChange);
        this.handleScreenWidthChange();
        if (this.isLogin) this.loadRoles();
    },
    beforeUnmount() {
        window.removeEventListener("resize", this.handleScreenWidthChange);
        window.clearTimeout(this.finishTimer);
    },
    methods: {
        goLogin() {
            window.location.href = this.login_url;
        },
        async loadRoles() {
            this.roleStatus = "loading";
            try {
                this.roleList = await getBoundTreasureRoles();
            } catch {
                this.roleStatus = "error";
                return;
            }
            this.roleStatus = this.roleList.length ? "ready" : "empty";
            if (this.roleStatus === "ready") {
                this.currentRole = this.roleList.find((item) => item.is_default_role) || this.roleList[0];
            }
        },
        onRoleSet() {
            window.open(`${__Root}dashboard/role`, "_blank");
        },
        async onRefresh() {
            if (!this.currentRole?.name || this.refreshing) return;
            this.refreshing = true;
            try {
                await refreshAchievementsTask({
                    mode: "portrait",
                    role: this.currentRole.name,
                    server: this.currentRole.server,
                });
                this.$message.success(this.$t("pages.adventure.treasure.ui.refreshSuccess"));
            } catch (error) {
                this.$message.error(this.$t("pages.adventure.treasure.ui.refreshFailed"));
            } finally {
                this.refreshing = false;
            }
        },
        async saveAsImage() {
            if (this.saving) return;
            const oldZoom = this.contentZoom;
            this.saving = true;
            try {
                this.contentZoom = 1;
                await this.$nextTick();
                await saveElementAsImage(this.$refs.capture, "adventure-treasure-portrait.png");
            } catch (error) {
                console.error("Failed to save portrait treasure image", error);
                this.$message.error(this.$t("pages.adventure.treasure.ui.saveFailed"));
            } finally {
                this.contentZoom = oldZoom;
                this.saving = false;
            }
        },
        async loadRole(userJx3Id) {
            this.loading = true;
            try {
                const res = await getData(userJx3Id, {
                    locale: this.$i18n.locale,
                    noRecordText: this.$t("pages.adventure.treasure.ui.noRecord"),
                });
                this.isSync = !!userJx3Id;
                this.userAchievement = res;
                this.addClass = false;
                this.isOver = false;
                this.$nextTick((_) => {
                    this.start();
                });
            } catch (error) {
                this.$message.error(this.$t("pages.adventure.treasure.ui.dataLoadFailed"));
            } finally {
                this.loading = false;
            }
        },
        start() {
            this.addClass = true;
            window.clearTimeout(this.finishTimer);
            this.finishTimer = window.setTimeout(() => {
                this.addClass = false;
                this.isOver = true;
            }, 2000);
            this.handleScreenWidthChange();
        },
        isVirtual() {
            return !this.currentRole?.jx3id;
        },
        handleScreenWidthChange() {
            this.$nextTick(() => {
                const availableWidth = this.$refs.stageScroll?.clientWidth || window.innerWidth - 32;
                this.contentZoom = Math.max(0.3, Math.min(1, (availableWidth - 8) / 940));
            });
        },
    },
};
</script>

<style lang="less">
@import "~@/assets/css/app.less";
@import "~@/assets/css/adventure/treasure/pc/treasure.less";
@import "~@/assets/css/adventure/treasure/treasure-shell-theme.less";
</style>
