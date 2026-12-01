<template>
  <div class="mall-page distribution-product-page">
    <section class="mall-filter-panel">
      <el-form :inline="true" class="mall-query-form" @submit.prevent="loadRows(true)">
        <el-form-item label="商品">
          <el-input v-model="query.keyword" clearable placeholder="商品名称" @keyup.enter="loadRows(true)" />
        </el-form-item>
        <el-form-item class="mall-query-actions">
          <el-button @click="resetQuery">重置</el-button>
          <el-button type="primary" native-type="submit"><el-icon><Search /></el-icon>查询</el-button>
        </el-form-item>
      </el-form>
      <div class="distribution-rate-summary">
        <span>店铺默认：一级 <b>{{ config.level1Rate }}%</b> · 二级 <b>{{ config.level2Rate }}%</b></span>
        <span>商品范围：<b>{{ config.productScope === 1 ? '全部商品' : '指定商品' }}</b></span>
        <span class="distribution-rate-tip">商品留空表示继承店铺默认；显式填 0 表示该级不返佣。</span>
      </div>
    </section>

    <section class="mall-table-panel">
      <el-table v-loading="loading" :data="rows">
        <el-table-column label="商品" min-width="200">
          <template #default="{ row }">
            <div class="distribution-product-cell">
              <StorageImage :src="row.spuMainImage" :width="48" :height="48" :preview="false" class="distribution-product-image" />
              <div>
                <strong>{{ row.spuName }}</strong>
                <small>SPU {{ row.spuId }}</small>
              </div>
            </div>
          </template>
        </el-table-column>
        <el-table-column label="默认费率" width="120" align="center">
          <template #default="{ row }">
            <span class="distribution-default-rate">{{ row.defaultLevel1Rate }}% / {{ row.defaultLevel2Rate }}%</span>
          </template>
        </el-table-column>
        <el-table-column label="一级费率（%）" width="140">
          <template #default="{ row }">
            <el-input v-model="row.editLevel1" placeholder="继承默认" :disabled="!row.editEnabled" />
          </template>
        </el-table-column>
        <el-table-column label="二级费率（%）" width="140">
          <template #default="{ row }">
            <el-input v-model="row.editLevel2" placeholder="继承默认" :disabled="!row.editEnabled" />
          </template>
        </el-table-column>
        <el-table-column label="参与分销" width="100" align="center">
          <template #default="{ row }">
            <el-switch v-model="row.editEnabled" />
          </template>
        </el-table-column>
        <el-table-column label="操作" width="200" fixed="right" align="center">
          <template #default="{ row }">
            <div class="distribution-row-actions distribution-rate-actions">
              <el-button link type="primary" :loading="row.saving" @click="saveRow(row)">保存</el-button>
              <el-button v-if="row.hasOverride" link @click="resetRow(row)">恢复默认</el-button>
            </div>
          </template>
        </el-table-column>
      </el-table>
      <MallPagination
        v-model:page="query.current"
        v-model:limit="query.size"
        :total="total"
        @pagination="loadRows()"
      />
      <el-empty v-if="!loading && !rows.length" description="暂无商品" />
    </section>
  </div>
</template>

<script setup lang="ts">
import { onMounted, reactive, ref } from 'vue'
import { ElMessage } from 'element-plus'
import { Search } from '@element-plus/icons-vue'
import MallPagination from '@/components/mall/MallPagination.vue'
import StorageImage from '@/components/mall/StorageImage.vue'
import {
  deleteDistributionProductRate,
  getDistributionConfig,
  queryDistributionProductRates,
  saveDistributionProductRate,
  type DistributionConfig,
  type DistributionProductRate,
} from '@/api/mall/mchDistribution'
import { getCurrentShop } from '@/utils/shop'

defineOptions({ name: 'MchDistributionProductRates' })

type EditableRate = DistributionProductRate & {
  editLevel1: string
  editLevel2: string
  editEnabled: boolean
  saving: boolean
}

const loading = ref(false)
const rows = ref<EditableRate[]>([])
const total = ref(0)
const query = reactive({ current: 1, size: 10, keyword: '' })
const config = reactive<DistributionConfig>({
  shopId: '',
  isEnabled: false,
  levelCount: 1,
  level1Rate: 0,
  level2Rate: 0,
  productScope: 1,
  freezeDays: 7,
  minPayoutAmount: 0,
  applyAudit: true,
})

function currentShopId() {
  return getCurrentShop()?.id || ''
}

function toText(value: number | null | undefined) {
  return value === null || value === undefined ? '' : String(value)
}

function parseRate(value: string): number | null {
  const text = String(value ?? '').trim()
  if (!text) return null
  const number = Number(text)
  return Number.isFinite(number) ? number : null
}

async function loadConfig() {
  const shopId = currentShopId()
  if (!shopId) return
  const response = await getDistributionConfig(shopId)
  const data = response.data
  Object.assign(config, {
    ...data,
    level1Rate: Number(data.level1Rate || 0),
    level2Rate: Number(data.level2Rate || 0),
    productScope: Number(data.productScope || 1),
  })
}

async function loadRows(reset = false) {
  const shopId = currentShopId()
  if (!shopId) return
  if (reset) query.current = 1
  loading.value = true
  try {
    const response = await queryDistributionProductRates({ shopId, ...query })
    rows.value = (response.data.records || []).map((row: DistributionProductRate) => ({
      ...row,
      editLevel1: toText(row.level1Rate),
      editLevel2: toText(row.level2Rate),
      editEnabled: Boolean(row.isEnabled),
      saving: false,
    }))
    total.value = Number(response.data.total || 0)
  } finally {
    loading.value = false
  }
}

function resetQuery() {
  query.keyword = ''
  loadRows(true)
}

async function saveRow(row: EditableRate) {
  const shopId = currentShopId()
  if (!shopId) return
  const level1 = parseRate(row.editLevel1)
  const level2 = parseRate(row.editLevel2)
  if ((level1 !== null && (level1 < 0 || level1 > 100))
    || (level2 !== null && (level2 < 0 || level2 > 100))) {
    ElMessage.warning('佣金比例必须在0到100之间')
    return
  }
  const effective1 = level1 === null ? Number(config.level1Rate) : level1
  const effective2 = level2 === null ? Number(config.level2Rate) : level2
  if (effective1 + effective2 > 100) {
    ElMessage.warning('一级和二级佣金比例合计不能超过100%')
    return
  }
  row.saving = true
  try {
    await saveDistributionProductRate({
      shopId,
      spuId: row.spuId,
      level1Rate: level1,
      level2Rate: level2,
      isEnabled: row.editEnabled,
    })
    ElMessage.success('商品分销费率已保存')
    await loadRows()
  } finally {
    row.saving = false
  }
}

async function resetRow(row: EditableRate) {
  const shopId = currentShopId()
  if (!shopId) return
  await deleteDistributionProductRate(shopId, row.spuId)
  ElMessage.success('已恢复店铺默认费率')
  await loadRows()
}

onMounted(async () => {
  await loadConfig()
  await loadRows(true)
})
</script>

<style scoped>
.distribution-rate-summary {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 18px;
  margin-top: 12px;
  padding: 10px 12px;
  border-radius: 8px;
  background: #f4f8f6;
  color: #5f7168;
  font-size: 13px;
}
.distribution-rate-summary b { color: #22352f; }
.distribution-rate-tip { color: #8a9891; }
.distribution-product-cell { display: flex; align-items: center; gap: 12px; }
.distribution-product-cell > div { min-width: 0; }
.distribution-product-image {
  width: 48px;
  height: 48px;
  border-radius: 9px;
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
  font-size: 12px;
}
.distribution-product-cell strong {
  display: block;
  overflow: hidden;
  color: #22352f;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.distribution-product-cell small { color: #93a099; font-size: 11px; }
.distribution-default-rate { color: #6f7f77; font-size: 12px; }
.distribution-product-page .distribution-row-actions.distribution-rate-actions {
  flex-wrap: nowrap;
  justify-content: center;
}
.distribution-product-page .distribution-row-actions .el-button {
  flex: none;
}
</style>
