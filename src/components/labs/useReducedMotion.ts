import { useEffect, useState } from 'react';
import { prefersReducedMotion } from '../../lib/three/capabilities';

/**
 * The reader's reduced-motion setting, read after mount. The first render is the server's (false), so hydration matches
 * and a lab that hides its Play control under reduced motion does it one effect later (React error 418 otherwise).
 */
export function useReducedMotion(): boolean {
  const [reduced, setReduced] = useState(false);
  useEffect(() => setReduced(prefersReducedMotion()), []);
  return reduced;
}
