import { describe, expect, it } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import {
  SuggestionGenerateControlContent,
  type SuggestionGenerateControlContentProps,
} from './SuggestionGenerateControl'

const baseProps: SuggestionGenerateControlContentProps = {
  direction: '',
  phase: 'idle',
  message: '',
  route: 'local',
  remoteModel: '',
  localAvailable: true,
  generateDisabled: false,
  onDirection: () => {},
  onRoute: () => {},
  onRemoteModel: () => {},
  onGenerate: () => {},
  onCancel: () => {},
}

describe('suggestion generate control', () => {
  it('offers the local run with an optional direction when the model is available', () => {
    const markup = renderToStaticMarkup(<SuggestionGenerateControlContent {...baseProps} />)
    expect(markup).toContain('Suggest with local AI')
    expect(markup).toContain('Optional direction for the model')
    expect(markup).toContain('Local model (default)')
    expect(markup).not.toContain('disabled')
    expect(markup).not.toContain('Local AI is off')
    expect(markup).not.toContain('Remote model ID')
  })

  it('states honestly why the control is unavailable instead of hiding it', () => {
    const markup = renderToStaticMarkup(
      <SuggestionGenerateControlContent {...baseProps} localAvailable={false} generateDisabled={true} />,
    )
    expect(markup).toContain('disabled')
    expect(markup).toContain('Local AI is off or no text model is loaded. Manual suggestions still work.')
  })

  it('discloses the remote route and exposes its model input', () => {
    const markup = renderToStaticMarkup(
      <SuggestionGenerateControlContent {...baseProps} route="anthropic" remoteModel="claude-sonnet-5" />,
    )
    expect(markup).toContain('Suggest with Anthropic')
    expect(markup).toContain('Remote model ID')
    expect(markup).toContain('claude-sonnet-5')
    expect(markup).toContain('This route sends the frozen draft and direction to Anthropic.')
    expect(markup).toContain('The native')
    expect(markup).toContain('disclosure asks before anything leaves this computer. The local model remains the default.')
    expect(markup).not.toContain('Local AI is off')
  })

  it('exposes cancellation while running and surfaces errors as alerts', () => {
    const running = renderToStaticMarkup(
      <SuggestionGenerateControlContent {...baseProps} phase="running" message="Generating a proposal locally…" />,
    )
    expect(running).toContain('Cancel')
    expect(running).toContain('Generating a proposal locally…')
    const failed = renderToStaticMarkup(
      <SuggestionGenerateControlContent {...baseProps} phase="error" message="The local model returned an empty proposal; run it again" />,
    )
    expect(failed).toContain('role="alert"')
    expect(failed).toContain('The local model returned an empty proposal; run it again')
  })
})
