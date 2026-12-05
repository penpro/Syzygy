import {
  $applyNodeReplacement,
  DecoratorNode,
  type EditorConfig,
  type LexicalNode,
  type NodeKey,
  type SerializedLexicalNode,
  type Spread,
} from 'lexical'
import type { ReactElement } from 'react'
import { sourceReferenceLabel, useSourceReferenceState } from '../SourceReferenceContext'

export type SerializedSourceReferenceNode = Spread<
  {
    sourceId: string
    type: 'source-reference'
    version: 1
  },
  SerializedLexicalNode
>

function validSourceId(value: unknown): value is string {
  return typeof value === 'string' && /^[A-Za-z0-9][A-Za-z0-9._:@-]{0,199}$/.test(value)
}

function SourceReferenceChip({ sourceId }: { sourceId: string }) {
  const { sources } = useSourceReferenceState()
  const reference = sourceReferenceLabel(sources, sourceId)
  return (
    <span
      className={`source-reference-chip${reference.missing ? ' missing' : ''}${reference.archived ? ' archived' : ''}`}
      data-source-id={sourceId}
      aria-label={`Source citation: ${reference.label}${reference.archived ? ' (archived source)' : ''}`}
      title={reference.missing
        ? 'This source is not available in the shared project.'
        : reference.archived
          ? `Cites archived source ${sourceId}`
          : `Cites source ${sourceId}`}
    >
      <span aria-hidden="true">Source</span>
      {reference.label}
    </span>
  )
}

/** Inline project-relative source citation. The stable ID is the only persisted display input. */
export class SourceReferenceNode extends DecoratorNode<ReactElement> {
  __sourceId: string

  static getType(): string {
    return 'source-reference'
  }

  static clone(node: SourceReferenceNode): SourceReferenceNode {
    return new SourceReferenceNode(node.__sourceId, node.__key)
  }

  static importJSON(serializedNode: SerializedSourceReferenceNode): SourceReferenceNode {
    if (!validSourceId(serializedNode.sourceId)) throw new Error('Source citation requires a stable sourceId')
    return new SourceReferenceNode(serializedNode.sourceId)
  }

  constructor(sourceId = '', key?: NodeKey) {
    super(key)
    // Yjs constructs registered nodes with no arguments before applying shared properties.
    this.__sourceId = sourceId
  }

  createDOM(_config: EditorConfig): HTMLElement {
    const element = document.createElement('span')
    element.className = 'source-reference-host'
    return element
  }

  updateDOM(): false {
    return false
  }

  decorate(): ReactElement {
    return <SourceReferenceChip sourceId={this.getSourceId()} />
  }

  exportJSON(): SerializedSourceReferenceNode {
    if (!validSourceId(this.__sourceId)) throw new Error('Source citation requires a stable sourceId')
    return {
      ...super.exportJSON(),
      sourceId: this.__sourceId,
      type: 'source-reference',
      version: 1,
    }
  }

  getSourceId(): string {
    return this.getLatest().__sourceId
  }

  getTextContent(): string {
    return `[source:${this.getSourceId()}]`
  }

  isInline(): true {
    return true
  }
}

export function $createSourceReferenceNode(sourceId: string): SourceReferenceNode {
  if (!validSourceId(sourceId)) throw new Error('Source citation requires a stable sourceId')
  return $applyNodeReplacement(new SourceReferenceNode(sourceId))
}

export function $isSourceReferenceNode(node: LexicalNode | null | undefined): node is SourceReferenceNode {
  return node instanceof SourceReferenceNode
}
