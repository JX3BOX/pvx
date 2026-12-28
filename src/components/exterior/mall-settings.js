// 外观详情与试衣间共用商城选项。换装后重新查询当下资源支持的光效和发饰，保留本次试穿的选择。
export function mallSettings(getViewer) {
    return {
        data() {
            return {
                mallLighting: "standard",
                mallLightingModes: [],
                hairAccessoriesVisible: true,
                canToggleHairAccessories: false,
                mallSettingsSeq: 0,
            };
        },
        methods: {
            async syncMallSettings() {
                const viewer = getViewer(this);
                const seq = ++this.mallSettingsSeq;
                let options;
                try {
                    options = await viewer?.getMallOptions?.();
                } catch (error) {
                    if (seq !== this.mallSettingsSeq || viewer !== getViewer(this)) return;
                    throw error;
                }
                if (seq !== this.mallSettingsSeq || viewer !== getViewer(this)) return;
                this.mallLightingModes = options?.lightingModes || [];
                this.canToggleHairAccessories = Boolean(options?.hairAccessories);
                if (!options) return;
                if (this.mallLightingModes.length) {
                    if (!this.mallLightingModes.includes(this.mallLighting)) this.mallLighting = "standard";
                    if (this.mallLighting !== options.lighting) viewer.setMallLighting(this.mallLighting);
                }
                if (this.hairAccessoriesVisible !== options.hairAccessoriesVisible)
                    viewer.setHairAccessoriesVisible(this.hairAccessoriesVisible);
            },
            changeMallLighting(value) {
                getViewer(this)?.setMallLighting(value);
            },
            changeHairAccessories(value) {
                getViewer(this)?.setHairAccessoriesVisible(value);
            },
        },
    };
}
