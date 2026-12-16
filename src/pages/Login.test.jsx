import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import axios from 'axios';
import Login from './Login';

jest.mock('axios');
jest.mock('idb-keyval', () => ({ set: jest.fn() }));

function submit(username, password) {
  fireEvent.change(screen.getByPlaceholderText('Username'), { target: { value: username } });
  fireEvent.change(screen.getByPlaceholderText('Password'), { target: { value: password } });
  fireEvent.click(screen.getByText('Ingresar'));
}

const SESSION = { status: true, token: 'token-abc', id: 7, email: 'user@example.test', name: 'N', surname: 'S', role: 'Evaluator' };

describe('Login', () => {
  beforeEach(() => {
    jest.resetAllMocks();
    window.localStorage.clear();
    process.env.REACT_APP_API_URL = 'https://api.example.test';
    delete window.location;
    window.location = { href: '' };
  });

  test('sends the typed password in a POST body, never in the URL nor hashed', async () => {
    axios.post.mockResolvedValue({ data: { status: false } });
    render(<Login />);

    submit('user@example.test', 'secret');

    await waitFor(() => expect(axios.post).toHaveBeenCalledTimes(1));
    const [url, body, config] = axios.post.mock.calls[0];
    expect(url).toBe('https://api.example.test/login');
    expect(url).not.toMatch(/secret|user@example/);
    expect(body).toEqual({ email: 'user@example.test', password: 'secret' });
    expect(config).toEqual({ withCredentials: true });
    expect(axios).not.toHaveBeenCalled();
    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('Correo o contraseña incorrectos.');
    expect(alert).toHaveTextContent('Si no tienes tu contraseña o la olvidaste, pídela al administrador de SELB.');
  });

  test('keeps the session token for browsers that block third-party cookies', async () => {
    axios.post.mockResolvedValue({ data: SESSION });
    render(<Login />);

    submit('user@example.test', 'secret');

    await waitFor(() => expect(window.localStorage.getItem('selbToken')).toBe('token-abc'));
    expect(window.location.href).toBe('/');
  });

  test('explains the temporary block after too many failed attempts', async () => {
    axios.post.mockRejectedValue({ response: { status: 429 } });
    render(<Login />);

    submit('user@example.test', 'secret');

    expect(await screen.findByText(/Demasiados intentos fallidos/)).toBeInTheDocument();
  });

  test('tells an inactive account it is disabled, without entering', async () => {
    axios.post.mockResolvedValue({ data: { status: false, accountInactive: true } });
    render(<Login />);

    submit('user@example.test', 'secret');

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('Tu cuenta está desactivada. Contacta al administrador de SELB.');
    expect(alert).not.toHaveTextContent('Correo o contraseña incorrectos');
    expect(window.localStorage.getItem('selbToken')).toBeNull();
    expect(window.location.href).toBe('');
  });
});
