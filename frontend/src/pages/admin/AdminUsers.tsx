import { useState } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { useMutation, useQuery, useQueryClient, keepPreviousData } from '@tanstack/react-query'
import { api, errorMessage } from '../../api/client'
import type { Page, Role, User } from '../../api/types'
import { useAuth } from '../../auth/AuthContext'
import { Badge, Button, Card, ErrorBox, Input, PageHeader, Select, Spinner } from '../../components/ui'
import { useDebounced } from '../../lib/hooks'
import { ROLE } from '../../lib/labels'

export default function AdminUsers() {
  const { user: me } = useAuth()
  const qc = useQueryClient()
  const [q, setQ] = useState('')
  const [page, setPage] = useState(0)
  const dq = useDebounced(q)

  const users = useQuery({
    queryKey: ['admin', 'users', dq, page],
    queryFn: async () => (await api.get<Page<User>>('/admin/users', { params: { q: dq || undefined, page, size: 20 } })).data,
    placeholderData: keepPreviousData,
  })
  const refresh = () => qc.invalidateQueries({ queryKey: ['admin'] })
  const setRole = useMutation({ mutationFn: async ({ id, role }: { id: number; role: Role }) => api.patch(`/admin/users/${id}/role`, { role }), onSuccess: refresh })
  const setEnabled = useMutation({ mutationFn: async ({ id, enabled }: { id: number; enabled: boolean }) => api.patch(`/admin/users/${id}/enabled`, { enabled }), onSuccess: refresh })

  const error = setRole.error ?? setEnabled.error

  return (
    <>
      <PageHeader title="Użytkownicy" subtitle="Zarządzanie rolami i dostępem do kont" />
      <div className="mb-3 max-w-sm"><Input placeholder="Szukaj po e-mailu lub nazwie…" value={q} onChange={(e) => { setQ(e.target.value); setPage(0) }} /></div>
      {error && <div className="mb-3"><ErrorBox message={errorMessage(error)} /></div>}
      {users.isLoading ? <Spinner /> : (
        <Card className="overflow-x-auto p-0">
          <table className="w-full text-sm">
            <thead className="bg-slate-900/[0.03] text-left text-xs uppercase tracking-wider text-slate-500 dark:bg-white/[0.03]">
              <tr><th className="px-4 py-2">Użytkownik</th><th>Rola</th><th>Status</th><th /></tr>
            </thead>
            <tbody>
              {users.data?.content.map((u) => (
                <tr key={u.id} className="border-t border-slate-200/70 dark:border-white/[0.06]">
                  <td className="px-4 py-2">
                    <div className="font-medium">{u.displayName}</div>
                    <div className="text-xs text-slate-500">{u.email}</div>
                  </td>
                  <td>
                    <Select className="w-40 py-1" value={u.role} disabled={u.id === me?.id} aria-label={`Rola: ${u.email}`} onChange={(e) => setRole.mutate({ id: u.id, role: e.target.value as Role })}>
                      {(Object.keys(ROLE) as Role[]).map((r) => <option key={r} value={r}>{ROLE[r]}</option>)}
                    </Select>
                  </td>
                  <td>{u.enabled ? <Badge tone="green">aktywne</Badge> : <Badge tone="red">zablokowane</Badge>}</td>
                  <td className="pr-4 text-right">
                    {u.id !== me?.id && (
                      <Button size="sm" variant="secondary" onClick={() => setEnabled.mutate({ id: u.id, enabled: !u.enabled })}>{u.enabled ? 'Zablokuj' : 'Odblokuj'}</Button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}
      {users.data && (
        <div className="mt-3 flex items-center justify-between text-sm text-slate-500">
          <span>{users.data.totalElements} kont · strona {users.data.number + 1} z {Math.max(1, users.data.totalPages)}</span>
          <div className="flex gap-2">
            <Button variant="secondary" size="sm" disabled={page === 0} onClick={() => setPage((p) => p - 1)} aria-label="Poprzednia strona"><ChevronLeft className="h-4 w-4" /></Button>
            <Button variant="secondary" size="sm" disabled={page + 1 >= users.data.totalPages} onClick={() => setPage((p) => p + 1)} aria-label="Następna strona"><ChevronRight className="h-4 w-4" /></Button>
          </div>
        </div>
      )}
    </>
  )
}
