import { decode, fetchRawCode, parseUrl } from 'pob-parser'

const STORAGE_KEY = 'SCALPEL_IMPORTER_BUILD_V1'
const SPIRIT_KEYWORDS = ['aura', 'herald', 'banner', 'aspect', 'offering', 'manifestation', 'warcry']

const SLOT_MAP: Record<string, string> = {
  'Weapon 1': 'weapon1',
  'Weapon 2': 'offhand',
  Helm: 'helm',
  'Body Armour': 'body',
  Gloves: 'gloves',
  Boots: 'boots',
  Amulet: 'amulet',
  'Ring 1': 'ring1',
  'Ring 2': 'ring2',
  Belt: 'belt',
  'Flask 1': 'flask1',
  'Flask 2': 'flask2',
  'Flask 3': 'flask3',
  Trinket: 'trinket',
}

const GGG_SLOT_MAP: Record<string, string> = {
  Weapon1: 'weapon1',
  Offhand1: 'offhand',
  Weapon2: 'weapon2',
  Helm: 'helm',
  BodyArmour: 'body',
  Gloves: 'gloves',
  Boots: 'boots',
  Amulet: 'amulet',
  Ring: 'ring1',
  Ring2: 'ring2',
  Belt: 'belt',
  Flask1: 'flask1',
  Flask2: 'flask2',
  Flask3: 'flask3',
  Charm1: 'charm1',
  Charm2: 'charm2',
  Charm3: 'charm3',
  Trinket: 'trinket',
}

export interface ImportedGem {
  name: string
  type: 'skill' | 'support' | 'spirit'
}

export interface ImportedSkillGroup {
  mainSkill: string
  mainType: ImportedGem['type']
  supports: ImportedGem[]
}

export interface ImportedItem {
  slot: string
  name: string
  base: string
  rarity: 'Normal' | 'Magic' | 'Rare' | 'Unique'
  mods: string[]
  corrupted: boolean
  itemLevel: number | null
  requiredLevel: number | null
  levelInterval: [number, number] | null
}

export interface ImportedSkillSet {
  id: string
  name: string
  skillGroups: ImportedSkillGroup[]
}

export interface ImportedItemSet {
  id: string
  name: string
  items: ImportedItem[]
}

export interface ImportedBuild {
  source: 'pob' | 'ggg'
  className: string
  ascendClassName: string
  level: number
  buildName: string
  notes: string
  skillSets: ImportedSkillSet[]
  itemSets: ImportedItemSet[]
  activeSkillSet: number
  activeItemSet: number
  importedAt: number
}

interface GggSupport {
  id: string
}

interface GggSkill {
  id: string
  support_skills?: Array<string | GggSupport>
}

interface GggSlot {
  inventory_id: string
  unique_name?: string
  additional_text?: string
  level_interval?: [number, number]
}

interface GggBuild {
  name?: string
  description?: string
  ascendancy?: string
  skills?: GggSkill[]
  items?: GggSlot[]
  inventory_slots?: GggSlot[]
}

async function resolvePobInput(raw: string): Promise<string> {
  const parsed = parseUrl(raw)
  if (!parsed) return raw

  try {
    return await fetchRawCode(raw)
  } catch {
    // Fallback to host fetch when environment-specific fetch behavior differs.
    const response = await fetch(parsed.rawUrl)
    if (!response.ok) {
      throw new Error(`pobb.in returned HTTP ${response.status}`)
    }
    return response.text()
  }
}

function stripTags(line: string): string {
  return line.replace(/\{[^}]*\}/g, '').replace(/<[^>]*>/g, '').trim()
}

function stripGggMarkup(text: string): string {
  return text.replace(/<[^>]*>/g, '').replace(/[{}]/g, '')
}

function gemType(name: string): ImportedGem['type'] {
  const lower = name.toLowerCase()
  if (SPIRIT_KEYWORDS.some((k) => lower.includes(k))) return 'spirit'
  if (lower.includes('support')) return 'support'
  return 'skill'
}

function humanizeGemId(id: string): string {
  const seg = id.split('/').pop() ?? id
  const noPrefix = seg.replace(/^(SkillGem|SupportGem)/, '')
  return (
    noPrefix
      .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
      .replace(/([A-Z]+)([A-Z][a-z])/g, '$1 $2')
      .trim() || seg
  )
}

function gemTypeFromId(id: string): ImportedGem['type'] {
  const seg = id.split('/').pop() ?? id
  if (/^SupportGem/i.test(seg)) return 'support'
  if (/^SkillGem/i.test(seg)) {
    const name = humanizeGemId(id).toLowerCase()
    return SPIRIT_KEYWORDS.some((k) => name.includes(k)) ? 'spirit' : 'skill'
  }
  return gemType(humanizeGemId(id))
}

function parseItemText(raw: string, slot: string): ImportedItem | null {
  const lines = raw
    .split('\n')
    .map((line) => stripTags(line))
    .filter((line) => line.length > 0 && !line.startsWith('Socketed Gems'))

  if (lines.length < 2) return null

  let rarity: ImportedItem['rarity'] = 'Normal'
  let idx = 0

  if (lines[idx]?.toLowerCase().startsWith('rarity:')) {
    const r = lines[idx].split(':')[1]?.trim().toUpperCase() ?? ''
    if (r === 'UNIQUE') rarity = 'Unique'
    else if (r === 'RARE') rarity = 'Rare'
    else if (r === 'MAGIC') rarity = 'Magic'
    idx += 1
  }

  const first = lines[idx++] ?? ''
  const second = lines[idx++] ?? ''

  const name = rarity === 'Rare' || rarity === 'Unique' ? first : first
  const base = rarity === 'Rare' || rarity === 'Unique' ? second : first

  const mods: string[] = []
  let corrupted = false
  let itemLevel: number | null = null
  let requiredLevel: number | null = null

  for (; idx < lines.length; idx++) {
    const line = lines[idx]
    if (!line || line === '--------') continue
    if (line.toLowerCase() === 'corrupted') {
      corrupted = true
      continue
    }

    const levelReqMatch = line.match(/^LevelReq:\s*(\d+)/i)
    if (levelReqMatch) {
      requiredLevel = Number.parseInt(levelReqMatch[1], 10)
      continue
    }

    const itemLevelMatch = line.match(/^Item Level:\s*(\d+)/i)
    if (itemLevelMatch) {
      itemLevel = Number.parseInt(itemLevelMatch[1], 10)
      continue
    }

    if (
      line.startsWith('Requirements:') ||
      line.startsWith('Sockets:') ||
      line.startsWith('Quality:') ||
      line.startsWith('Item Level:') ||
      line.startsWith('LevelReq:') ||
      line.startsWith('Unique ID:') ||
      line.startsWith('Selected Variant') ||
      line.startsWith('Implicits:') ||
      line.startsWith('League:') ||
      line.startsWith('Crafted Modifiers:')
    ) {
      continue
    }
    mods.push(line)
  }

  if (!name) return null

  return {
    slot,
    name,
    base,
    rarity,
    mods,
    corrupted,
    itemLevel,
    requiredLevel,
    levelInterval: null,
  }
}

function normalizeGggModLine(line: string): string {
  return line.replace(/^\d+\.\s*/, '').trim()
}

function extractSkillGroups(root: Element): ImportedSkillGroup[] {
  const groups: ImportedSkillGroup[] = []

  for (const skillEl of root.querySelectorAll('Skill')) {
    const gems = Array.from(skillEl.querySelectorAll('Gem'))
      .map((gem) => ({
        name: gem.getAttribute('nameSpec') ?? '',
        id: gem.getAttribute('gemId') ?? '',
      }))
      .filter((gem) => gem.name)

    if (!gems.length) continue
    const main = gems[0]
    if (groups.some((g) => g.mainSkill === main.name)) continue

    const classify = (gem: { name: string; id: string }): ImportedGem['type'] =>
      gem.id ? gemTypeFromId(gem.id) : gemType(gem.name)

    groups.push({
      mainSkill: main.name,
      mainType: classify(main),
      supports: gems.slice(1).map((gem) => ({ name: gem.name, type: classify(gem) })),
    })
  }

  return groups
}

function parseSkillSets(doc: Document): { sets: ImportedSkillSet[]; activeId: string } {
  const skillsEl = doc.querySelector('Skills')
  const activeId = skillsEl?.getAttribute('activeSkillSet') ?? '1'
  const setEls = Array.from(doc.querySelectorAll('SkillSet'))

  if (setEls.length === 0) {
    return {
      sets: [{ id: '1', name: 'Default', skillGroups: extractSkillGroups(doc.documentElement) }],
      activeId,
    }
  }

  return {
    sets: setEls.map((el, index) => ({
      id: el.getAttribute('id') ?? String(index + 1),
      name: el.getAttribute('title') || `Skill Set ${index + 1}`,
      skillGroups: extractSkillGroups(el),
    })),
    activeId,
  }
}

function parseItemSets(doc: Document): { sets: ImportedItemSet[]; activeId: string } {
  const itemsEl = doc.querySelector('Items')
  const activeId = itemsEl?.getAttribute('activeItemSet') ?? '1'

  const textById = new Map<string, string>()
  for (const itemEl of itemsEl?.querySelectorAll(':scope > Item') ?? []) {
    const id = itemEl.getAttribute('id')
    if (id) textById.set(id, itemEl.textContent?.trim() ?? '')
  }

  const setEls = Array.from(itemsEl?.querySelectorAll('ItemSet') ?? [])
  if (setEls.length === 0) return { sets: [{ id: '1', name: 'Default', items: [] }], activeId }

  return {
    sets: setEls.map((setEl, index) => {
      const parsedItems: ImportedItem[] = []

      for (const slotEl of setEl.querySelectorAll('Slot')) {
        const slotName = slotEl.getAttribute('name') ?? ''
        const slot = SLOT_MAP[slotName]
        if (!slot) continue

        const itemId = slotEl.getAttribute('itemId') ?? ''
        if (!itemId || itemId === '0') continue

        const raw = textById.get(itemId)
        if (!raw) continue

        const parsed = parseItemText(raw, slot)
        if (parsed) parsedItems.push(parsed)
      }

      return {
        id: setEl.getAttribute('id') ?? String(index + 1),
        name: setEl.getAttribute('title') || `Item Set ${index + 1}`,
        items: parsedItems,
      }
    }),
    activeId,
  }
}

function parsePobXml(xml: string): ImportedBuild {
  const doc = new DOMParser().parseFromString(xml, 'application/xml')
  if (doc.querySelector('parsererror')) {
    throw new Error('Invalid PoB XML. Check that the full export was pasted.')
  }

  const buildEl = doc.querySelector('Build')
  const className = buildEl?.getAttribute('className') ?? 'Unknown'
  const ascendClassName = buildEl?.getAttribute('ascendClassName') ?? ''
  const level = Number.parseInt(buildEl?.getAttribute('level') ?? '1', 10)
  const notes = doc.querySelector('Notes')?.textContent?.trim() ?? ''

  const { sets: skillSets, activeId: activeSkillId } = parseSkillSets(doc)
  const { sets: itemSets, activeId: activeItemId } = parseItemSets(doc)

  return {
    source: 'pob',
    className,
    ascendClassName,
    level,
    buildName: '',
    notes,
    skillSets,
    itemSets,
    activeSkillSet: Math.max(0, skillSets.findIndex((s) => s.id === activeSkillId)),
    activeItemSet: Math.max(0, itemSets.findIndex((s) => s.id === activeItemId)),
    importedAt: Date.now(),
  }
}

function gggSlotToItem(slot: GggSlot): ImportedItem | null {
  const slotKey = GGG_SLOT_MAP[slot.inventory_id]
  if (!slotKey) return null

  const lines = stripGggMarkup(slot.additional_text ?? '')
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line.length > 0 && !/^-+$/.test(line))

  const requiredLevel = Array.isArray(slot.level_interval) ? slot.level_interval[0] : null
  const levelInterval: [number, number] | null =
    Array.isArray(slot.level_interval) && slot.level_interval.length === 2
      ? [slot.level_interval[0], slot.level_interval[1]]
      : null

  if (slot.unique_name) {
    const base = lines[0] ? normalizeGggModLine(lines[0]) : slot.unique_name
    const mods = lines.slice(1).map(normalizeGggModLine).filter((line) => line.length > 0)

    return {
      slot: slotKey,
      name: slot.unique_name,
      base,
      rarity: 'Unique',
      mods,
      corrupted: false,
      itemLevel: null,
      requiredLevel,
      levelInterval,
    }
  }

  const name = lines[0] ? normalizeGggModLine(lines[0]) : slotKey
  const mods = lines.slice(1).map(normalizeGggModLine).filter((line) => line.length > 0)
  return {
    slot: slotKey,
    name,
    base: name,
    rarity: mods.length > 0 ? 'Rare' : 'Normal',
    mods,
    corrupted: false,
    itemLevel: null,
    requiredLevel,
    levelInterval,
  }
}

function parseGggBuild(json: GggBuild): ImportedBuild {
  const skillGroups: ImportedSkillGroup[] = (json.skills ?? []).map((skill) => {
    const supports = (skill.support_skills ?? []).map((support) => {
      const id = typeof support === 'string' ? support : support.id
      return { name: humanizeGemId(id), type: gemTypeFromId(id) }
    })

    return {
      mainSkill: humanizeGemId(skill.id),
      mainType: gemTypeFromId(skill.id),
      supports,
    }
  })

  const rawSlots = json.items ?? json.inventory_slots ?? []
  const items = rawSlots.map(gggSlotToItem).filter((x): x is ImportedItem => x !== null)

  const ascendancy = json.ascendancy ?? ''
  const className = ascendancy ? ascendancy.replace(/\d+$/, '') : 'Unknown'

  return {
    source: 'ggg',
    className,
    ascendClassName: '',
    level: 0,
    buildName: json.name ?? '',
    notes: stripGggMarkup(json.description ?? ''),
    skillSets: [{ id: '1', name: 'Default', skillGroups }],
    itemSets: [{ id: '1', name: 'Default', items }],
    activeSkillSet: 0,
    activeItemSet: 0,
    importedAt: Date.now(),
  }
}

export async function importBuild(rawInput: string): Promise<ImportedBuild> {
  const raw = rawInput.trim()
  if (!raw) throw new Error('Nothing to import.')

  if (raw.startsWith('{')) {
    try {
      return parseGggBuild(JSON.parse(raw) as GggBuild)
    } catch {
      throw new Error('Invalid .build JSON. Paste the full file contents.')
    }
  }

  if (raw.startsWith('<')) return parsePobXml(raw)

  const resolved = await resolvePobInput(raw)
  const xml = await decode(resolved)
  return parsePobXml(xml)
}

export function loadStoredBuild(): ImportedBuild | null {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY)
    if (!raw) return null
    return JSON.parse(raw) as ImportedBuild
  } catch {
    return null
  }
}

export function saveBuild(build: ImportedBuild): void {
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(build))
}

export function clearStoredBuild(): void {
  window.localStorage.removeItem(STORAGE_KEY)
}
