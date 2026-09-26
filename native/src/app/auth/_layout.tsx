import { Redirect, Slot } from 'expo-router';

import { useAuth } from '@/context/AuthContext';
import { esPaciente } from '@/lib/landing';

export default function AuthLayout() {
  const { status, session } = useAuth();

  if (status === 'authenticated' && session && esPaciente(session)) {
    return <Redirect href="/portal" />;
  }

  return <Slot />;
}
