/* Season — stage-1 placeholder. Games CRUD, box scores and season stats are stage 4. */
import { Trophy } from 'lucide-react-native';

import { EmptyState } from '@/components/ui';
import { useStore } from '@/lib/useStore';

export default function Season() {
  const games = useStore((CT) => CT.store.all('games').length);
  return (
    <EmptyState
      icon={Trophy}
      title={games ? `${games} games imported` : 'No games yet'}
      msg="Games, box scores and season stats land in stage 4."
    />
  );
}
