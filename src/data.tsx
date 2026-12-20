import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDocs,
  onSnapshot,
  query,
  serverTimestamp,
  updateDoc,
  where,
  writeBatch,
  type Timestamp,
} from 'firebase/firestore';
import { auth, db } from './firebase';
import type { Category } from './i18n';

export type WishList = { id: string; name: string; ownerId: string; ownerName: string; createdAt?: Timestamp };
export type Item = {
  id: string;
  listId: string;
  url: string;
  title: string;
  price: string;
  image: string;
  note: string;
  category: Category;
  purchased: boolean;
  createdAt?: Timestamp;
};
export type NewItem = Omit<Item, 'id' | 'listId' | 'purchased' | 'createdAt'>;

/* ---------- Auth ---------- */

type AuthCtx = { user: User | null; ready: boolean };
const AuthContext = createContext<AuthCtx>({ user: null, ready: false });

export function AuthProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<AuthCtx>({ user: null, ready: false });
  useEffect(() => onAuthStateChanged(auth, (user) => setState({ user, ready: true })), []);
  return <AuthContext.Provider value={state}>{children}</AuthContext.Provider>;
}
export const useAuth = () => useContext(AuthContext);
export const isMember = (u: User | null): u is User => !!u && !u.isAnonymous;

/* ---------- Eigene Listen + Wünsche ---------- */

type DataCtx = { lists: WishList[]; items: Item[]; loaded: boolean };
const DataContext = createContext<DataCtx>({ lists: [], items: [], loaded: false });

const byNewest = (a: { createdAt?: Timestamp }, b: { createdAt?: Timestamp }) =>
  (b.createdAt?.toMillis() ?? Date.now()) - (a.createdAt?.toMillis() ?? Date.now());

export function DataProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const [lists, setLists] = useState<WishList[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [itemsByList, setItemsByList] = useState<Record<string, Item[]>>({});

  useEffect(() => {
    setLists([]);
    setItemsByList({});
    setLoaded(false);
    if (!isMember(user)) return;
    const q = query(collection(db, 'lists'), where('ownerId', '==', user.uid));
    return onSnapshot(q, (snap) => {
      const ls = snap.docs.map((d) => ({ id: d.id, ...d.data() }) as WishList);
      ls.sort((a, b) => -byNewest(a, b));
      setLists(ls);
      setLoaded(true);
    });
  }, [user]);

  const listKey = lists.map((l) => l.id).join(',');
  useEffect(() => {
    const unsubs = lists.map((l) => subscribeOpenItems(l.id, (its) => setItemsByList((prev) => ({ ...prev, [l.id]: its }))));
    return () => unsubs.forEach((u) => u());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [listKey]);

  const items = lists.flatMap((l) => itemsByList[l.id] ?? []).sort(byNewest);
  return <DataContext.Provider value={{ lists, items, loaded }}>{children}</DataContext.Provider>;
}
export const useData = () => useContext(DataContext);

/* ---------- Firestore-Aktionen ---------- */

export function subscribeOpenItems(listId: string, cb: (items: Item[]) => void) {
  const q = query(collection(db, 'lists', listId, 'items'), where('purchased', '==', false));
  return onSnapshot(q, (snap) =>
    cb(snap.docs.map((d) => ({ id: d.id, listId, ...d.data() }) as Item).sort(byNewest)),
  );
}

export async function createList(user: User, name: string) {
  const ref = await addDoc(collection(db, 'lists'), {
    name: name.trim().slice(0, 60),
    ownerId: user.uid,
    ownerName: user.displayName || user.email?.split('@')[0] || '',
    createdAt: serverTimestamp(),
  });
  return ref.id;
}

export async function renameList(list: WishList, name: string) {
  await updateDoc(doc(db, 'lists', list.id), { name: name.trim().slice(0, 60) });
}

export async function deleteList(listId: string) {
  const snap = await getDocs(collection(db, 'lists', listId, 'items'));
  const batch = writeBatch(db);
  snap.docs.forEach((d) => batch.delete(d.ref));
  await batch.commit();
  await deleteDoc(doc(db, 'lists', listId));
}

export async function addItem(listIds: string[], item: NewItem) {
  const batch = writeBatch(db);
  for (const listId of listIds) {
    batch.set(doc(collection(db, 'lists', listId, 'items')), {
      ...item,
      purchased: false,
      createdAt: serverTimestamp(),
    });
  }
  await batch.commit();
}

export async function deleteItem(listId: string, itemId: string) {
  await deleteDoc(doc(db, 'lists', listId, 'items', itemId));
}

export async function markPurchased(listId: string, itemId: string) {
  await updateDoc(doc(db, 'lists', listId, 'items', itemId), {
    purchased: true,
    purchasedAt: serverTimestamp(),
  });
}

export const shareUrl = (listId: string) => `${location.origin}/s/${listId}`;
