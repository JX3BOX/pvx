import { h } from "vue";
import User from "@jx3box/jx3box-common/js/user";
import { ElMessageBox } from "element-plus";
import { getCurrentAuthSessionKey, getUserVerifyStatus, UC_AUTH_URL } from "@/service/exterior";
import { getPublishLevel } from "@/service/exterior-market";
import appThemeOptions from "@/views/exterior/shared/app-theme-options";
import PublishRequirements from "./PublishRequirements.vue";

const authUrl = "https://www.jx3box.com" + UC_AUTH_URL;

export default {
    mixins: [appThemeOptions],
    methods: {
        async showPublishRequirements(state, reason) {
            const login = state === "login";
            const verify = state === "verify";
            const theme = this.$route.query.__env === "app" ? this.appThemeClass : "";
            const action = await ElMessageBox.confirm(
                h(PublishRequirements, { state, reason, authUrl }), "黑市发布条件", {
                    customClass: "m-market-requirements " + theme,
                    confirmButtonText: login ? "去登录" : verify ? "前往账号认证" : "知道了",
                    showCancelButton: login || verify,
                    cancelButtonText: "取消",
                }
            ).catch(() => "cancel");
            if (action === "confirm") {
                if (login) User.toLogin();
                if (verify) window.open(authUrl, "_blank", "noopener");
            }
            return false;
        },
        showUnverifiedRequirements() {
            return this.showPublishRequirements("verify", "完成账号认证后，即可发布卖单。");
        },
        async checkPublishAccess() {
            const session = getCurrentAuthSessionKey();
            if (session === null) return this.showPublishRequirements("login", "请先登录魔盒账号，再确认以下两项条件。");
            const level = await getPublishLevel();
            if (session !== getCurrentAuthSessionKey()) return false;
            if (level < 4) return this.showPublishRequirements("level", "当前账号为 Lv." + level + "，发布卖单需要达到 Lv.4。");
            const status = await getUserVerifyStatus(true);
            if (session !== getCurrentAuthSessionKey()) return false;
            if (!status.loggedIn) return this.showPublishRequirements("login", "登录已失效，请重新登录。");
            if (status.checkFailed) return this.showPublishRequirements("error", status.errorMessage || "暂时无法确认认证状态，请稍后重试。");
            if (!status.verified) return this.showUnverifiedRequirements();
            return true;
        },
    },
};
