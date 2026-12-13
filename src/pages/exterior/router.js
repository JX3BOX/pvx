import { createRouter, createWebHistory } from "vue-router";

import { ElMessage } from "element-plus";
import User from "@jx3box/jx3box-common/js/user";
import { tGlobal as t } from "@jx3box/jx3box-ui/i18n";

let catalogScrollPosition;

function isCatalogList(route) {
    return route.name === "exterior-list" && !route.query.id && !route.query.show;
}

const router = createRouter({
    history: createWebHistory("/exterior/"),
    routes: [
        {
            name: "exterior-list",
            path: "/",
            component: () => import("@/views/exterior/List.vue"),
            meta: { i18n: { title: "pages.index.ui.menus.exterior" } },
        },
        {
            name: "exterior-market",
            path: "/market",
            component: () => import("@/views/exterior/Market.vue"),
            meta: { i18n: { title: "pages.index.ui.menus.market" } },
        },
        {
            name: "exterior-house",
            path: "/house",
            component: () => import("@/views/exterior/House.vue"),
            meta: { i18n: { title: "exterior.warehouse.title" } },
        },
        {
            name: "exterior-studio",
            path: "/studio",
            async beforeEnter(to, from) {
                try {
                    const localStudioDebug = process.env.NODE_ENV === "development" && process.env.VUE_APP_EXTERIOR_STUDIO_DEBUG === "1";
                    if (User.isLogin() && (localStudioDebug || await User.isPRO())) return true;
                    ElMessage.warning(t("exteriorStudio.proRequired"));
                } catch {
                    ElMessage.error(t("exteriorStudio.proCheckFailed"));
                }
                return from.matched.length ? false : { name: "exterior-list", replace: true };
            },
            component: () => import("@/views/exterior/Studio.vue"),
            meta: { i18n: { title: "exterior.studio.title" } },
        },
    ],
    scrollBehavior(to, from, savedPosition) {
        if (savedPosition) return savedPosition;
        if (to.name === "exterior-market" && from.query.from === "market" && router.options.history.state.exteriorMarketReturnSale != null) {
            return false;
        }
        if (isCatalogList(to) && from.name === "exterior-list" && (from.query.id || from.query.show) && catalogScrollPosition) {
            return catalogScrollPosition;
        }
        if (to.name !== from.name || to.query.id !== from.query.id || to.query.show !== from.query.show) return { top: 0 };
    },
});

router.beforeEach((to, from) => {
    const previous = from.query.__env === "app" ? from.query : to.redirectedFrom?.query;
    const { __env = previous?.__env, __theme = previous?.__theme, __token, ...query } = to.query;
    if (__env === "app" && (to.query.__env !== "app" || to.query.__theme !== __theme || __token !== undefined)) {
        return { path: to.path, query: { ...query, __env, __theme }, hash: to.hash };
    }
});

router.beforeResolve((to, from) => {
    if (isCatalogList(from) && !isCatalogList(to)) {
        catalogScrollPosition =
            to.name === "exterior-list" ? { left: window.scrollX, top: window.scrollY } : undefined;
    }
});

export default router;
