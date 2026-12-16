import {useLocation} from 'react-router';
import type {SelectedOption} from '@shopify/hydrogen/storefront-api-types';
import {useMemo} from 'react';
import {ALS_HANDLE} from '~/lib/als';
import {productCardUrl} from '~/lib/catalog';

export function useVariantUrl(
  handle: string,
  selectedOptions?: SelectedOption[],
) {
  const {pathname} = useLocation();

  return useMemo(() => {
    return getVariantUrl({
      handle,
      pathname,
      searchParams: new URLSearchParams(),
      selectedOptions,
    });
  }, [handle, selectedOptions, pathname]);
}

export function getVariantUrl({
  handle,
  pathname,
  searchParams,
  selectedOptions,
}: {
  handle: string;
  pathname: string;
  searchParams: URLSearchParams;
  selectedOptions?: SelectedOption[];
}) {
  const match = /(\/[a-zA-Z]{2}-[a-zA-Z]{2}\/)/g.exec(pathname);
  const path = (match?.[0].slice(0, -1) ?? '') + productCardUrl(handle);

  if (handle === ALS_HANDLE) {
    // A cart line describes a single section, never the whole layout.
    const options = new Map(
      selectedOptions?.map(({name, value}) => [name, value]),
    );
    searchParams.set('shape', 'line');
    for (const [name, key] of [
      ['Size', 'size'],
      ['Body Color', 'finish'],
      ['Color Temperature', 'cct'],
    ]) {
      const value = options.get(name);
      if (value) searchParams.set(key, value);
    }
  } else {
    selectedOptions?.forEach(({name, value}) => searchParams.set(name, value));
  }

  const searchString = searchParams.toString();

  return path + (searchString ? '?' + searchString : '');
}
