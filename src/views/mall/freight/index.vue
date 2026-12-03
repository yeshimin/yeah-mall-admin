<template>
  <div class="mall-page">
    <section class="mall-filter-panel freight-toolbar">
      <div>
        <h3>运费模板</h3>
        <p>同一个店铺订单按模板合并，不同模板取最高运费；不选模板的 SPU 继承店铺默认模板。</p>
      </div>
      <el-button type="primary" :disabled="!shopId" @click="openCreate">新增模板</el-button>
    </section>

    <section class="mall-table-panel">
      <el-table v-loading="loading" :data="templates" row-key="id">
        <el-table-column prop="name" label="模板名称" min-width="180" />
        <el-table-column label="默认运费" width="120">
          <template #default="{ row }">¥{{ money(row.defaultFee) }}</template>
        </el-table-column>
        <el-table-column label="满额免邮" width="120">
          <template #default="{ row }">{{ Number(row.freeThreshold) > 0 ? `满 ¥${money(row.freeThreshold)}` : '不设门槛' }}</template>
        </el-table-column>
        <el-table-column label="省份覆盖" width="100">
          <template #default="{ row }">{{ row.regions?.length || 0 }} 个</template>
        </el-table-column>
        <el-table-column label="状态" width="120">
          <template #default="{ row }">
            <el-tag v-if="row.isDefault" type="success">默认</el-tag>
            <el-tag v-else-if="!row.isEnabled" type="info">停用</el-tag>
            <el-tag v-else>启用</el-tag>
          </template>
        </el-table-column>
        <el-table-column label="操作" width="260" fixed="right">
          <template #default="{ row }">
            <el-button link type="primary" @click="openEdit(row)">编辑</el-button>
            <el-button v-if="!row.isDefault" link @click="setDefault(row)">设为默认</el-button>
            <el-button link type="danger" @click="remove(row)">删除</el-button>
          </template>
        </el-table-column>
      </el-table>
      <el-empty v-if="!loading && !templates.length" description="暂无运费模板" />
    </section>

    <el-dialog v-model="dialogVisible" :title="form.id ? '编辑运费模板' : '新增运费模板'" width="760px">
      <el-form label-width="100px">
        <el-form-item label="模板名称"><el-input v-model="form.name" maxlength="64" /></el-form-item>
        <el-form-item label="默认运费"><el-input-number v-model="form.defaultFee" :min="0" :precision="2" :step="1" /></el-form-item>
        <el-form-item label="满额免邮"><el-input-number v-model="form.freeThreshold" :min="0" :precision="2" :step="10" /><span class="form-tip">0 表示不设门槛</span></el-form-item>
        <el-form-item label="启用"><el-switch v-model="form.isEnabled" /></el-form-item>
        <el-form-item label="默认模板"><el-switch v-model="form.isDefault" /></el-form-item>
        <el-form-item label="省份覆盖">
          <div class="region-editor">
            <div v-for="(region, index) in form.regions" :key="index" class="region-row">
              <el-input v-model="region.provinceCode" placeholder="省份编码" />
              <el-input v-model="region.provinceName" placeholder="省份名称" />
              <el-input-number v-model="region.fee" :min="0" :precision="2" placeholder="运费" />
              <el-input-number v-model="region.freeThreshold" :min="0" :precision="2" placeholder="免邮门槛" />
              <el-button link type="danger" @click="form.regions.splice(index, 1)">删除</el-button>
            </div>
            <el-button link type="primary" @click="addRegion">添加省份</el-button>
          </div>
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="dialogVisible = false">取消</el-button>
        <el-button type="primary" :loading="saving" @click="save">保存</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import { onMounted, reactive, ref } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { getCurrentShop } from '@/utils/shop'
import {
  deleteFreightTemplate,
  queryFreightTemplates,
  saveFreightTemplate,
  setDefaultFreightTemplate,
  type FreightRegion,
  type FreightTemplate
} from '@/api/mall/freight'

const shopId = ref('')
const loading = ref(false)
const saving = ref(false)
const templates = ref<FreightTemplate[]>([])
const dialogVisible = ref(false)
const form = reactive({
  id: '',
  name: '',
  defaultFee: 0,
  freeThreshold: 0,
  isDefault: false,
  isEnabled: true,
  regions: [] as FreightRegion[]
})

function money(value: number | string | undefined) {
  return Number(value || 0).toFixed(2)
}

async function load() {
  if (!shopId.value) {
    templates.value = []
    return
  }
  loading.value = true
  try {
    const response = await queryFreightTemplates(shopId.value)
    templates.value = response.data || []
  } finally {
    loading.value = false
  }
}

function resetForm() {
  form.id = ''
  form.name = ''
  form.defaultFee = 0
  form.freeThreshold = 0
  form.isDefault = templates.value.length === 0
  form.isEnabled = true
  form.regions = []
}

function openCreate() {
  resetForm()
  dialogVisible.value = true
}

function openEdit(row: FreightTemplate) {
  form.id = row.id
  form.name = row.name
  form.defaultFee = Number(row.defaultFee || 0)
  form.freeThreshold = Number(row.freeThreshold || 0)
  form.isDefault = Boolean(row.isDefault)
  form.isEnabled = Boolean(row.isEnabled)
  form.regions = (row.regions || []).map((region) => ({
    provinceCode: region.provinceCode,
    provinceName: region.provinceName,
    fee: Number(region.fee || 0),
    freeThreshold: region.freeThreshold == null ? undefined : Number(region.freeThreshold)
  }))
  dialogVisible.value = true
}

function addRegion() {
  form.regions.push({ provinceCode: '', provinceName: '', fee: 0 })
}

async function save() {
  if (!form.name.trim()) {
    ElMessage.warning('请填写模板名称')
    return
  }
  saving.value = true
  try {
    await saveFreightTemplate({
      id: form.id || undefined,
      shopId: shopId.value,
      name: form.name.trim(),
      defaultFee: form.defaultFee,
      freeThreshold: form.freeThreshold,
      isDefault: form.isDefault,
      isEnabled: form.isEnabled,
      regions: form.regions.filter((region) => region.provinceCode.trim())
    })
    ElMessage.success('保存成功')
    dialogVisible.value = false
    await load()
  } finally {
    saving.value = false
  }
}

async function setDefault(row: FreightTemplate) {
  await setDefaultFreightTemplate(shopId.value, row.id)
  ElMessage.success('已设为默认模板')
  await load()
}

async function remove(row: FreightTemplate) {
  await ElMessageBox.confirm(`确定删除运费模板“${row.name}”？`, '删除确认', { type: 'warning' })
  await deleteFreightTemplate(shopId.value, row.id)
  ElMessage.success('已删除')
  await load()
}

onMounted(() => {
  shopId.value = getCurrentShop()?.id || ''
  void load()
})
</script>

<style scoped>
.freight-toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
}
.freight-toolbar h3 {
  margin: 0 0 6px;
}
.freight-toolbar p {
  margin: 0;
  color: var(--el-text-color-secondary);
  font-size: 13px;
}
.region-editor {
  width: 100%;
}
.region-row {
  display: grid;
  grid-template-columns: 1fr 1fr 1fr 1fr auto;
  gap: 8px;
  align-items: center;
  margin-bottom: 8px;
}
.form-tip {
  margin-left: 10px;
  color: var(--el-text-color-secondary);
  font-size: 12px;
}
</style>