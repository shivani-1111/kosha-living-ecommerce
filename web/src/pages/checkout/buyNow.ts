import type { CartLine } from '@shared/types';
import { store } from '../../api/local/storage';

/**
 * Buy Now bypasses the bag: the checkout page reads this single line instead
 * of the cart, so the shopper's existing bag is left untouched.
 */
const KEY = 'kosha.checkout.buynow';

export function startBuyNow(line: CartLine) {
  store.set(KEY, line, 'session');
}
export function getBuyNow(): CartLine | null {
  return store.get<CartLine | null>(KEY, null, 'session');
}
export function clearBuyNow() {
  store.remove(KEY, 'session');
}
