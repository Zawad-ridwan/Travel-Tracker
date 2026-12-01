import { createContext, useCallback, useContext, useState, type ReactNode } from 'react';
import { BADGES, CHALLENGES, countryName, type Rewards } from '@tt/shared';
import { toast } from 'sonner';
import { Badge, Button, Modal, Stamp } from '@/components/ui';

type Celebrate = (rewards: Rewards) => void;

const CelebrationContext = createContext<Celebrate | null>(null);

/**
 * Celebrates rewards: a big stamp for a new country, badges and level-ups get a moment of
 * their own; plain XP gets a small toast.
 */
export function CelebrationProvider({ children }: { children: ReactNode }) {
  const [shown, setShown] = useState<Rewards | null>(null);

  const celebrate = useCallback<Celebrate>((rewards) => {
    const big = rewards.newCountry || rewards.badges.length > 0 || rewards.challenges.length > 0 || rewards.levelUp;
    if (big) setShown(rewards);
    else if (rewards.xp > 0) toast.success(`+${rewards.xp} XP`, { description: rewards.newCity ? `First time in ${rewards.newCity}` : undefined });
  }, []);

  const badges = shown ? BADGES.filter((b) => shown.badges.includes(b.id)) : [];
  const challenges = shown ? CHALLENGES.filter((c) => shown.challenges.includes(c.id)) : [];

  return (
    <CelebrationContext.Provider value={celebrate}>
      {children}
      <Modal
        open={shown !== null}
        onOpenChange={(open) => !open && setShown(null)}
        title={shown?.newCountry ? 'New stamp!' : shown?.levelUp ? 'Level up!' : 'Well done!'}
        description={shown && shown.xp > 0 ? `+${shown.xp} XP` : undefined}
      >
        {shown && (
          <div className="flex flex-col items-center gap-5 text-center">
            {shown.newCountry && (
              <div className="py-4">
                <Stamp
                  title={countryName(shown.newCountry) ?? shown.newCountry}
                  label="Entry"
                  caption={new Intl.DateTimeFormat(undefined, { day: '2-digit', month: 'short', year: 'numeric' }).format(new Date())}
                  size="lg"
                  rotate={-8}
                  animate
                />
              </div>
            )}
            {shown.levelUp && <p className="font-display text-2xl font-semibold">You reached a new level 🎉</p>}
            {badges.length > 0 && (
              <ul className="flex flex-wrap justify-center gap-3">
                {badges.map((b) => (
                  <li key={b.id} className="flex w-36 flex-col items-center gap-1 rounded-2xl border border-line p-3">
                    <span className="text-4xl" aria-hidden>
                      {b.emoji}
                    </span>
                    <span className="font-semibold">{b.name}</span>
                    <span className="text-xs text-muted">{b.description}</span>
                  </li>
                ))}
              </ul>
            )}
            {challenges.length > 0 && (
              <div className="flex flex-wrap justify-center gap-2">
                {challenges.map((c) => (
                  <Badge key={c.id} tone="sun" className="text-sm">
                    ✅ Weekly challenge: {c.title}
                  </Badge>
                ))}
              </div>
            )}
            <Button onClick={() => setShown(null)}>Lovely</Button>
          </div>
        )}
      </Modal>
    </CelebrationContext.Provider>
  );
}

export function useCelebrate() {
  const ctx = useContext(CelebrationContext);
  // Outside the provider (e.g. in small tests) celebrations are simply skipped
  return ctx ?? (() => undefined);
}
