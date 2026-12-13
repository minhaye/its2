import '@testing-library/jest-dom/vitest';
import {cleanup} from '@testing-library/react';
import {afterEach, beforeEach} from 'vitest';

// Each test starts with no stored data and no form drafts (sessionStorage).
beforeEach(() => {localStorage.clear(); sessionStorage.clear();});
afterEach(() => {cleanup();});
