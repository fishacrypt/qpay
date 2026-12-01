import type { Transfer } from '@/lib/api'
import { formatTusd8 } from '@/lib/qday'
import { fmtDateTime, timeAgo } from '@/lib/format'
import { dirOf } from '@/lib/activity'
import { AddressLink, Badge, Table, TxLink } from './ui'

export function TransferTable({ items, me }: { items: Transfer[]; me?: string }) {
  return (
    <Table head={['Tx hash', 'From', 'To', 'Amount', 'Status', 'Time']}>
      {items.map((t) => {
        const d = me ? dirOf(t, me) : null
        return (
          <tr key={`${t.hash}-${t.logIndex}`} className="border-b border-line last:border-0">
            <td className="td"><TxLink hash={t.hash} /></td>
            <td className="td"><AddressLink address={t.from} /></td>
            <td className="td"><AddressLink address={t.to} /></td>
            <td className="td whitespace-nowrap">
              <span className={d === 'in' ? 'text-brand' : d === 'out' ? 'text-danger' : ''}>
                {d === 'in' ? '+' : d === 'out' ? '−' : ''}
                {formatTusd8(t.value, 4)}
              </span>
              <span className="ml-1 text-ink-3">tUSD8</span>
            </td>
            <td className="td"><Badge status="success">Success</Badge></td>
            <td className="td whitespace-nowrap text-ink-2" title={fmtDateTime(t.time)}>
              {timeAgo(t.time)}
            </td>
          </tr>
        )
      })}
    </Table>
  )
}
