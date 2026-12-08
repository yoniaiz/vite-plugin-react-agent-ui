import { type Attachment, removeAttachment, useInvoiceState } from "../store"
import { Card } from "./Card"

function AttachmentRow({ attachment, onRemove }: { attachment: Attachment; onRemove: (id: string) => void }) {
  return (
    <div className="attachment">
      <span>{attachment.name}</span>
      <span className="muted">{attachment.size}</span>
      <button type="button" className="icon" aria-label="Remove" onClick={() => onRemove(attachment.id)}>
        ×
      </button>
    </div>
  )
}

export function Attachments() {
  const { attachments } = useInvoiceState()
  return (
    <Card title="Attachments">
      {attachments.length === 0 && <div className="muted">No files attached.</div>}
      {attachments.map((attachment) => (
        <AttachmentRow key={attachment.id} attachment={attachment} onRemove={removeAttachment} />
      ))}
    </Card>
  )
}
