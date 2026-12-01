<template>
  <div class="mall-page distribution-overview-page">
    <el-tabs v-model="activeTab">
      <el-tab-pane label="分销总览" name="overview">
    <section class="mall-filter-panel">
      <el-form :inline="true" class="mall-query-form" @submit.prevent="loadData">
        <el-form-item label="统计时间">
          <el-date-picker
            v-model="dateRange"
            type="daterange"
            value-format="YYYY-MM-DD"
            start-placeholder="开始日期"
            end-placeholder="结束日期"
            range-separator="至"
            clearable
          />
        </el-form-item>
        <el-form-item class="mall-query-actions">
          <el-button @click="resetQuery">重置</el-button>
          <el-button type="primary" native-type="submit"><el-icon><Search /></el-icon>查询</el-button>
        </el-form-item>
      </el-form>
      <div class="distribution-readonly-note">
        <el-icon><View /></el-icon>
        <span>平台只读视图：分销由商家自主配置、审核和打款，平台仅查看规模与佣金统计。</span>
      </div>
    </section>

    <section class="distribution-metrics">
      <article>
        <span>分销成交额</span>
        <b>{{ money(overview.orderAmount) }}</b>
        <small>{{ overview.orderCount }} 笔分销订单</small>
      </article>
      <article>
        <span>累计佣金</span>
        <b>{{ money(overview.totalCommission) }}</b>
        <small>商家出资</small>
      </article>
      <article>
        <span>待结算 / 可打款</span>
        <b>{{ money(overview.pendingCommission) }} / {{ money(overview.availableCommission) }}</b>
        <small>由商家线下打款</small>
      </article>
      <article>
        <span>已打款佣金</span>
        <b>{{ money(overview.settledCommission) }}</b>
        <small>{{ overview.merchantCount }} 家店铺参与</small>
      </article>
      <article>
        <span>推广员 / 邀请人</span>
        <b>{{ overview.promoterCount }} / {{ overview.inviteeCount }}</b>
        <small>全平台累计</small>
      </article>
    </section>

    <section class="mall-table-panel">
      <div class="distribution-panel-head">
        <div>
          <h3>店铺分销排行</h3>
          <p>按累计佣金排序，最多展示前 20 家店铺</p>
        </div>
      </div>
      <el-table v-loading="loading" :data="overview.merchantRanks">
        <el-table-column label="店铺" min-width="220">
          <template #default="{ row }">
            <div class="distribution-shop-cell">
              <span class="distribution-shop-mark">{{ (row.shopName || '店').slice(0, 1) }}</span>
              <div>
                <strong>{{ row.shopName || '-' }}</strong>
                <small>ID {{ row.shopId }}</small>
              </div>
            </div>
          </template>
        </el-table-column>
        <el-table-column label="推广员" width="110" align="right">
          <template #default="{ row }">{{ row.promoterCount }}</template>
        </el-table-column>
        <el-table-column label="分销订单" width="110" align="right">
          <template #default="{ row }">{{ row.orderCount }}</template>
        </el-table-column>
        <el-table-column label="分销成交额" width="150" align="right">
          <template #default="{ row }">{{ money(row.orderAmount) }}</template>
        </el-table-column>
        <el-table-column label="累计佣金" width="150" align="right">
          <template #default="{ row }">
            <strong class="distribution-money">{{ money(row.commissionAmount) }}</strong>
          </template>
        </el-table-column>
      </el-table>
      <el-empty v-if="!loading && !overview.merchantRanks.length" description="暂无分销数据" />
    </section>
      </el-tab-pane>

      <el-tab-pane label="佣金台账" name="commissions">
        <section class="mall-filter-panel">
          <el-form :inline="true" :model="commissionFilters" class="mall-query-form" @submit.prevent="loadCommissions(true)">
            <el-form-item label="店铺">
              <el-select v-model="commissionFilters.shopId" clearable placeholder="全部店铺">
                <el-option v-for="shop in shops" :key="shop.id" :label="shop.shopName" :value="String(shop.id)" />
              </el-select>
            </el-form-item>
            <el-form-item label="订单号"><el-input v-model="commissionFilters.orderNo" clearable /></el-form-item>
            <el-form-item label="佣金状态">
              <el-select v-model="commissionFilters.status" clearable placeholder="全部状态">
                <el-option v-for="item in commissionStatuses" :key="item.value" :label="item.label" :value="item.value" />
              </el-select>
            </el-form-item>
            <el-form-item label="创建时间">
              <el-date-picker v-model="commissionFilters.dates" type="daterange" value-format="YYYY-MM-DD" range-separator="至" clearable />
            </el-form-item>
            <el-form-item class="mall-query-actions">
              <el-button v-if="canExport" :loading="exportLoading" @click="exportCommissions">导出对账</el-button>
              <el-button @click="resetCommissions">重置</el-button>
              <el-button type="primary" native-type="submit">查询</el-button>
            </el-form-item>
          </el-form>
          <div class="distribution-readonly-note"><ReadOnlyStatus tone="info">平台只读</ReadOnlyStatus><span>推广员仅显示昵称，不展示手机号或账号。</span></div>
        </section>
        <section class="mall-table-panel">
          <el-table v-loading="commissionLoading" :data="commissions">
            <el-table-column label="店铺" min-width="140"><template #default="{ row }">{{ row.shopName || row.shopId }}</template></el-table-column>
            <el-table-column label="订单号" min-width="150"><template #default="{ row }">{{ row.orderNo }}</template></el-table-column>
            <el-table-column label="推广员" min-width="120"><template #default="{ row }">{{ row.promoterNickname || '-' }}</template></el-table-column>
            <el-table-column label="佣金基数" width="110" align="right"><template #default="{ row }">{{ money(row.baseAmount) }}</template></el-table-column>
            <el-table-column label="费率" width="90" align="right"><template #default="{ row }">{{ Number(row.rate || 0).toFixed(2) }}%</template></el-table-column>
            <el-table-column label="佣金" width="110" align="right"><template #default="{ row }">{{ money(row.amount) }}</template></el-table-column>
            <el-table-column label="类型" width="100"><template #default="{ row }">{{ row.commissionType === 2 ? '退款追回' : '正常佣金' }}</template></el-table-column>
            <el-table-column label="状态" width="100"><template #default="{ row }"><ReadOnlyStatus :tone="row.amount < 0 ? 'danger' : 'warning'">{{ commissionStatus(row.status) }}</ReadOnlyStatus></template></el-table-column>
            <el-table-column label="创建时间" width="165"><template #default="{ row }">{{ formatTime(row.createTime) }}</template></el-table-column>
          </el-table>
          <MallPagination :total="commissionTotal" :page="commissionFilters.current" :limit="commissionFilters.size" @pagination="commissionPage" />
        </section>
      </el-tab-pane>

      <el-tab-pane label="打款记录" name="payouts">
        <section class="mall-filter-panel">
          <el-form :inline="true" :model="payoutFilters" class="mall-query-form" @submit.prevent="loadPayouts(true)">
            <el-form-item label="店铺">
              <el-select v-model="payoutFilters.shopId" clearable placeholder="全部店铺">
                <el-option v-for="shop in shops" :key="shop.id" :label="shop.shopName" :value="String(shop.id)" />
              </el-select>
            </el-form-item>
            <el-form-item label="推广员ID"><el-input v-model="payoutFilters.promoterMemberId" clearable /></el-form-item>
            <el-form-item label="状态">
              <el-select v-model="payoutFilters.status" clearable placeholder="全部状态">
                <el-option label="待打款" value="1" /><el-option label="已打款" value="2" /><el-option label="已取消" value="3" />
              </el-select>
            </el-form-item>
            <el-form-item label="创建时间">
              <el-date-picker v-model="payoutFilters.dates" type="daterange" value-format="YYYY-MM-DD" range-separator="至" clearable />
            </el-form-item>
            <el-form-item class="mall-query-actions">
              <el-button v-if="canExport" :loading="exportLoading" @click="exportPayouts">导出对账</el-button>
              <el-button @click="resetPayouts">重置</el-button>
              <el-button type="primary" native-type="submit">查询</el-button>
            </el-form-item>
          </el-form>
          <div class="distribution-readonly-note"><ReadOnlyStatus tone="info">平台只读</ReadOnlyStatus><span>打款操作由商家完成。</span></div>
        </section>
        <section class="mall-table-panel">
          <el-table v-loading="payoutLoading" :data="payouts">
            <el-table-column label="店铺" min-width="140"><template #default="{ row }">{{ row.shopName || row.shopId }}</template></el-table-column>
            <el-table-column label="打款批次号" min-width="170"><template #default="{ row }">{{ row.payoutNo }}</template></el-table-column>
            <el-table-column label="推广员" min-width="120"><template #default="{ row }">{{ row.promoterNickname || '-' }}</template></el-table-column>
            <el-table-column label="佣金笔数" width="100" align="right"><template #default="{ row }">{{ row.commissionCount }}</template></el-table-column>
            <el-table-column label="金额" width="120" align="right"><template #default="{ row }">{{ money(row.amount) }}</template></el-table-column>
            <el-table-column label="状态" width="100"><template #default="{ row }"><ReadOnlyStatus :tone="row.status === '2' ? 'success' : 'warning'">{{ payoutStatus(row.status) }}</ReadOnlyStatus></template></el-table-column>
            <el-table-column label="确认时间" width="165"><template #default="{ row }">{{ formatTime(row.paidTime) }}</template></el-table-column>
          </el-table>
          <MallPagination :total="payoutTotal" :page="payoutFilters.current" :limit="payoutFilters.size" @pagination="payoutPage" />
        </section>
      </el-tab-pane>
    </el-tabs>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, reactive, ref, watch } from 'vue'
import { Search, View } from '@element-plus/icons-vue'
import { ElMessage } from 'element-plus'
import { queryDistributionOverview, queryPlatformCommissions, queryPlatformPayouts, type DistributionOverview } from '@/api/mall/distribution'
import type { DistributionCommission, DistributionPayout } from '@/api/mall/mchDistribution'
import { exportDistributionCommissions, exportDistributionPayouts } from '@/api/mall/export'
import { queryShops } from '@/api/mall/platform'
import { useAuthStore } from '@/stores/auth'
import MallPagination from '@/components/mall/MallPagination.vue'
import ReadOnlyStatus from '@/components/mall/ReadOnlyStatus.vue'
import type { ShopRecord } from '@/types/mall'

defineOptions({ name: 'AdminDistributionOverview' })

const loading = ref(false)
const activeTab = ref('overview')
const authStore = useAuthStore()
const canExport = computed(() => authStore.hasActionPermission('mall:distribution:export'))
const shops = ref<ShopRecord[]>([])
const exportLoading = ref(false)
const commissionLoading = ref(false)
const payoutLoading = ref(false)
const commissions = ref<DistributionCommission[]>([])
const payouts = ref<DistributionPayout[]>([])
const commissionTotal = ref(0)
const payoutTotal = ref(0)
const commissionStatuses = [
  { label: '待订单完成', value: '1' }, { label: '待结算', value: '2' },
  { label: '可打款', value: 'available' }, { label: '打款中', value: '3' },
  { label: '已打款', value: '4' }, { label: '已取消', value: '5' },
]
const commissionFilters = reactive({ current: 1, size: 10, shopId: '', orderNo: '', status: '', dates: null as [string, string] | null })
const payoutFilters = reactive({ current: 1, size: 10, shopId: '', promoterMemberId: '', status: '', dates: null as [string, string] | null })
const dateRange = ref<[string, string] | null>(null)
const overview = reactive<DistributionOverview>({
  totalCommission: 0,
  pendingCommission: 0,
  availableCommission: 0,
  settledCommission: 0,
  merchantCount: 0,
  promoterCount: 0,
  inviteeCount: 0,
  orderCount: 0,
  orderAmount: 0,
  merchantRanks: [],
})

function money(value: number | string | null | undefined) {
  return `¥${Number(value || 0).toFixed(2)}`
}

async function loadData() {
  loading.value = true
  try {
    const response = await queryDistributionOverview({
      startDate: dateRange.value?.[0],
      endDate: dateRange.value?.[1],
    })
    Object.assign(overview, response.data)
  } finally {
    loading.value = false
  }
}

function resetQuery() {
  dateRange.value = null
  loadData()
}

function formatTime(value?: string) {
  return value ? String(value).replace('T', ' ').slice(0, 16) : '-'
}

function commissionStatus(status: string) {
  return commissionStatuses.find((item) => item.value === status)?.label || '-'
}

function payoutStatus(status: string) {
  return ({ '1': '待打款', '2': '已打款', '3': '已取消' } as Record<string, string>)[status] || '-'
}

function dateParams(dates: [string, string] | null) {
  return { startDate: dates?.[0], endDate: dates?.[1] }
}

async function loadCommissions(reset = false) {
  if (reset) commissionFilters.current = 1
  commissionLoading.value = true
  try {
    const response = await queryPlatformCommissions({
      current: commissionFilters.current, size: commissionFilters.size,
      shopId: commissionFilters.shopId || undefined, orderNo: commissionFilters.orderNo || undefined,
      status: commissionFilters.status || undefined, ...dateParams(commissionFilters.dates),
    })
    commissions.value = response.data.records || []
    commissionTotal.value = Number(response.data.total || 0)
  } finally {
    commissionLoading.value = false
  }
}

async function loadPayouts(reset = false) {
  if (reset) payoutFilters.current = 1
  payoutLoading.value = true
  try {
    const response = await queryPlatformPayouts({
      current: payoutFilters.current, size: payoutFilters.size,
      shopId: payoutFilters.shopId || undefined, promoterMemberId: payoutFilters.promoterMemberId || undefined,
      status: payoutFilters.status || undefined, ...dateParams(payoutFilters.dates),
    })
    payouts.value = response.data.records || []
    payoutTotal.value = Number(response.data.total || 0)
  } finally {
    payoutLoading.value = false
  }
}

function resetCommissions() {
  Object.assign(commissionFilters, { current: 1, shopId: '', orderNo: '', status: '', dates: null })
  void loadCommissions()
}

function resetPayouts() {
  Object.assign(payoutFilters, { current: 1, shopId: '', promoterMemberId: '', status: '', dates: null })
  void loadPayouts()
}

function commissionPage(value: { page: number; limit: number }) {
  commissionFilters.current = value.page
  commissionFilters.size = value.limit
  void loadCommissions()
}

function payoutPage(value: { page: number; limit: number }) {
  payoutFilters.current = value.page
  payoutFilters.size = value.limit
  void loadPayouts()
}

async function exportCommissions() {
  exportLoading.value = true
  try {
    await exportDistributionCommissions({
      shopId: commissionFilters.shopId || undefined, orderNo: commissionFilters.orderNo || undefined,
      status: commissionFilters.status || undefined, ...dateParams(commissionFilters.dates),
    }, true)
    ElMessage.success('平台分销佣金文件已生成')
  } finally {
    exportLoading.value = false
  }
}

async function exportPayouts() {
  exportLoading.value = true
  try {
    await exportDistributionPayouts({
      shopId: payoutFilters.shopId || undefined, promoterMemberId: payoutFilters.promoterMemberId || undefined,
      status: payoutFilters.status || undefined, ...dateParams(payoutFilters.dates),
    }, true)
    ElMessage.success('平台分销打款文件已生成')
  } finally {
    exportLoading.value = false
  }
}

watch(activeTab, (value) => {
  if (value === 'commissions') void loadCommissions()
  if (value === 'payouts') void loadPayouts()
})

onMounted(async () => {
  await Promise.all([loadData(), queryShops({ current: 1, size: 500 }).then((response) => {
    shops.value = response.data.records || []
  })])
})
</script>

<style scoped>
.distribution-readonly-note {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-top: 12px;
  padding: 10px 12px;
  border-radius: 8px;
  background: #f2f7f9;
  color: #4a6570;
  font-size: 13px;
}
.distribution-metrics {
  display: grid;
  grid-template-columns: repeat(5, minmax(0, 1fr));
  gap: 12px;
  margin: 14px 0;
}
.distribution-metrics article {
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding: 16px;
  border: 1px solid #e3e9e5;
  border-radius: 10px;
  background: #fff;
}
.distribution-metrics span { color: #6b7a72; font-size: 13px; }
.distribution-metrics b { color: #17302a; font-size: 22px; line-height: 1.2; }
.distribution-metrics small { color: #8a9891; font-size: 12px; }
.distribution-panel-head {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  padding: 4px 4px 14px;
}
.distribution-panel-head h3 { margin: 0; font-size: 16px; color: #17302a; }
.distribution-panel-head p { margin: 4px 0 0; color: #829089; font-size: 12px; }
.distribution-shop-cell { display: flex; align-items: center; gap: 10px; }
.distribution-shop-mark {
  display: grid;
  place-items: center;
  width: 36px;
  height: 36px;
  border-radius: 9px;
  background: #e8f1f4;
  color: #2f6f86;
  font-weight: 700;
}
.distribution-shop-cell strong { display: block; color: #22352f; }
.distribution-shop-cell small { color: #93a099; font-size: 11px; }
.distribution-money { color: #b6403a; }
@media (max-width: 1200px) {
  .distribution-metrics { grid-template-columns: repeat(2, minmax(0, 1fr)); }
}
</style>
