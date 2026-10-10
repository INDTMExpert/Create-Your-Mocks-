import { initializeApp } from 'firebase/app';
import { getAuth, signInWithPopup, GoogleAuthProvider, signOut } from 'firebase/auth';
import { getFirestore, serverTimestamp, collection, addDoc, getDocs, query, where, orderBy, doc, getDoc, deleteDoc, updateDoc } from 'firebase/firestore';
import firebaseConfig from '../firebase-applet-config.json';
import { ExtractedQuestion } from './types';

const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: any;
}

export function handleFirestoreError(error: unknown, operationType: OperationType, path: string | null) {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo: auth.currentUser?.providerData?.map(provider => ({
        providerId: provider.providerId,
        email: provider.email,
      })) || []
    },
    operationType,
    path
  }
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export const signInWithGoogle = async () => {
  const provider = new GoogleAuthProvider();
  try {
    await signInWithPopup(auth, provider);
  } catch (err: any) {
    console.error('Login failed', err);
    if (err?.code === 'auth/unauthorized-domain') {
      throw new Error(`Firebase Auth Domain Error: You need to add this app's URL to your Firebase Console -> Authentication -> Settings -> Authorized Domains. Please add both the Development App URL and Shared App URL.`);
    }
    throw err;
  }
};

export const logoutUser = () => signOut(auth);

// Test Services
export interface SavedTest {
  id: string;
  userId: string;
  title: string;
  category?: string;
  questionsStringified: string;
  createdAt: any;
  questions?: ExtractedQuestion[]; // Decoded internally
  testType?: string;
}

export async function saveTest(userId: string, title: string, category: string, questions: ExtractedQuestion[], testType: string = 'paper_scanner') {
  const pathForWrite = 'tests';
  try {
    const docRef = await addDoc(collection(db, pathForWrite), {
      userId,
      title,
      category,
      questionsStringified: JSON.stringify(questions),
      createdAt: serverTimestamp(),
      testType
    });
    return docRef.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, pathForWrite);
  }
}

// Local test metadata overrides helpers for offline resilience & optimistic edits
export function getLocalTestOverrides(userId?: string): Record<string, { title?: string; category?: string; testType?: string }> {
  const uid = userId || auth.currentUser?.uid;
  if (!uid) return {};
  try {
    const raw = localStorage.getItem(`cym_test_overrides_${uid}`);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

export function saveLocalTestOverride(testId: string, override: { title?: string; category?: string; testType?: string }, userId?: string) {
  const uid = userId || auth.currentUser?.uid;
  if (!uid) return;
  try {
    const current = getLocalTestOverrides(uid);
    current[testId] = { ...(current[testId] || {}), ...override };
    localStorage.setItem(`cym_test_overrides_${uid}`, JSON.stringify(current));
  } catch (e) {
    console.warn('Failed to save local test override', e);
  }
}

export function removeLocalTestOverride(testId: string, userId?: string) {
  const uid = userId || auth.currentUser?.uid;
  if (!uid) return;
  try {
    const current = getLocalTestOverrides(uid);
    delete current[testId];
    localStorage.setItem(`cym_test_overrides_${uid}`, JSON.stringify(current));
  } catch {}
}

export async function getSavedTests(userId: string): Promise<SavedTest[]> {
  const pathForList = 'tests';
  try {
    const q = query(
      collection(db, pathForList),
      where('userId', '==', userId),
      // createdAt ordering requires an index if combining where/orderBy, so we might sort client side to avoid index creation requirements manually.
    );
    const querySnapshot = await getDocs(q);
    const tests: SavedTest[] = [];
    querySnapshot.forEach((doc) => {
      const data = doc.data();
      let decodedQuestions: ExtractedQuestion[] | undefined = undefined;
      try {
        decodedQuestions = JSON.parse(data.questionsStringified);
      } catch (e) {}

      tests.push({
        id: doc.id,
        userId: data.userId,
        title: data.title,
        category: data.category,
        questionsStringified: data.questionsStringified,
        questions: decodedQuestions,
        createdAt: data.createdAt,
        testType: data.testType || 'paper_scanner'
      });
    });

    // Merge any locally saved metadata overrides (e.g., edited titles/categories/folders)
    const localOverrides = getLocalTestOverrides(userId);
    tests.forEach((t) => {
      if (localOverrides[t.id]) {
        if (localOverrides[t.id].title !== undefined) t.title = localOverrides[t.id].title!;
        if (localOverrides[t.id].category !== undefined) t.category = localOverrides[t.id].category!;
        if (localOverrides[t.id].testType !== undefined) t.testType = localOverrides[t.id].testType!;
      }
    });

    // Sort by createdAt descending locally
    return tests.sort((a, b) => {
       const timeA = a.createdAt?.toMillis ? a.createdAt.toMillis() : 0;
       const timeB = b.createdAt?.toMillis ? b.createdAt.toMillis() : 0;
       return timeB - timeA;
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, pathForList);
    return [];
  }
}

export async function deleteTest(testId: string, userId?: string) {
  removeLocalTestOverride(testId, userId);
  const pathForDelete = `tests/${testId}`;
  try {
    await deleteDoc(doc(db, 'tests', testId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, pathForDelete);
  }
}

export async function updateTestTitleAndCategory(testId: string, title?: string, category?: string, userId?: string) {
  saveLocalTestOverride(testId, { title, category }, userId);
  const pathForUpdate = `tests/${testId}`;
  try {
    const changes: any = {};
    if (title !== undefined) changes.title = title;
    if (category !== undefined) changes.category = category;
    if (Object.keys(changes).length > 0) {
      await updateDoc(doc(db, 'tests', testId), changes);
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, pathForUpdate);
  }
}

export async function updateTestType(testId: string, testType: string, userId?: string) {
  saveLocalTestOverride(testId, { testType }, userId);
  const pathForUpdate = `tests/${testId}`;
  try {
    await updateDoc(doc(db, 'tests', testId), { testType });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, pathForUpdate);
  }
}

export async function updateMultipleTestTypes(testIds: string[], testType: string, userId?: string) {
  testIds.forEach((id) => saveLocalTestOverride(id, { testType }, userId));
  try {
    const promises = testIds.map(testId => 
      updateDoc(doc(db, 'tests', testId), { testType })
    );
    await Promise.all(promises);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, 'tests (multiple)');
  }
}

// Analytics and Profiles

import { TestAttemptRecord, UserProfile } from './types';
import { setDoc, increment } from 'firebase/firestore';

export async function saveTestAttempt(userId: string, attemptData: Omit<TestAttemptRecord, 'userId' | 'createdAt'>) {
  const pathForWrite = 'test_attempts';
  try {
    const docRef = await addDoc(collection(db, pathForWrite), {
      ...attemptData,
      userId,
      createdAt: serverTimestamp(),
    });
    
    // Update User Profile stats
    await updateUserStats(userId, attemptData.totalQuestions, attemptData.correctCount);
    
    return docRef.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, pathForWrite);
  }
}

export async function getTestAttempts(userId: string): Promise<TestAttemptRecord[]> {
  const pathForList = 'test_attempts';
  try {
    const q = query(
      collection(db, pathForList),
      where('userId', '==', userId)
    );
    const querySnapshot = await getDocs(q);
    const attempts: TestAttemptRecord[] = [];
    querySnapshot.forEach((doc) => {
      attempts.push({ id: doc.id, ...doc.data() } as any);
    });
    return attempts.sort((a, b) => {
       const timeA = a.createdAt?.toMillis ? a.createdAt.toMillis() : 0;
       const timeB = b.createdAt?.toMillis ? b.createdAt.toMillis() : 0;
       return timeB - timeA;
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, pathForList);
    return [];
  }
}

export async function getUserProfile(userId: string, name: string): Promise<UserProfile> {
  const pathForGet = `users/${userId}`;
  try {
    const docRef = doc(db, 'users', userId);
    const docSnap = await getDoc(docRef);
    
    const today = new Date().toISOString().split('T')[0];
    
    if (docSnap.exists()) {
      const data = docSnap.data() as UserProfile;
      // Streak logic
      let newStreak = data.currentStreak || 0;
      if (data.lastActiveDate !== today) {
        const yesterday = new Date();
        yesterday.setDate(yesterday.getDate() - 1);
        if (data.lastActiveDate === yesterday.toISOString().split('T')[0]) {
          newStreak += 1;
        } else {
          newStreak = 1;
        }
        await updateDoc(docRef, { currentStreak: newStreak, lastActiveDate: today });
        data.currentStreak = newStreak;
        data.lastActiveDate = today;
      }
      return data;
    } else {
      const newProfile: UserProfile = {
        userId,
        name,
        totalMockTests: 0,
        totalQuestionsSolved: 0,
        correctQuestionsTotal: 0,
        currentStreak: 1,
        lastActiveDate: today,
        achievements: ['First Login'],
      };
      await setDoc(docRef, newProfile);
      return newProfile;
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, pathForGet);
    throw error;
  }
}

export async function updateUserStats(userId: string, questionsSolved: number, correctQuestions: number) {
  try {
    const docRef = doc(db, 'users', userId);
    const docSnap = await getDoc(docRef);
    if (!docSnap.exists()) return;
    
    const data = docSnap.data() as UserProfile;
    
    // Check for new achievements
    const newAchievements = [...(data.achievements || [])];
    const newTotalTests = (data.totalMockTests || 0) + 1;
    const newTotalQs = (data.totalQuestionsSolved || 0) + questionsSolved;
    
    if (newTotalTests === 1 && !newAchievements.includes('First Mock Completed')) {
      newAchievements.push('First Mock Completed');
    }
    if (newTotalTests === 10 && !newAchievements.includes('10 Mocks Completed')) {
      newAchievements.push('10 Mocks Completed');
    }
    if (newTotalQs >= 100 && !newAchievements.includes('100 Questions Solved')) {
      newAchievements.push('100 Questions Solved');
    }
    if (newTotalQs >= 1000 && !newAchievements.includes('1000 Questions Solved')) {
      newAchievements.push('1000 Questions Solved');
    }
    if (data.currentStreak >= 7 && !newAchievements.includes('7-Day Streak')) {
      newAchievements.push('7-Day Streak');
    }

    await updateDoc(docRef, {
      totalMockTests: increment(1),
      totalQuestionsSolved: increment(questionsSolved),
      correctQuestionsTotal: increment(correctQuestions),
      achievements: newAchievements
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `users/${userId}`);
  }
}

export async function updateUserTargetExam(userId: string, targetExam: string) {
  try {
    await updateDoc(doc(db, 'users', userId), { targetExam });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `users/${userId}`);
  }
}
