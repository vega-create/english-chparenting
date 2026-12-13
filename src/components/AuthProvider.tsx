'use client';
import { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { getUser, syncKids, pushProgress, retryPendingSync, deleteKidCloud, signInWithGoogle, signOut, type AuthUser } from '@/lib/auth';
import type { Progress } from '@/lib/missionProgress';
import { setAnalyticsUser, syncConsentToCloud, flushPendingEvents } from '@/lib/analytics';

type Ctx = {
  user: AuthUser | null;
  loading: boolean;
  signIn: (redirectPath?: string) => void;
  logout: () => void;
};

const AuthCtx = createContext<Ctx>({ user: null, loading: true, signIn: () => {}, logout: () => {} });

export const useAuth = () => useContext(AuthCtx);

/** Google 導回來時網址會帶 ?signed_in=1：拿掉它並回傳 true，當成「剛登入」事件 */
function consumeSignedInFlag(): boolean {
  if (typeof window === 'undefined') return false;
  const url = new URL(window.location.href);
  if (url.searchParams.get('signed_in') !== '1') return false;
  url.searchParams.delete('signed_in');
  window.history.replaceState(window.history.state, '', url.pathname + url.search + url.hash);
  return true;
}

export default function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let alive = true;
    const justSignedIn = consumeSignedInFlag();
    getUser().then(u => {
      if (!alive) return;
      setUser(u);
      setAnalyticsUser(u?.id ?? null);
      setLoading(false);
      if (!u) return;
      syncKids(u.id).then(() => retryPendingSync(u.id));   // 登入狀態還在 → 合併雲端與本機，再補送上次沒成功的存檔
      if (justSignedIn) syncConsentToCloud(u.id);          // 剛登入：登入前就在本機同意過的話，補一筆同意紀錄
    });
    return () => { alive = false; };
  }, []);

  // 進度存檔時，有登入就同步「正在玩的孩子」上雲端；刪孩子也同步刪雲端
  useEffect(() => {
    if (!user) return;
    const onSave = (e: Event) => {
      const p = (e as CustomEvent<Progress>).detail;
      if (p) pushProgress(user.id, p);
    };
    const onRemove = (e: Event) => {
      const id = (e as CustomEvent<{ id: string }>).detail?.id;
      if (id) deleteKidCloud(user.id, id);
    };
    // 恢復連線：補送沒同步成功的存檔與研究事件
    const onOnline = () => { retryPendingSync(user.id); flushPendingEvents(); };
    window.addEventListener('ae-progress-save', onSave);
    window.addEventListener('ae-kid-removed', onRemove);
    window.addEventListener('online', onOnline);
    return () => {
      window.removeEventListener('ae-progress-save', onSave);
      window.removeEventListener('ae-kid-removed', onRemove);
      window.removeEventListener('online', onOnline);
    };
  }, [user]);

  const signIn = useCallback((redirectPath?: string) => { signInWithGoogle(redirectPath); }, []);
  const logout = useCallback(() => {
    signOut().then(() => { setUser(null); setAnalyticsUser(null); });
  }, []);

  return (
    <AuthCtx.Provider value={{ user, loading, signIn, logout }}>
      {children}
    </AuthCtx.Provider>
  );
}
