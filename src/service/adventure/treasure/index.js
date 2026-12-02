import { $cms, $team, $next, $node } from "@jx3box/jx3box-common/js/api";
import { getUserRoles as getBoundUserRoles } from "@/service/team";

const client = location.href.includes("origin") ? "origin" : "std";

export function getUserInfo() {
    return $cms().get(`api/cms/user/my/info`, {
        params: {
            client,
        },
    });
}

export function getUserRoles() {
    return $team().get(`api/team/my-game-roles?nopage`);
}

export async function getBoundTreasureRoles() {
    const response = await getBoundUserRoles({ mute: true });
    const list = response.data?.data?.list;
    if (!Array.isArray(list)) throw new Error("Invalid bound character list response");
    return list.filter(({ jx3id }) => jx3id && jx3id !== "0");
}

export function refreshAchievementsTask(data) {
    return $next().post(`/api/next2/qqbot/picture-task/refresh/role-achievements`, data);
}

export function getRoleGameAchievements(jx3id) {
    return $next().get(`/api/next2/user-achievements`, {
        params: {
            jx3id,
        },
    });
}

export function getRoleGameAchievementsByRoleAndServer(params) {
    return $next().get(`/api/next2/user-achievements/by-role-and-server`, {
        params,
    });
}

export function getAdventures(params) {
    return $node().get(`/serendipities`, {
        params: {
            ...params,
            client,
        },
    });
}

export function getAchievements() {
    return $node().get(`/serendipity/achievements`, {
        params: {
            client,
        },
    });
}
