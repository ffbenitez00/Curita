import { Redirect, Slot } from 'expo-router';

import { useAuth } from '@/context/AuthContext';
import { esPaciente } from '@/lib/landing';

export default function PatientLayout() {
  const { status, session } = useAuth();

  if (status === 'loading') {
    return null;
  }

  if (status === 'unauthenticated') {
    return <Redirect href="/auth/sign-in" />;
  }

  if (status === 'authenticated' && session && !esPaciente(session)) {
    return <Redirect href="/sin-acceso" />;
  }

  return <Slot />;
}
