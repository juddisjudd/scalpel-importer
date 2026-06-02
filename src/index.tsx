import { useMemo, useState, type ChangeEvent } from 'react'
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

function Section({ title, children }: { title: string; children: React.ReactNode }): JSX.Element {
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
      <h3 style={{ margin: 0, marginBottom: 8, fontSize: 12, color: 'var(--text-dim, #9b9b9b)' }}>{title}</h3>
      {children}
    </section>
  )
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
    <div style={{ display: 'grid', gap: 8, gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))' }}>
      {items.map((item, idx) => (
        <div
          key={`${item.slot}-${item.name}-${idx}`}
          style={{
            position: 'relative',
            zIndex: openCardIndex === idx ? 40 : 1,
            border: '1px solid var(--border, rgba(255,255,255,0.1))',
            borderRadius: 5,
            padding: 8,
            background: 'rgba(0,0,0,0.18)',
            transition: 'border-color 120ms ease, background 120ms ease',
          }}
          onMouseEnter={() => setOpenCardIndex(idx)}
          onMouseLeave={() => setOpenCardIndex((current) => (current === idx ? null : current))}
        >
          {openCardIndex === idx && (
            <div
              role="tooltip"
              aria-label="Item details"
              style={{
                position: 'absolute',
                top: 8,
                right: 8,
                zIndex: 60,
                pointerEvents: 'none',
                width: 360,
                maxWidth: 'min(360px, 82vw)',
                maxHeight: 280,
                overflowY: 'auto',
                padding: 12,
                borderRadius: 8,
                border: '1px solid var(--border, rgba(255,255,255,0.18))',
                background: 'rgba(15,15,15,0.98)',
                boxShadow: '0 12px 28px rgba(0,0,0,0.45)',
                backdropFilter: 'blur(2px)',
              }}
            >
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10, fontSize: 11 }}>
                <div>
                  <div style={{ fontSize: 12, fontWeight: 600, lineHeight: 1.35 }}>{item.name}</div>
                  {item.base !== item.name && (
                    <div style={{ fontSize: 11, color: 'var(--text-dim, #9b9b9b)', marginTop: 2 }}>{item.base}</div>
                  )}
                </div>

                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                  <InfoChip label="Slot" size="sm">{item.slot}</InfoChip>
                  <InfoChip label="Rarity" size="sm">{item.rarity}</InfoChip>
                  {item.itemLevel !== null && <InfoChip label="iLvl" size="sm">{item.itemLevel}</InfoChip>}
                  {item.requiredLevel !== null && <InfoChip label="Level" size="sm">{item.requiredLevel}</InfoChip>}
                  {item.levelInterval && (
                    <InfoChip label="Range" size="sm">{`${item.levelInterval[0]}-${item.levelInterval[1]}`}</InfoChip>
                  )}
                  <InfoChip label="Mods" size="sm">{item.mods.length}</InfoChip>
                  {item.corrupted && <InfoChip label="State" size="sm">Corrupted</InfoChip>}
                </div>

                <div>
                  <div style={{ fontSize: 10, color: 'var(--text-dim, #9b9b9b)', marginBottom: 4, letterSpacing: 0.2 }}>
                    Modifiers
                  </div>
                  {item.mods.length > 0 ? (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                      {item.mods.map((mod, modIdx) => (
                        <div
                          key={`${item.name}-mod-${modIdx}`}
                          style={{
                            lineHeight: 1.35,
                            padding: '3px 6px',
                            borderRadius: 4,
                            background: 'rgba(255,255,255,0.035)',
                          }}
                        >
                          {mod}
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div style={{ color: 'var(--text-dim, #9b9b9b)' }}>No explicit mods found.</div>
                  )}
                </div>
              </div>
            </div>
          )}

          <div
            style={{
              position: 'absolute',
              top: 8,
              right: 8,
              fontSize: 10,
              color: 'var(--text-dim, #9b9b9b)',
              pointerEvents: 'none',
              opacity: 0.9,
            }}
          >
            Hover for details
          </div>

          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
            <div style={{ minWidth: 0 }}>
              <div
                style={{
                  fontWeight: 600,
                  fontSize: 12,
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
                    color: 'var(--text-dim, #9b9b9b)',
                    marginTop: 2,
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
          </div>
          <div style={{ marginTop: 6, display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            <InfoChip label="Slot" size="sm">{item.slot}</InfoChip>
            <InfoChip label="Rarity" size="sm">{item.rarity}</InfoChip>
            {item.itemLevel !== null && <InfoChip label="iLvl" size="sm">{item.itemLevel}</InfoChip>}
              {item.requiredLevel !== null && <InfoChip label="Level" size="sm">{item.requiredLevel}</InfoChip>}
              {item.levelInterval && (
                <InfoChip label="Range" size="sm">{`${item.levelInterval[0]}-${item.levelInterval[1]}`}</InfoChip>
              )}
            {item.corrupted && <InfoChip label="State" size="sm">Corrupted</InfoChip>}
            {item.mods.length > 0 && <InfoChip label="Mods" size="sm">{item.mods.length}</InfoChip>}
          </div>
        </div>
      ))}
    </div>
  )
}

function Panel({ ctx }: { ctx: ScalpelPluginContext }): JSX.Element {
  const [input, setInput] = useState('')
  const [build, setBuild] = useState<ImportedBuild | null>(() => loadStoredBuild())
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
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

      <Section title="Import Input">
        <Textarea
          rows={4}
          fullWidth
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Paste a PoB code, pobb.in URL, XML export, or .build JSON"
        />

        <div style={{ marginTop: 8, display: 'flex', gap: 8, flexWrap: 'wrap' }}>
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

          {build && (
            <Button variant="ghost" onClick={onClear}>
              Clear Imported Build
            </Button>
          )}
        </div>

        <div style={{ marginTop: 8 }}>
          <ErrorBanner message={error} inline />
        </div>
      </Section>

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
            <Section title="Skill Sets">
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
            </Section>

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
