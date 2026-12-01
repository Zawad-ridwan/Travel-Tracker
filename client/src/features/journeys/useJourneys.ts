import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { todayIso, type PublicUser, type Rewards } from '@tt/shared';
import { useAuth, useSetUser } from '@/features/auth/useAuth';
import { api } from '@/lib/api';
import { useCelebrate } from './celebration';

export const PROGRESS_KEY = ['progress'] as const;
export const CHECKINS_KEY = ['checkins'] as const;
export const JOURNAL_KEY = ['journal'] as const;

/** Stats, passport, badges, challenges and streaks. Also collects rewards earned since last time. */
export function useProgress() {
  const { isLoggedIn } = useAuth();
  const today = todayIso();
  return useQuery({
    queryKey: [...PROGRESS_KEY, today],
    queryFn: () => api.progress.get(today),
    enabled: isLoggedIn,
  });
}

/** Check-ins, newest first: all of them, or one trip's. */
export function useCheckIns(tripId?: string) {
  const { isLoggedIn } = useAuth();
  return useQuery({
    queryKey: [...CHECKINS_KEY, tripId ?? 'all'],
    queryFn: async () => (await api.checkins.list(tripId)).checkIns,
    enabled: isLoggedIn,
  });
}

export function useJournal() {
  const { isLoggedIn } = useAuth();
  return useQuery({
    queryKey: JOURNAL_KEY,
    queryFn: async () => (await api.journal.list()).entries,
    enabled: isLoggedIn,
  });
}

/**
 * After anything that can earn XP: store the updated user, celebrate what was earned
 * and refresh everything that shows progress.
 */
export function useAfterReward() {
  const queryClient = useQueryClient();
  const setUser = useSetUser();
  const celebrate = useCelebrate();
  return (result: { user: PublicUser; rewards?: Rewards }) => {
    setUser(result.user);
    if (result.rewards) celebrate(result.rewards);
    for (const key of [PROGRESS_KEY, CHECKINS_KEY, JOURNAL_KEY, ['map', 'layers'], ['trips']]) {
      void queryClient.invalidateQueries({ queryKey: key });
    }
  };
}

export function useDeleteCheckIn() {
  const after = useAfterReward();
  return useMutation({
    mutationFn: (id: string) => api.checkins.remove(id),
    onSuccess: ({ user }) => {
      after({ user });
      toast('Check-in deleted');
    },
    onError: (err) => toast.error(err.message),
  });
}

/** Marks phrases as practised today (once a day is enough; the server ignores repeats). */
export function usePractice() {
  const { isLoggedIn } = useAuth();
  const after = useAfterReward();
  return useMutation({
    mutationFn: () => api.progress.practice(todayIso()),
    onSuccess: (progress) => {
      if (isLoggedIn) after(progress);
    },
  });
}
