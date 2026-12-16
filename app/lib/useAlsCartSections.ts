import {useEffect, useState} from 'react';
import {useRouteLoaderData} from 'react-router';
import type {RootLoader} from '~/root';
import {ALS_HANDLE} from '~/lib/als';

/** Only settled ALS section lines count toward the next order's volume tier.
 * Using optimistic lines here would briefly double-count the current design. */
export function useAlsCartSections() {
  const cart = useRouteLoaderData<RootLoader>('root')?.cart;
  const [count, setCount] = useState(0);
  useEffect(() => {
    let current = true;
    void Promise.resolve(cart).then(
      (data) => {
        if (!current) return;
        setCount(
          data?.lines.nodes.reduce(
            (sum, line) =>
              line.merchandise.product.handle === ALS_HANDLE
                ? sum + line.quantity
                : sum,
            0,
          ) ?? 0,
        );
      },
      () => {
        if (current) setCount(0);
      },
    );
    return () => {
      current = false;
    };
  }, [cart]);
  return count;
}
