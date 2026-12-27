import type { CSSProperties } from 'react'
import { Dropdown, MenuItem } from '../components/Dropdown'
import { Icon } from '../components/Icon'
import { IconButton, Segmented } from '../components/ui'
import { MAX_OPTIONS, MIN_OPTIONS, OPTION_COLORS, POINT_PRESETS, TIME_PRESETS, optionLetter } from '../data'
import { ILLUSTRATED_MECHANICS, MECHANICS, headlineWords, parseNumber, questionIssues } from '../mechanics'
import type { GameModule, MediaType, Question } from '../types'
import { ImageUploader } from './ImageUploader'
import { FragmentsField } from './ModuleEditor'
import { RevealLab } from './RevealLab'

type Change = (patch: Partial<Question>) => void

const focusOption = (index: number) =>
  requestAnimationFrame(() => document.querySelector<HTMLInputElement>(`[data-option="${index}"]`)?.focus())

function PromptField({
  question,
  onChange,
  label = 'Питання',
  placeholder = 'Наприклад: Яка найдовша річка в Європі?',
  hint,
}: {
  question: Question
  onChange: Change
  label?: string
  placeholder?: string
  hint?: string
}) {
  return (
    <div className="field">
      <label htmlFor="question-prompt" className="field-label">
        {label}
      </label>
      <textarea
        id="question-prompt"
        className="prompt-input"
        rows={2}
        value={question.prompt}
        placeholder={placeholder}
        onChange={(event) => onChange({ prompt: event.target.value })}
      />
      {hint ? <span className="field-hint">{hint}</span> : null}
    </div>
  )
}

function TextField({
  id,
  label,
  value,
  placeholder,
  hint,
  type = 'text',
  onChange,
}: {
  id: string
  label: string
  value: string
  placeholder?: string
  hint?: string
  type?: string
  onChange: (value: string) => void
}) {
  return (
    <div className="field">
      <label htmlFor={id} className="field-label">
        {label}
      </label>
      <input
        id={id}
        type={type}
        className="input"
        value={value}
        placeholder={placeholder}
        onChange={(event) => onChange(event.target.value)}
      />
      {hint ? <span className="field-hint">{hint}</span> : null}
    </div>
  )
}

function MediaField({ question, onChange }: { question: Question; onChange: Change }) {
  return (
    <div className="field">
      <div className="field-label-row">
        <span className="field-label">Медіа</span>
        <Segmented<MediaType>
          label="Тип медіа"
          size="sm"
          value={question.mediaType}
          onChange={(mediaType) => onChange({ mediaType })}
          options={[
            { value: 'none', label: 'Немає', icon: 'ban' },
            { value: 'image', label: 'Фото', icon: 'image' },
            { value: 'video', label: 'Відео', icon: 'video' },
          ]}
        />
      </div>
      {question.mediaType === 'image' ? (
        <ImageUploader value={question.mediaUrl} onChange={(mediaUrl) => onChange({ mediaUrl })} />
      ) : question.mediaType === 'video' ? (
        <input
          type="url"
          className="input"
          aria-label="Посилання на відео"
          value={question.mediaUrl}
          placeholder="Посилання на YouTube або .mp4"
          onChange={(event) => onChange({ mediaUrl: event.target.value })}
        />
      ) : null}
    </div>
  )
}

function OptionsField({ question, onChange }: { question: Question; onChange: Change }) {
  const setOption = (index: number, value: string) =>
    onChange({ options: question.options.map((option, optionIndex) => (optionIndex === index ? value : option)) })

  const addOption = () => {
    if (question.options.length >= MAX_OPTIONS) return
    onChange({ options: [...question.options, ''] })
    focusOption(question.options.length)
  }

  const removeOption = (index: number) => {
    let correctIndex = question.correctIndex
    if (index === correctIndex) correctIndex = 0
    else if (index < correctIndex) correctIndex -= 1
    onChange({ options: question.options.filter((_, optionIndex) => optionIndex !== index), correctIndex })
  }

  return (
    <fieldset className="field">
      <div className="field-label-row">
        <legend className="field-label">Варіанти відповіді</legend>
        <span className="field-hint">Позначте правильний кружечком</span>
      </div>

      <div className="option-editor" role="radiogroup" aria-label="Правильна відповідь">
        {question.options.map((option, index) => {
          const isCorrect = index === question.correctIndex
          return (
            <div
              key={index}
              className={isCorrect ? 'option-row is-correct' : 'option-row'}
              style={{ '--option': OPTION_COLORS[index % OPTION_COLORS.length] } as CSSProperties}
            >
              <button
                type="button"
                role="radio"
                aria-checked={isCorrect}
                aria-label={`Варіант ${optionLetter(index)} правильний`}
                className="correct-toggle"
                onClick={() => onChange({ correctIndex: index })}
              >
                {isCorrect ? <Icon name="check" size={14} /> : null}
              </button>
              <span className="option-letter">{optionLetter(index)}</span>
              <input
                data-option={index}
                className="option-input"
                value={option}
                aria-label={`Варіант ${optionLetter(index)}`}
                placeholder={isCorrect ? 'Правильна відповідь' : 'Неправильна відповідь'}
                onChange={(event) => setOption(index, event.target.value)}
                onKeyDown={(event) => {
                  if (event.key !== 'Enter') return
                  event.preventDefault()
                  if (index < question.options.length - 1) focusOption(index + 1)
                  else addOption()
                }}
              />
              <IconButton
                icon="x"
                label={`Прибрати варіант ${optionLetter(index)}`}
                disabled={question.options.length <= MIN_OPTIONS}
                onClick={() => removeOption(index)}
              />
            </div>
          )
        })}
      </div>

      {question.options.length < MAX_OPTIONS ? (
        <button type="button" className="btn btn-ghost btn-sm" onClick={addOption}>
          <Icon name="plus" size={14} /> Додати варіант
        </button>
      ) : null}
    </fieldset>
  )
}

function PointsField({ question, onChange, label = 'Бали' }: { question: Question; onChange: Change; label?: string }) {
  return (
    <div className="field">
      <span className="field-label">{label}</span>
      <div className="chip-row">
        <Segmented<number>
          label={label}
          size="sm"
          value={question.points}
          onChange={(points) => onChange({ points })}
          options={POINT_PRESETS.map((value) => ({ value, label: value }))}
        />
        <input
          type="number"
          min={0}
          step={50}
          className="input input-narrow"
          aria-label="Власна кількість балів"
          value={question.points}
          onChange={(event) => onChange({ points: Math.max(0, Number(event.target.value) || 0) })}
        />
      </div>
    </div>
  )
}

function TimeField({ question, onChange, label = 'Час на відповідь' }: { question: Question; onChange: Change; label?: string }) {
  return (
    <div className="field">
      <span className="field-label">{label}</span>
      <Segmented<number>
        label={label}
        size="sm"
        value={question.timeLimit}
        onChange={(timeLimit) => onChange({ timeLimit })}
        options={TIME_PRESETS.map((value) => ({ value, label: value ? `${value} с` : '∞' }))}
      />
      <label className="field-inline-number">
        <span className="field-hint">Власний час, секунд</span>
        <input
          type="number"
          className="input input-narrow"
          min={0}
          step={1}
          value={question.timeLimit}
          aria-label={`${label}, секунд`}
          onChange={(event) => onChange({ timeLimit: Math.max(0, Math.floor(Number(event.target.value) || 0)) })}
        />
      </label>
      <span className="field-hint">0 — без обмеження часу.</span>
    </div>
  )
}

function MechanicFields({
  module,
  question,
  onChange,
  onModuleChange,
}: {
  module: GameModule
  question: Question
  onChange: Change
  onModuleChange: (patch: Partial<GameModule>) => void
}) {
  switch (module.mechanic) {
    case 'music':
    case 'video': {
      const isVideo = module.mechanic === 'video'
      return (
        <>
          <PromptField
            question={question}
            onChange={onChange}
            label="Завдання"
            placeholder={isVideo ? 'Що це за фільм?' : 'Назвіть виконавця і трек'}
          />
          <TextField
            id="question-media"
            type="url"
            label={isVideo ? 'Відео' : 'Трек'}
            value={question.mediaUrl}
            placeholder={isVideo ? 'Посилання на YouTube або .mp4' : 'Посилання на YouTube або .mp3'}
            hint={
              isVideo
                ? 'Між фрагментами екран темніє, тож кадр на паузі не підкаже відповідь.'
                : 'Відео YouTube під час гри закрите обкладинкою — чути лише звук.'
            }
            onChange={(mediaUrl) => onChange({ mediaUrl })}
          />
          <div className="field-grid">
            <div className="field">
              <label htmlFor="question-start" className="field-label">
                Старт фрагментів, с
              </label>
              <input
                id="question-start"
                type="number"
                min={0}
                className="input input-narrow"
                value={question.startAt}
                onChange={(event) => onChange({ startAt: Math.max(0, Number(event.target.value) || 0) })}
              />
              <span className="field-hint">{isVideo ? 'Наприклад, з упізнаваної сцени' : 'Наприклад, з початку приспіву'}</span>
            </div>
            <PointsField question={question} onChange={onChange} label="Бали за перший фрагмент" />
          </div>
          <TimeField question={question} onChange={onChange} />
          <FragmentsField
            label="Тривалість фрагментів, секунди · для всього модуля"
            fragments={module.settings.fragments}
            points={question.points}
            onChange={(fragments) => onModuleChange({ settings: { ...module.settings, fragments } })}
          />
          <TextField
            id="question-answer"
            label="Правильна відповідь"
            value={question.answer}
            placeholder={isVideo ? 'Назва фільму' : 'Виконавець — Назва'}
            onChange={(answer) => onChange({ answer })}
          />
          {isVideo ? null : (
            <TextField
              id="question-reveal"
              type="url"
              label="Відео для правильної відповіді"
              value={question.revealUrl ?? ''}
              placeholder="YouTube або .mp4 — необов’язково"
              hint="Запуститься на екрані після «Показати відповідь» (наприклад, сама реклама). Порожньо — покажемо відео треку, якщо це YouTube."
              onChange={(revealUrl) => onChange({ revealUrl })}
            />
          )}
        </>
      )
    }

    case 'pixel':
      return (
        <>
          <PromptField question={question} onChange={onChange} label="Завдання" placeholder="Що на картинці?" />
          <ImageUploader value={question.mediaUrl} onChange={(mediaUrl) => onChange({ mediaUrl })} />
          {question.mediaUrl ? (
            <RevealLab
              src={question.mediaUrl}
              seed={question.id}
              points={question.points}
              settings={module.settings}
              onSettings={(patch) => onModuleChange({ settings: { ...module.settings, ...patch } })}
            />
          ) : null}
          <TextField
            id="question-answer"
            label="Правильна відповідь"
            value={question.answer}
            placeholder="Що зображено"
            onChange={(answer) => onChange({ answer })}
          />
          <PointsField question={question} onChange={onChange} label="Бали за перший крок" />
          <TimeField question={question} onChange={onChange} />
        </>
      )

    case 'headline': {
      const words = headlineWords(question.answer)
      return (
        <>
          <div className="field">
            <label htmlFor="question-answer" className="field-label">
              Заголовок новини
            </label>
            <textarea
              id="question-answer"
              className="prompt-input"
              rows={2}
              value={question.answer}
              placeholder="Наполеон пішов на штурм під Ватерлоо"
              onChange={(event) => onChange({ answer: event.target.value })}
            />
            {words.length ? (
              <span className="field-hint">
                Гравці побачать: <strong className="initials">{words.map((word) => word.initial).join(' ')}</strong>
              </span>
            ) : null}
          </div>
          <TextField
            id="question-prompt"
            label="Підказка-тема"
            value={question.prompt}
            placeholder="Наприклад: Історія, 1815 рік"
            hint="Необов’язково. Показується над літерами."
            onChange={(prompt) => onChange({ prompt })}
          />
          <TimeField question={question} onChange={onChange} />
        </>
      )
    }

    case 'closest':
      return (
        <>
          <PromptField question={question} onChange={onChange} placeholder="Яка висота Евересту?" />
          <div className="field-grid">
            <TextField
              id="question-answer"
              label="Правильне число"
              value={question.answer}
              placeholder="8849"
              hint={Number.isFinite(parseNumber(question.answer)) || !question.answer ? undefined : 'Тут має бути число'}
              onChange={(answer) => onChange({ answer })}
            />
            <TextField
              id="question-unit"
              label="Одиниця"
              value={question.unit ?? ''}
              placeholder="м, кг, рік…"
              onChange={(unit) => onChange({ unit })}
            />
          </div>
          <TimeField question={question} onChange={onChange} />
        </>
      )

    case 'clues': {
      const clues = question.clues?.length ? question.clues : ['', '', '']
      const setClue = (index: number, value: string) => onChange({ clues: clues.map((clue, itemIndex) => (itemIndex === index ? value : clue)) })
      return (
        <>
          <PromptField question={question} onChange={onChange} label="Завдання" placeholder="Що це за фільм?" />
          <div className="field">
            <div className="field-label-row">
              <span className="field-label">Погані описи</span>
              <span className="field-hint">від найгіршого до найзрозумілішого</span>
            </div>
            {clues.map((clue, index) => (
              <div key={index} className="chip-row clue-row">
                <span className="clue-index">{index + 1}</span>
                <textarea
                  className="input clue-input"
                  rows={2}
                  value={clue}
                  aria-label={`Опис ${index + 1}`}
                  placeholder={
                    index === 0
                      ? 'Дорогий круїз закінчується погано через погану погоду'
                      : index === clues.length - 1
                        ? 'Майже очевидний опис'
                        : 'Трохи зрозуміліше'
                  }
                  onChange={(event) => setClue(index, event.target.value)}
                />
                <IconButton
                  icon="x"
                  label="Прибрати опис"
                  disabled={clues.length <= 2}
                  onClick={() => onChange({ clues: clues.filter((_, itemIndex) => itemIndex !== index) })}
                />
              </div>
            ))}
            {clues.length < 5 ? (
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => onChange({ clues: [...clues, ''] })}>
                <Icon name="plus" size={14} /> Опис
              </button>
            ) : null}
          </div>
          <div className="field-grid">
            <PointsField question={question} onChange={onChange} label="Бали за перший опис" />
            <TextField
              id="question-answer"
              label="Правильна відповідь"
              value={question.answer}
              placeholder="Титанік"
              onChange={(answer) => onChange({ answer })}
            />
          </div>
          <TimeField question={question} onChange={onChange} />
        </>
      )
    }

    case 'list':
      return (
        <>
          <PromptField
            question={question}
            onChange={onChange}
            label="Тема або завдання"
            placeholder="Назвіть якомога більше столиць Європи"
          />
          <div className="field">
            <p className="callout callout-accent">Правильні варіанти не задаються наперед — ведучий оцінює кожне слово під час раунду.</p>
          </div>
          <div className="field-grid">
            <PointsField question={question} onChange={onChange} label="Бали за кожну правильну відповідь" />
            <TimeField question={question} onChange={onChange} />
          </div>
        </>
      )

    case 'draw':
      return (
        <>
          <TextField
            id="question-answer"
            label="Слово для малювання"
            value={question.answer}
            placeholder="Жираф"
            hint="Його побачить лише капітан, що малює."
            onChange={(answer) => onChange({ answer })}
          />
          <TextField
            id="question-prompt"
            label="Тема-підказка"
            value={question.prompt}
            placeholder="Тварини"
            hint="Показується всім на екрані."
            onChange={(prompt) => onChange({ prompt })}
          />
          <div className="field-grid">
            <PointsField question={question} onChange={onChange} label="Бали тому, хто вгадав" />
            <TimeField question={question} onChange={onChange} label="Час на відповідь після малювання" />
          </div>
        </>
      )

    case 'blitz':
      return (
        <>
          <PromptField question={question} onChange={onChange} placeholder="Столиця Австралії?" />
          <TextField
            id="question-answer"
            label="Правильна відповідь"
            value={question.answer}
            placeholder="Канберра"
            onChange={(answer) => onChange({ answer })}
          />
          <PointsField question={question} onChange={onChange} />
          <TimeField question={question} onChange={onChange} />
        </>
      )

    default:
      return (
        <>
          <PromptField question={question} onChange={onChange} />
          <MediaField question={question} onChange={onChange} />
          <OptionsField question={question} onChange={onChange} />
          <div className="field-grid">
            {MECHANICS[module.mechanic].usesPoints ? <PointsField question={question} onChange={onChange} /> : null}
            <TimeField question={question} onChange={onChange} />
          </div>
        </>
      )
  }
}

export function QuestionEditor({
  module,
  modules,
  question,
  onChange,
  onModuleChange,
  onDuplicate,
  onDelete,
  onMove,
  transferTargets,
  onTransfer,
}: {
  module: GameModule
  modules: GameModule[]
  question: Question
  onChange: Change
  onModuleChange: (patch: Partial<GameModule>) => void
  onDuplicate: () => void
  onDelete: () => void
  onMove: (direction: -1 | 1) => void
  transferTargets: { scenarioId: string; moduleId?: string; label: string }[]
  onTransfer: (scenarioId: string, moduleId?: string) => void
}) {
  const issues = questionIssues(module.mechanic, question)

  return (
    <div className="question-editor">
      <header className="editor-toolbar">
        <label className="select-inline">
          <span className="sr-only">Модуль</span>
          <span className="round-dot" style={{ '--round': module.color } as CSSProperties} />
          <select value={question.moduleId} onChange={(event) => onChange({ moduleId: event.target.value })}>
            {modules.map((item) => (
              <option key={item.id} value={item.id}>
                {MECHANICS[item.mechanic].emoji} {item.name}
              </option>
            ))}
          </select>
        </label>

        <div className="toolbar-actions">
          {transferTargets.length ? (
            <Dropdown ariaLabel="Перенести питання до іншої гри" label={<Icon name="shuffle" size={16} />} align="right">
              {(close) => (
                <>
                  <div className="menu-label">Перенести питання до гри та сумісного модуля</div>
                  {transferTargets.map((target) => (
                    <MenuItem
                      key={`${target.scenarioId}:${target.moduleId ?? 'new'}`}
                      icon="shuffle"
                      label={target.label}
                      onClick={() => {
                        onTransfer(target.scenarioId, target.moduleId)
                        close()
                      }}
                    />
                  ))}
                </>
              )}
            </Dropdown>
          ) : null}
          <IconButton icon="up" label="Перемістити вище" onClick={() => onMove(-1)} />
          <IconButton icon="down" label="Перемістити нижче" onClick={() => onMove(1)} />
          <IconButton icon="copy" label="Дублювати" onClick={onDuplicate} />
          <IconButton icon="trash" label="Видалити питання" tone="danger" onClick={onDelete} />
        </div>
      </header>

      <MechanicFields module={module} question={question} onChange={onChange} onModuleChange={onModuleChange} />

      {ILLUSTRATED_MECHANICS.includes(module.mechanic) ? (
        <div className="field">
          <ImageUploader
            label={
              <>
                {module.mechanic === 'list' ? 'Фон завдання раунду' : 'Зображення до питання'} <span className="field-hint">необов’язково</span>
              </>
            }
            value={question.image ?? ''}
            onChange={(image) => onChange({ image })}
          />
          <span className="field-hint">
            {module.mechanic === 'list'
              ? 'Буде фоном завдання на великому екрані під час раунду.'
              : module.mechanic === 'draw'
              ? 'З’явиться на екрані після відповіді — щоб не підказати слово.'
              : 'Показується на екрані над питанням.'}
          </span>
        </div>
      ) : null}

      {issues.length ? (
        <div className="callout callout-warning" role="status">
          <Icon name="alert" size={16} />
          <div>
            <strong>Питання не потрапить у гру, поки не виправите:</strong>
            <ul>
              {issues.map((issue) => (
                <li key={issue}>{issue}</li>
              ))}
            </ul>
          </div>
        </div>
      ) : (
        <p className="saved-hint">
          <Icon name="check" size={14} /> Готово до гри · зміни збережено
        </p>
      )}

      <div className="field">
        <label htmlFor="question-explanation" className="field-label">
          Пояснення до правильної відповіді <span className="field-hint">необов’язково</span>
        </label>
        <textarea
          id="question-explanation"
          className="prompt-input"
          rows={3}
          value={question.explanation ?? ''}
          placeholder="Короткий цікавий факт або чому це правильна відповідь"
          onChange={(event) => onChange({ explanation: event.target.value })}
        />
      </div>
    </div>
  )
}
