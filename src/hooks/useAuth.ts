import { useCallback, useEffect } from "react";
import { useNavigate } from "react-router";
import { trpc } from "@/providers/trpc";

const COOKIE_NAME = "ft_sid";

function setCookie(token: string) {
  const maxAge = 60 * 60 * 24 * 365; // 1 year
  document.cookie = `${COOKIE_NAME}=${token}; Path=/; SameSite=Lax; Max-Age=${maxAge}`;
}

function clearCookie() {
  document.cookie = `${COOKIE_NAME}=; Path=/; SameSite=Lax; Max-Age=0`;
}

export function useAuth(options?: { redirectOnUnauthenticated?: boolean }) {
  const navigate = useNavigate();
  const utils = trpc.useUtils();

  const { data: user, isLoading } = trpc.auth.me.useQuery(undefined, {
    retry: false,
    refetchOnWindowFocus: false,
  });

  const logoutMutation = trpc.auth.logout.useMutation({
    onSuccess: () => {
      clearCookie();
      utils.invalidate();
      window.location.href = "/login";
    },
  });

  useEffect(() => {
    if (
      options?.redirectOnUnauthenticated &&
      !isLoading &&
      !user
    ) {
      navigate("/login");
    }
  }, [user, isLoading, options?.redirectOnUnauthenticated, navigate]);

  const logout = useCallback(() => {
    logoutMutation.mutate();
  }, [logoutMutation]);

  return {
    user,
    isLoading,
    isAuthenticated: !!user,
    logout,
  };
}

// Hook specifically for login/register to set cookie after success
export function useSetAuth() {
  const utils = trpc.useUtils();

  const setAuth = useCallback(
    (token: string) => {
      setCookie(token);
      utils.invalidate();
    },
    [utils]
  );

  return { setAuth };
}
