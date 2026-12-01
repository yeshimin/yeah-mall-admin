<template>
  <div class="mall-page inventory-ledger-page">
    <section class="mall-filter-panel">
      <el-form :inline="true" class="mall-query-form" @submit.prevent="handleSearch">
        <el-form-item label="SKU ID">
          <el-input v-model="filters.skuId" placeholder="请输入 SKU ID" clearable />
        </el-form-item>
        <el-form-item label="业务类型">
          <el-select v-model="filters.type" placeholder="全部类型" clearable style="width: 170px">
            <el-option v-for="option in BIZ_TYPES" :key="option.value" :label="option.label" :value="option.value" />
          </el-select>
        </el-form-item>
        <el-form-item label="关联单号">
          <el-input v-model="filters.bizNo" placeholder="订单号 / 调整单号" clearable />
        </el-form-item>
        <el-form-item label="商品 / SKU">
          <el-input v-model="filters.keyword" placeholder="名称或规格编码" clearable />
        </el-form-item>
        <el-form-item class="mall-query-actions">
          <el-button @click="handleReset">重置</el-button>
          <el-button type="primary" native-type="submit"><el-icon><Search /></el-icon>查询</el-button>
        </el-form-item>
      </el-form>
    </section>

    <section class="ledger-metrics">
      <article><span>当前页流水</span><b>{{ rows.length }}</b><small>共 {{ total }} 条记录</small></article>
      <article><span>可售增加</span><b class="positive">{{ pageIncrease }}</b><small>当前页汇总</small></article>
      <article><span>可售减少</span><b class="negative">{{ pageDecrease }}</b><small>当前页汇总</small></article>
      <article><span>可售净变化</span><b :class="pageNet >= 0 ? 'positive' : 'negative'">{{ signed(pageNet) }}</b><small>当前页汇总</small></article>
    </section>

    <section class="mall-table-panel">
      <div class="ledger-panel-head">
        <div><h3>库存变更流水</h3><p>流水只追加、不可修改；同一业务事件通过幂等键防止重复记账。</p></div>
      </div>
      <el-table v-loading="loading" :data="rows" row-key="id">
        <el-table-column prop="createTime" label="变更时间" width="176" />
        <el-table-column label="业务类型" width="130">
          <template #default="{ row }"><el-tag :type="bizTag(row.bizType)">{{ bizText(row.bizType) }}</el-tag></template>
        </el-table-column>
        <el-table-column prop="bizNo" label="关联单号" min-width="190" show-overflow-tooltip />
        <el-table-column label="商品 / SKU" min-width="210">
          <template #default="{ row }">
            <div class="product-name"><strong>{{ row.spuName || '-' }}</strong><small>{{ row.skuName || row.specCode || `SKU ${row.skuId}` }}</small></div>
          </template>
        </el-table-column>
        <el-table-column label="库存池" width="100"><template #default="{ row }">{{ poolText(row.poolType) }}</template></el-table-column>
        <el-table-column label="账面变化" width="100" align="right"><template #default="{ row }"><span :class="row.delta > 0 ? 'positive' : row.delta < 0 ? 'negative' : ''">{{ signed(row.delta) }}</span></template></el-table-column>
        <el-table-column label="可售变化" width="100" align="right"><template #default="{ row }"><span :class="row.availableDelta > 0 ? 'positive' : row.availableDelta < 0 ? 'negative' : ''">{{ signed(row.availableDelta) }}</span></template></el-table-column>
        <el-table-column label="锁定变化" width="100" align="right"><template #default="{ row }"><span :class="row.lockedDelta > 0 ? 'positive' : row.lockedDelta < 0 ? 'negative' : ''">{{ signed(row.lockedDelta) }}</span></template></el-table-column>
        <el-table-column label="操作人" width="120"><template #default="{ row }">{{ row.operatorName || operatorText(row.operatorType) }}</template></el-table-column>
        <el-table-column label="操作" width="80" fixed="right"><template #default="{ row }"><el-button link type="primary" @click="openDetail(row)">详情</el-button></template></el-table-column>
      </el-table>
      <el-empty v-if="!loading && !rows.length" description="暂无库存流水" />
      <MallPagination :total="total" :page="page" :limit="limit" @pagination="loadRows" />
    </section>

    <el-drawer v-model="detailVisible" title="库存流水详情" size="440px">
      <el-descriptions v-if="detail" :column="1" border>
        <el-descriptions-item label="流水ID">{{ detail.id }}</el-descriptions-item>
        <el-descriptions-item label="业务类型">{{ bizText(detail.bizType) }}</el-descriptions-item>
        <el-descriptions-item label="关联单号">{{ detail.bizNo || '-' }}</el-descriptions-item>
        <el-descriptions-item label="库存池">{{ poolText(detail.poolType) }}</el-descriptions-item>
        <el-descriptions-item label="商品">{{ detail.spuName || '-' }}</el-descriptions-item>
        <el-descriptions-item label="SKU">{{ detail.skuName || detail.specCode || detail.skuId }}</el-descriptions-item>
        <el-descriptions-item label="账面变化">{{ detail.physicalBefore }} → {{ detail.physicalAfter }}（{{ signed(detail.delta) }}）</el-descriptions-item>
        <el-descriptions-item label="可售变化">{{ detail.availableBefore }} → {{ detail.availableAfter }}（{{ signed(detail.availableDelta) }}）</el-descriptions-item>
        <el-descriptions-item label="锁定变化">{{ detail.lockedBefore }} → {{ detail.lockedAfter }}（{{ signed(detail.lockedDelta) }}）</el-descriptions-item>
        <el-descriptions-item label="操作主体">{{ operatorText(detail.operatorType) }}</el-descriptions-item>
        <el-descriptions-item label="操作人">{{ detail.operatorName || '-' }}</el-descriptions-item>
        <el-descriptions-item label="备注">{{ detail.remark || '-' }}</el-descriptions-item>
        <el-descriptions-item label="变更时间">{{ detail.createTime || '-' }}</el-descriptions-item>
      </el-descriptions>
    </el-drawer>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, reactive, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import { Search } from '@element-plus/icons-vue'
import { ElMessage } from 'element-plus'
import MallPagination from '@/components/mall/MallPagination.vue'
import { getInventoryLedgerDetail, queryInventoryLedger, type InventoryLedgerRow } from '@/api/mall/inventory'
import { getCurrentShop } from '@/utils/shop'

defineOptions({ name: 'MerchantInventoryLedgerPage' })

const route = useRoute()
const BIZ_TYPES = [
  { value: '', label: '全部类型' },
  { value: 'ORDER_RESERVE', label: '订单占用' },
  { value: 'ORDER_SHIP', label: '订单发货' },
  { value: 'ORDER_CANCEL', label: '取消释放' },
  { value: 'REFUND_RESTOCK', label: '退款回补' },
  { value: 'PURCHASE_IN', label: '采购入库' },
  { value: 'OTHER_IN', label: '其他入库' },
  { value: 'DAMAGE_OUT', label: '报损出库' },
  { value: 'OTHER_OUT', label: '其他出库' },
  { value: 'STOCKTAKE', label: '盘点调整' },
  { value: 'SKU_EDIT', label: 'SKU 编辑' },
]
const filters = reactive({ skuId: '', type: '', bizNo: '', keyword: '' })
const rows = ref<InventoryLedgerRow[]>([])
const total = ref(0)
const page = ref(1)
const limit = ref(20)
const loading = ref(false)
const detailVisible = ref(false)
const detail = ref<InventoryLedgerRow | null>(null)
const shopId = ref('')
const pageIncrease = computed(() => rows.value.reduce((sum, row) => sum + Math.max(0, Number(row.availableDelta) || 0), 0))
const pageDecrease = computed(() => rows.value.reduce((sum, row) => sum + Math.max(0, -(Number(row.availableDelta) || 0)), 0))
const pageNet = computed(() => pageIncrease.value - pageDecrease.value)

function signed(value: number) { return Number(value) > 0 ? `+${value}` : String(value) }
function bizText(value?: string) { return BIZ_TYPES.find((item) => item.value === value)?.label || value || '-' }
function bizTag(value: string): 'success' | 'warning' | 'danger' | 'info' {
  if (['PURCHASE_IN', 'OTHER_IN', 'REFUND_RESTOCK', 'ORDER_CANCEL'].includes(value)) return 'success'
  if (['DAMAGE_OUT', 'OTHER_OUT'].includes(value)) return 'danger'
  if (['STOCKTAKE', 'SKU_EDIT', 'MANUAL_ADJUST'].includes(value)) return 'warning'
  return 'info'
}
function poolText(value?: string) { return ({ SOURCE: '源商品', SECKILL: '秒杀', GROUP_BUY: '拼团', POINTS: '积分' } as Record<string, string>)[value || ''] || value || '-' }
function operatorText(value?: string) { return ({ SYSTEM: '系统', MERCHANT: '商家', PLATFORM: '平台' } as Record<string, string>)[value || ''] || value || '-' }

async function loadRows() {
  if (!shopId.value) return
  loading.value = true
  try {
    const response = await queryInventoryLedger({ shopId: shopId.value, page: page.value, limit: limit.value, ...filters })
    rows.value = response.data.records || []
    total.value = Number(response.data.total) || 0
  } finally {
    loading.value = false
  }
}
function handleSearch() { page.value = 1; void loadRows() }
function handleReset() { Object.assign(filters, { skuId: '', type: '', bizNo: '', keyword: '' }); handleSearch() }
async function openDetail(row: InventoryLedgerRow) {
  try {
    const response = await getInventoryLedgerDetail(shopId.value, row.id)
    detail.value = response.data
    detailVisible.value = true
  } catch {
    ElMessage.error('读取库存流水详情失败')
  }
}
function applyRouteQuery() {
  filters.skuId = String(route.query.skuId || '')
  filters.keyword = String(route.query.keyword || '')
  handleSearch()
}

onMounted(() => {
  shopId.value = getCurrentShop()?.id || ''
  applyRouteQuery()
})
watch(() => [route.query.skuId, route.query.keyword], applyRouteQuery)
</script>

<style scoped>
.ledger-metrics { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 12px; margin: 14px 0; }
.ledger-metrics article { display: flex; flex-direction: column; gap: 6px; padding: 16px; border: 1px solid #e3e9e5; border-radius: 10px; background: #fff; }
.ledger-metrics span, .ledger-metrics small { color: #7c8b83; font-size: 12px; }
.ledger-metrics b { color: #17302a; font-size: 22px; }
.positive { color: #15803d !important; }
.negative { color: #dc2626 !important; }
.ledger-panel-head { padding: 4px 4px 14px; }
.ledger-panel-head h3 { margin: 0; color: #17302a; font-size: 16px; }
.ledger-panel-head p { margin: 4px 0 0; color: #829089; font-size: 12px; }
.product-name strong, .product-name small { display: block; }
.product-name small { margin-top: 4px; color: #8a9891; font-size: 12px; }
@media (max-width: 900px) { .ledger-metrics { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
</style>
