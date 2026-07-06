/* mound.tsx — dummy route backing the center tab slot. The custom tabBarButton
   never navigates here (it opens the session-log sheet); this exists only so
   expo-router has a screen for the slot. */
import { Redirect } from 'expo-router';

export default function Mound() {
  return <Redirect href="/" />;
}
