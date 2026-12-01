<template>
  <el-drawer v-model="visible" title="会员等级" size="640px">
    <div class="level-toolbar">
      <span>按成长值门槛配置会员等级，成长值满足更高门槛时自动升级。</span>
      <el-button type="primary" @click="openEditor()">新增等级</el-button>
    </div>
    <el-table v-loading="loading" :data="levels" row-key="id" empty-text="暂无会员等级">
      <el-table-column prop="name" label="等级名称" min-width="120" />
      <el-table-column prop="minGrowth" label="成长值门槛" min-width="120" align="right">
        <template #default="{ row }">{{ formatNumber(row.minGrowth) }}</template>
      </el-table-column>
      <el-table-column prop="sort" label="排序" width="80" align="right" />
      <el-table-column label="状态" width="90" align="center">
        <template #default="{ row }">
          <el-tag :type="row.isEnabled ? 'success' : 'info'" effect="light">
            {{ row.isEnabled ? '启用' : '停用' }}
          </el-tag>
        </template>
      </el-table-column>
      <el-table-column prop="remark" label="备注" min-width="130" show-overflow-tooltip />
      <el-table-column label="操作" width="130" fixed="right" align="center">
        <template #default="{ row }">
          <el-button link type="primary" @click="openEditor(row)">编辑</el-button>
          <el-button link type="danger" :loading="deletingId === row.id" @click="remove(row)">删除</el-button>
        </template>
      </el-table-column>
    </el-table>

    <el-dialog
      v-model="editor.visible"
      :title="editor.id ? '编辑会员等级' : '新增会员等级'"
      width="500px"
      :close-on-click-modal="!saving"
      :show-close="!saving"
      @closed="resetEditor"
    >
      <el-form ref="formRef" :model="form" :rules="rules" label-width="100px">
        <el-form-item label="等级名称" prop="name">
          <el-input v-model="form.name" maxlength="32" placeholder="请输入等级名称" />
        </el-form-item>
        <el-form-item label="成长值门槛" prop="minGrowth">
          <el-input-number v-model="form.minGrowth" :min="0" :precision="0" :step="100" controls-position="right" style="width: 100%" />
        </el-form-item>
        <el-form-item label="排序" prop="sort">
          <el-input-number v-model="form.sort" :min="0" :precision="0" :step="1" controls-position="right" style="width: 100%" />
        </el-form-item>
        <el-form-item label="状态">
          <el-switch v-model="form.isEnabled" active-text="启用" inactive-text="停用" />
        </el-form-item>
        <el-form-item label="备注" prop="remark">
          <el-input v-model="form.remark" type="textarea" :rows="3" maxlength="200" show-word-limit placeholder="选填" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button :disabled="saving" @click="editor.visible = false">取消</el-button>
        <el-button type="primary" :loading="saving" @click="save">保存</el-button>
      </template>
    </el-dialog>
  </el-drawer>
</template>

<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import type { FormInstance, FormRules } from 'element-plus'
import {
  deleteMemberLevel,
  getMemberLevelList,
  saveMemberLevel,
  updateMemberLevel,
  type MemberLevel,
} from '@/api/mall/member'
import { isUserCancel } from '@/utils/error'

const props = defineProps<{ modelValue: boolean }>()
const emit = defineEmits<{ 'update:modelValue': [value: boolean] }>()

const visible = computed({ get: () => props.modelValue, set: (value) => emit('update:modelValue', value) })
const loading = ref(false)
const saving = ref(false)
const deletingId = ref<string | number | null>(null)
const levels = ref<MemberLevel[]>([])
const formRef = ref<FormInstance>()
const editor = reactive({ visible: false, id: '' as string | number })
const form = reactive<MemberLevel>(createEmptyForm())

const rules: FormRules<MemberLevel> = {
  name: [
    { required: true, message: '请输入等级名称', trigger: 'blur' },
    { max: 32, message: '等级名称不能超过 32 个字符', trigger: 'blur' },
  ],
  minGrowth: [
    { required: true, message: '请输入成长值门槛', trigger: 'change' },
    { type: 'number', min: 0, message: '成长值门槛不能小于 0', trigger: 'change' },
  ],
  sort: [
    { required: true, message: '请输入排序', trigger: 'change' },
    { type: 'number', min: 0, message: '排序不能小于 0', trigger: 'change' },
  ],
}

function createEmptyForm(): MemberLevel {
  return { name: '', minGrowth: 0, isEnabled: true, sort: 0, remark: '' }
}

function formatNumber(value: unknown) {
  return Number(value || 0).toLocaleString('zh-CN')
}

async function loadLevels() {
  loading.value = true
  try {
    const response = await getMemberLevelList()
    levels.value = response.data || []
  } catch {
    // 接口层已统一提示错误。
  } finally {
    loading.value = false
  }
}

watch(visible, (value) => {
  if (value) void loadLevels()
})

function resetEditor() {
  Object.assign(form, createEmptyForm())
  formRef.value?.clearValidate()
}

function openEditor(row?: MemberLevel) {
  editor.id = row?.id ?? ''
  Object.assign(form, row ? { ...row } : createEmptyForm())
  editor.visible = true
}

async function save() {
  if (!formRef.value || saving.value) return
  saving.value = true
  try {
    await formRef.value.validate()
    const payload: MemberLevel = {
      ...form,
      name: form.name.trim(),
      remark: form.remark?.trim() || '',
    }
    if (editor.id !== '') {
      payload.id = editor.id
      await updateMemberLevel(payload)
    } else {
      await saveMemberLevel(payload)
    }
    ElMessage.success(editor.id !== '' ? '会员等级已更新' : '会员等级已新增')
    editor.visible = false
    await loadLevels()
  } catch {
    // 表单校验或接口层已提示错误。
  } finally {
    saving.value = false
  }
}

async function remove(row: MemberLevel) {
  try {
    await ElMessageBox.confirm(`确定删除会员等级“${row.name}”吗？`, '删除确认', {
      confirmButtonText: '确定',
      cancelButtonText: '取消',
      confirmButtonClass: 'el-button--danger',
    })
    deletingId.value = row.id ?? null
    await deleteMemberLevel(row.id!)
    ElMessage.success('会员等级已删除')
    await loadLevels()
  } catch (error) {
    if (!isUserCancel(error)) deletingId.value = null
  } finally {
    deletingId.value = null
  }
}
</script>

<style scoped>
.level-toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  margin-bottom: 18px;
}

.level-toolbar span {
  color: var(--mall-muted);
  font-size: 12px;
  line-height: 1.6;
}
</style>
