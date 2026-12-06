<template>
    <div class="m-ext-house-page" :class="appThemeClass">
        <nav class="m-ext-app-page-nav">
            <button type="button" class="u-ext-app-page-nav-button" :aria-label="$t('exteriorStudio.back')" @click="goBack">
                <ArrowLeft aria-hidden="true" />
            </button>
            <h1 class="u-ext-app-page-nav-title">{{ $t("exterior.warehouse.title") }}</h1>
        </nav>
        <PvxSurface v-if="loggedIn" tag="header" padding="medium" class="m-house-header">

            <div class="m-house-header__actions">
                <div class="m-currency-switch" role="group" :aria-label="$t('exteriorHouse.currencySwitcher')">
                    <button
                        type="button"
                        class="u-curr-btn"
                        :class="{ 'is-active': activeCurrency === 'cny' }"
                        :aria-pressed="activeCurrency === 'cny'"
                        @click="activeCurrency = 'cny'"
                    >
                        {{ $t('exterior.warehouse.cny') }}
                    </button>
                    <button
                        type="button"
                        class="u-curr-btn"
                        :class="{ 'is-active': activeCurrency === 'gold' }"
                        :aria-pressed="activeCurrency === 'gold'"
                        @click="activeCurrency = 'gold'"
                    >
                        {{ $t('exterior.warehouse.gold') }}
                    </button>
                </div>

                <template v-if="loggedIn">
                    <el-button round @click="openGroupDrawer">
                        <el-icon class="el-icon--left"><FolderOpened /></el-icon>
                        {{ $t("exterior.warehouse.manageGroups") }}
                    </el-button>
                    <el-button type="primary" round @click="openAddDialog()">
                        <el-icon class="el-icon--left"><Plus /></el-icon>
                        {{ $t('exteriorHouse.addStock') }}
                    </el-button>
                </template>
            </div>
        </PvxSurface>

        <PvxSurface v-if="!loggedIn" padding="large" class="m-house-login-gate">
            <PvxEmptyState :title="$t('exterior.warehouse.loginRequired')" illustrated>
                <template #action>
                    <el-button type="primary" round size="large" @click="login">
                        {{ $t("exterior.warehouse.login") }}
                    </el-button>
                </template>
            </PvxEmptyState>
        </PvxSurface>

        <template v-else>
            <!-- 资产总览四格 KPI 卡片 -->
            <section class="m-house-kpis" :aria-label="$t('exteriorHouse.overview')">
                <PvxSurface padding="medium" class="m-kpi-card">
                    <div class="u-kpi-label">{{ $t('exteriorHouse.holdingCostTitle', { currency: currencyLabel }) }}</div>
                    <div class="u-kpi-value is-num">{{ formatMoney(currencySummary.invest.holding_cost, activeCurrency) }}</div>
                    <div class="u-kpi-sub">
                        {{ $t('exteriorHouse.holdingSummary', { lots: currencySummary.invest.holding_lots, quantity: currencySummary.invest.holding_quantity }) }}
                    </div>
                </PvxSurface>

                <PvxSurface padding="medium" class="m-kpi-card">
                    <div class="u-kpi-label">{{ $t('exteriorHouse.selfUseTitle', { currency: currencyLabel }) }}</div>
                    <div class="u-kpi-value is-num">{{ formatMoney(currencySummary.self_use.total_cost, activeCurrency) }}</div>
                    <div class="u-kpi-sub">
                        {{ $t('exteriorHouse.selfUseSummary', { lots: currencySummary.self_use.lots, quantity: currencySummary.self_use.quantity }) }}
                    </div>
                </PvxSurface>

                <PvxSurface padding="medium" class="m-kpi-card">
                    <div class="u-kpi-label">{{ $t('exteriorHouse.netProfitTitle', { currency: currencyLabel }) }}</div>
                    <div class="u-kpi-value is-num" :class="profitTone(currencySummary.invest.realized_profit)">
                        {{ formatSignedMoney(currencySummary.invest.realized_profit, activeCurrency) }}
                    </div>
                    <div class="u-kpi-sub">
                        {{ $t('exteriorHouse.returnSummary', { rate: formatRate(currencySummary.invest.profit_rate), fee: formatMoney(currencySummary.invest.total_fee, activeCurrency) }) }}
                    </div>
                </PvxSurface>

                <PvxSurface padding="medium" class="m-kpi-card">
                    <div class="u-kpi-label">{{ $t('exteriorHouse.totalStockTitle', { currency: currencyLabel }) }}</div>
                    <div class="u-kpi-value is-num">
                        {{ totalStock.toLocaleString($i18n.locale) }}
                        <span class="u-kpi-unit">{{ $t('exteriorHouse.unit', totalStock) }}</span>
                    </div>
                    <div class="u-kpi-sub">
                        {{ $t('exteriorHouse.soldSummary', { quantity: currencySummary.invest.sold_quantity, sales: currencySummary.invest.sold_count }) }}
                    </div>
                </PvxSurface>
            </section>

            <PvxSurface padding="medium" class="m-house-main">
                <div class="m-house-tabs">
                    <button
                        type="button"
                        class="u-tab-btn"
                        :class="{ 'is-active': activeTab === 'holding' }"
                        :aria-pressed="activeTab === 'holding'"
                        @click="switchTab('holding')"
                    >
                        {{ $t("exterior.warehouse.holdingTab") }}
                    </button>
                    <button
                        type="button"
                        class="u-tab-btn"
                        :class="{ 'is-active': activeTab === 'sales' }"
                        :aria-pressed="activeTab === 'sales'"
                        @click="switchTab('sales')"
                    >
                        {{ $t("exterior.warehouse.salesTab") }}
                    </button>
                </div>

                <!-- 在仓持仓页签 -->
                <template v-if="activeTab === 'holding'">
                    <div class="m-group-bar">
                        <button
                            type="button"
                            class="u-group-chip"
                            :class="{ 'is-active': filterGroup === 'all' }"
                            @click="setGroupFilter('all')"
                        >
                            {{ $t("exterior.warehouse.allGroups") }}
                        </button>
                        <button
                            type="button"
                            class="u-group-chip"
                            :class="{ 'is-active': filterGroup === '0' }"
                            @click="setGroupFilter('0')"
                        >
                            {{ $t("exterior.warehouse.ungrouped") }}
                        </button>
                        <button
                            v-for="grp in groups"
                            :key="grp.id"
                            type="button"
                            class="u-group-chip"
                            :class="{ 'is-active': filterGroup === String(grp.id) }"
                            @click="setGroupFilter(String(grp.id))"
                        >
                            <span>{{ grp.name }}</span>
                            <span v-if="grp.role" class="u-role-pill">
                                {{ roleBadgeText(grp.role) }}
                            </span>
                        </button>
                    </div>

                    <div class="m-filter-row">
                        <el-select v-model="filterPurpose" class="u-filter-select" :popper-class="appThemeClass" @change="loadItems">
                            <el-option :label="$t('exteriorHouse.allPurposes')" value="" />
                            <el-option :label="$t('exterior.warehouse.invest')" value="invest" />
                            <el-option :label="$t('exterior.warehouse.selfUse')" value="self_use" />
                        </el-select>

                        <el-select v-model="filterStatus" class="u-filter-select" :popper-class="appThemeClass" @change="loadItems">
                            <el-option :label="$t('exteriorHouse.inStock')" value="holding" />
                            <el-option :label="$t('exteriorHouse.soldOut')" value="sold_out" />
                            <el-option :label="$t('exteriorHouse.allLots')" value="all" />
                        </el-select>

                        <el-input
                            v-model="filterKeyword"
                            clearable
                            :placeholder="$t('exteriorHouse.filterHint')"
                            class="u-filter-keyword"
                            @input="debouncedLoadItems"
                            @clear="loadItems"
                        >
                            <template #prefix>
                                <el-icon><Search /></el-icon>
                            </template>
                        </el-input>
                    </div>

                    <div v-loading="itemsLoading" class="m-item-list-wrap">
                        <PvxEmptyState
                            v-if="!itemsLoading && !items.length"
                            :title="$t('exterior.warehouse.empty')"
                            illustrated
                        >
                            <template #action>
                                <el-button type="primary" round @click="openAddDialog()">{{ $t('exteriorHouse.addStock') }}</el-button>
                            </template>
                        </PvxEmptyState>

                        <div v-else class="m-holding-list">
                            <article
                                v-for="row in items"
                                :key="row.id"
                                class="m-holding-card"
                                :class="{ 'is-soldout': row.remaining === 0, 'is-pinned': row.pinned }"
                            >
                                <router-link
                                    v-if="row.exterior"
                                    :to="{ name: 'exterior-list', query: { id: row.exterior.key } }"
                                    class="u-cover-link"
                                >
                                    <img v-if="itemCover(row)" :src="itemCover(row)" alt="" class="u-cover-img" />
                                    <span v-else class="u-cover-fallback">{{ $t('exterior.imageUnavailable') }}</span>
                                </router-link>
                                <div v-else class="u-cover-link">
                                    <span class="u-cover-fallback">{{ $t('exteriorHouse.unlisted') }}</span>
                                </div>

                                <div class="m-holding-info">
                                    <div class="m-holding-title-row">
                                        <router-link
                                            v-if="row.exterior"
                                            :to="{ name: 'exterior-list', query: { id: row.exterior.key } }"
                                            class="u-item-name"
                                        >
                                            {{ row.exterior.name }}
                                        </router-link>
                                        <span v-else class="u-item-name">{{ row.exterior_key }}</span>

                                        <span class="u-tag" :class="row.purpose === 'invest' ? 'is-amber' : 'is-indigo'">
                                            {{ row.purpose === "invest" ? $t('exteriorHouse.investTag') : $t('exteriorHouse.selfUseTag') }}
                                        </span>
                                        <span v-if="row.pinned" class="u-tag is-pin">{{ $t('exterior.star.pin') }}</span>
                                        <span v-if="row.group" class="u-tag is-slate">
                                            {{ row.group.name }}
                                            <template v-if="row.group.role"> · {{ row.group.role.name }}</template>
                                        </span>
                                    </div>

                                    <div class="m-holding-metrics">
                                        <i18n-t keypath="exteriorHouse.remaining" tag="span">
                                            <template #remaining><strong>{{ row.remaining }}</strong></template>
                                            <template #quantity>{{ row.quantity }}</template>
                                        </i18n-t>
                                        <span>
                                            {{ $t('exterior.warehouse.inPrice') }} <strong>{{ formatMoney(row.in_price, row.currency) }}</strong>
                                        </span>
                                        <span>
                                            {{ $t('exteriorHouse.holdingCost') }} <strong>{{ formatMoney(row.holding_cost, row.currency) }}</strong>
                                        </span>
                                        <i18n-t v-if="row.sold_quantity > 0" keypath="exteriorHouse.soldProfit" tag="span" :class="profitTone(row.realized_profit)">
                                            <template #quantity>{{ row.sold_quantity }}</template>
                                            <template #profit><strong>{{ formatSignedMoney(row.realized_profit, row.currency) }}</strong></template>
                                        </i18n-t>
                                        <span class="u-date-text">{{ $t('exteriorHouse.stockedOn', { date: formatDate(row.in_date) }) }}</span>
                                    </div>

                                    <p v-if="row.remark" class="m-holding-remark">{{ row.remark }}</p>
                                </div>

                                <div class="m-holding-actions">
                                    <el-button
                                        v-if="row.remaining > 0"
                                        type="primary"
                                        size="small"
                                        plain
                                        round
                                        @click="openSellDialog(row)"
                                    >
                                        {{ $t('exteriorHouse.sell') }}
                                    </el-button>
                                    <el-button
                                        v-if="row.exterior"
                                        size="small"
                                        plain
                                        round
                                        @click="tryOnItem(row)"
                                    >
                                        {{ $t('exteriorHouse.tryOn') }}
                                    </el-button>
                                    <el-button size="small" plain round @click="toggleItemPin(row)">
                                        {{ row.pinned ? $t('exterior.star.unpin') : $t('exterior.star.pin') }}
                                    </el-button>
                                    <el-button size="small" plain round @click="openEditDialog(row)">{{ $t('exterior.warehouse.edit') }}</el-button>
                                    <el-button size="small" type="danger" plain round @click="removeItem(row)">{{ $t('exteriorHouse.delete') }}</el-button>
                                </div>
                            </article>
                        </div>
                    </div>
                </template>

                <!-- 出售流水台账页签 -->
                <template v-else>
                    <div class="m-filter-row">
                        <el-select v-model="saleChannel" class="u-filter-select" :popper-class="appThemeClass" @change="loadSales(1)">
                            <el-option :label="$t('exteriorHouse.allChannels')" value="" />
                            <el-option :label="$t('exteriorHouse.wbl')" value="wbl" />
                            <el-option :label="$t('exteriorHouse.private')" value="private" />
                            <el-option :label="$t('exteriorHouse.otherChannel')" value="other" />
                        </el-select>
                    </div>

                    <div v-loading="salesLoading" class="m-sales-wrap">
                        <PvxEmptyState
                            v-if="!salesLoading && !sales.length"
                            :title="$t('exteriorHouse.emptySales')"
                            illustrated
                        />

                        <div v-else class="m-holding-list">
                            <article v-for="row in sales" :key="row.id" class="m-holding-card">
                                <router-link
                                    v-if="row.exterior"
                                    :to="{ name: 'exterior-list', query: { id: row.exterior.key } }"
                                    :aria-label="row.exterior.name"
                                    class="u-cover-link"
                                >
                                    <img v-if="itemCover(row)" :src="itemCover(row)" alt="" loading="lazy" class="u-cover-img" />
                                    <span v-else class="u-cover-fallback">{{ $t("exteriorHouse.unlisted") }}</span>
                                </router-link>
                                <div v-else class="u-cover-link">
                                    <span class="u-cover-fallback">{{ $t("exteriorHouse.unlisted") }}</span>
                                </div>

                                <div class="m-holding-info">
                                    <div class="m-holding-title-row">
                                        <router-link
                                            v-if="row.exterior"
                                            :to="{ name: 'exterior-list', query: { id: row.exterior.key } }"
                                            class="u-item-name"
                                        >{{ row.exterior.name }}</router-link>
                                        <span v-else class="u-item-name">{{ row.exterior_key }}</span>
                                        <span class="u-tag is-slate">{{ channelLabel(row.channel) }}</span>
                                    </div>
                                    <div class="m-holding-metrics">
                                        <span>{{ $t("exterior.warehouse.count") }} <strong>{{ row.quantity }}</strong></span>
                                        <span>{{ $t("exterior.warehouse.inPrice") }} <strong>{{ formatMoney(row.in_price, row.currency) }}</strong></span>
                                        <span>{{ $t("exterior.warehouse.outPrice") }} <strong>{{ formatMoney(row.out_price, row.currency) }}</strong></span>
                                        <span>{{ $t("exteriorHouse.fee") }} <strong>{{ formatMoney(row.fee, row.currency) }}</strong></span>
                                        <span>
                                            {{ $t("exteriorHouse.netProfit") }}
                                            <strong :class="profitTone(row.profit)">{{ formatSignedMoney(row.profit, row.currency) }}</strong>
                                        </span>
                                        <span class="u-date-text">{{ formatDate(row.out_date) }}</span>
                                    </div>
                                    <p v-if="row.remark" class="m-holding-remark">{{ row.remark }}</p>
                                </div>

                                <div class="m-holding-actions">
                                    <el-button size="small" type="warning" plain round @click="undoSale(row)">
                                        {{ $t("exteriorHouse.undo") }}
                                    </el-button>
                                </div>
                            </article>
                        </div>


                        <div v-if="salesTotal > salesPer" class="mt-4 flex justify-end">
                            <el-pagination
                                :size="isPaginationPhoneViewport ? 'small' : 'default'"
                                :pager-count="responsivePagerCount"
                                layout="prev, pager, next"
                                :total="salesTotal"
                                :page-size="salesPer"
                                :current-page="salesPage"
                                @current-change="loadSales"
                            />
                        </div>
                    </div>
                </template>
            </PvxSurface>
        </template>

        <ExteriorWarehouseEntryDialog
            ref="warehouseEntry"
            :app-theme-class="appThemeClass"
            :groups="groups"
            :preferred-role="preferredRole"
            @saved="refreshStock"
        />

        <!-- 分批出售弹窗 -->
        <ExteriorAppBottomSheet
            v-model="sellDialogVisible"
            class="m-house-dialog m-house-sell-dialog m-house-app-sheet"
            :class="appThemeClass"
            :title="$t('exterior.warehouse.checkout')"
        >
            <template v-if="sellingItem">
                <div class="m-sell-header">
                    <img v-if="itemCover(sellingItem)" :src="itemCover(sellingItem)" alt="" />
                    <div class="min-w-0 flex-1">
                        <div class="u-sell-name truncate text-base font-bold text-slate-800">
                            {{ sellingItem.exterior?.name || sellingItem.exterior_key }}
                        </div>
                        <div class="u-sell-meta mt-0.5 text-xs text-slate-500">
                            {{ $t('exteriorHouse.saleHeader', { remaining: sellingItem.remaining, price: formatMoney(sellingItem.in_price, sellingItem.currency) }) }}
                        </div>
                    </div>
                </div>

                <el-form label-position="top" label-width="96px" class="mt-4">
                    <el-form-item :label="$t('exteriorHouse.sellQuantity')">
                        <el-input-number v-model="sellForm.quantity" :min="1" :max="sellingItem.remaining" class="!w-full" />
                    </el-form-item>
                    <el-form-item :label="$t('exterior.warehouse.outPrice')">
                        <el-input-number
                            v-model="sellForm.out_price"
                            :min="0"
                            :max="99999999"
                            :precision="2"
                            :step="10"
                            class="!w-full"
                        />
                    </el-form-item>
                    <el-form-item :label="$t('exteriorHouse.salesChannel')">
                        <el-radio-group v-model="sellForm.channel" @change="onSellChannelChange">
                            <el-radio-button value="wbl">{{ $t('exteriorHouse.wbl') }}</el-radio-button>
                            <el-radio-button value="private">{{ $t('exteriorHouse.private') }}</el-radio-button>
                            <el-radio-button value="other">{{ $t('exteriorHouse.other') }}</el-radio-button>
                        </el-radio-group>
                    </el-form-item>
                    <el-form-item :label="$t('exteriorHouse.fee')">
                        <div class="w-full space-y-2">
                            <div class="flex items-center gap-2">
                                <el-input-number
                                    v-model="sellForm.fee"
                                    :min="0"
                                    :max="99999999"
                                    :precision="2"
                                    :disabled="sellForm.autoWblFee"
                                    class="!flex-1"
                                />
                                <el-checkbox v-model="sellForm.autoWblFee" border size="small">{{ $t('exteriorHouse.marketFee') }}</el-checkbox>
                            </div>
                        </div>
                    </el-form-item>
                    <el-form-item :label="$t('exteriorHouse.saleDate')">
                        <el-date-picker
                            v-model="sellForm.out_date"
                            type="date"
                            :format="$t('exteriorHouse.dateFormat')"
                            :popper-class="appThemeClass"
                            value-format="YYYY-MM-DD"
                            class="!w-full"
                        />
                    </el-form-item>
                    <el-form-item :label="$t('exteriorHouse.saleNote')">
                        <el-input v-model="sellForm.remark" maxlength="200" :placeholder="$t('exteriorHouse.saleHint')" />
                    </el-form-item>
                </el-form>

                <div class="m-profit-preview">
                    <div>
                        <span>{{ $t('exteriorHouse.purchaseCost') }}</span>
                        <strong>{{ formatMoney(sellPreview.cost, sellingItem.currency) }}</strong>
                    </div>
                    <div>
                        <span>{{ $t('exteriorHouse.revenue') }}</span>
                        <strong>{{ formatMoney(sellPreview.revenue, sellingItem.currency) }}</strong>
                    </div>
                    <div>
                        <span>{{ $t('exteriorHouse.estimatedProfit') }}</span>
                        <strong :class="profitTone(sellPreview.profit)">
                            {{ formatSignedMoney(sellPreview.profit, sellingItem.currency) }}
                            <template v-if="sellPreview.cost > 0">({{ formatRate(sellPreview.rate) }})</template>
                        </strong>
                    </div>
                </div>
            </template>

            <template #footer>
                <el-button round @click="sellDialogVisible = false">{{ $t('exteriorHouse.cancel') }}</el-button>
                <el-button type="primary" round :loading="sellSaving" @click="submitSellForm">{{ $t('exteriorHouse.confirmSale') }}</el-button>
            </template>
        </ExteriorAppBottomSheet>

        <!-- 分组与绑定角色管理抽屉 -->
        <ExteriorAppBottomSheet
            v-model="groupDrawerVisible"
            class="m-house-group-drawer m-house-app-sheet"
            :title="$t('exterior.warehouse.manageGroups')"
            :class="appThemeClass"
            body-class="m-exterior-drawer-body"
        >
            <div class="m-house-group-content grid gap-3">
                <PvxSurface padding="small" radius="medium" class="m-house-group-form grid gap-2.5">
                    <div class="u-house-group-title">
                        {{ groupForm.id ? $t('exteriorHouse.editGroup') : $t('exterior.warehouse.createGroup') }}
                    </div>
                    <el-input :aria-label="$t('exteriorHouse.groupName')" v-model="groupForm.name" maxlength="64" :placeholder="$t('exteriorHouse.groupNameHint')" />
                    <el-select :aria-label="$t('exteriorHouse.linkRole')" v-model="groupForm.role_id" clearable :placeholder="$t('exteriorHouse.linkRole')" :popper-class="appThemeClass" class="w-full">
                        <el-option
                            v-for="r in userRoles"
                            :key="r.ID"
                            :label="$t('exteriorHouse.roleOption', { name: r.name, server: r.server || $t('exteriorHouse.unknownServer'), body: bodyLabel(r.body_type) })"
                            :value="Number(r.ID)"
                        />
                    </el-select>
                    <el-input :aria-label="$t('exteriorHouse.groupNote')" v-model="groupForm.remark" maxlength="200" :placeholder="$t('exteriorHouse.groupNote')" />
                    <div class="m-house-group-actions flex justify-end gap-2">
                        <el-button v-if="groupForm.id" size="small" round @click="resetGroupForm">{{ $t('exteriorHouse.cancelEdit') }}</el-button>
                        <el-button type="primary" size="small" round :loading="groupSaving" @click="saveGroupForm">
                            {{ groupForm.id ? $t('exteriorHouse.saveChanges') : $t('exteriorHouse.addGroup') }}
                        </el-button>
                    </div>
                </PvxSurface>

                <PvxEmptyState v-if="!groups.length" :title="$t('exteriorHouse.emptyGroups')" illustrated />
                <div v-else class="m-house-group-list divide-y divide-slate-100 rounded-2xl border border-slate-200 bg-white">
                    <div v-for="grp in groups" :key="grp.id" class="flex items-center justify-between gap-2 px-3 py-2.5 text-sm sm:gap-3 sm:px-4">
                        <div class="min-w-0 flex-1">
                            <div class="flex flex-wrap items-center gap-1.5">
                                <span class="break-all font-semibold text-slate-800">{{ grp.name }}</span>
                                <span v-if="grp.role" class="u-role-pill">{{ roleBadgeText(grp.role) }}</span>
                            </div>
                            <p v-if="grp.remark" :title="grp.remark" class="m-0 mt-0.5 truncate text-xs text-slate-500">{{ grp.remark }}</p>
                        </div>
                        <div class="flex shrink-0 items-center gap-1">
                            <el-button size="small" plain @click="editGroup(grp)">{{ $t('exterior.warehouse.edit') }}</el-button>
                            <el-button size="small" type="danger" plain @click="removeGroup(grp)">{{ $t('exteriorHouse.delete') }}</el-button>
                        </div>
                    </div>
                </div>
            </div>
        </ExteriorAppBottomSheet>

        <ExteriorAppBottomSheet
            v-if="warehouseConfirmation"
            :model-value="warehouseConfirmationVisible"
            class="m-house-app-sheet m-house-confirm-sheet"
            :class="appThemeClass"
            :title="warehouseConfirmation.title"
            :close-on-click-modal="!warehouseConfirmationBusy"
            :close-on-press-escape="!warehouseConfirmationBusy"
            @update:model-value="dismissWarehouseConfirmation"
            @closed="warehouseConfirmation = null"
        >
            <p class="u-house-confirm-message">{{ warehouseConfirmation.message }}</p>
            <template #footer>
                <el-button :disabled="warehouseConfirmationBusy" @click="dismissWarehouseConfirmation">
                    {{ $t("exteriorHouse.cancel") }}
                </el-button>
                <el-button
                    class="u-house-confirm-action"
                    :type="warehouseConfirmation.buttonType"
                    :loading="warehouseConfirmationBusy"
                    @click="submitWarehouseConfirmation"
                >
                    {{ warehouseConfirmation.confirmText }}
                </el-button>
            </template>
        </ExteriorAppBottomSheet>
    </div>
</template>

<script>
import appThemeOptions from "./shared/app-theme-options";
import { ArrowLeft, FolderOpened, Plus, Search } from "@element-plus/icons-vue";
import ExteriorAppBottomSheet from "@/components/exterior/ExteriorAppBottomSheet.vue";
import ExteriorWarehouseEntryDialog from "@/components/exterior/ExteriorWarehouseEntryDialog.vue";
import PvxEmptyState from "@/components/design/PvxEmptyState.vue";
import PvxSurface from "@/components/design/PvxSurface.vue";
import pageOptions from "./shared/house-options";

export default {
    name: "ExteriorAppHouse",
    components: { ArrowLeft, ExteriorAppBottomSheet, ExteriorWarehouseEntryDialog, FolderOpened, Plus, PvxEmptyState, PvxSurface, Search },
    mixins: [pageOptions, appThemeOptions],
    data() {
        return {
            warehouseConfirmation: null,
            warehouseConfirmationVisible: false,
            warehouseConfirmationBusy: false,
        };
    },
    methods: {
        goBack() {
            const { back } = this.$router.options.history.state;
            if (typeof back === "string" && this.$router.resolve(back).name === "exterior-list") {
                return this.$router.back();
            }
            return this.$router.replace({ name: "exterior-list" });
        },
        requestWarehouseAction({ title, message, confirmText, buttonType = "danger", run }) {
            if (this.warehouseConfirmation) return;
            this.warehouseConfirmation = { title, message, confirmText, buttonType, run };
            this.warehouseConfirmationVisible = true;
        },
        dismissWarehouseConfirmation() {
            if (!this.warehouseConfirmationBusy) this.warehouseConfirmationVisible = false;
        },
        async submitWarehouseConfirmation() {
            if (!this.warehouseConfirmationVisible || this.warehouseConfirmationBusy) return;
            this.warehouseConfirmationBusy = true;
            try {
                await this.runWarehouseAction(this.warehouseConfirmation.run);
            } finally {
                this.warehouseConfirmationVisible = false;
                this.warehouseConfirmationBusy = false;
            }
        },
    },
};
</script>

<style scoped lang="less" src="./shared/house.less"></style>

<style lang="less" src="@/assets/css/modules/exterior-app-house.less"></style>
