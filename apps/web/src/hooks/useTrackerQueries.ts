import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type {
  GameFilterParams,
  HistoryRange,
  NotificationPreferences,
  RegionCode,
} from '@ns-price/shared';
import { trackerApi } from '../lib/api';

export const queryKeys = {
  exchangeRate: ['exchange-rate'] as const,
  games: (params: GameFilterParams) => ['games', params] as const,
  game: (id: string) => ['game', id] as const,
  history: (gameId: string, region: RegionCode, range: HistoryRange) =>
    ['history', gameId, region, range] as const,
  user: ['current-user'] as const,
  wishlist: ['wishlist'] as const,
  alerts: ['alerts'] as const,
  notifications: ['notifications'] as const,
};

export function useExchangeRate() {
  return useQuery({
    queryKey: queryKeys.exchangeRate,
    queryFn: () => trackerApi.getExchangeRate(),
    staleTime: 1000 * 60 * 30,
  });
}

export function useGames(params: GameFilterParams = {}) {
  return useQuery({
    queryKey: queryKeys.games(params),
    queryFn: () => trackerApi.getGames(params),
    staleTime: 1000 * 60 * 5,
  });
}

export function useGame(id: string) {
  return useQuery({
    queryKey: queryKeys.game(id),
    queryFn: () => trackerApi.getGameById(id),
    enabled: Boolean(id),
    staleTime: 1000 * 60 * 5,
  });
}

export function usePriceHistory(gameId: string, region: RegionCode, range: HistoryRange) {
  return useQuery({
    queryKey: queryKeys.history(gameId, region, range),
    queryFn: () => trackerApi.getPriceHistory(gameId, region, range),
    enabled: Boolean(gameId),
    staleTime: 1000 * 60 * 5,
  });
}

export function useCurrentUser() {
  return useQuery({
    queryKey: queryKeys.user,
    queryFn: () => trackerApi.getCurrentUser(),
    staleTime: 1000 * 60 * 2,
    retry: false,
  });
}

export function useAuthMutations() {
  const qc = useQueryClient();

  // SECURITY: Clear all private cached user queries on account transitions
  // so no cached data from a previous account can bleed into another session.
  const clearPrivateCaches = () => {
    qc.removeQueries({ queryKey: queryKeys.wishlist });
    qc.removeQueries({ queryKey: queryKeys.alerts });
    qc.removeQueries({ queryKey: queryKeys.notifications });
  };

  const login = useMutation({
    mutationFn: ({ email, password }: { email: string; password: string }) =>
      trackerApi.login(email, password),
    onSuccess: (user) => {
      clearPrivateCaches();
      qc.setQueryData(queryKeys.user, user);
    },
  });

  const register = useMutation({
    mutationFn: ({
      username,
      email,
      password,
    }: {
      username: string;
      email: string;
      password: string;
    }) => trackerApi.register(username, email, password),
    onSuccess: (user) => {
      clearPrivateCaches();
      qc.setQueryData(queryKeys.user, user);
    },
  });

  const logout = useMutation({
    mutationFn: () => trackerApi.logout(),
    onSuccess: () => {
      qc.setQueryData(queryKeys.user, null);
      clearPrivateCaches();
    },
  });

  const updatePreferences = useMutation({
    mutationFn: (updates: Partial<NotificationPreferences>) =>
      trackerApi.updatePreferences(updates),
    onSuccess: (user) => {
      qc.setQueryData(queryKeys.user, user);
    },
  });

  return { login, register, logout, updatePreferences };
}

export function useWishlist() {
  const { data: user } = useCurrentUser();
  return useQuery({
    queryKey: queryKeys.wishlist,
    queryFn: () => trackerApi.getWishlist(),
    enabled: Boolean(user),
  });
}

export function useWishlistMutations() {
  const qc = useQueryClient();

  const add = useMutation({
    mutationFn: (gameId: string) => trackerApi.addToWishlist(gameId),
    onSuccess: (data) => qc.setQueryData(queryKeys.wishlist, data),
  });

  const remove = useMutation({
    mutationFn: (gameId: string) => trackerApi.removeFromWishlist(gameId),
    onSuccess: (data) => qc.setQueryData(queryKeys.wishlist, data),
  });

  return { add, remove };
}

export function usePriceAlerts() {
  const { data: user } = useCurrentUser();
  return useQuery({
    queryKey: queryKeys.alerts,
    queryFn: () => trackerApi.getAlerts(),
    enabled: Boolean(user),
  });
}

export function usePriceAlertMutations() {
  const qc = useQueryClient();

  const create = useMutation({
    mutationFn: (input: { gameId: string; region: RegionCode; targetPrice: number }) =>
      trackerApi.createAlert(input),
    onSuccess: (data) => qc.setQueryData(queryKeys.alerts, data),
  });

  const update = useMutation({
    mutationFn: ({
      id,
      updates,
    }: {
      id: string;
      updates: { targetPrice?: number; enabled?: boolean };
    }) => trackerApi.updateAlert(id, updates),
    onSuccess: (data) => qc.setQueryData(queryKeys.alerts, data),
  });

  const remove = useMutation({
    mutationFn: (id: string) => trackerApi.deleteAlert(id),
    onSuccess: (data) => qc.setQueryData(queryKeys.alerts, data),
  });

  return { create, update, remove };
}

export function useNotifications() {
  const { data: user } = useCurrentUser();
  return useQuery({
    queryKey: queryKeys.notifications,
    queryFn: () => trackerApi.getNotifications(),
    enabled: Boolean(user),
  });
}

export function useNotificationMutations() {
  const qc = useQueryClient();

  const markRead = useMutation({
    mutationFn: (id: string) => trackerApi.markNotificationRead(id),
    onSuccess: (data) => qc.setQueryData(queryKeys.notifications, data),
  });

  const markAllRead = useMutation({
    mutationFn: () => trackerApi.markAllNotificationsRead(),
    onSuccess: (data) => qc.setQueryData(queryKeys.notifications, data),
  });

  return { markRead, markAllRead };
}
