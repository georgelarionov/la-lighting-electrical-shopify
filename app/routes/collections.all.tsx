import {redirect} from 'react-router';
import type {Route} from './+types/collections.all';

// Shopify's built-in catalog URL should use the same products and filters.
export function loader({request}: Route.LoaderArgs) {
  return redirect(`/collections${new URL(request.url).search}`, 301);
}
