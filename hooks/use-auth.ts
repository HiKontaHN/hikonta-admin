"use client";

import { useCallback } from "react";
import { signOut as firebaseSignOut } from "firebase/auth";
import useSWR from "swr";

import { auth } from "@/firebase.config";

export type AdminMe = {
  adminId: number;
  email: string;
  displayName: string | null;
};

export type SessionUser = {
  uid: string;
  email: string | null;
  displayName: string | null;
  emailVerified: boolean;
  sessionEmailVerified: boolean;
};

class AuthError extends Error {
  status: number;

  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

const SESSION_KEY = "/api/auth/session";
const ME_KEY = "/api/admin/me";

async function fetchSession(url: string): Promise<SessionUser | null> {
  const response = await fetch(url, { cache: "no-store" });
  if (response.status === 401) return null;
  if (!response.ok) throw new Error("No se pudo validar la sesión");
  return response.json();
}

async function fetchMe(url: string): Promise<{ data: AdminMe }> {
  const response = await fetch(url, { cache: "no-store" });
  if (!response.ok) {
    const body = await response.json().catch(() => ({}));
    throw new AuthError(
      body?.error ?? "Error al obtener el perfil de administrador",
      response.status,
    );
  }
  return response.json();
}

export function useAuth() {
  const {
    data: session,
    error: sessionError,
    isLoading: sessionLoading,
    mutate: mutateSession,
  } = useSWR<SessionUser | null>(SESSION_KEY, fetchSession, {
    revalidateOnFocus: false,
    revalidateOnReconnect: false,
    dedupingInterval: 60_000,
  });

  const {
    data: me,
    error: meError,
    isLoading: meLoading,
    mutate: mutateMe,
  } = useSWR<{ data: AdminMe }>(session ? ME_KEY : null, fetchMe, {
    revalidateOnFocus: false,
    revalidateOnReconnect: false,
    dedupingInterval: 60_000,
    shouldRetryOnError: (error) =>
      !(error instanceof AuthError && [401, 403].includes(error.status)),
  });

  const signOut = useCallback(async () => {
    const response = await fetch(SESSION_KEY, { method: "DELETE" });
    if (!response.ok) throw new Error("No se pudo cerrar la sesión");
    await firebaseSignOut(auth).catch(() => undefined);
    await Promise.all([
      mutateSession(null, { revalidate: false }),
      mutateMe(undefined, { revalidate: false }),
    ]);
  }, [mutateMe, mutateSession]);

  const refreshSession = useCallback(async () => {
    return (await mutateSession()) ?? null;
  }, [mutateSession]);

  const denied =
    meError instanceof AuthError && [401, 403].includes(meError.status);

  return {
    firebaseUser: session ?? null,
    sessionUser: session ?? null,
    serverSession: !!session,
    me: me?.data ?? null,
    denied,
    emailVerified: session?.emailVerified ?? false,
    sessionEmailVerified: session?.sessionEmailVerified ?? false,
    loading: sessionLoading || !!sessionError || (!!session && meLoading),
    refreshSession,
    refreshProfile: () => mutateMe(),
    signOut,
  };
}
