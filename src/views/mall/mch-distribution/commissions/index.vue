<template>
  <div class="mall-page distribution-commissions-page">
    <section class="distribution-metrics">
      <article><span>待结算</span><b>{{ money(stats.pendingCommission) }}</b><small>订单未完成或冻结期内</small></article>
      <article><span>可打款</span><b>{{ money(stats.availableCommission) }}</b><small>可生成线下打款批次</small></article>
      <article><span>已打款</span><b>{{ money(stats.settledCommission) }}</b><small>累计已支付佣金</small></article>
      <article><span>已取消</span><b>{{ money(stats.canceledCommission) }}</b><small>订单关闭或退款</small></article>
    </section>

    <section class="mall-filter-panel">
      <el-form :inline="true" class="mall-query-form" @submit.prevent="loadRows(true)">
        <el-form-item label="订单号">
          <el-input v-model="query.orderNo" clearable placeholder="订单编号" @keyup.enter="loadRows(true)" />
        </el-form-item>
        <el-form-item label="佣金状态">
          <el-select v-model="query.status" clearable placeholder="全部状态">
            <el-option label="待订单完成" value="1" />
            <el-option label="待结算" value="2" />
            <el-option label="可打款" value="available" />
            <el-option label="打款中" value="3" />
            <el-option label="已打款" value="4" />
            <el-option label="已取消" value="5" />
          </el-select>
        </el-form-item>
        <el-form-item class="mall-query-actions">
          <el-button v-if="canExport" :loading="exportLoading" @click="exportRows">导出对账</el-button>
          <el-button @click="resetQuery">重置</el-button>
          <el-button type="primary" native-type="submit"><el-icon><Search /></el-icon>查询</el-button>
        </el-form-item>
      </el-form>
    </section>

    <section class="mall-table-panel">
      <el-table v-loading="loading" :data="rows">
        <el-table-column label="订单" width="165">
          <template #default="{ row }">
            <div class="distribution-order-cell">
              <strong>{{ row.orderNo }}</strong>
              <small>{{ formatTime(row.createTime) }}</small>
            </div>
          </template>
        </el-table-column>
        <el-table-column label="商品" min-width="220">
          <template #default="{ row }">
            <div class="distribution-product-cell">
              <StorageImage :src="row.spuMainImage" :width="40" :height="40" :preview="false" class="distribution-product-image" />
              <div>
                <strong>{{ row.spuName || '-' }}</strong>
                <small>{{ row.skuName || '-' }}</small>
              </div>
            </div>
          </template>
        </el-table-column>
        <el-table-column label="推广员" min-width="130">
          <template #default="{ row }">{{ row.promoterNickname || row.promoterMemberId }}</template>
        </el-table-column>
        <el-table-column label="层级" width="80" align="center">
          <template #default="{ row }">
            <el-tag size="small" :type="row.level === 1 ? 'primary' : 'info'" effect="plain">
              {{ row.level === 1 ? '一级' : '二级' }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column label="基数" width="110" align="right">
          <template #default="{ row }">{{ money(row.baseAmount) }}</template>
        </el-table-column>
        <el-table-column label="费率" width="80" align="right">
          <template #default="{ row }">{{ Number(row.rate || 0).toFixed(2) }}%</template>
        </el-table-column>
        <el-table-column label="佣金" width="110" align="right">
          <template #default="{ row }">
            <strong :class="Number(row.amount) < 0 ? 'distribution-amount-negative' : 'distribution-amount'">
              {{ money(row.amount) }}
            </strong>
          </template>
        </el-table-column>
        <el-table-column label="状态" width="120">
          <template #default="{ row }">
            <el-tag :type="statusTag(row)" effect="light" round>{{ statusText(row) }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column label="可结算时间" width="160">
          <template #default="{ row }">{{ formatTime(row.availableTime) }}</template>
        </el-table-column>
        <el-table-column label="备注" min-width="150" show-overflow-tooltip>
          <template #default="{ row }">{{ row.remark || '-' }}</template>
        </el-table-column>
      </el-table>
      <MallPagination
        v-model:page="query.current"
        v-model:limit="query.size"
        :total="total"
        @pagination="loadRows()"
      />
      <el-empty v-if="!loading && !rows.length" description="暂无佣金记录" />
    </section>
  </div>
</template>

<script setup lang="ts">
import { onMounted, computed, reactive, ref } from 'vue'
import { Search } from '@element-plus/icons-vue'
import { ElMessage } from 'element-plus'
import MallPagination from '@/components/mall/MallPagination.vue'
import StorageImage from '@/components/mall/StorageImage.vue'
import {
  getDistributionStats,
  queryDistributionCommissions,
  type DistributionCommission,
  type DistributionStats,
} from '@/api/mall/mchDistribution'
import { getCurrentShop } from '@/utils/shop'
import { exportDistributionCommissions } from '@/api/mall/export'
import { useAuthStore } from '@/stores/auth'

defineOptions({ name: 'MchDistributionCommissions' })

const loading = ref(false)
const exportLoading = ref(false)
const authStore = useAuthStore()
const canExport = computed(() => authStore.hasActionPermission('mall:distribution:export'))
const rows = ref<DistributionCommission[]>([])
const total = ref(0)
const query = reactive({ current: 1, size: 10, orderNo: '', status: '' })
const stats = reactive<DistributionStats>({
  promoterCount: 0,
  pendingPromoterCount: 0,
  inviteeCount: 0,
  orderCount: 0,
  orderAmount: 0,
  pendingCommission: 0,
  availableCommission: 0,
  settledCommission: 0,
  canceledCommission: 0,
})

function currentShopId() {
  return getCurrentShop()?.id || ''
}

function money(value: number | string | null | undefined) {
  const number = Number(value || 0)
  return `${number < 0 ? '-' : ''}¥${Math.abs(number).toFixed(2)}`
}

function formatTime(value?: string) {
  return value ? String(value).replace('T', ' ').slice(0, 16) : '-'
}

function isAvailable(row: DistributionCommission) {
  if (row.status !== '2' || !row.availableTime) return false
  return new Date(String(row.availableTime).replace(/-/g, '/')).getTime() <= Date.now()
}

function statusText(row: DistributionCommission) {
  if (row.commissionType === 2) return '退款追回'
  if (row.status === '2' && isAvailable(row)) return '可打款'
  return {
    '1': '待订单完成',
    '2': '待结算',
    '3': '打款中',
    '4': '已打款',
    '5': '已取消',
  }[row.status] || '-'
}

function statusTag(row: DistributionCommission) {
  if (row.commissionType === 2) return 'danger'
  if (row.status === '2' && isAvailable(row)) return 'success'
  return {
    '1': 'info',
    '2': 'warning',
    '3': 'primary',
    '4': 'success',
    '5': 'info',
  }[row.status] || 'info'
}

async function loadStats() {
  const shopId = currentShopId()
  if (!shopId) return
  const response = await getDistributionStats(shopId)
  Object.assign(stats, response.data)
}

async function loadRows(reset = false) {
  const shopId = currentShopId()
  if (!shopId) return
  if (reset) query.current = 1
  loading.value = true
  try {
    const response = await queryDistributionCommissions({ shopId, ...query })
    rows.value = response.data.records || []
    total.value = Number(response.data.total || 0)
  } finally {
    loading.value = false
  }
}

async function exportRows() {
  const shopId = currentShopId()
  if (!shopId) return
  exportLoading.value = true
  try {
    await exportDistributionCommissions({ shopId, orderNo: query.orderNo || undefined, status: query.status || undefined })
    ElMessage.success('分销佣金文件已生成')
  } finally {
    exportLoading.value = false
  }
}

function resetQuery() {
  query.orderNo = ''
  query.status = ''
  loadRows(true)
}

onMounted(async () => {
  await Promise.all([loadStats(), loadRows(true)])
})
</script>

<style scoped>
.distribution-metrics {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 12px;
  margin-bottom: 14px;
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
.distribution-metrics b { color: #17302a; font-size: 21px; line-height: 1.2; }
.distribution-metrics small { color: #8a9891; font-size: 12px; }
.distribution-order-cell strong { display: block; color: #22352f; font-size: 12px; }
.distribution-order-cell small { color: #93a099; font-size: 11px; }
.distribution-product-cell { display: flex; align-items: center; gap: 10px; }
.distribution-product-image {
  width: 40px;
  height: 40px;
  border-radius: 8px;
  overflow: hidden;
  background: #f1f4f2;
  flex: none;
}
.distribution-image-fallback {
  display: grid;
  place-items: center;
  width: 100%;
  height: 100%;
  color: #9aa8a0;
  font-size: 11px;
}
.distribution-product-cell strong { display: block; color: #22352f; }
.distribution-product-cell small { color: #93a099; font-size: 11px; }
.distribution-amount { color: #b6403a; }
.distribution-amount-negative { color: #5f6d66; }
@media (max-width: 1200px) {
  .distribution-metrics { grid-template-columns: repeat(2, minmax(0, 1fr)); }
}
</style>
