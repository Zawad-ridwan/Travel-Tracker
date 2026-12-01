import { Heart } from 'lucide-react';
import { useNavigate } from 'react-router';
import { toast } from 'sonner';
import type { SavePlaceInput } from '@tt/shared';
import { Button } from '@/components/ui';
import { useAuth } from '@/features/auth/useAuth';
import { cn } from '@/lib/cn';
import { useSavedPlaces, useToggleSaved } from './usePlaces';

interface SaveButtonProps {
  place: SavePlaceInput;
  /** A round icon button (for cards) instead of a labelled one. */
  iconOnly?: boolean;
  className?: string;
}

/** Adds a place to the wishlist, or removes it again. */
export function SaveButton({ place, iconOnly = false, className }: SaveButtonProps) {
  const { isLoggedIn } = useAuth();
  const navigate = useNavigate();
  const { data: saved } = useSavedPlaces();
  const { add, remove } = useToggleSaved();
  const existing = saved?.find((p) => p.ref === place.ref);
  const busy = add.isPending || remove.isPending;

  const onClick = () => {
    if (!isLoggedIn) {
      toast('Log in to keep a wishlist', { action: { label: 'Log in', onClick: () => navigate('/login') } });
      return;
    }
    if (existing) remove.mutate(existing);
    else add.mutate(place);
  };

  const label = existing ? `Remove ${place.name} from wishlist` : `Save ${place.name} to wishlist`;
  const icon = <Heart className={cn(existing && 'fill-current')} />;

  if (iconOnly) {
    return (
      <Button
        size="icon-sm"
        variant="secondary"
        aria-label={label}
        aria-pressed={Boolean(existing)}
        disabled={busy}
        onClick={onClick}
        className={cn(existing && 'text-primary', className)}
      >
        {icon}
      </Button>
    );
  }
  return (
    <Button
      variant={existing ? 'soft' : 'secondary'}
      aria-pressed={Boolean(existing)}
      loading={busy}
      onClick={onClick}
      className={className}
    >
      {!busy && icon} {existing ? 'Saved' : 'Save'}
    </Button>
  );
}
