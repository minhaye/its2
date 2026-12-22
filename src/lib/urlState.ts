import {useEffect, useRef, useState} from 'react';
import {useLocation, useNavigationType, useSearchParams} from 'react-router-dom';

/**
 * Filter values kept in React state and mirrored to the URL query (history replace), so they
 * survive opening a detail page and coming back.
 *
 * Inputs must not be bound to the URL directly: React Router applies URL updates as transitions,
 * so a text box bound to the URL reverts to its previous value after every keystroke, drops
 * characters when typing fast and breaks Japanese IME composition. Here the state updates
 * synchronously and the URL follows it. A navigation to the page with other parameters (a link,
 * back/forward) loads them; the hook's own replace writes are not read back.
 */
export function useUrlFilterState<T>(
  read: (params: URLSearchParams) => T,
  write: (value: T) => URLSearchParams,
): [T, (next: T | ((prev: T) => T)) => void] {
  const [searchParams, setSearchParams] = useSearchParams();
  const location = useLocation();
  const navigationType = useNavigationType();
  const [value, setValue] = useState<T>(() => read(searchParams));

  const readRef = useRef(read);
  const writeRef = useRef(write);
  const searchRef = useRef(location.search);
  const setParamsRef = useRef(setSearchParams);
  useEffect(() => {
    readRef.current = read;
    writeRef.current = write;
    searchRef.current = location.search;
    setParamsRef.current = setSearchParams;
  });

  // Another navigation to this page (not this hook's own replace) brings its own parameters.
  const mountedKey = useRef(location.key);
  useEffect(() => {
    if (location.key === mountedKey.current || navigationType === 'REPLACE') return;
    mountedKey.current = location.key;
    setValue(readRef.current(new URLSearchParams(location.search)));
  }, [location.key, location.search, navigationType]);

  useEffect(() => {
    const next = writeRef.current(value).toString();
    if (next === searchRef.current.replace(/^\?/, '')) return;
    setParamsRef.current(new URLSearchParams(next), {replace: true});
  }, [value]);

  return [value, setValue];
}
