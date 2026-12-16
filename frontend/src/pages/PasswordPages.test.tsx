import { afterEach, describe, expect, it, vi } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'

vi.mock('../api/client', () => ({ api: { post: vi.fn().mockResolvedValue({}) }, errorMessage: () => 'error' }))
vi.mock('../auth/AuthContext', () => ({ useAuth: () => ({ user: null, refreshUser: vi.fn() }) }))
import { api } from '../api/client'
import { setLang } from '../i18n'
import { ForgotPassword, ResetPassword } from './PasswordPages'

afterEach(() => setLang('en'))

describe('password reset', () => {
  it('requests a link and shows a neutral confirmation', async () => {
    render(<MemoryRouter><ForgotPassword /></MemoryRouter>)
    await userEvent.type(screen.getByLabelText('E-mail'), 'ania@test.pl')
    await userEvent.click(screen.getByRole('button', { name: 'Send link' }))
    await waitFor(() => expect(api.post).toHaveBeenCalledWith('/auth/forgot-password', { email: 'ania@test.pl' }))
    expect(await screen.findByRole('status')).toHaveTextContent('If an account')
  })

  it('sets a new password only when both fields match', async () => {
    render(<MemoryRouter initialEntries={['/reset-password?token=abc123']}><ResetPassword /></MemoryRouter>)
    await userEvent.type(screen.getByLabelText('New password'), 'NewPassw0rd1')
    await userEvent.type(screen.getByLabelText('Repeat password'), 'Different123')
    await userEvent.click(screen.getByRole('button', { name: 'Set password' }))
    expect(await screen.findByRole('alert')).toBeInTheDocument()
    expect(api.post).not.toHaveBeenCalledWith('/auth/reset-password', expect.anything())

    await userEvent.clear(screen.getByLabelText('Repeat password'))
    await userEvent.type(screen.getByLabelText('Repeat password'), 'NewPassw0rd1')
    await userEvent.click(screen.getByRole('button', { name: 'Set password' }))
    await waitFor(() => expect(api.post).toHaveBeenCalledWith('/auth/reset-password', { token: 'abc123', password: 'NewPassw0rd1' }))
  })

  it('shows an error instead of the form when the link has no token', () => {
    render(<MemoryRouter initialEntries={['/reset-password']}><ResetPassword /></MemoryRouter>)
    expect(screen.getByRole('alert')).toHaveTextContent('no token')
  })

  it('renders in Polish after switching the language', () => {
    setLang('pl')
    render(<MemoryRouter initialEntries={['/reset-password']}><ResetPassword /></MemoryRouter>)
    expect(screen.getByRole('alert')).toHaveTextContent('Brak tokenu')
  })
})
