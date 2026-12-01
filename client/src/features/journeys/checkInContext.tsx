import { createContext, useCallback, useContext, useState, type ReactNode } from 'react';
import { useNavigate } from 'react-router';
import { toast } from 'sonner';
import { useAuth } from '@/features/auth/useAuth';
import { CheckInModal, type CheckInOptions } from './CheckInModal';

type OpenCheckIn = (options?: CheckInOptions) => void;

const CheckInContext = createContext<OpenCheckIn | null>(null);

/** Lets any button open the check-in dialog: const checkIn = useCheckIn(); checkIn(). */
export function CheckInProvider({ children }: { children: ReactNode }) {
  const [options, setOptions] = useState<CheckInOptions | null>(null);
  const { isLoggedIn } = useAuth();
  const navigate = useNavigate();

  const open = useCallback<OpenCheckIn>(
    (opts = {}) => {
      if (!isLoggedIn) {
        toast('Log in to check in and collect stamps', { action: { label: 'Log in', onClick: () => navigate('/login') } });
        return;
      }
      setOptions(opts);
    },
    [isLoggedIn, navigate],
  );

  return (
    <CheckInContext.Provider value={open}>
      {children}
      <CheckInModal options={options} onClose={() => setOptions(null)} />
    </CheckInContext.Provider>
  );
}

export function useCheckIn(): OpenCheckIn {
  return useContext(CheckInContext) ?? (() => undefined);
}
