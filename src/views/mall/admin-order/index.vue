<template>
  <div class="mall-page platform-order-page">
    <section class="mall-filter-panel">
      <el-form :inline="true" :model="filters" class="mall-query-form" @submit.prevent="load(true)">
        <el-form-item label="商家">
          <el-select v-model="filters.mchId" clearable placeholder="全部商家" filterable @change="load(true)">
            <el-option v-for="merchant in merchants" :key="merchant.id" :label="merchant.nickname || `商家 ${merchant.id}`" :value="String(merchant.id)" />
          </el-select>
        </el-form-item>
        <el-form-item label="店铺">
          <el-select v-model="filters.shopId" clearable placeholder="全部店铺" filterable>
            <el-option v-for="shop in visibleShops" :key="shop.id" :label="shop.shopName" :value="String(shop.id)" />
          </el-select>
        </el-form-item>
        <el-form-item label="订单号"><el-input v-model="filters.orderNo" clearable /></el-form-item>
        <el-form-item label="订单状态">
          <el-select v-model="filters.status" clearable placeholder="全部状态">
            <el-option v-for="item in statuses" :key="item.value" :label="item.label" :value="item.value" />
          </el-select>
        </el-form-item>
        <el-form-item label="下单时间">
          <el-date-picker v-model="filters.dates" type="daterange" value-format="YYYY-MM-DD" range-separator="至" clearable />
        </el-form-item>
        <el-form-item class="mall-query-actions">
          <el-button v-if="canExport" :loading="exportLoading" @click="exportRows">导出对账</el-button>
          <el-button @click="reset">重置</el-button>
          <el-button type="primary" native-type="submit">查询</el-button>
        </el-form-item>
      </el-form>
      <div class="platform-order-note"><ReadOnlyStatus tone="info">隐私保护</ReadOnlyStatus><span>平台订单不导出手机号和详细地址，收货人姓名按权限口径脱敏。</span></div>
    </section>

    <section class="mall-table-panel">
      <el-table v-loading="loading" :data="records">
        <el-table-column label="订单号" min-width="155"><template #default="{ row }">{{ row.orderNo }}</template></el-table-column>
        <el-table-column label="商家ID" width="105"><template #default="{ row }">{{ row.mchId }}</template></el-table-column>
        <el-table-column label="店铺" min-width="145"><template #default="{ row }">{{ row.shopName || row.shopId }}</template></el-table-column>
        <el-table-column label="订单状态" width="105"><template #default="{ row }">{{ statusText(row.status) }}</template></el-table-column>
        <el-table-column label="商品成交" width="115" align="right"><template #default="{ row }">{{ money(row.finalAmount) }}</template></el-table-column>
        <el-table-column label="资金实付" width="115" align="right"><template #default="{ row }">{{ money(row.payAmount) }}</template></el-table-column>
        <el-table-column label="优惠" width="100" align="right"><template #default="{ row }">{{ money(row.discountAmount) }}</template></el-table-column>
        <el-table-column label="收货人" width="105"><template #default="{ row }">{{ row.receiverName || '-' }}</template></el-table-column>
        <el-table-column label="创建时间" width="165"><template #default="{ row }">{{ formatTime(row.createTime) }}</template></el-table-column>
      </el-table>
      <MallPagination :total="page.total" :page="page.current" :limit="page.size" @pagination="changePage" />
    </section>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue'
import { ElMessage } from 'element-plus'
import { queryMerchants, queryShops } from '@/api/mall/platform'
import { exportPlatformOrders, queryPlatformOrders, type PlatformOrder } from '@/api/mall/export'
import { useAuthStore } from '@/stores/auth'
import MallPagination from '@/components/mall/MallPagination.vue'
import ReadOnlyStatus from '@/components/mall/ReadOnlyStatus.vue'
import type { MerchantRecord, ShopRecord } from '@/types/mall'
import { getRequestErrorMessage } from '@/utils/error'

defineOptions({ name: 'AdminOrderReconciliation' })

const statuses = [
  { label: '待付款', value: '1' }, { label: '待发货', value: '2' }, { label: '待收货', value: '3' },
  { label: '交易成功', value: '4' }, { label: '交易关闭', value: '5' }, { label: '退款', value: '6' },
  { label: '售后', value: '7' }, { label: '待成团', value: '8' },
]
const authStore = useAuthStore()
const canExport = computed(() => authStore.hasActionPermission('mall:order:export'))
const loading = ref(false)
const exportLoading = ref(false)
const records = ref<PlatformOrder[]>([])
const merchants = ref<MerchantRecord[]>([])
const shops = ref<ShopRecord[]>([])
const filters = reactive({ mchId: '', shopId: '', orderNo: '', status: '', dates: null as [string, string] | null })
const page = reactive({ current: 1, size: 10, total: 0 })
const visibleShops = computed(() => filters.mchId ? shops.value.filter((shop) => String(shop.mchId) === filters.mchId) : shops.value)

function statusText(value: unknown) {
  return statuses.find((item) => item.value === String(value))?.label || '-'
}

function money(value: unknown) {
  return `¥${Number(value || 0).toFixed(2)}`
}

function formatTime(value?: string) {
  return value ? String(value).replace('T', ' ').slice(0, 16) : '-'
}

function params() {
  return {
    mchId: filters.mchId || undefined,
    shopId: filters.shopId || undefined,
    orderNo: filters.orderNo || undefined,
    status: filters.status || undefined,
    createTimeStart: filters.dates?.[0] ? `${filters.dates[0]} 00:00:00` : undefined,
    createTimeEnd: filters.dates?.[1] ? `${filters.dates[1]} 23:59:59` : undefined,
  }
}

async function load(reset = false) {
  if (reset) page.current = 1
  loading.value = true
  try {
    const response = await queryPlatformOrders({ ...params(), current: page.current, size: page.size })
    records.value = response.data.records || []
    page.total = Number(response.data.total || 0)
  } catch (error) {
    ElMessage.error(getRequestErrorMessage(error) || '加载平台订单失败')
  } finally {
    loading.value = false
  }
}

function reset() {
  Object.assign(filters, { mchId: '', shopId: '', orderNo: '', status: '', dates: null })
  void load(true)
}

function changePage(value: { page: number; limit: number }) {
  page.current = value.page
  page.size = value.limit
  void load()
}

async function exportRows() {
  exportLoading.value = true
  try {
    await exportPlatformOrders(params())
    ElMessage.success('平台订单对账文件已生成')
  } finally {
    exportLoading.value = false
  }
}

onMounted(async () => {
  await Promise.all([
    queryMerchants({ current: 1, size: 500 }).then((response) => { merchants.value = response.data.records || [] }),
    queryShops({ current: 1, size: 500 }).then((response) => { shops.value = response.data.records || [] }),
    load(),
  ])
})
</script>

<style scoped>
.platform-order-note {
  display: flex;
  align-items: center;
  gap: 8px;
  color: #60736c;
  font-size: 13px;
}
</style>
