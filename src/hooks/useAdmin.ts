import { useCallback } from "react";
import { useNavigate } from "react-router";
import { trpc } from "@/providers/trpc";
import { useAuth } from "./useAuth";

export function useAdmin() {
  const { user, isLoading: authLoading } = useAuth();
  const navigate = useNavigate();
  const utils = trpc.useUtils();

  const isAdmin = user?.role === "admin";

  const {
    data: summary,
    isLoading: summaryLoading,
  } = trpc.admin.summary.useQuery(undefined, {
    enabled: isAdmin,
    retry: false,
  });

  const {
    data: pvUvTrend,
    isLoading: trendLoading,
  } = trpc.admin.pvUvTrend.useQuery({ days: 7 }, {
    enabled: isAdmin,
  });

  const {
    data: featureDistribution,
    isLoading: featureLoading,
  } = trpc.admin.featureDistribution.useQuery({ days: 7 }, {
    enabled: isAdmin,
  });

  const {
    data: topPages,
    isLoading: pagesLoading,
  } = trpc.admin.topPages.useQuery({ days: 7 }, {
    enabled: isAdmin,
  });

  const {
    data: userListData,
    isLoading: usersLoading,
  } = trpc.admin.userList.useQuery({ page: 1, pageSize: 50 }, {
    enabled: isAdmin,
  });

  const isLoading =
    authLoading ||
    summaryLoading ||
    trendLoading ||
    featureLoading ||
    pagesLoading ||
    usersLoading;

  const redirectIfNotAdmin = useCallback(() => {
    if (!authLoading && !isAdmin) {
      navigate("/app");
    }
  }, [authLoading, isAdmin, navigate]);

  return {
    user,
    isAdmin,
    isLoading,
    summary,
    pvUvTrend,
    featureDistribution,
    topPages,
    userList: userListData?.users ?? [],
    totalUsers: userListData?.total ?? 0,
    redirectIfNotAdmin,
    utils,
  };
}
