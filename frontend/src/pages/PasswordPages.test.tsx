import { describe, expect, it, vi } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'

vi.mock('../api/client', () => ({ api: { post: vi.fn().mockResolvedValue({}) }, errorMessage: () => 'błąd' }))
vi.mock('../auth/AuthContext', () => ({ useAuth: () => ({ user: null, refreshUser: vi.fn() }) }))
import { api } from '../api/client'
import { ForgotPassword, ResetPassword } from './PasswordPages'

describe('reset hasła', () => {
  it('wysyła prośbę o link i pokazuje neutralne potwierdzenie', async () => {
    render(<MemoryRouter><ForgotPassword /></MemoryRouter>)
    await userEvent.type(screen.getByLabelText('E-mail'), 'ania@test.pl')
    await userEvent.click(screen.getByRole('button', { name: 'Wyślij link' }))
    await waitFor(() => expect(api.post).toHaveBeenCalledWith('/auth/forgot-password', { email: 'ania@test.pl' }))
    expect(await screen.findByRole('status')).toHaveTextContent('Jeśli konto')
  })

  it('ustawia nowe hasło tylko gdy oba pola są zgodne', async () => {
    render(<MemoryRouter initialEntries={['/reset-password?token=abc123']}><ResetPassword /></MemoryRouter>)
    await userEvent.type(screen.getByLabelText('Nowe hasło'), 'NoweHaslo123')
    await userEvent.type(screen.getByLabelText('Powtórz hasło'), 'Inne12345')
    await userEvent.click(screen.getByRole('button', { name: 'Ustaw hasło' }))
    expect(await screen.findByRole('alert')).toBeInTheDocument()
    expect(api.post).not.toHaveBeenCalledWith('/auth/reset-password', expect.anything())

    await userEvent.clear(screen.getByLabelText('Powtórz hasło'))
    await userEvent.type(screen.getByLabelText('Powtórz hasło'), 'NoweHaslo123')
    await userEvent.click(screen.getByRole('button', { name: 'Ustaw hasło' }))
    await waitFor(() => expect(api.post).toHaveBeenCalledWith('/auth/reset-password', { token: 'abc123', password: 'NoweHaslo123' }))
  })

  it('bez tokenu w linku pokazuje błąd zamiast formularza', () => {
    render(<MemoryRouter initialEntries={['/reset-password']}><ResetPassword /></MemoryRouter>)
    expect(screen.getByRole('alert')).toHaveTextContent('Brak tokenu')
  })
})
