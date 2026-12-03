<template>
  <div class="mall-page">
    <section class="mall-filter-panel legal-toolbar">
      <div>
        <h3>协议与隐私文档</h3>
        <p>平台维护文档版本；发布后 App 读取生效版本，下线后不再返回给用户。</p>
      </div>
      <el-button v-if="canEdit" type="primary" @click="openCreate">新增文档</el-button>
    </section>

    <section class="mall-table-panel">
      <el-table v-loading="loading" :data="rows" row-key="id">
        <el-table-column label="类型" width="130">
          <template #default="{ row }">{{ typeName(row.docType) }}</template>
        </el-table-column>
        <el-table-column prop="title" label="标题" min-width="220" />
        <el-table-column prop="versionNo" label="版本" width="120" />
        <el-table-column label="状态" width="110">
          <template #default="{ row }">
            <el-tag :type="statusTag(row.status)">{{ statusName(row.status) }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column label="生效时间" width="180">
          <template #default="{ row }">{{ row.effectiveTime || '-' }}</template>
        </el-table-column>
        <el-table-column label="更新时间" width="180">
          <template #default="{ row }">{{ row.updateTime || '-' }}</template>
        </el-table-column>
        <el-table-column label="操作" width="280" fixed="right">
          <template #default="{ row }">
            <el-button v-if="canEdit" link type="primary" @click="openEdit(row)">编辑</el-button>
            <el-button v-if="canPublish && row.status !== 'PUBLISHED'" link type="success" @click="publish(row)">发布</el-button>
            <el-button v-if="canPublish && row.status === 'PUBLISHED'" link type="warning" @click="offline(row)">下线</el-button>
            <el-button v-if="canDelete" link type="danger" :disabled="row.status === 'PUBLISHED'" @click="remove(row)">删除</el-button>
          </template>
        </el-table-column>
      </el-table>
      <el-empty v-if="!loading && !rows.length" description="暂无协议文档" />
    </section>

    <el-dialog v-model="dialogVisible" :title="form.id ? '编辑文档' : '新增文档'" width="900px">
      <el-form label-width="90px">
        <el-form-item label="文档类型">
          <el-select v-model="form.docType" style="width: 240px">
            <el-option label="服务协议" value="SERVICE_AGREEMENT" />
            <el-option label="隐私政策" value="PRIVACY_POLICY" />
            <el-option label="关于我们" value="ABOUT" />
          </el-select>
        </el-form-item>
        <el-form-item label="标题"><el-input v-model="form.title" maxlength="128" /></el-form-item>
        <el-form-item label="版本号"><el-input v-model="form.versionNo" maxlength="32" placeholder="如 2026.12" /></el-form-item>
        <el-form-item label="生效时间">
          <el-date-picker
            v-model="form.effectiveTime"
            type="datetime"
            value-format="YYYY-MM-DDTHH:mm:ss"
            placeholder="留空则在发布时立即生效"
            style="width: 260px"
          />
        </el-form-item>
        <el-form-item label="正文">
          <RichTextEditor v-model="form.content" :height="420" upload-scope="platform" placeholder="请输入协议正文" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="dialogVisible = false">取消</el-button>
        <el-button type="primary" :loading="saving" @click="save">保存草稿</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import RichTextEditor from '@/components/mall/RichTextEditor.vue'
import { useAuthStore } from '@/stores/auth'
import {
  deleteLegalDocument,
  listLegalDocuments,
  offlineLegalDocument,
  publishLegalDocument,
  saveLegalDocument,
  type LegalDocument
} from '@/api/mall/legal'

const rows = ref<LegalDocument[]>([])
const loading = ref(false)
const saving = ref(false)
const dialogVisible = ref(false)
const authStore = useAuthStore()
const canEdit = computed(() => authStore.hasPermission('mall:legal:edit'))
const canPublish = computed(() => authStore.hasPermission('mall:legal:publish'))
const canDelete = computed(() => authStore.hasPermission('mall:legal:delete'))
const form = reactive({
  id: '',
  docType: 'SERVICE_AGREEMENT',
  title: '',
  versionNo: '',
  effectiveTime: '',
  content: ''
})

const typeNames: Record<string, string> = {
  SERVICE_AGREEMENT: '服务协议',
  PRIVACY_POLICY: '隐私政策',
  ABOUT: '关于我们'
}
const statusNames: Record<string, string> = {
  DRAFT: '草稿',
  PUBLISHED: '已发布',
  OFFLINE: '已下线'
}

function typeName(type: string) {
  return typeNames[type] || type
}

function statusName(status: string) {
  return statusNames[status] || status
}

function statusTag(status: string) {
  if (status === 'PUBLISHED') return 'success'
  if (status === 'OFFLINE') return 'info'
  return 'warning'
}

async function load() {
  loading.value = true
  try {
    const response = await listLegalDocuments()
    rows.value = response.data || []
  } finally {
    loading.value = false
  }
}

function resetForm() {
  form.id = ''
  form.docType = 'SERVICE_AGREEMENT'
  form.title = ''
  form.versionNo = ''
  form.effectiveTime = ''
  form.content = ''
}

function openCreate() {
  resetForm()
  dialogVisible.value = true
}

function openEdit(row: LegalDocument) {
  form.id = row.id
  form.docType = row.docType
  form.title = row.title
  form.versionNo = row.versionNo
  form.effectiveTime = row.effectiveTime || ''
  form.content = row.content
  dialogVisible.value = true
}

async function save() {
  if (!form.title.trim() || !form.versionNo.trim() || !form.content.trim()) {
    ElMessage.warning('请填写标题、版本号和正文')
    return
  }
  saving.value = true
  try {
    await saveLegalDocument({
      id: form.id || undefined,
      docType: form.docType,
      title: form.title.trim(),
      versionNo: form.versionNo.trim(),
      effectiveTime: form.effectiveTime || undefined,
      content: form.content
    })
    ElMessage.success('保存成功')
    dialogVisible.value = false
    await load()
  } finally {
    saving.value = false
  }
}

async function publish(row: LegalDocument) {
  await publishLegalDocument(row.id)
  ElMessage.success('已发布')
  await load()
}

async function offline(row: LegalDocument) {
  await ElMessageBox.confirm(`确定下线“${row.title} ${row.versionNo}”？`, '下线确认', { type: 'warning' })
  await offlineLegalDocument(row.id)
  ElMessage.success('已下线')
  await load()
}

async function remove(row: LegalDocument) {
  await ElMessageBox.confirm(`确定删除“${row.title} ${row.versionNo}”？`, '删除确认', { type: 'warning' })
  await deleteLegalDocument(row.id)
  ElMessage.success('已删除')
  await load()
}

onMounted(load)
</script>

<style scoped>
.legal-toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
}
.legal-toolbar h3 {
  margin: 0 0 6px;
}
.legal-toolbar p {
  margin: 0;
  color: var(--el-text-color-secondary);
  font-size: 13px;
}
</style>