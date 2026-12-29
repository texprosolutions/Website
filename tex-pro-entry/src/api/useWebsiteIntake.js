import { useRef } from 'react';
import { websiteClient } from './supabase';

export function useWebsiteIntake(kind) {
  const attempt = useRef(null);

  return async (input, website) => {
    const payload = JSON.stringify(input);
    if (attempt.current?.payload !== payload) {
      attempt.current = { payload, id: crypto.randomUUID() };
    }

    const { data, error } = await websiteClient().functions.invoke('website-intake', {
      body: { kind, input, requestId: attempt.current.id, website },
    });

    if (error || !data?.ok) {
      const response = await error?.context?.json?.().catch(() => null);
      throw new Error(response?.error || 'We could not save your request. Please try again or call our office.');
    }

    attempt.current = null;
  };
}
