import fs from 'node:fs'
import path from 'node:path'

const input = process.argv[2] || 'qip-openapi-merged(6).json'
const output = process.argv[3] || 'docs/api-interface-index.md'

const spec = JSON.parse(fs.readFileSync(input, 'utf8'))
const methods = ['get', 'post', 'put', 'patch', 'delete', 'head', 'options']
const serviceOrder = ['user', 'admin', 'base', 'trade', 'other']

const rows = []

for (const [apiPath, pathItem] of Object.entries(spec.paths || {})) {
  for (const method of methods) {
    const operation = pathItem?.[method]
    if (!operation) continue

    const tag = operation.tags?.[0] || '未分组'
    const service = /^\[([^\]]+)\]/.exec(tag)?.[1] || inferService(apiPath)
    const moduleName = tag.replace(/^\[[^\]]+\]\s*/, '') || '未命名模块'

    rows.push({
      service,
      moduleName,
      method: method.toUpperCase(),
      path: apiPath,
      summary: operation.summary || operation.operationId || '',
      operationId: operation.operationId || '',
      deprecated: operation.deprecated ? '是' : '',
    })
  }
}

rows.sort((a, b) => {
  const serviceDiff = serviceRank(a.service) - serviceRank(b.service)
  if (serviceDiff) return serviceDiff
  return (
    a.moduleName.localeCompare(b.moduleName, 'zh-Hans-CN') ||
    a.path.localeCompare(b.path) ||
    a.method.localeCompare(b.method)
  )
})

const serviceCounts = rows.reduce((acc, row) => {
  acc[row.service] = (acc[row.service] || 0) + 1
  return acc
}, {})

const lines = []
lines.push('# AI质检猿接口清单')
lines.push('')
lines.push(`来源：\`${input}\``)
lines.push(`OpenAPI：${spec.openapi || ''}`)
lines.push(`标题：${spec.info?.title || ''}`)
lines.push(`说明：${spec.info?.description || ''}`)
lines.push(`服务地址：${(spec.servers || []).map((server) => server.url).join('、') || '未声明'}`)
lines.push(`接口总数：${rows.length}`)
lines.push('')
lines.push('## 服务汇总')
lines.push('')
lines.push('| 服务 | 接口数 |')
lines.push('| --- | ---: |')
for (const service of serviceOrder.filter((item) => serviceCounts[item])) {
  lines.push(`| ${service} | ${serviceCounts[service]} |`)
}
for (const service of Object.keys(serviceCounts).sort().filter((item) => !serviceOrder.includes(item))) {
  lines.push(`| ${service} | ${serviceCounts[service]} |`)
}

let currentService = ''
let currentModule = ''

for (const row of rows) {
  if (row.service !== currentService) {
    currentService = row.service
    currentModule = ''
    lines.push('')
    lines.push(`## ${currentService} 服务`)
  }

  if (row.moduleName !== currentModule) {
    currentModule = row.moduleName
    lines.push('')
    lines.push(`### ${currentModule}`)
    lines.push('')
    lines.push('| Method | Path | Summary | OperationId | Deprecated |')
    lines.push('| --- | --- | --- | --- | --- |')
  }

  lines.push(
    `| ${row.method} | \`${row.path}\` | ${escapeCell(row.summary)} | \`${escapeCell(row.operationId)}\` | ${row.deprecated} |`,
  )
}

fs.mkdirSync(path.dirname(output), { recursive: true })
fs.writeFileSync(output, `${lines.join('\n')}\n`, 'utf8')
console.log(`Wrote ${rows.length} interfaces to ${output}`)

function inferService(apiPath) {
  const first = apiPath.split('/').filter(Boolean)[0]
  return serviceOrder.includes(first) ? first : 'other'
}

function serviceRank(service) {
  const index = serviceOrder.indexOf(service)
  return index === -1 ? serviceOrder.length : index
}

function escapeCell(value) {
  return String(value || '').replaceAll('|', '\\|').replaceAll('\n', '<br>')
}
