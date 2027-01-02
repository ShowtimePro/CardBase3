import { useWindowDimensions } from 'react-native';
import { PREVIEW } from '../sync/preview';
/** The width the app has: in the browser preview that's the phone frame, not the window. */
export const useWidth = () => { const { width } = useWindowDimensions(); return PREVIEW ? Math.min(width, 390) : width; };
