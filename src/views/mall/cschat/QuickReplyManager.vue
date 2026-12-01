<template>
  <el-dialog
    v-model="dialogVisible"
    class="cs-quick-reply-dialog"
    width="820px"
    destroy-on-close
    :close-on-click-modal="!submitting"
    :close-on-press-escape="!submitting"
    :show-close="!submitting"
    @closed="handleClosed"
  >
    <template #header>
      <div class="cs-qr-dialog-head">
        <span>QUICK REPLY</span>
        <h2>快捷回复管理</h2>
      </div>
    </template>

    <div class="cs-qr-toolbar">
      <span>排序数值越小越靠前；停用后不会出现在聊天快捷回复中。</span>
      <el-button type="primary" icon="Plus" @click="openForm()">新增快捷回复</el-button>
    </div>

    <el-table v-loading="loading" :data="orderedReplies" row-key="id" max-height="460">
      <el-table-column label="回复内容" min-width="360" show-overflow-tooltip>
        <template #default="{ row }">
          <span class="cs-qr-content" :title="row.content">{{ row.content }}</span>
        </template>
      </el-table-column>
      <el-table-column label="排序" width="150" align="center">
        <template #default="{ row }">
          <div class="cs-qr-sort">
            <button
              type="button"
              aria-label="上移"
              :disabled="movingId !== null || isFirst(row)"
              @click="moveReply(row, -1)"
            >
              <el-icon><ArrowUp /></el-icon>
            </button>
            <b>{{ row.sort }}</b>
            <button
              type="button"
              aria-label="下移"
              :disabled="movingId !== null || isLast(row)"
              @click="moveReply(row, 1)"
            >
              <el-icon><ArrowDown /></el-icon>
            </button>
          </div>
        </template>
      </el-table-column>
      <el-table-column label="状态" width="120" align="center">
        <template #default="{ row }">
          <div class="cs-qr-status">
            <el-switch
              :model-value="Number(row.status) === 1"
              :disabled="updatingStatusId === String(row.id)"
              @change="(value: boolean) => changeStatus(row, value)"
            />
            <span>{{ Number(row.status) === 1 ? '启用' : '停用' }}</span>
          </div>
        </template>
      </el-table-column>
      <el-table-column label="操作" width="150" align="center" fixed="right">
        <template #default="{ row }">
          <div class="table-row-actions">
            <el-button link type="primary" @click="openForm(row)">编辑</el-button>
            <el-button link type="danger" @click="removeReply(row)">删除</el-button>
          </div>
        </template>
      </el-table-column>
      <template #empty>
        <div class="cs-qr-empty">
          <el-icon :size="28"><ChatDotRound /></el-icon>
          <b>暂无快捷回复</b>
          <span>点击「新增快捷回复」创建常用话术</span>
        </div>
      </template>
    </el-table>

    <template #footer>
      <el-button :disabled="submitting" @click="dialogVisible = false">关闭</el-button>
    </template>
  </el-dialog>

  <el-dialog
    v-model="formVisible"
    class="cs-quick-reply-form-dialog"
    width="520px"
    append-to-body
    destroy-on-close
    :close-on-click-modal="!submitting"
    :close-on-press-escape="!submitting"
    :show-close="!submitting"
    @closed="resetForm"
  >
    <template #header>
      <div class="cs-qr-dialog-head">
        <span>{{ form.id ? 'EDIT' : 'CREATE' }}</span>
        <h2>{{ form.id ? '编辑快捷回复' : '新增快捷回复' }}</h2>
      </div>
    </template>

    <el-form ref="formRef" :model="form" :rules="rules" label-position="top">
      <el-form-item label="回复内容" prop="content">
        <el-input
          v-model="form.content"
          type="textarea"
          :rows="5"
          maxlength="500"
          show-word-limit
          placeholder="请输入常用回复内容"
        />
        <div class="cs-qr-form-tip">聊天发送内容上限为 255 字，超过 255 字的话术仅可保存，无法在聊天中直接发送。</div>
      </el-form-item>
      <div class="cs-qr-form-grid">
        <el-form-item label="排序" prop="sort">
          <el-input-number v-model="form.sort" :min="0" :max="999999" controls-position="right" />
          <div class="cs-qr-form-tip">数值越小越靠前</div>
        </el-form-item>
        <el-form-item label="状态">
          <div class="cs-qr-form-status">
            <el-switch v-model="form.status" :active-value="1" :inactive-value="0" />
            <span>{{ form.status === 1 ? '启用' : '停用' }}</span>
          </div>
        </el-form-item>
      </div>
    </el-form>

    <template #footer>
      <el-button :disabled="submitting" @click="formVisible = false">取消</el-button>
      <el-button type="primary" :loading="submitting" @click="submitForm">保存</el-button>
    </template>
  </el-dialog>
</template>

<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue'
import type { FormInstance, FormRules } from 'element-plus'
import { ElMessage, ElMessageBox } from 'element-plus'
import { ArrowDown, ArrowUp, ChatDotRound, Plus } from '@element-plus/icons-vue'
import {
  deleteQuickReplies,
  queryQuickReplyList,
  saveQuickReply,
  updateQuickReply,
} from '@/api/mall/cschat'
import { getCurrentShop } from '@/utils/shop'
import { getRequestErrorMessage } from '@/utils/error'

interface QuickReplyRecord {
  id: string | number
  shopId?: string | number
  content: string
  sort: number
  status: number
}

const props = defineProps<{ visible: boolean }>()
const emit = defineEmits<{
  'update:visible': [value: boolean]
  changed: []
}>()

const dialogVisible = computed({
  get: () => props.visible,
  set: (value) => emit('update:visible', value),
})

const loading = ref(false)
const submitting = ref(false)
const movingId = ref<string | null>(null)
const updatingStatusId = ref<string | null>(null)
const replies = ref<QuickReplyRecord[]>([])
const formVisible = ref(false)
const formRef = ref<FormInstance>()
const form = reactive<QuickReplyRecord>(createEmptyForm())

const orderedReplies = computed(() =>
  [...replies.value].sort((a, b) => {
    const sortDiff = Number(a.sort || 0) - Number(b.sort || 0)
    if (sortDiff !== 0) return sortDiff
    return String(b.id).localeCompare(String(a.id))
  }),
)

const rules: FormRules = {
  content: [
    { required: true, message: '请输入回复内容', trigger: 'blur' },
    { max: 500, message: '回复内容不能超过500个字符', trigger: 'blur' },
  ],
  sort: [{ required: true, message: '请输入排序', trigger: 'change' }],
}

function createEmptyForm(): QuickReplyRecord {
  return { id: '', content: '', sort: 0, status: 1 }
}

function resetForm() {
  Object.assign(form, createEmptyForm())
  formRef.value?.clearValidate()
}

function handleClosed() {
  if (!submitting.value) resetForm()
}

watch(
  () => props.visible,
  (visible) => {
    if (visible) void loadReplies()
  },
)

async function loadReplies() {
  const shopId = getCurrentShop()?.id
  if (!shopId) {
    ElMessage.warning('请先选择店铺')
    return
  }

  loading.value = true
  try {
    const response = await queryQuickReplyList()
    replies.value = response.code === 0 && Array.isArray(response.data) ? response.data : []
  } catch (error) {
    console.error('获取快捷回复失败:', error)
    replies.value = []
  } finally {
    loading.value = false
  }
}

function isFirst(row: QuickReplyRecord) {
  return orderedReplies.value[0]?.id === row.id
}

function isLast(row: QuickReplyRecord) {
  return orderedReplies.value[orderedReplies.value.length - 1]?.id === row.id
}

function openForm(row?: QuickReplyRecord) {
  resetForm()
  if (row) {
    Object.assign(form, {
      id: row.id,
      shopId: row.shopId,
      content: row.content,
      sort: Number(row.sort || 0),
      status: Number(row.status) === 1 ? 1 : 0,
    })
  } else {
    form.sort = orderedReplies.value.length
      ? Math.max(...orderedReplies.value.map((item) => Number(item.sort || 0))) + 10
      : 0
  }
  formVisible.value = true
}

function buildPayload(row: QuickReplyRecord) {
  const shopId = getCurrentShop()?.id
  if (!shopId) throw new Error('请先选择店铺')
  return {
    id: row.id || undefined,
    shopId,
    content: String(row.content || '').trim(),
    sort: Number(row.sort || 0),
    status: Number(row.status) === 1 ? 1 : 0,
  }
}

async function submitForm() {
  if (!formRef.value || submitting.value) return
  const valid = await formRef.value.validate().catch(() => false)
  if (!valid) return

  submitting.value = true
  try {
    const payload = buildPayload(form)
    if (payload.id) {
      await updateQuickReply({ ...payload, id: payload.id })
    } else {
      await saveQuickReply(payload)
    }
    ElMessage.success('快捷回复已保存')
    formVisible.value = false
    emit('changed')
    await loadReplies()
  } catch (error) {
    ElMessage.error(getRequestErrorMessage(error) || '保存快捷回复失败')
  } finally {
    submitting.value = false
  }
}

async function changeStatus(row: QuickReplyRecord, enabled: boolean | number | string) {
  if (updatingStatusId.value) return
  const originalStatus = Number(row.status) === 1 ? 1 : 0
  updatingStatusId.value = String(row.id)
  try {
    const updated = await updateQuickReply({
      ...buildPayload(row),
      id: row.id,
      status: enabled ? 1 : 0,
    })
    if (updated.code === 0 && updated.data) {
      Object.assign(row, updated.data)
    } else {
      row.status = originalStatus
    }
    emit('changed')
  } catch (error) {
    row.status = originalStatus
    ElMessage.error(getRequestErrorMessage(error) || '更新快捷回复状态失败')
  } finally {
    updatingStatusId.value = null
  }
}

async function moveReply(row: QuickReplyRecord, direction: -1 | 1) {
  if (movingId.value) return
  const rows = [...orderedReplies.value]
  const currentIndex = rows.findIndex((item) => String(item.id) === String(row.id))
  const targetIndex = currentIndex + direction
  if (currentIndex < 0 || targetIndex < 0 || targetIndex >= rows.length) return

  const [moved] = rows.splice(currentIndex, 1)
  if (!moved) return
  rows.splice(targetIndex, 0, moved)
  movingId.value = String(row.id)
  try {
    const updates = rows.map((item, index) => {
      const nextSort = (index + 1) * 10
      if (Number(item.sort || 0) === nextSort) return null
      return updateQuickReply({
        ...buildPayload(item),
        id: item.id,
        sort: nextSort,
      }).then((response) => {
        if (response.code === 0 && response.data) Object.assign(item, response.data)
      })
    }).filter(Boolean)
    await Promise.all(updates)
    replies.value = [...rows]
    emit('changed')
  } catch (error) {
    ElMessage.error(getRequestErrorMessage(error) || '调整快捷回复排序失败')
    await loadReplies()
  } finally {
    movingId.value = null
  }
}

async function removeReply(row: QuickReplyRecord) {
  try {
    await ElMessageBox.confirm(`确定删除快捷回复「${row.content.length > 20 ? `${row.content.slice(0, 20)}…` : row.content}」吗？`, '删除确认', {
      type: 'warning',
      confirmButtonText: '删除',
      cancelButtonText: '取消',
    })
  } catch {
    return
  }

  try {
    await deleteQuickReplies([row.id])
    ElMessage.success('快捷回复已删除')
    emit('changed')
    await loadReplies()
  } catch (error) {
    ElMessage.error(getRequestErrorMessage(error) || '删除快捷回复失败')
  }
}
</script>

<style scoped>
.cs-quick-reply-dialog,
.cs-quick-reply-form-dialog {
  --qr-ink: var(--ym-ink);
  --qr-muted: var(--ym-muted);
  --qr-line: var(--ym-line);
  --qr-brand: var(--ym-brand);
}

.cs-qr-dialog-head {
  display: flex;
  flex-direction: column;
  gap: 5px;
}

.cs-qr-dialog-head > span {
  color: var(--qr-brand);
  font-family: var(--ym-font-mono);
  font-size: 10px;
  font-weight: 700;
  letter-spacing: .12em;
}

.cs-qr-dialog-head h2 {
  margin: 0;
  color: var(--qr-ink);
  font-size: 19px;
  font-weight: 700;
}

.cs-qr-toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  margin-bottom: 14px;
}

.cs-qr-toolbar > span {
  color: var(--qr-muted);
  font-size: 12px;
}

.cs-qr-content {
  display: block;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.cs-qr-sort {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
}

.cs-qr-sort button {
  display: grid;
  width: 26px;
  height: 26px;
  place-items: center;
  padding: 0;
  border: 1px solid var(--qr-line);
  border-radius: 5px;
  color: var(--qr-brand);
  background: #fff;
  cursor: pointer;
}

.cs-qr-sort button:hover:not(:disabled) {
  border-color: var(--qr-brand);
}

.cs-qr-sort button:disabled {
  opacity: .35;
  cursor: not-allowed;
}

.cs-qr-sort b {
  min-width: 36px;
  color: var(--qr-ink);
  font-family: var(--ym-font-mono);
  font-size: 12px;
  text-align: center;
}

.cs-qr-status,
.cs-qr-form-status {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  color: var(--ym-ink-secondary);
  font-size: 12px;
}

.cs-qr-empty {
  display: flex;
  min-height: 180px;
  align-items: center;
  justify-content: center;
  flex-direction: column;
  gap: 6px;
  color: var(--qr-brand);
}

.cs-qr-empty b {
  color: var(--ym-ink-secondary);
  font-size: 13px;
}

.cs-qr-empty span {
  color: var(--qr-muted);
  font-size: 11px;
}

.cs-qr-form-grid {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 160px;
  gap: 18px;
}

.cs-qr-form-status {
  justify-content: flex-start;
  height: 32px;
}

.cs-qr-form-tip {
  margin-top: 6px;
  color: var(--qr-muted);
  font-size: 11px;
  line-height: 1.5;
}
</style>
