<template>
    <CommonNav :force-show="true"></CommonNav>
    <CommonHeader></CommonHeader>
    <PvxPageShell class="p-adventure-treasure-landscape p-pvx-treasure">
        <main class="m-body m-pvx-treasure-layout" v-loading="loading">
            <PvxSurface v-if="!isLogin" class="m-pvx-treasure-state" padding="none">
                <PvxEmptyState
                    :title="$t('pages.adventure.treasure.ui.loginRequired')"
                    :description="$t('pages.adventure.treasure.ui.loginDescription')"
                >
                    <template #icon><UserFilled /></template>
                    <template #action>
                        <PvxActionButton :href="login_url">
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
                    variant="landscape"
                    :role-list="roleList"
                    :role="currentRole"
                    :camp="currentCamp"
                    :refreshing="refreshing"
                    :saving="saving"
                    :can-save="isOver"
                    :show-sync-hint="!isVirtual() && !isSync"
                    @update:role="currentRole = $event"
                    @update:camp="currentCamp = $event"
                    @refresh="onRefresh"
                    @role-setting="onRoleSet"
                    @save="saveAsImage"
                />

                <div class="m-pvx-treasure-art-scroll">
                    <div class="m-pvx-treasure-art-stage">
                        <div id="capture" ref="capture">
                            <LandscapeContent
                                :__img-root="__imgRoot"
                                :user-achievement="userAchievement"
                                :role-info="roleInfo"
                                :add-class="addClass"
                                :is-over="isOver"
                                :content-zoom="contentZoom"
                                :current-camp="currentCamp"
                                :reel-add-class="reelAddClass"
                                enable-detail-links
                            />
                        </div>
                    </div>
                </div>
            </template>
        </main>
    </PvxPageShell>
    <CommonFooter></CommonFooter>
</template>

<script>
import { getBoundTreasureRoles, refreshAchievementsTask } from "@/service/adventure/treasure/index.js";
import treasureCommon from "@/assets/js/treasure/index.js";
import User from "@jx3box/jx3box-common/js/user";
import { __Links, __cdn, __Root } from "@/utils/config";
import { saveElementAsImage } from "@/utils/saveElementAsImage";
import LandscapeContent from "./LandscapeContent.vue";
import CommonNav from "@/components/Nav_v5.vue";
import PvxActionButton from "@/components/design/PvxActionButton.vue";
import PvxEmptyState from "@/components/design/PvxEmptyState.vue";
import PvxPageShell from "@/components/design/PvxPageShell.vue";
import PvxSurface from "@/components/design/PvxSurface.vue";
import TreasureControlBar from "@/components/adventure/TreasureControlBar.vue";
import { ArrowRight, UserFilled, WarningFilled } from "@element-plus/icons-vue";
export default {
    name: "landscape",
    inject: ["__imgRoot", "__imgPath"],
    components: {
        LandscapeContent,
        CommonNav,
        ArrowRight,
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
        reelAddClass: false,
        contentZoom: 1,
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
        isOver: false,
        loading: false,
        refreshing: false,
        saving: false,
        startTimer: null,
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
        // isphone
        const isPhone = window.innerWidth < 768;
        if (isPhone) {
            this.$router.push({ name: "portrait" });
            return;
        }
        if (this.isLogin) this.loadRoles();
    },
    beforeUnmount() {
        window.clearTimeout(this.startTimer);
        window.clearTimeout(this.finishTimer);
    },
    methods: {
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
                    mode: "landscape",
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
                await saveElementAsImage(this.$refs.capture, "adventure-treasure-landscape.png");
            } catch (error) {
                console.error("Failed to save landscape treasure image", error);
                this.$message.error(this.$t("pages.adventure.treasure.ui.saveFailed"));
            } finally {
                this.contentZoom = oldZoom;
                this.saving = false;
            }
        },
        async loadRole(userJx3Id) {
            this.loading = true;
            try {
                const res = await treasureCommon(userJx3Id, {
                    locale: this.$i18n.locale,
                    noRecordText: this.$t("pages.adventure.treasure.ui.noRecord"),
                });
                this.isSync = !!userJx3Id;
                res.pet = this.splitArrayIntoChunks(res.pet, 5);
                res.normal = this.splitArrayIntoChunks(res.normal, 3);
                this.userAchievement = res;
                this.$nextTick((_) => {
                    this.addClass = false;
                    this.reelAddClass = "";
                    this.isOver = false;
                    window.clearTimeout(this.startTimer);
                    this.startTimer = window.setTimeout(() => {
                        this.start();
                    }, 500);
                });
            } catch (error) {
                this.$message.error(this.$t("pages.adventure.treasure.ui.dataLoadFailed"));
            } finally {
                this.loading = false;
            }
        },
        start() {
            this.addClass = true;
            this.reelAddClass = "start";
            window.clearTimeout(this.finishTimer);
            this.finishTimer = window.setTimeout(() => {
                this.isOver = true;
                this.addClass = false;
                this.reelAddClass = "";
            }, 3000);
        },
        isVirtual() {
            return !this.currentRole?.jx3id;
        },
        splitArrayIntoChunks(array, chunkSize) {
            const chunks = [];
            for (let i = 0; i < array.length; i += chunkSize) {
                chunks.push(array.slice(i, i + chunkSize));
            }
            return chunks;
        },
        getCdnImgUrl(img) {
            return `${__cdn}design/treasure/${img}`;
        },
    },
};
</script>

<style lang="less">
@import "~@/assets/css/app.less";
@import "~@/assets/css/adventure/treasure/pc/treasure.less";
@import "~@/assets/css/adventure/treasure/treasure-shell-theme.less";
</style>
