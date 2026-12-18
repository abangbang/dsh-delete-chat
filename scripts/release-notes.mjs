#!/usr/bin/env node
/**
 * 生成 GitHub Release 的正文，只包含本次版本，不把整份 CHANGELOG 贴上去。
 *
 *   node scripts/release-notes.mjs v0.5.0
 *   node scripts/release-notes.mjs "$GITHUB_REF_NAME" release-notes.md
 *
 * 优先使用 `release-notes/v<version>.md` 里给用户看的精简说明；没有时从
 * CHANGELOG.md 截取对应版本的一节。找不到版本会直接失败，避免发成空正文。
 */

import { readFile, writeFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')

/**
 * 把 tag 或版本号规范成不带前缀的 SemVer。
 * @param raw - 例如 `v0.5.0` 或 `0.5.0`。
 * @returns 规范化后的版本号。
 */
export function normalizeVersion(raw) {
  const version = String(raw ?? '').trim().replace(/^v/i, '')
  if (!/^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?(?:\+[0-9A-Za-z.-]+)?$/.test(version)) {
    throw new Error(`不是有效的版本号：${String(raw)}`)
  }
  return version
}

/**
 * 从 Keep a Changelog 格式的文本中截出指定版本的二级标题小节。
 * @param changelog - CHANGELOG.md 的全文。
 * @param version - 不带前缀的版本号。
 * @returns 该版本的 Markdown，去掉末尾空行。
 */
export function extractSection(changelog, version) {
  const lines = changelog.split(/\r?\n/)
  const escaped = version.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  const heading = new RegExp(`^## \\[?${escaped}\\]?(?:\\s|[—–-]|$)`)
  const start = lines.findIndex(line => heading.test(line))
  if (start === -1) throw new Error(`CHANGELOG.md 里没有 ${version} 这一节`)
  let end = lines.length
  for (let index = start + 1; index < lines.length; index += 1) {
    if (/^## /.test(lines[index])) {
      end = index
      break
    }
  }
  const section = lines.slice(start, end).join('\n').trimEnd()
  if (section.length === 0) throw new Error(`${version} 的发布说明为空`)
  return section
}

/**
 * 取一个版本的发布说明：精简稿优先，否则取 CHANGELOG 对应小节。
 * @param projectRoot - 仓库根目录。
 * @param rawVersion - tag、版本号；省略时用 package.json 的 version。
 * @returns 可直接作为 Release 正文的 Markdown。
 */
export async function buildReleaseNotes(projectRoot, rawVersion) {
  const pkg = JSON.parse(await readFile(join(projectRoot, 'package.json'), 'utf8'))
  const version = normalizeVersion(rawVersion ?? pkg.version)
  const curated = await readFile(join(projectRoot, 'release-notes', `v${version}.md`), 'utf8')
    .catch(error => {
      if (error?.code === 'ENOENT') return undefined
      throw error
    })
  if (curated?.trim()) return curated.trim()
  const changelog = await readFile(join(projectRoot, 'CHANGELOG.md'), 'utf8')
  return extractSection(changelog, version)
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const requested = process.argv[2]
  const output = process.argv[3]
  // workflow_dispatch 在分支上运行时 GITHUB_REF_NAME 不是版本号，退回当前包的版本。
  const version = /^v?\d+\.\d+\.\d+/.test(requested ?? '') ? requested : undefined
  const notes = await buildReleaseNotes(root, version)
  if (output) await writeFile(output, `${notes}\n`)
  else process.stdout.write(`${notes}\n`)
}
