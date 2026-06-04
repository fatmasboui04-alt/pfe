import { Session } from "@supabase/supabase-js";
import { createContext, PropsWithChildren, startTransition, useContext, useEffect, useState } from "react";

import { supabase } from "@/lib/supabase";
import { normalizePhone } from "@/lib/utils";
import { AppUser } from "@/types";

type AuthContextValue = {
  initialized: boolean;
  authBusy: boolean;
  session: Session | null;
  appUser: AppUser | null;
  signInWithOtp: (email: string) => Promise<string | null>;
  verifyOtp: (email: string, token: string) => Promise<string | null>;
  signOut: () => Promise<void>;
  refreshProfile: () => Promise<void>;
  createProfile: (input: { name: string; phone: string }) => Promise<string | null>;
  updateProfilePhone: (phone: string) => Promise<string | null>;
  updateProfileName: (name: string) => Promise<string | null>;
  updateProfile: (input: { name: string; phone: string }) => Promise<string | null>;
};

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

async function ensureProfile(session: Session | null): Promise<AppUser | null> {
  if (!supabase || !session) {
    return null;
  }

  const metadataPhone = session.user.user_metadata?.phone;

  if (!metadataPhone || typeof metadataPhone !== "string") {
    return null;
  }

  const { data, error } = await supabase.rpc(
    "bootstrap_current_user",
    {
      profile_phone: normalizePhone(metadataPhone),
    } as never
  );

  if (error) {
    throw new Error(error.message);
  }

  return data as AppUser;
}

export function AuthProvider({ children }: PropsWithChildren) {
  const [initialized, setInitialized] = useState(false);
  const [authBusy, setAuthBusy] = useState(false);
  const [session, setSession] = useState<Session | null>(null);
  const [appUser, setAppUser] = useState<AppUser | null>(null);

  useEffect(() => {
    if (!supabase) {
      setInitialized(true);
      return;
    }

    supabase.auth
      .getSession()
      .then(async ({ data }) => {
        setSession(data.session);

        if (data.session) {
          const profile = await ensureProfile(data.session);
          startTransition(() => {
            setAppUser(profile);
          });
        }

        setInitialized(true);
      })
      .catch(() => {
        setInitialized(true);
      });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession);

      if (!nextSession) {
        startTransition(() => {
          setAppUser(null);
          setInitialized(true);
        });
        return;
      }

      ensureProfile(nextSession)
        .then((profile) => {
          startTransition(() => {
            setAppUser(profile);
            setInitialized(true);
          });
        })
        .catch(() => {
          startTransition(() => {
            setInitialized(true);
          });
        });
    });

    return () => {
      subscription.unsubscribe();
    };
  }, []);

  const refreshProfile = async () => {
    const profile = await ensureProfile(session);
    setAppUser(profile);
  };

  const signInWithOtp = async (email: string) => {
    if (!supabase) {
      return "Supabase is not configured.";
    }

    setAuthBusy(true);
    const { error } = await supabase.auth.signInWithOtp({
      email,
      options: {
        shouldCreateUser: true,
      },
    });
    setAuthBusy(false);
    return error?.message ?? null;
  };

  const verifyOtp = async (email: string, token: string) => {
    if (!supabase) {
      return "Supabase is not configured.";
    }

    setAuthBusy(true);
    const { error } = await supabase.auth.verifyOtp({
      email,
      token,
      type: "email",
    });
    setAuthBusy(false);
    return error?.message ?? null;
  };

  const createProfile = async (input: { name: string; phone: string }) => {
    if (!supabase) {
      return "Supabase is not configured.";
    }

    setAuthBusy(true);
    const { data, error } = await supabase.rpc(
      "bootstrap_current_user",
      {
        profile_phone: input.phone,
      } as never
    );

    if (!error && data) {
      const nameResult = await supabase.rpc(
        "update_current_user_name",
        {
          new_name: input.name,
        } as never
      );

      if (nameResult.error) {
        setAuthBusy(false);
        return nameResult.error.message;
      }

      setAppUser(nameResult.data as AppUser);
      await supabase.auth.updateUser({
        data: {
          phone: input.phone,
          name: input.name,
        },
      });
    }

    setAuthBusy(false);
    return error?.message ?? null;
  };

  const updateProfilePhone = async (phone: string) => {
    if (!supabase) {
      return "Supabase is not configured.";
    }

    setAuthBusy(true);
    const { data, error } = await supabase.rpc(
      "update_current_user_phone",
      {
        new_phone: phone,
      } as never
    );

    if (!error && data) {
      setAppUser(data as AppUser);
      await supabase.auth.updateUser({
        data: {
          phone,
        },
      });
    }

    setAuthBusy(false);
    return error?.message ?? null;
  };

  const updateProfileName = async (name: string) => {
    if (!supabase) {
      return "Supabase is not configured.";
    }

    setAuthBusy(true);
    const { data, error } = await supabase.rpc(
      "update_current_user_name",
      {
        new_name: name,
      } as never
    );

    if (!error && data) {
      setAppUser(data as AppUser);
      await supabase.auth.updateUser({
        data: {
          name,
        },
      });
    }

    setAuthBusy(false);
    return error?.message ?? null;
  };

  const updateProfile = async (input: { name: string; phone: string }) => {
    if (!supabase) {
      return "Supabase is not configured.";
    }

    setAuthBusy(true);
    const { data, error } = await supabase.rpc(
      "update_current_user_profile",
      {
        new_name: input.name,
        new_phone: input.phone,
      } as never
    );

    if (!error && data) {
      setAppUser(data as AppUser);
      await supabase.auth.updateUser({
        data: {
          name: input.name,
          phone: input.phone,
        },
      });
    }

    setAuthBusy(false);
    return error?.message ?? null;
  };

  const signOut = async () => {
    if (!supabase) {
      return;
    }

    await supabase.auth.signOut();
  };

  return (
    <AuthContext.Provider
      value={{
        initialized,
        authBusy,
        session,
        appUser,
        signInWithOtp,
        verifyOtp,
        signOut,
        refreshProfile,
        createProfile,
        updateProfilePhone,
        updateProfileName,
        updateProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);

  if (!context) {
    throw new Error("useAuth must be used inside AuthProvider.");
  }

  return context;
}
