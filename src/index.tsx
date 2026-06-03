import { useMemo, useState, type ChangeEvent, type ReactNode } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { renderToStaticMarkup } from 'react-dom/server'
import { UploadOne } from '@icon-park/react'
import {
  Button,
  ErrorBanner,
  InfoChip,
  Textarea,
  type ScalpelPluginContext,
} from '@scalpelpoe/plugin-sdk'
import {
  clearStoredBuild,
  importBuild,
  loadStoredBuild,
  saveBuild,
  type ImportedBuild,
  type ImportedItem,
  type ImportedSkillGroup,
} from './importer'

function typeLabel(type: 'skill' | 'support' | 'spirit'): string {
  if (type === 'spirit') return 'Spirit'
  if (type === 'support') return 'Support'
  return 'Skill'
}

function Section({ title, children }: { title: string; children: ReactNode }): JSX.Element {
  return (
    <section
      style={{
        width: '100%',
        marginTop: 12,
        padding: 12,
        borderRadius: 6,
        border: '1px solid var(--border, rgba(255,255,255,0.1))',
        background: 'rgba(255,255,255,0.03)',
      }}
    >
      <h3 style={{ margin: 0, marginBottom: 8, fontSize: 12, color: 'var(--text-dim, #9b9b9b)' }}>{title}</h3>
      {children}
    </section>
  )
}

function CollapsibleSection({
  title,
  expanded,
  onToggle,
  children,
}: {
  title: string
  expanded: boolean
  onToggle: () => void
  children: ReactNode
}): JSX.Element {
  return (
    <section
      style={{
        marginTop: 12,
        padding: 12,
        borderRadius: 6,
        border: '1px solid var(--border, rgba(255,255,255,0.1))',
        background: 'rgba(255,255,255,0.03)',
      }}
    >
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={expanded}
        style={{
          all: 'unset',
          cursor: 'pointer',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 12,
          width: '100%',
          color: 'var(--text-dim, #9b9b9b)',
        }}
      >
        <h3 style={{ margin: 0, fontSize: 12 }}>{title}</h3>
        <span style={{ fontSize: 11, opacity: 0.9 }}>{expanded ? 'Collapse' : 'Expand'}</span>
      </button>

      <div
        style={{
          display: 'grid',
          gridTemplateRows: expanded ? '1fr' : '0fr',
          transition: 'grid-template-rows 180ms ease, opacity 180ms ease, margin-top 180ms ease',
          opacity: expanded ? 1 : 0,
          marginTop: expanded ? 8 : 0,
        }}
      >
        <div style={{ overflow: 'hidden' }}>{children}</div>
      </div>
    </section>
  )
}

const RARITY_THEME: Record<ImportedItem['rarity'], { accent: string; border: string; background: string; muted: string }> = {
  Normal: {
    accent: '#c8c8c8',
    border: 'rgba(200,200,200,0.28)',
    background: 'linear-gradient(180deg, rgba(255,255,255,0.035), rgba(255,255,255,0.02))',
    muted: 'rgba(255,255,255,0.55)',
  },
  Magic: {
    accent: '#8888ff',
    border: 'rgba(136,136,255,0.4)',
    background: 'linear-gradient(180deg, rgba(136,136,255,0.14), rgba(20,20,40,0.2))',
    muted: 'rgba(176,176,255,0.7)',
  },
  Rare: {
    accent: '#ffff77',
    border: 'rgba(255,255,119,0.45)',
    background: 'linear-gradient(180deg, rgba(255,255,119,0.14), rgba(45,35,10,0.28))',
    muted: 'rgba(255,241,171,0.8)',
  },
  Unique: {
    accent: '#af6025',
    border: 'rgba(175,96,37,0.5)',
    background: 'linear-gradient(180deg, rgba(175,96,37,0.18), rgba(48,24,10,0.3))',
    muted: 'rgba(231,186,151,0.8)',
  },
}

function getRarityTheme(rarity: ImportedItem['rarity']): (typeof RARITY_THEME)[ImportedItem['rarity']] {
  return RARITY_THEME[rarity]
}

function SkillGroups({ groups }: { groups: ImportedSkillGroup[] }): JSX.Element {
  if (!groups.length) {
    return <div style={{ fontSize: 11, color: 'var(--text-dim, #9b9b9b)' }}>No skill links detected.</div>
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
      {groups.map((group, index) => (
        <div
          key={`${group.mainSkill}-${index}`}
          style={{
            border: '1px solid var(--border, rgba(255,255,255,0.1))',
            borderRadius: 5,
            padding: 8,
            background: 'rgba(0,0,0,0.18)',
          }}
        >
          <div style={{ fontSize: 12, fontWeight: 600 }}>{group.mainSkill}</div>
          <div style={{ marginTop: 4, display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            <InfoChip label="Main" size="sm">{typeLabel(group.mainType)}</InfoChip>
            <InfoChip label="Supports" size="sm">{group.supports.length}</InfoChip>
          </div>
          {group.supports.length > 0 && (
            <div style={{ marginTop: 6, fontSize: 11, color: 'var(--text-dim, #9b9b9b)' }}>
              {group.supports.map((support) => `${support.name} (${typeLabel(support.type)})`).join(' | ')}
            </div>
          )}
        </div>
      ))}
    </div>
  )
}

function Items({ items }: { items: ImportedItem[] }): JSX.Element {
  const [openCardIndex, setOpenCardIndex] = useState<number | null>(null)

  if (!items.length) {
    return <div style={{ fontSize: 11, color: 'var(--text-dim, #9b9b9b)' }}>No items detected in this set.</div>
  }

  return (
    <div style={{ display: 'grid', gap: 8, gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', alignItems: 'start' }}>
      {items.map((item, idx) => (
        (() => {
          const theme = getRarityTheme(item.rarity)
          const isOpen = openCardIndex === idx

          return (
        <div
          key={`${item.slot}-${item.name}-${idx}`}
          style={{
            position: 'relative',
            zIndex: isOpen ? 2 : 1,
            border: `1px solid ${theme.border}`,
            borderRadius: 8,
            padding: 10,
            background: theme.background,
            boxShadow: isOpen ? `0 0 0 1px ${theme.border}, 0 14px 28px rgba(0,0,0,0.28)` : '0 1px 0 rgba(255,255,255,0.02)',
            transition: 'transform 120ms ease, box-shadow 120ms ease, border-color 120ms ease, background 120ms ease',
            transform: isOpen ? 'translateY(-1px)' : 'translateY(0)',
            overflow: 'hidden',
          }}
          onMouseEnter={() => setOpenCardIndex(idx)}
          onMouseLeave={() => setOpenCardIndex((current) => (current === idx ? null : current))}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 10 }}>
            <div style={{ minWidth: 0, flex: 1 }}>
              <div
                style={{
                  fontWeight: 700,
                  fontSize: 13,
                  lineHeight: 1.2,
                  color: theme.accent,
                  whiteSpace: 'nowrap',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                }}
                title={item.name}
              >
                {item.name}
              </div>
              {item.base !== item.name && (
                <div
                  style={{
                    fontSize: 11,
                    color: theme.muted,
                    marginTop: 3,
                    whiteSpace: 'nowrap',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                  }}
                  title={item.base}
                >
                  {item.base}
                </div>
              )}
            </div>
            <div
              style={{
                flexShrink: 0,
                fontSize: 10,
                letterSpacing: 0.4,
                textTransform: 'uppercase',
                color: theme.accent,
                border: `1px solid ${theme.border}`,
                borderRadius: 999,
                padding: '3px 8px',
                background: 'rgba(0,0,0,0.18)',
              }}
            >
              {item.rarity}
            </div>
          </div>

          <div style={{ marginTop: 8, display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            <InfoChip label="Slot" size="sm">{item.slot}</InfoChip>
            {item.itemLevel !== null && <InfoChip label="iLvl" size="sm">{item.itemLevel}</InfoChip>}
            {item.requiredLevel !== null && <InfoChip label="Level" size="sm">{item.requiredLevel}</InfoChip>}
            {item.levelInterval && <InfoChip label="Range" size="sm">{`${item.levelInterval[0]}-${item.levelInterval[1]}`}</InfoChip>}
            {item.corrupted && <InfoChip label="State" size="sm">Corrupted</InfoChip>}
            {item.mods.length > 0 && <InfoChip label="Mods" size="sm">{item.mods.length}</InfoChip>}
          </div>

          <div
            style={{
              marginTop: 8,
              fontSize: 10,
              color: theme.muted,
              letterSpacing: 0.2,
              textTransform: 'uppercase',
            }}
          >
            {isOpen ? 'Expanded view' : 'Hover to expand'}
          </div>

          <div
            style={{
              display: 'grid',
              gridTemplateRows: isOpen ? '1fr' : '0fr',
              opacity: isOpen ? 1 : 0,
              transition: 'grid-template-rows 160ms ease, opacity 160ms ease, margin-top 160ms ease',
              marginTop: isOpen ? 10 : 0,
            }}
          >
            <div style={{ overflow: 'hidden' }}>
              <div
                style={{
                  paddingTop: 10,
                  borderTop: `1px solid ${theme.border}`,
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 10,
                  fontSize: 11,
                }}
              >
              <div>
                <div style={{ fontSize: 10, color: theme.muted, marginBottom: 4, letterSpacing: 0.2, textTransform: 'uppercase' }}>
                  Details
                </div>
                <div style={{ display: 'grid', gap: 4, gridTemplateColumns: 'repeat(2, minmax(0, 1fr))' }}>
                  <div>Rarity: {item.rarity}</div>
                  <div>Slot: {item.slot}</div>
                  <div>iLvl: {item.itemLevel ?? 'n/a'}</div>
                  <div>Level: {item.requiredLevel ?? 'n/a'}</div>
                </div>
              </div>

              <div>
                <div style={{ fontSize: 10, color: theme.muted, marginBottom: 4, letterSpacing: 0.2, textTransform: 'uppercase' }}>
                  Modifiers
                </div>
                {item.mods.length > 0 ? (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                    {item.mods.map((mod, modIdx) => (
                      <div
                        key={`${item.name}-mod-${modIdx}`}
                        style={{
                          lineHeight: 1.35,
                          padding: '4px 6px',
                          borderRadius: 4,
                          background: 'rgba(255,255,255,0.04)',
                        }}
                      >
                        {mod}
                      </div>
                    ))}
                  </div>
                ) : (
                  <div style={{ color: theme.muted }}>No explicit mods found.</div>
                )}
              </div>
              </div>
            </div>
          </div>
        </div>
          )
        })()
      ))}
    </div>
  )
}

function Panel({ ctx }: { ctx: ScalpelPluginContext }): JSX.Element {
  const [input, setInput] = useState('')
  const [build, setBuild] = useState<ImportedBuild | null>(() => loadStoredBuild())
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const [skillSetExpanded, setSkillSetExpanded] = useState(true)
  const [skillSetIndex, setSkillSetIndex] = useState(build?.activeSkillSet ?? 0)
  const [itemSetIndex, setItemSetIndex] = useState(build?.activeItemSet ?? 0)

  const activeSkillSet = useMemo(() => {
    if (!build) return null
    return build.skillSets[skillSetIndex] ?? build.skillSets[0] ?? null
  }, [build, skillSetIndex])

  const activeItemSet = useMemo(() => {
    if (!build) return null
    return build.itemSets[itemSetIndex] ?? build.itemSets[0] ?? null
  }, [build, itemSetIndex])

  async function runImport(raw: string): Promise<void> {
    setLoading(true)
    setError(null)
    try {
      const imported = await importBuild(raw)
      setBuild(imported)
      setSkillSetIndex(imported.activeSkillSet)
      setItemSetIndex(imported.activeItemSet)
      saveBuild(imported)
      ctx.log('scalpel-importer import ok', {
        source: imported.source,
        className: imported.className,
      })
    } catch (e) {
      const message = String(e).replace(/^Error:\s*/, '')
      setError(message)
      ctx.log('scalpel-importer import failed', message)
    } finally {
      setLoading(false)
    }
  }

  async function onFileChange(event: ChangeEvent<HTMLInputElement>): Promise<void> {
    const file = event.target.files?.[0]
    if (!file) return
    try {
      const text = await file.text()
      await runImport(text)
    } finally {
      event.target.value = ''
    }
  }

  function onClear(): void {
    clearStoredBuild()
    setBuild(null)
    setError(null)
  }

  return (
    <div style={{ padding: 14, maxWidth: 1040, margin: '0 auto', color: 'var(--text, #f5f5f5)' }}>
      <h2 style={{ margin: 0, fontSize: 16 }}>Scalpel Importer</h2>
      <p style={{ marginTop: 4, marginBottom: 10, fontSize: 11, color: 'var(--text-dim, #9b9b9b)' }}>
        Import PoB export codes, pobb.in links, raw PoB XML, or official .build files.
      </p>

      {build ? (
        <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 12, marginBottom: 12 }}>
          <Button
            variant="primary"
            onClick={onClear}
            style={{
              background: '#8b1e1e',
              border: '1px solid rgba(255,120,120,0.45)',
              color: '#fff',
              boxShadow: '0 10px 20px rgba(139,30,30,0.2)',
            }}
          >
            Reset Imported Build
          </Button>
        </div>
      ) : (
        <Section title="Import Input">
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            <Textarea
              rows={4}
              fullWidth
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Paste a PoB code, pobb.in URL, XML export, or .build JSON"
            />

            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              <Button variant="primary" onClick={() => runImport(input)} disabled={!input.trim() || loading}>
                {loading ? 'Importing...' : 'Import from Text'}
              </Button>

              <label
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 6,
                  border: '1px solid var(--border, rgba(255,255,255,0.1))',
                  borderRadius: 5,
                  padding: '6px 10px',
                  cursor: loading ? 'not-allowed' : 'pointer',
                  opacity: loading ? 0.6 : 1,
                }}
              >
                <UploadOne theme="outline" size="14" fill="currentColor" />
                <span style={{ fontSize: 12 }}>Import .build/.json file</span>
                <input
                  type="file"
                  accept=".build,.json,.txt"
                  onChange={onFileChange}
                  disabled={loading}
                  style={{ display: 'none' }}
                />
              </label>
            </div>
          </div>
        </Section>
      )}

      {!build && (
        <div style={{ marginTop: 8 }}>
          <ErrorBanner message={error} inline />
        </div>
      )}

      {build && (
        <>
          <Section title="Build Summary">
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
              <InfoChip label="Source" size="sm">{build.source === 'ggg' ? '.build (GGG)' : 'PoB'}</InfoChip>
              <InfoChip label="Class" size="sm">{build.className}</InfoChip>
              {build.ascendClassName && <InfoChip label="Ascendancy" size="sm">{build.ascendClassName}</InfoChip>}
              <InfoChip label="Level" size="sm">{build.level || 'n/a'}</InfoChip>
              <InfoChip label="Skill Sets" size="sm">{build.skillSets.length}</InfoChip>
              <InfoChip label="Item Sets" size="sm">{build.itemSets.length}</InfoChip>
            </div>
            {(build.buildName || build.notes) && (
              <div style={{ marginTop: 8, fontSize: 11, color: 'var(--text-dim, #9b9b9b)' }}>
                {build.buildName && <div>Name: {build.buildName}</div>}
                {build.notes && <div style={{ marginTop: 3 }}>Notes: {build.notes.slice(0, 350)}</div>}
              </div>
            )}
          </Section>

          <div style={{ display: 'grid', gap: 12, gridTemplateColumns: 'repeat(auto-fit, minmax(340px, 1fr))' }}>
            <CollapsibleSection
              title={`Skill Sets (${build.skillSets.length})`}
              expanded={skillSetExpanded}
              onToggle={() => setSkillSetExpanded((current) => !current)}
            >
              {build.skillSets.length > 1 && (
                <div style={{ marginBottom: 8, display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                  {build.skillSets.map((set, index) => (
                    <Button
                      key={set.id}
                      variant={index === skillSetIndex ? 'primary' : 'secondary'}
                      size="sm"
                      onClick={() => setSkillSetIndex(index)}
                    >
                      {set.name}
                    </Button>
                  ))}
                </div>
              )}
              <SkillGroups groups={activeSkillSet?.skillGroups ?? []} />
            </CollapsibleSection>

            <Section title="Item Sets">
              {build.itemSets.length > 1 && (
                <div style={{ marginBottom: 8, display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                  {build.itemSets.map((set, index) => (
                    <Button
                      key={set.id}
                      variant={index === itemSetIndex ? 'primary' : 'secondary'}
                      size="sm"
                      onClick={() => setItemSetIndex(index)}
                    >
                      {set.name}
                    </Button>
                  ))}
                </div>
              )}
              <Items items={activeItemSet?.items ?? []} />
            </Section>
          </div>
        </>
      )}
    </div>
  )
}

let root: Root | null = null

export default function activate(ctx: ScalpelPluginContext): void {
  ctx.registerTab({
    label: 'Importer',
    icon: renderToStaticMarkup(<UploadOne theme="two-tone" fill={['currentColor', 'rgba(255,255,255,0.2)']} />),
    render: (container) => {
      root = createRoot(container)
      root.render(<Panel ctx={ctx} />)
      return () => {
        root?.unmount()
        root = null
      }
    },
  })
}
