import React from 'react';
import { act, render, screen } from '@testing-library/react';
import { get } from 'idb-keyval';
import HomePage from './HomePage';
import { PENDING_CHANGED_EVENT } from '../services/pendingTests';

jest.mock('idb-keyval', () => ({ get: jest.fn(), set: jest.fn() }));
jest.mock('sweetalert2', () => ({ fire: jest.fn() }));
jest.mock('../components/DashboardHome', () => ({ pendingTests }) => <p>{`pendientes: ${pendingTests.length}`}</p>);

test('the pending tests of the home screen follow a send made from the prompt', async () => {
  const store = { completedTests: [[{}, {}], [{}, {}]], backupTest: [[{}, {}], [{}, {}]] };
  get.mockImplementation(async (key) => store[key]);
  render(<HomePage />);
  expect(await screen.findByText('pendientes: 2')).toBeInTheDocument();

  store.completedTests = [];
  await act(async () => {
    window.dispatchEvent(new Event(PENDING_CHANGED_EVENT));
  });
  expect(await screen.findByText('pendientes: 0')).toBeInTheDocument();
});
