import { useCallback, useEffect, useRef, useState } from 'react';
/** Loads something when a screen opens: { data, error, retry }. Late answers for an older key are dropped. */
export function useLoad(load, key) {
  const [state, setState] = useState({ data: null, error: null });
  const latest = useRef(load);
  latest.current = load;
  const turn = useRef(0);
  const retry = useCallback(() => {
    turn.current += 1;
    const mine = turn.current;
    setState({ data: null, error: null });
    latest.current().then((data) => mine === turn.current && setState({ data, error: null }), (e) => mine === turn.current && setState({ data: null, error: e.message }));
  }, []);
  useEffect(() => { retry(); return () => { turn.current += 1; }; }, [key, retry]);
  return { ...state, retry };
}
