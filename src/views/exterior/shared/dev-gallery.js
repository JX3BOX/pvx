// 测试站本轮摄影清单，仅替换详情页图集，保留接口中的其他图片来源和商品信息。
const root = "https://test.jx3box.com/pvx/exterior-gallery/8a41d7af63cf8ed0/";
const keys = new Set([
    "outfit_4379",
    "outfit_4377",
    "outfit_2394",
    "outfit_4101",
    "outfit_4382",
    "outfit_4383",
    "outfit_2134",
    "outfit_3589",
]);

export function withDevGallery(item) {
    if (window.location.origin !== "https://test.jx3box.com" || !keys.has(item.key)) return item;
    const dir = root + item.key;
    const cover = Object.fromEntries([1, 2, 5, 6].map((role) => [role, `${dir}/cover-${role}.webp`]));
    return {
        ...item,
        images: {
            ...item.images,
            cover,
            detail: { all: [`${dir}/detail.webp`] },
            portrait: { all: [`${dir}/portrait.webp`] },
        },
    };
}
